<?php

namespace Tests\Feature\Security;

class DraftCourseAccessTest extends SecurityTestCase
{
    public function test_anonymous_and_other_users_cannot_read_a_draft_course(): void
    {
        $owner = $this->makeUser('instructor');
        $other = $this->makeUser('instructor');
        $id = $this->makeCourse($owner, 'draft');

        $this->getJson("/api/courses/$id")->assertStatus(404);
        $this->getJson("/api/courses/$id/curriculum")->assertStatus(404);
        $this->getJson("/api/courses/$id/reviews")->assertStatus(404);
        $this->getJson("/api/courses/$id", $this->bearer($other))->assertStatus(404);
        $this->getJson("/api/courses/$id", $this->bearer($this->makeUser('student')))->assertStatus(404);
    }

    public function test_owner_and_admin_can_read_the_draft(): void
    {
        $owner = $this->makeUser('instructor');
        $id = $this->makeCourse($owner, 'draft');
        $this->getJson("/api/courses/$id", $this->bearer($owner))->assertOk();
        $this->getJson("/api/courses/$id", $this->bearer($this->makeUser('admin'), ['*'], 'admin-mfa'))->assertOk();
    }

    public function test_free_preview_lesson_of_a_draft_is_not_public(): void
    {
        $owner = $this->makeUser('instructor');
        $lesson = $this->makeLesson($this->makeCourse($owner, 'draft'), true, '<p>secret</p>');
        $this->getJson("/api/lessons/$lesson")->assertStatus(401);
        $this->getJson("/api/lessons/$lesson/content", $this->bearer($this->makeUser('student')))->assertStatus(403);
    }

    public function test_public_course_does_not_leak_instructor_or_reviewer_personal_data(): void
    {
        $owner = $this->makeUser('instructor');
        $id = $this->makeCourse($owner);
        $json = $this->getJson("/api/courses/$id")->assertOk()->getContent();
        $this->assertStringNotContainsString($owner->email, $json);
        $this->assertStringNotContainsString('date_of_birth', $json);
    }

    public function test_per_page_is_clamped(): void
    {
        $this->getJson('/api/courses?per_page=999999')->assertOk()->assertJsonPath('data.per_page', 50);
        $this->getJson('/api/courses?per_page=-5')->assertOk();
        $this->getJson('/api/courses?per_page=abc')->assertOk();
    }
}
