<?php

namespace Tests\Feature\Security;

use Illuminate\Support\Facades\DB;

class StoredXssTest extends SecurityTestCase
{
    public function test_instructor_script_is_stripped_on_save_and_on_read(): void
    {
        $inst = $this->makeUser('instructor');
        $course = $this->makeCourse($inst);
        $module = DB::table('modules')->insertGetId(['course_id' => $course, 'title' => 'M', 'created_at' => now(), 'updated_at' => now()]);
        $res = $this->postJson("/api/instructor/modules/$module/lessons", [
            'title' => 'x', 'type' => 'text',
            'content' => '<p>ok</p><script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">l</a>',
        ], $this->bearer($inst));
        $res->assertStatus(201);
        $stored = (string) DB::table('lessons')->where('module_id', $module)->value('content');
        $this->assertStringContainsString('<p>ok</p>', $stored);
        $this->assertStringNotContainsStringIgnoringCase('<script', $stored);
        $this->assertStringNotContainsStringIgnoringCase('onerror', $stored);
        $this->assertStringNotContainsStringIgnoringCase('javascript:', $stored);
    }

    public function test_legacy_unsafe_rows_are_cleaned_when_read(): void
    {
        $inst = $this->makeUser('instructor');
        $lesson = $this->makeLesson($this->makeCourse($inst), true, '<p>hi</p><script>alert(1)</script>');
        $out = $this->getJson("/api/lessons/$lesson/content", $this->bearer($this->makeUser()))->getContent();
        $this->assertStringNotContainsStringIgnoringCase('<script', $out);
    }

    public function test_javascript_resource_urls_are_refused(): void
    {
        $inst = $this->makeUser('instructor');
        $course = $this->makeCourse($inst);
        $module = DB::table('modules')->insertGetId(['course_id' => $course, 'title' => 'M', 'created_at' => now(), 'updated_at' => now()]);
        $this->postJson("/api/instructor/modules/$module/lessons", [
            'title' => 'x', 'type' => 'video', 'video_url' => 'javascript:alert(1)',
        ], $this->bearer($inst))->assertStatus(422);
        $this->postJson("/api/instructor/modules/$module/lessons", [
            'title' => 'x', 'type' => 'text', 'resources' => [['title' => 'r', 'url' => 'javascript:alert(1)']],
        ], $this->bearer($inst))->assertStatus(422);
    }
}
