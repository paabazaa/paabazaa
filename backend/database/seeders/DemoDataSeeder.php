<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * A small, realistic data set that touches every important table: three accounts (one per role),
 * two courses with lessons and a graded quiz, a learning path, a subscription plan, a coupon,
 * an enrolled student with progress, a purchase, and a forum thread.
 *
 * Log in as admin@example.test, instructor@example.test or student@example.test  (password: Password123!)
 * Safe to run twice: it stops if the admin account already exists.
 */
class DemoDataSeeder extends Seeder
{
    public function run(): void
    {
        if (DB::table('users')->where('email', 'admin@example.test')->value('id')) {
            return;
        }

        $add = fn (string $table, array $row) => DB::table($table)->insertGetId($row + ['created_at' => now(), 'updated_at' => now()]);
        $role = fn (string $name) => DB::table('roles')->where('name', $name)->value('id');
        $password = Hash::make('Password123!');

        // --- people ---------------------------------------------------------------------------------
        $people = [];
        foreach ([['admin', 'Ada Admin'], ['instructor', 'Ivan Instructor'], ['student', 'Sade Student']] as [$r, $name]) {
            $people[$r] = $add('users', [
                'name' => $name, 'email' => "{$r}@example.test", 'password' => $password,
                'role_id' => $role($r), 'is_active' => true, 'email_verified_at' => now(),
            ]);
            $add('user_profiles', ['user_id' => $people[$r], 'headline' => "{$name} (test account)", 'timezone' => 'Africa/Accra']);
        }

        // --- catalogue ------------------------------------------------------------------------------
        $web = $add('categories', ['name' => 'Web Development', 'slug' => 'web-development', 'description' => 'Build websites and apps', 'sort_order' => 1]);
        $data = $add('categories', ['name' => 'Data Science', 'slug' => 'data-science', 'description' => 'Analyse data and build models', 'sort_order' => 2]);

        $free = $add('courses', [
            'title' => 'HTML & CSS Fundamentals', 'slug' => 'html-css-fundamentals-demo',
            'short_description' => 'Build your first web pages', 'description' => 'Learn the structure and style of the web from scratch.',
            'instructor_id' => $people['instructor'], 'category_id' => $web, 'level' => 'beginner', 'status' => 'published',
            'price_type' => 'free', 'price' => 0, 'duration_minutes' => 90, 'lessons_count' => 4, 'has_certificate' => true,
            'is_featured' => true, 'published_at' => now(), 'skills_gained' => json_encode(['HTML', 'CSS']),
        ]);
        $paid = $add('courses', [
            'title' => 'Python for Data Science', 'slug' => 'python-for-data-science-demo',
            'short_description' => 'Analyse data with Python', 'description' => 'Pandas, charts and your first model.',
            'instructor_id' => $people['instructor'], 'category_id' => $data, 'level' => 'intermediate', 'status' => 'published',
            'price_type' => 'paid', 'price' => 49.99, 'duration_minutes' => 120, 'lessons_count' => 1, 'has_certificate' => true,
            'published_at' => now(), 'skills_gained' => json_encode(['Python', 'Pandas']),
        ]);

        $lessons = [];
        foreach ([['Getting started', 'Page structure'], ['Styling with CSS', 'Layout']] as $i => $titles) {
            $module = $add('modules', ['course_id' => $free, 'title' => 'Module ' . ($i + 1), 'sort_order' => $i + 1]);
            foreach ($titles as $j => $title) {
                $lessons[] = $add('lessons', [
                    'module_id' => $module, 'title' => $title, 'type' => $j === 0 ? 'video' : 'text',
                    'video_url' => $j === 0 ? 'https://www.youtube.com/watch?v=demo' : null, 'video_provider' => $j === 0 ? 'youtube' : null,
                    'video_duration_seconds' => $j === 0 ? 600 : 0, 'content' => $j === 0 ? null : '<p>Lesson text.</p>',
                    'sort_order' => $j + 1, 'is_free_preview' => $i === 0 && $j === 0, 'estimated_minutes' => 10,
                ]);
            }
        }
        $pyModule = $add('modules', ['course_id' => $paid, 'title' => 'Basics', 'sort_order' => 1]);
        $add('lessons', ['module_id' => $pyModule, 'title' => 'Hello pandas', 'type' => 'text', 'content' => '<p>Intro.</p>', 'sort_order' => 1]);

        // A graded quiz that must be passed before the certificate (answer formats match Question::grade()).
        $quiz = $add('assessments', [
            'course_id' => $free, 'title' => 'Final quiz', 'type' => 'quiz', 'grading_type' => 'auto',
            'passing_score' => 70, 'max_attempts' => 3, 'questions_count' => 3, 'total_points' => 3, 'is_published' => true,
        ]);
        $options = fn (array $texts, int $right) => array_map(fn ($t, $k) => ['id' => (string) $k, 'text' => $t, 'is_correct' => $k === $right], $texts, array_keys($texts));
        $q1 = $options(['<h1>', '<p>', '<div>'], 0);
        $q3 = $options(['color', 'font', 'margin'], 0);
        $add('questions', ['assessment_id' => $quiz, 'type' => 'multiple_choice', 'question_text' => 'Which tag is the main heading?', 'options' => json_encode($q1), 'correct_answer' => json_encode($q1), 'points' => 1, 'sort_order' => 1]);
        $add('questions', ['assessment_id' => $quiz, 'type' => 'true_false', 'question_text' => 'CSS stands for Cascading Style Sheets.', 'options' => json_encode([]), 'correct_answer' => json_encode(['value' => true]), 'points' => 1, 'sort_order' => 2]);
        $add('questions', ['assessment_id' => $quiz, 'type' => 'multiple_choice', 'question_text' => 'Which property changes text colour?', 'options' => json_encode($q3), 'correct_answer' => json_encode($q3), 'points' => 1, 'sort_order' => 3]);

        // --- learning path, plan, coupon --------------------------------------------------------------
        $path = $add('learning_paths', [
            'title' => 'Web to Data', 'slug' => 'web-to-data-demo', 'description' => 'From web basics to data work.',
            'status' => 'published', 'courses_count' => 2, 'estimated_hours' => 8, 'published_at' => now(),
        ]);
        $add('learning_path_courses', ['learning_path_id' => $path, 'course_id' => $free, 'sort_order' => 1]);
        $add('learning_path_courses', ['learning_path_id' => $path, 'course_id' => $paid, 'sort_order' => 2]);

        $plan = $add('subscriptions', ['name' => 'Monthly Pro', 'slug' => 'monthly-pro', 'interval' => 'month', 'price' => 9.99, 'trial_days' => 7, 'features' => json_encode(['All courses', 'Certificates'])]);
        $add('coupons', ['code' => 'WELCOME10', 'name' => 'Welcome 10%', 'discount_type' => 'percentage', 'discount_value' => 10, 'usage_limit' => 100]);

        // --- the student's activity ---------------------------------------------------------------------
        $enrollment = $add('enrollments', [
            'user_id' => $people['student'], 'course_id' => $free, 'status' => 'active', 'enrollment_type' => 'free',
            'started_at' => now(), 'overall_progress' => 25, 'last_lesson_id' => $lessons[0], 'last_accessed_at' => now(),
        ]);
        $add('lesson_progress', ['enrollment_id' => $enrollment, 'lesson_id' => $lessons[0], 'is_completed' => true, 'progress_percent' => 100, 'completed_at' => now()]);

        $payment = $add('payments', [
            'payment_reference' => 'DEMO-0001', 'user_id' => $people['student'], 'course_id' => $paid, 'type' => 'course_purchase',
            'amount' => 49.99, 'gateway' => 'stripe', 'status' => 'completed', 'paid_at' => now(),
        ]);
        $add('enrollments', [
            'user_id' => $people['student'], 'course_id' => $paid, 'status' => 'active', 'enrollment_type' => 'purchased',
            'price_paid' => 49.99, 'started_at' => now(),
        ]);
        $add('user_subscriptions', ['user_id' => $people['student'], 'subscription_id' => $plan, 'status' => 'trialing', 'trial_ends_at' => now()]);

        $forum = $add('forums', ['course_id' => $free, 'title' => 'HTML & CSS Q&A', 'type' => 'qna', 'created_by' => $people['instructor'], 'posts_count' => 1]);
        $add('forum_posts', ['forum_id' => $forum, 'user_id' => $people['student'], 'title' => 'Which tag for a heading?', 'content' => 'I am confused about heading levels.', 'type' => 'post']);
        $add('notifications', ['user_id' => $people['student'], 'type' => 'welcome', 'data' => json_encode(['message' => 'Welcome to the platform!'])]);

        // --- Coursera-style structure ---------------------------------------------------------------
        $org = $add('organizations', ['name' => 'Demo University', 'slug' => 'demo-university', 'type' => 'university', 'country_code' => 'GH', 'is_verified' => true]);
        DB::table('courses')->whereIn('id', [$free, $paid])->update(['organization_id' => $org]);

        // The database already listed each course's creator as lead instructor; add a co-instructor.
        $add('course_instructors', ['course_id' => $free, 'user_id' => $people['admin'], 'role' => 'co_instructor', 'sort_order' => 1]);

        foreach (['HTML', 'CSS', 'Python', 'Pandas'] as $i => $skill) {
            $skills[$skill] = $add('skills', ['name' => $skill, 'slug' => strtolower($skill)]);
        }
        $add('course_skills', ['course_id' => $free, 'skill_id' => $skills['HTML'], 'sort_order' => 1]);
        $add('course_skills', ['course_id' => $free, 'skill_id' => $skills['CSS'], 'sort_order' => 2]);
        $add('course_skills', ['course_id' => $paid, 'skill_id' => $skills['Python'], 'sort_order' => 1]);
        $add('course_skills', ['course_id' => $paid, 'skill_id' => $skills['Pandas'], 'sort_order' => 2]);

        $session = $add('course_sessions', ['course_id' => $paid, 'name' => 'January cohort', 'starts_at' => now()->addDays(14), 'ends_at' => now()->addDays(60), 'max_learners' => 100]);
        DB::table('enrollments')->where('user_id', $people['student'])->where('course_id', $free)->update(['enrollment_mode' => 'audit']);
        DB::table('enrollments')->where('user_id', $people['student'])->where('course_id', $paid)->update(['enrollment_mode' => 'verified', 'course_session_id' => $session]);

        $add('course_saves', ['user_id' => $people['student'], 'course_id' => $paid]);
        $add('lesson_notes', ['user_id' => $people['student'], 'lesson_id' => $lessons[0], 'body' => 'Remember: h1 once per page.', 'video_position_seconds' => 42]);
        $add('financial_aid_applications', [
            'user_id' => $people['student'], 'course_id' => $paid,
            'reason' => 'I cannot afford the full fee right now.', 'goals' => 'Get a junior data analyst job.',
        ]);

        $team = $add('teams', ['name' => 'Demo Co Learners', 'slug' => 'demo-co-learners', 'owner_id' => $people['admin'], 'organization_id' => $org, 'seat_limit' => 10]);
        $add('team_members', ['team_id' => $team, 'user_id' => $people['admin'], 'role' => 'owner', 'joined_at' => now()]);
        $add('team_members', ['team_id' => $team, 'user_id' => $people['student'], 'role' => 'member', 'joined_at' => now()]);
        $add('team_courses', ['team_id' => $team, 'course_id' => $free, 'assigned_by' => $people['admin'], 'due_at' => now()->addDays(30)]);
    }
}
