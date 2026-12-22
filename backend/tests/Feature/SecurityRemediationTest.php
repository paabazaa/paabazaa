<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\User;
use App\Models\Category;
use App\Models\Course;
use App\Models\Module;
use App\Models\Lesson;
use App\Models\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
use App\Http\Middleware\RequireAdminMfa;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SecurityRemediationTest extends TestCase
{
    use RefreshDatabase;

    public function test_stripe_webhook_rejects_an_invalid_signature(): void
    {
        config(['services.stripe.webhook_secret' => 'test-signing-secret']);

        $response = $this->call(
            'POST',
            '/api/payments/webhook/stripe',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'application/json', 'HTTP_STRIPE_SIGNATURE' => 't=1,v1=invalid'],
            json_encode(['type' => 'payment_intent.succeeded', 'data' => ['object' => []]])
        );

        $response->assertUnauthorized();
    }

    public function test_paystack_webhook_rejects_an_invalid_signature(): void
    {
        config(['services.paystack.secret' => 'test-paystack-secret']);

        $response = $this->call(
            'POST',
            '/api/payments/webhook/paystack',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'application/json', 'HTTP_X_PAYSTACK_SIGNATURE' => str_repeat('0', 128)],
            json_encode(['event' => 'charge.success', 'data' => ['reference' => 'PAY_test']])
        );

        $response->assertUnauthorized();
    }

    public function test_email_verification_rejects_unsigned_links(): void
    {
        $this->getJson('/api/auth/email/verify/1/not-a-valid-hash')
            ->assertForbidden();
    }

    public function test_administrator_mfa_setup_requires_authentication(): void
    {
        $this->postJson('/api/admin/mfa/setup')->assertUnauthorized();
    }

    public function test_coupon_scope_cannot_cross_purchase_types(): void
    {
        $coupon = new \App\Models\Coupon([
            'applies_to' => 'specific_courses',
            'applicable_ids' => [12],
        ]);

        $this->assertTrue($coupon->canApplyTo('course', 12));
        $this->assertFalse($coupon->canApplyTo('learning_path', 12));
        $this->assertFalse($coupon->canApplyTo('course', 13));
    }
    public function test_administrator_mfa_secret_is_encrypted_at_rest(): void
    {
        $secret = 'JBSWY3DPEHPK3PXP';
        $user = new User();
        $user->admin_mfa_secret = $secret;

        $this->assertNotSame($secret, $user->getAttributes()['admin_mfa_secret']);
        $this->assertSame($secret, $user->admin_mfa_secret);
    }

    public function test_administrator_routes_block_accounts_without_confirmed_mfa(): void
    {
        $token = new class {
            public function can(string $ability): bool { return $ability === 'mfa:setup'; }
        };
        $user = new class($token) {
            public bool $admin_mfa_enabled = false;
            public function __construct(private object $token) {}
            public function isAdmin(): bool { return true; }
            public function currentAccessToken(): object { return $this->token; }
        };

        $request = Request::create('/api/admin/users', 'GET');
        $request->setUserResolver(fn () => $user);
        $response = (new RequireAdminMfa())->handle($request, fn () => new Response('allowed'));

        $this->assertSame(403, $response->getStatusCode());
    }

    public function test_administrator_routes_require_admin_access_token_ability(): void
    {
        $token = new class {
            public function can(string $ability): bool { return $ability === 'admin:access'; }
        };
        $user = new class($token) {
            public bool $admin_mfa_enabled = true;
            public function __construct(private object $token) {}
            public function isAdmin(): bool { return true; }
            public function currentAccessToken(): object { return $this->token; }
        };

        $request = Request::create('/api/admin/users', 'GET');
        $request->setUserResolver(fn () => $user);
        $response = (new RequireAdminMfa())->handle($request, fn () => new Response('allowed'));

        $this->assertSame(200, $response->getStatusCode());
    }


    public function test_public_course_detail_does_not_expose_paid_lesson_content(): void
    {
        $course = $this->createPublishedCourseWithPaidLesson();

        $response = $this->getJson('/api/courses/' . $course->id)->assertOk();
        $response->assertJsonMissingPath('data.course.modules.0.lessons.0.content');
        $response->assertJsonMissingPath('data.course.modules.0.lessons.0.video_url');
    }

    public function test_public_curriculum_does_not_expose_paid_lesson_content(): void
    {
        $course = $this->createPublishedCourseWithPaidLesson();

        $response = $this->getJson('/api/courses/' . $course->id . '/curriculum')->assertOk();
        $response->assertJsonMissingPath('data.0.lessons.0.content');
        $response->assertJsonMissingPath('data.0.lessons.0.video_url');
    }

    private function createPublishedCourseWithPaidLesson(): Course
    {
        $instructorRole = Role::where('name', 'instructor')->firstOrFail();
        $instructor = User::factory()->create(['role_id' => $instructorRole->id]);
        $category = Category::create([
            'name' => 'Security Test',
            'slug' => 'security-test-' . uniqid(),
            'is_active' => true,
        ]);
        $course = Course::create([
            'title' => 'Security Test Course',
            'slug' => 'security-test-course-' . uniqid(),
            'short_description' => 'Test course',
            'description' => 'Test description',
            'instructor_id' => $instructor->id,
            'category_id' => $category->id,
            'status' => 'published',
            'price_type' => 'paid',
            'price' => 99,
            'published_at' => now(),
        ]);
        $module = Module::create([
            'course_id' => $course->id,
            'title' => 'Private module',
            'is_published' => true,
        ]);
        Lesson::create([
            'module_id' => $module->id,
            'title' => 'Paid lesson',
            'type' => 'video',
            'content' => 'Private paid lesson body',
            'video_url' => 'https://video.example/private',
            'is_free_preview' => false,
            'is_published' => true,
        ]);

        return $course;
    }

}
