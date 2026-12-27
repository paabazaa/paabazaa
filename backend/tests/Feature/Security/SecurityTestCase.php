<?php

namespace Tests\Feature\Security;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * Security feature tests run against Postgres only (the CI "database" job): the coupon limit
 * trigger and CHECK constraints do not exist on SQLite. Roles come from the migrations; each
 * test runs inside a transaction that is rolled back.
 */
abstract class SecurityTestCase extends TestCase
{
    use DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('Security feature tests need PostgreSQL.');
        }
    }

    protected function makeUser(string $role = 'student', array $over = []): User
    {
        $user = new User(['name' => 'T ' . Str::random(5), 'email' => Str::random(10) . '@example.test', 'password' => Hash::make('Passw0rd-test')]);
        $user->forceFill(['role_id' => Role::where('name', $role)->value('id'), 'is_active' => true, 'email_verified_at' => now()] + $over)->save();
        return $user;
    }

    protected function makeCourse(User $instructor, string $status = 'published'): int
    {
        $cat = DB::table('categories')->value('id') ?? DB::table('categories')->insertGetId(['name' => 'C', 'slug' => 'c-' . Str::random(5), 'created_at' => now(), 'updated_at' => now()]);
        return DB::table('courses')->insertGetId([
            'title' => 'Course ' . Str::random(4), 'slug' => 'course-' . Str::lower(Str::random(8)), 'short_description' => 's',
            'description' => 'd', 'instructor_id' => $instructor->id, 'category_id' => $cat, 'status' => $status,
            'price_type' => 'free', 'price' => 0, 'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    protected function makeLesson(int $courseId, bool $freePreview = false, ?string $content = null): int
    {
        $m = DB::table('modules')->insertGetId(['course_id' => $courseId, 'title' => 'M', 'created_at' => now(), 'updated_at' => now()]);
        return DB::table('lessons')->insertGetId([
            'module_id' => $m, 'title' => 'L', 'type' => 'text', 'content' => $content, 'is_free_preview' => $freePreview,
            'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    protected function bearer(User $u, array $abilities = ['*'], string $name = 'auth-token'): array
    {
        return ['Authorization' => 'Bearer ' . $u->createToken($name, $abilities, now()->addHour())->plainTextToken];
    }
}
