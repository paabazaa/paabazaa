<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\User;
use App\Models\Enrollment;
use App\Models\UserSubscription;
use App\Models\Category;
use App\Models\Course;
use App\Models\Module;
use App\Models\Lesson;
use App\Models\Assessment;
use App\Models\Question;
use App\Models\Role;
use App\Models\Subscription;
use App\Models\Payment;
use App\Models\AssessmentAttempt;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Auth\Notifications\VerifyEmail;
use Laravel\Sanctum\Sanctum;
use Illuminate\Foundation\Testing\RefreshDatabase;
use App\Http\Middleware\RequireAdminMfa;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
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
            public array $abilities = ['mfa:setup'];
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

    public function test_legacy_wildcard_tokens_cannot_access_administrator_routes(): void
    {
        $token = new class {
            public array $abilities = ['*'];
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

        $this->assertSame(403, $response->getStatusCode());
    }

    public function test_administrator_routes_require_admin_access_token_ability(): void
    {
        $token = new class {
            public array $abilities = ['admin:access'];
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


    public function test_subscription_checkout_creates_a_real_stripe_payment_intent(): void
    {
        config([
            'services.stripe.secret' => 'sk_test_example',
            'services.stripe.key' => 'pk_test_example',
        ]);
        Http::fake([
            'https://api.stripe.com/v1/payment_intents' => Http::response([
                'id' => 'pi_subscription_test',
                'client_secret' => 'pi_subscription_secret',
            ], 200),
        ]);

        $role = Role::where('name', 'student')->firstOrFail();
        $user = User::factory()->create(['role_id' => $role->id, 'is_active' => true]);
        $plan = Subscription::create([
            'name' => 'Security Monthly',
            'slug' => 'security-monthly-' . uniqid(),
            'interval' => 'month',
            'price' => 20,
            'currency' => 'USD',
            'is_active' => true,
        ]);

        Sanctum::actingAs($user);
        $response = $this->postJson('/api/subscriptions/' . $plan->id . '/subscribe', [
            'payment_method' => 'stripe',
            'amount' => 0.01, // Client-supplied amount must never override the plan price.
        ])->assertOk();

        Http::assertSent(fn ($request) => $request->url() === 'https://api.stripe.com/v1/payment_intents'
            && (string) $request['amount'] === '2000'
            && $request['metadata[payment_reference]'] !== '');

        $this->assertDatabaseHas('payments', [
            'subscription_id' => $plan->id,
            'gateway' => 'stripe',
            'gateway_transaction_id' => 'pi_subscription_test',
            'status' => 'pending',
        ]);
        $response->assertJsonPath('data.payment_intent', 'pi_subscription_secret');
    }

    public function test_verified_stripe_subscription_payment_activates_entitlement_once(): void
    {
        $role = Role::where('name', 'student')->firstOrFail();
        $user = User::factory()->create(['role_id' => $role->id, 'is_active' => true]);
        $plan = Subscription::create([
            'name' => 'Security Annual',
            'slug' => 'security-annual-' . uniqid(),
            'interval' => 'year',
            'price' => 120,
            'currency' => 'USD',
            'is_active' => true,
        ]);
        $reference = 'SUB_' . uniqid();
        Payment::create([
            'payment_reference' => $reference,
            'user_id' => $user->id,
            'subscription_id' => $plan->id,
            'type' => 'subscription',
            'amount' => 120,
            'currency' => 'USD',
            'gateway' => 'stripe',
            'gateway_transaction_id' => 'pi_verified_subscription',
            'status' => 'pending',
        ]);

        config(['services.stripe.webhook_secret' => 'stripe-test-webhook-secret']);
        $timestamp = time();
        $payload = json_encode([
            'type' => 'payment_intent.succeeded',
            'data' => ['object' => [
                'id' => 'pi_verified_subscription',
                'status' => 'succeeded',
                'amount_received' => 12000,
                'currency' => 'usd',
                'metadata' => ['payment_reference' => $reference],
            ]],
        ]);
        $signature = hash_hmac('sha256', $timestamp . '.' . $payload, 'stripe-test-webhook-secret');

        $stripeWebhook = fn () => $this->call('POST', '/api/payments/webhook/stripe', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_STRIPE_SIGNATURE' => 't=' . $timestamp . ',v1=' . $signature,
        ], $payload);

        $stripeWebhook()->assertOk();
        $stripeWebhook()->assertOk(); // A replay must not create a second entitlement.

        $this->assertDatabaseHas('payments', ['payment_reference' => $reference, 'status' => 'completed']);
        $this->assertDatabaseHas('user_subscriptions', [
            'user_id' => $user->id,
            'subscription_id' => $plan->id,
            'status' => 'active',
        ]);
        $this->assertSame(1, $user->subscriptions()->count());
    }

    public function test_every_registered_api_controller_class_exists(): void
    {
        foreach (Route::getRoutes() as $route) {
            $action = $route->getAction('controller');
            if (!$action) {
                continue;
            }

            [$controller, $method] = array_pad(explode('@', $action, 2), 2, '__invoke');
            $this->assertTrue(class_exists($controller), "Missing route controller: {$controller}");
            $this->assertTrue(method_exists($controller, $method), "Missing route action: {$controller}@{$method}");
        }
    }


    public function test_instructor_cannot_read_assessment_results_for_another_instructors_course(): void
    {
        $course = $this->createPublishedCourseWithPaidLesson();
        $studentRole = Role::where('name', 'student')->firstOrFail();
        $instructorRole = Role::where('name', 'instructor')->firstOrFail();
        $student = User::factory()->create(['role_id' => $studentRole->id]);
        $otherInstructor = User::factory()->create(['role_id' => $instructorRole->id]);

        $enrollment = Enrollment::create([
            'user_id' => $student->id,
            'course_id' => $course->id,
            'status' => 'active',
            'enrollment_type' => 'free',
            'price_paid' => 0,
            'currency' => 'USD',
            'enrolled_at' => now(),
        ]);
        $assessment = Assessment::create([
            'course_id' => $course->id,
            'title' => 'Private assessment',
            'type' => 'quiz',
            'grading_type' => 'auto',
            'is_published' => true,
        ]);
        $attempt = AssessmentAttempt::create([
            'assessment_id' => $assessment->id,
            'user_id' => $student->id,
            'enrollment_id' => $enrollment->id,
            'attempt_number' => 1,
            'status' => 'submitted',
            'answers' => [],
            'started_at' => now(),
            'submitted_at' => now(),
        ]);

        Sanctum::actingAs($otherInstructor);
        $this->getJson('/api/assessment-attempts/' . $attempt->id . '/results')
            ->assertForbidden();

        Sanctum::actingAs($course->instructor);
        $this->getJson('/api/assessment-attempts/' . $attempt->id . '/results')
            ->assertOk();
    }


    public function test_refunded_paid_enrollment_cannot_be_reactivated_without_new_payment(): void
    {
        $course = $this->createPublishedCourseWithPaidLesson();
        $studentRole = Role::where('name', 'student')->firstOrFail();
        $student = User::factory()->create(['role_id' => $studentRole->id]);
        $enrollment = Enrollment::create([
            'user_id' => $student->id,
            'course_id' => $course->id,
            'status' => 'refunded',
            'enrollment_type' => 'purchased',
            'price_paid' => 99,
            'currency' => 'USD',
            'enrolled_at' => now(),
        ]);

        Sanctum::actingAs($student);
        $this->postJson('/api/courses/' . $course->id . '/enroll')->assertStatus(402);

        $this->assertDatabaseHas('enrollments', [
            'id' => $enrollment->id,
            'status' => 'refunded',
        ]);
    }

    public function test_verified_repurchase_reactivates_a_refunded_course_enrollment(): void
    {
        $course = $this->createPublishedCourseWithPaidLesson();
        $studentRole = Role::where('name', 'student')->firstOrFail();
        $student = User::factory()->create(['role_id' => $studentRole->id]);
        $enrollment = Enrollment::create([
            'user_id' => $student->id,
            'course_id' => $course->id,
            'status' => 'refunded',
            'enrollment_type' => 'purchased',
            'price_paid' => 99,
            'currency' => 'USD',
            'enrolled_at' => now(),
        ]);
        $reference = 'PAY_REPURCHASE_' . uniqid();
        Payment::create([
            'payment_reference' => $reference,
            'user_id' => $student->id,
            'course_id' => $course->id,
            'type' => 'course_purchase',
            'amount' => 99,
            'currency' => 'USD',
            'gateway' => 'stripe',
            'gateway_transaction_id' => 'pi_repurchase_verified',
            'status' => 'pending',
        ]);

        config(['services.stripe.webhook_secret' => 'stripe-repurchase-secret']);
        $timestamp = time();
        $payload = json_encode([
            'type' => 'payment_intent.succeeded',
            'data' => ['object' => [
                'id' => 'pi_repurchase_verified',
                'status' => 'succeeded',
                'amount_received' => 9900,
                'currency' => 'usd',
                'metadata' => ['payment_reference' => $reference],
            ]],
        ]);
        $signature = hash_hmac('sha256', $timestamp . '.' . $payload, 'stripe-repurchase-secret');

        $this->call('POST', '/api/payments/webhook/stripe', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_STRIPE_SIGNATURE' => 't=' . $timestamp . ',v1=' . $signature,
        ], $payload)->assertOk();

        $this->assertDatabaseHas('enrollments', [
            'id' => $enrollment->id,
            'status' => 'active',
            'enrollment_type' => 'purchased',
        ]);
    }

    public function test_subscription_enrollment_is_denied_after_subscription_revocation(): void
    {
        $enrollment = new Enrollment([
            'status' => 'active',
            'enrollment_type' => 'subscription',
            'expires_at' => now()->addDay(),
        ]);
        $enrollment->setRelation('userSubscription', new UserSubscription([
            'status' => 'cancelled',
            'current_period_end' => now()->addDay(),
        ]));

        $this->assertFalse($enrollment->hasAccess());
    }

    public function test_subscription_enrollment_expires_at_period_end(): void
    {
        $enrollment = new Enrollment([
            'status' => 'active',
            'enrollment_type' => 'subscription',
            'expires_at' => now()->subMinute(),
        ]);
        $enrollment->setRelation('userSubscription', new UserSubscription([
            'status' => 'active',
            'current_period_end' => now()->addDay(),
        ]));

        $this->assertFalse($enrollment->hasAccess());
    }


    public function test_expired_subscription_does_not_unlock_paid_course_curriculum(): void
    {
        $course = $this->createPublishedCourseWithPaidLesson();
        $studentRole = Role::where('name', 'student')->firstOrFail();
        $student = User::factory()->create(['role_id' => $studentRole->id]);
        $plan = Subscription::create([
            'name' => 'Expired Access Plan',
            'slug' => 'expired-access-' . uniqid(),
            'interval' => 'month',
            'price' => 20,
            'currency' => 'USD',
            'is_active' => true,
        ]);
        $userSubscription = UserSubscription::create([
            'user_id' => $student->id,
            'subscription_id' => $plan->id,
            'status' => 'active',
            'current_period_start' => now()->subMonths(2),
            'current_period_end' => now()->subDay(),
        ]);
        Enrollment::create([
            'user_id' => $student->id,
            'course_id' => $course->id,
            'status' => 'active',
            'enrollment_type' => 'subscription',
            'user_subscription_id' => $userSubscription->id,
            'price_paid' => 0,
            'currency' => 'USD',
            'expires_at' => now()->addDays(30),
            'enrolled_at' => now()->subMonth(),
        ]);

        Sanctum::actingAs($student);
        $detail = $this->getJson('/api/courses/' . $course->id)->assertOk();
        $detail->assertJsonMissingPath('data.course.modules.0.lessons.0.content');

        $curriculum = $this->getJson('/api/courses/' . $course->id . '/curriculum')->assertOk();
        $curriculum->assertJsonMissingPath('data.0.lessons.0.content');
    }


    public function test_subscription_without_a_future_period_end_cannot_grant_access(): void
    {
        $subscription = new UserSubscription(['status' => 'active']);
        $this->assertFalse($subscription->hasAccess());

        $expiredTrial = new UserSubscription([
            'status' => 'trialing',
            'current_period_start' => now()->subDay(),
            'current_period_end' => now()->addDays(10),
            'trial_ends_at' => now()->subMinute(),
        ]);
        $this->assertFalse($expiredTrial->hasAccess());
    }


    public function test_full_refund_revokes_completed_course_enrollment(): void
    {
        $course = $this->createPublishedCourseWithPaidLesson();
        $studentRole = Role::where('name', 'student')->firstOrFail();
        $student = User::factory()->create(['role_id' => $studentRole->id]);
        $enrollment = Enrollment::create([
            'user_id' => $student->id,
            'course_id' => $course->id,
            'status' => 'completed',
            'enrollment_type' => 'purchased',
            'price_paid' => 99,
            'currency' => 'USD',
            'enrolled_at' => now()->subMonth(),
            'completed_at' => now(),
        ]);
        Payment::create([
            'payment_reference' => 'PAY_REFUND_' . uniqid(),
            'user_id' => $student->id,
            'course_id' => $course->id,
            'type' => 'course_purchase',
            'amount' => 99,
            'currency' => 'USD',
            'gateway' => 'stripe',
            'gateway_transaction_id' => 'pi_course_refund',
            'status' => 'completed',
            'metadata' => [
                'refund_requests' => [[
                    'provider_refund_id' => 're_course_full_refund',
                    'amount' => 99,
                    'status' => 'pending',
                ]],
            ],
        ]);

        config(['services.stripe.webhook_secret' => 'stripe-refund-secret']);
        $timestamp = time();
        $payload = json_encode([
            'type' => 'refund.updated',
            'data' => ['object' => [
                'id' => 're_course_full_refund',
                'payment_intent' => 'pi_course_refund',
                'status' => 'succeeded',
                'amount' => 9900,
                'currency' => 'usd',
            ]],
        ]);
        $signature = hash_hmac('sha256', $timestamp . '.' . $payload, 'stripe-refund-secret');

        $this->call('POST', '/api/payments/webhook/stripe', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_STRIPE_SIGNATURE' => 't=' . $timestamp . ',v1=' . $signature,
        ], $payload)->assertOk();

        $this->assertDatabaseHas('enrollments', [
            'id' => $enrollment->id,
            'status' => 'refunded',
        ]);
    }


    public function test_paystack_subscription_is_activated_only_after_server_verification(): void
    {
        config([
            'services.paystack.secret' => 'paystack-test-secret',
            'services.paystack.public_key' => 'pk_test_public',
            'app.frontend_url' => 'https://learning.example',
        ]);

        Http::fake(function ($request) {
            if ($request->url() === 'https://api.paystack.co/transaction/initialize') {
                return Http::response([
                    'status' => true,
                    'data' => ['authorization_url' => 'https://checkout.paystack.test/session'],
                ], 200);
            }

            if (str_contains($request->url(), '/transaction/verify/')) {
                $reference = basename(parse_url($request->url(), PHP_URL_PATH));
                return Http::response([
                    'status' => true,
                    'data' => [
                        'status' => 'success',
                        'reference' => $reference,
                        'amount' => 3000,
                        'currency' => 'USD',
                        'id' => 987654,
                    ],
                ], 200);
            }

            return Http::response(['status' => false], 404);
        });

        $role = Role::where('name', 'student')->firstOrFail();
        $user = User::factory()->create(['role_id' => $role->id, 'is_active' => true]);
        $plan = Subscription::create([
            'name' => 'Paystack Monthly',
            'slug' => 'paystack-monthly-' . uniqid(),
            'interval' => 'month',
            'price' => 30,
            'currency' => 'USD',
            'is_active' => true,
        ]);

        Sanctum::actingAs($user);
        $response = $this->postJson('/api/subscriptions/' . $plan->id . '/subscribe', [
            'payment_method' => 'paystack',
        ])->assertOk();
        $reference = $response->json('data.payment.payment_reference');

        $payload = json_encode([
            'event' => 'charge.success',
            'data' => ['reference' => $reference, 'status' => 'success'],
        ]);
        $signature = hash_hmac('sha512', $payload, 'paystack-test-secret');

        $paystackWebhook = fn () => $this->call('POST', '/api/payments/webhook/paystack', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_PAYSTACK_SIGNATURE' => $signature,
        ], $payload);

        $paystackWebhook()->assertOk();
        $paystackWebhook()->assertOk(); // A duplicate event must remain idempotent.

        Http::assertSent(fn ($request) => str_contains($request->url(), '/transaction/verify/' . $reference));

        $this->assertDatabaseHas('payments', [
            'payment_reference' => $reference,
            'status' => 'completed',
            'gateway_transaction_id' => '987654',
        ]);
        $this->assertDatabaseHas('user_subscriptions', [
            'user_id' => $user->id,
            'subscription_id' => $plan->id,
            'status' => 'active',
        ]);
        $this->assertSame(1, $user->subscriptions()->count());
    }


    public function test_registration_sends_verification_and_does_not_issue_a_token(): void
    {
        Notification::fake();

        $response = $this->postJson('/api/auth/register', [
            'name' => 'New Learner',
            'email' => 'new-learner-' . uniqid() . '@example.test',
            'password' => 'StrongPassword123!',
            'password_confirmation' => 'StrongPassword123!',
            'timezone' => 'Africa/Accra',
            'language' => 'en',
        ])->assertCreated();

        $this->assertDatabaseHas('users', [
            'email' => $response->json('data.user.email'),
            'email_verified_at' => null,
        ]);
        $response->assertJsonMissingPath('data.token');
        Notification::assertSentTo(
            User::where('email', $response->json('data.user.email'))->firstOrFail(),
            VerifyEmail::class
        );
    }

    public function test_changing_email_revokes_existing_access_tokens(): void
    {
        Notification::fake();
        $studentRole = Role::where('name', 'student')->firstOrFail();
        $user = User::factory()->create(['role_id' => $studentRole->id]);
        $user->createToken('before-email-change');

        Sanctum::actingAs($user);
        $this->putJson('/api/auth/profile', [
            'email' => 'changed-' . uniqid() . '@example.test',
        ])->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 0);
        $this->assertNull($user->fresh()->email_verified_at);
    }

    public function test_unknown_password_reset_email_receives_generic_success_response(): void
    {
        $this->postJson('/api/auth/forgot-password', [
            'email' => 'not-registered-' . uniqid() . '@example.test',
        ])->assertOk()
            ->assertJsonPath('success', true);
    }


    public function test_unpublished_lesson_cannot_be_accessed_as_a_free_preview(): void
    {
        $course = $this->createPublishedCourseWithPaidLesson();
        $lesson = Lesson::whereHas('module', fn ($query) => $query->where('course_id', $course->id))->firstOrFail();
        $lesson->update(['is_free_preview' => true, 'is_published' => false]);

        $studentRole = Role::where('name', 'student')->firstOrFail();
        $student = User::factory()->create(['role_id' => $studentRole->id]);
        Enrollment::create([
            'user_id' => $student->id,
            'course_id' => $course->id,
            'status' => 'active',
            'enrollment_type' => 'purchased',
            'price_paid' => 99,
            'currency' => 'USD',
            'enrolled_at' => now(),
        ]);

        $this->actingAs($student, 'sanctum')
            ->getJson('/api/lessons/' . $lesson->id)
            ->assertNotFound();
    }

    public function test_enrolled_student_cannot_view_or_start_unpublished_assessment(): void
    {
        $course = $this->createPublishedCourseWithPaidLesson();
        $studentRole = Role::where('name', 'student')->firstOrFail();
        $student = User::factory()->create(['role_id' => $studentRole->id]);
        $enrollment = Enrollment::create([
            'user_id' => $student->id,
            'course_id' => $course->id,
            'status' => 'active',
            'enrollment_type' => 'purchased',
            'price_paid' => 99,
            'currency' => 'USD',
            'enrolled_at' => now(),
        ]);
        $assessment = Assessment::create([
            'course_id' => $course->id,
            'title' => 'Unpublished assessment',
            'is_published' => false,
        ]);

        $this->actingAs($student, 'sanctum')
            ->getJson('/api/assessments/' . $assessment->id)
            ->assertNotFound();

        $this->actingAs($student, 'sanctum')
            ->postJson('/api/assessments/' . $assessment->id . '/attempt')
            ->assertNotFound();
    }


    public function test_non_owner_instructor_enrolled_as_student_cannot_see_assessment_answer_keys(): void
    {
        $course = $this->createPublishedCourseWithPaidLesson();
        $instructorRole = Role::where('name', 'instructor')->firstOrFail();
        $otherInstructor = User::factory()->create(['role_id' => $instructorRole->id]);
        $enrollment = Enrollment::create([
            'user_id' => $otherInstructor->id,
            'course_id' => $course->id,
            'status' => 'active',
            'enrollment_type' => 'free',
            'price_paid' => 0,
            'currency' => 'USD',
            'enrolled_at' => now(),
        ]);
        $assessment = Assessment::create([
            'course_id' => $course->id,
            'title' => 'Published quiz',
            'type' => 'quiz',
            'grading_type' => 'auto',
            'is_published' => true,
            'show_correct_answers' => true,
        ]);
        Question::create([
            'assessment_id' => $assessment->id,
            'type' => 'multiple_choice',
            'question_text' => 'Which answer is correct?',
            'options' => [['id' => 'a', 'text' => 'Answer A']],
            'correct_answer' => [['id' => 'a', 'is_correct' => true]],
            'points' => 1,
        ]);

        Sanctum::actingAs($otherInstructor);
        $response = $this->getJson('/api/assessments/' . $assessment->id)->assertOk();
        $response->assertJsonMissingPath('data.assessment.questions.0.correct_answer');
    }


    public function test_admin_mfa_recovery_code_can_be_used_only_once(): void
    {
        $adminRole = Role::where('name', 'admin')->firstOrFail();
        $recoveryCode = 'A1B2C3D4E5F6';
        $admin = User::factory()->create([
            'role_id' => $adminRole->id,
            'is_active' => true,
            'admin_mfa_enabled' => true,
            'admin_mfa_secret' => 'JBSWY3DPEHPK3PXP',
            'admin_mfa_recovery_codes' => [Hash::make($recoveryCode)],
        ]);

        $this->postJson('/api/auth/login', [
            'email' => $admin->email,
            'password' => 'password',
            'recovery_code' => strtolower($recoveryCode),
        ])->assertOk()
            ->assertJsonMissingPath('data.user.admin_mfa_recovery_codes');

        $this->assertSame([], $admin->fresh()->admin_mfa_recovery_codes);

        $this->postJson('/api/auth/login', [
            'email' => $admin->email,
            'password' => 'password',
            'recovery_code' => $recoveryCode,
        ])->assertForbidden();
    }


    public function test_stripe_amount_mismatch_never_fulfills_a_payment(): void
    {
        $role = Role::where('name', 'student')->firstOrFail();
        $user = User::factory()->create(['role_id' => $role->id]);
        $plan = Subscription::create([
            'name' => 'Mismatch Test',
            'slug' => 'mismatch-test-' . uniqid(),
            'interval' => 'month',
            'price' => 20,
            'currency' => 'USD',
            'is_active' => true,
        ]);
        $reference = 'SUB_MISMATCH_' . uniqid();
        Payment::create([
            'payment_reference' => $reference,
            'user_id' => $user->id,
            'subscription_id' => $plan->id,
            'type' => 'subscription',
            'amount' => 20,
            'currency' => 'USD',
            'gateway' => 'stripe',
            'gateway_transaction_id' => 'pi_amount_mismatch',
            'status' => 'pending',
        ]);

        config(['services.stripe.webhook_secret' => 'stripe-mismatch-secret']);
        $timestamp = time();
        $payload = json_encode([
            'type' => 'payment_intent.succeeded',
            'data' => ['object' => [
                'id' => 'pi_amount_mismatch',
                'status' => 'succeeded',
                'amount_received' => 1999,
                'currency' => 'usd',
                'metadata' => ['payment_reference' => $reference],
            ]],
        ]);
        $signature = hash_hmac('sha256', $timestamp . '.' . $payload, 'stripe-mismatch-secret');

        $this->call('POST', '/api/payments/webhook/stripe', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_STRIPE_SIGNATURE' => 't=' . $timestamp . ',v1=' . $signature,
        ], $payload)->assertOk();

        $this->assertDatabaseHas('payments', ['payment_reference' => $reference, 'status' => 'pending']);
        $this->assertDatabaseMissing('user_subscriptions', ['user_id' => $user->id, 'subscription_id' => $plan->id]);
    }

    public function test_paystack_amount_mismatch_never_fulfills_a_payment(): void
    {
        config(['services.paystack.secret' => 'paystack-mismatch-secret']);
        Http::fake([
            'https://api.paystack.co/transaction/verify/*' => Http::response([
                'status' => true,
                'data' => [
                    'status' => 'success',
                    'reference' => 'PAY_MISMATCH_TEST',
                    'amount' => 1999,
                    'currency' => 'USD',
                    'id' => 123456,
                ],
            ], 200),
        ]);

        $role = Role::where('name', 'student')->firstOrFail();
        $user = User::factory()->create(['role_id' => $role->id]);
        $plan = Subscription::create([
            'name' => 'Paystack Mismatch Test',
            'slug' => 'paystack-mismatch-' . uniqid(),
            'interval' => 'month',
            'price' => 20,
            'currency' => 'USD',
            'is_active' => true,
        ]);
        Payment::create([
            'payment_reference' => 'PAY_MISMATCH_TEST',
            'user_id' => $user->id,
            'subscription_id' => $plan->id,
            'type' => 'subscription',
            'amount' => 20,
            'currency' => 'USD',
            'gateway' => 'paystack',
            'gateway_transaction_id' => 'PAY_MISMATCH_TEST',
            'status' => 'pending',
        ]);

        $payload = json_encode([
            'event' => 'charge.success',
            'data' => ['reference' => 'PAY_MISMATCH_TEST', 'status' => 'success'],
        ]);
        $signature = hash_hmac('sha512', $payload, 'paystack-mismatch-secret');

        $this->call('POST', '/api/payments/webhook/paystack', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_PAYSTACK_SIGNATURE' => $signature,
        ], $payload)->assertOk();

        $this->assertDatabaseHas('payments', ['payment_reference' => 'PAY_MISMATCH_TEST', 'status' => 'pending']);
        $this->assertDatabaseMissing('user_subscriptions', ['user_id' => $user->id, 'subscription_id' => $plan->id]);
    }


    public function test_pending_checkout_reserves_coupon_capacity_for_global_and_per_user_limits(): void
    {
        $user = User::factory()->create();
        $coupon = \App\Models\Coupon::create([
            'code' => 'PENDING' . strtoupper(substr(uniqid(), -6)),
            'name' => 'Pending reservation test',
            'discount_type' => 'percentage',
            'discount_value' => 10,
            'applies_to' => 'all',
            'usage_limit' => 1,
            'usage_limit_per_user' => 1,
            'used_count' => 0,
            'is_active' => true,
        ]);

        Payment::create([
            'payment_reference' => 'PAY_PENDING_' . uniqid(),
            'user_id' => $user->id,
            'type' => 'course_purchase',
            'amount' => 100,
            'currency' => 'USD',
            'gateway' => 'stripe',
            'status' => 'pending',
            'metadata' => ['coupon_code' => $coupon->code],
        ]);

        $this->assertFalse($coupon->fresh()->isValid());
        $this->assertFalse($coupon->fresh()->canUserUse($user->id));
    }


    public function test_admin_mfa_setup_secret_is_stable_until_confirmed(): void
    {
        $adminRole = Role::where('name', 'admin')->firstOrFail();
        $admin = User::factory()->create([
            'role_id' => $adminRole->id,
            'admin_mfa_enabled' => false,
        ]);

        $token = $admin->createToken('mfa-setup', ['mfa:setup'])->plainTextToken;
        $this->withHeader('Authorization', 'Bearer ' . $token);

        $firstSecret = $this->postJson('/api/admin/mfa/setup')
            ->assertOk()
            ->json('data.secret');
        $secondSecret = $this->postJson('/api/admin/mfa/setup')
            ->assertOk()
            ->json('data.secret');

        $this->assertSame($firstSecret, $secondSecret);
        $this->assertSame($firstSecret, $admin->fresh()->admin_mfa_secret);
    }


    public function test_unverified_admin_does_not_consume_mfa_recovery_code(): void
    {
        $adminRole = Role::where('name', 'admin')->firstOrFail();
        $recoveryCode = 'ABCDEF123456';
        $admin = User::factory()->create([
            'role_id' => $adminRole->id,
            'email_verified_at' => null,
            'admin_mfa_enabled' => true,
            'admin_mfa_secret' => 'JBSWY3DPEHPK3PXP',
            'admin_mfa_recovery_codes' => [Hash::make($recoveryCode)],
        ]);

        $this->postJson('/api/auth/login', [
            'email' => $admin->email,
            'password' => 'password',
            'recovery_code' => $recoveryCode,
        ])->assertForbidden()
            ->assertJsonPath('requires_verification', true);

        $this->assertCount(1, $admin->fresh()->admin_mfa_recovery_codes);
    }


    public function test_admin_totp_login_succeeds_once_and_rejects_replay(): void
    {
        $adminRole = Role::where('name', 'admin')->firstOrFail();
        $secret = 'JBSWY3DPEHPK3PXP';
        $admin = User::factory()->create([
            'role_id' => $adminRole->id,
            'admin_mfa_enabled' => true,
            'admin_mfa_secret' => $secret,
        ]);
        $otp = $this->generateTotpCode($secret);

        $this->postJson('/api/auth/login', [
            'email' => $admin->email,
            'password' => 'password',
            'otp' => $otp,
        ])->assertOk()
            ->assertJsonPath('success', true);

        $this->assertNotNull($admin->fresh()->admin_mfa_last_used_counter);

        $this->postJson('/api/auth/login', [
            'email' => $admin->email,
            'password' => 'password',
            'otp' => $otp,
        ])->assertForbidden()
            ->assertJsonPath('requires_mfa', true);
    }

    private function generateTotpCode(string $base32Secret): string
    {
        $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
        $bits = '';
        foreach (str_split($base32Secret) as $character) {
            $value = strpos($alphabet, $character);
            $bits .= str_pad(decbin($value === false ? 0 : $value), 5, '0', STR_PAD_LEFT);
        }

        $key = '';
        foreach (str_split($bits, 8) as $byte) {
            if (strlen($byte) === 8) {
                $key .= chr(bindec($byte));
            }
        }

        $counter = (int) floor(time() / 30);
        $counterBytes = pack('N2', ($counter >> 32) & 0xffffffff, $counter & 0xffffffff);
        $hash = hash_hmac('sha1', $counterBytes, $key, true);
        $offset = ord($hash[19]) & 0x0f;
        $binaryCode = ((ord($hash[$offset]) & 0x7f) << 24)
            | ((ord($hash[$offset + 1]) & 0xff) << 16)
            | ((ord($hash[$offset + 2]) & 0xff) << 8)
            | (ord($hash[$offset + 3]) & 0xff);

        return str_pad((string) ($binaryCode % 1000000), 6, '0', STR_PAD_LEFT);
    }

}
