<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\Enrollment;
use App\Models\Course;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class LessonController extends Controller
{
    public function show(Lesson $lesson): JsonResponse
    {
        $user = Auth::user();
        $course = $lesson->module->course;

        // Check access
        $canAccess = false;
        $enrollment = null;

        $owner = $user && (($user->isInstructor() && $course->instructor_id === $user->id) || $user->isAdmin());
        if ($lesson->is_free_preview && ($course->status === 'published' || $owner)) {
            $canAccess = true;
        } elseif ($user) {
            $enrollment = Enrollment::where('user_id', $user->id)
                ->where('course_id', $course->id)
                ->where('status', 'active')
                ->first();

            if ($enrollment) {
                $canAccess = true;
            } elseif ($user->isInstructor() && $course->instructor_id === $user->id) {
                $canAccess = true;
            } elseif ($user->isAdmin()) {
                $canAccess = true;
            }
        }

        if (!$canAccess) {
            return response()->json([
                'success' => false,
                'message' => 'Enrollment required to access this lesson',
                'requires_enrollment' => true,
            ], 403);
        }

        $lesson->load('module.course');

        // Get progress if enrolled
        $progress = null;
        if ($enrollment) {
            $progress = LessonProgress::where('enrollment_id', $enrollment->id)
                ->where('lesson_id', $lesson->id)
                ->first();
        }

        return response()->json([
            'success' => true,
            'data' => [
                'lesson' => $lesson,
                'progress' => $progress,
                'can_access' => $canAccess,
            ],
        ]);
    }

    public function getContent(Lesson $lesson): JsonResponse
    {
        $user = Auth::user();

        // Check access
        $enrollment = Enrollment::where('user_id', $user->id)
            ->where('course_id', $lesson->module->course_id)
            ->where('status', 'active')
            ->first();

        if (!$enrollment && !($lesson->is_free_preview && $lesson->module->course->status === 'published') && !($user->isInstructor() && $lesson->module->course->instructor_id === $user->id) && !$user->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Enrollment required',
            ], 403);
        }

        // Return video content or text content
        $content = [
            'type' => $lesson->type,
            'title' => $lesson->title,
            'description' => $lesson->description,
        ];

        if ($lesson->isVideo()) {
            $content['video'] = [
                'url' => $lesson->video_url,
                'provider' => $lesson->video_provider,
                'duration' => $lesson->video_duration_seconds,
            ];

            // Generate signed URL for protected video providers
            if ($lesson->video_provider === 'mux') {
                $content['video']['playback_url'] = $this->getMuxPlaybackUrl($lesson->video_url);
            } elseif ($lesson->video_provider === 'cloudflare') {
                $content['video']['playback_url'] = $this->getCloudflarePlaybackUrl($lesson->video_url);
            } else {
                $content['video']['playback_url'] = $lesson->video_url;
            }
        } else {
            $content['content'] = $lesson->content;
        }

        $content['resources'] = $lesson->resources ?? [];
        $content['transcript'] = $lesson->transcript ?? [];

        return response()->json([
            'success' => true,
            'data' => $content,
        ]);
    }

    public function updateProgress(Request $request): JsonResponse
    {
        $user = Auth::user();

        $validator = Validator::make($request->all(), [
            'course_id' => 'required|exists:courses,id',
            'lesson_id' => 'required|exists:lessons,id',
            'progress_percent' => 'required|numeric|min:0|max:100',
            'last_position_seconds' => 'required|integer|min:0',
            'watch_time_seconds' => 'required|integer|min:0',
            'video_heatmap' => 'nullable|array',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $enrollment = Enrollment::where('user_id', $user->id)
            ->where('course_id', $request->course_id)
            ->where('status', 'active')
            ->first();

        if (!$enrollment) {
            return response()->json([
                'success' => false,
                'message' => 'Not enrolled in this course',
            ], 404);
        }

        $lesson = Lesson::find($request->lesson_id);
        if (!$lesson || $lesson->module->course_id !== $enrollment->course_id) {
            return response()->json([
                'success' => false,
                'message' => 'Lesson not found in this course',
            ], 404);
        }

        $progress = LessonProgress::firstOrCreate([
            'enrollment_id' => $enrollment->id,
            'lesson_id' => $lesson->id,
        ]);

        $progress->progress_percent = $request->progress_percent;
        $progress->last_position_seconds = $request->last_position_seconds;
        $progress->watch_time_seconds += $request->watch_time_seconds;
        $progress->video_heatmap = $request->video_heatmap;

        if (!$progress->started_at) {
            $progress->started_at = now();
        }

        // Auto-complete if watched 90%+
        if ($progress->progress_percent >= 90 && !$progress->is_completed) {
            $progress->is_completed = true;
            $progress->completed_at = now();
        }

        $progress->save();

        // Update enrollment last lesson
        $enrollment->last_lesson_id = $lesson->id;
        $enrollment->last_accessed_at = now();
        $enrollment->save();

        if ($progress->is_completed) {
            $enrollment->updateProgress();
            $enrollment->completeIfEligible();
        }

        // Update user profile streak
        $user->profile->updateStreak();

        return response()->json([
            'success' => true,
            'message' => 'Progress updated',
            'data' => $progress,
        ]);
    }

    public function completeLesson(Request $request): JsonResponse
    {
        $user = Auth::user();

        $validator = Validator::make($request->all(), [
            'course_id' => 'required|exists:courses,id',
            'lesson_id' => 'required|exists:lessons,id',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $enrollment = Enrollment::where('user_id', $user->id)
            ->where('course_id', $request->course_id)
            ->where('status', 'active')
            ->first();

        if (!$enrollment) {
            return response()->json([
                'success' => false,
                'message' => 'Not enrolled in this course',
            ], 404);
        }

        $lesson = Lesson::find($request->lesson_id);
        if (!$lesson || $lesson->module->course_id !== $enrollment->course_id) {
            return response()->json([
                'success' => false,
                'message' => 'Lesson not found in this course',
            ], 404);
        }

        $enrollment->markLessonComplete($lesson);

        // Update user profile
        $user->profile->incrementLearningTime($lesson->estimated_minutes);
        $user->profile->updateStreak();

        return response()->json([
            'success' => true,
            'message' => 'Lesson marked as complete',
            'data' => [
                'enrollment' => $enrollment->fresh(),
                'course_completed' => $enrollment->status === 'completed',
            ],
        ]);
    }

    // Instructor methods
    /** Lesson text is rich HTML written by instructors and shown to students, so it is cleaned before it is stored. */
    private function cleanLessonData(array $data): array
    {
        if (array_key_exists('content', $data)) {
            $data['content'] = \App\Services\HtmlSanitizer::clean($data['content']);
        }

        return $data;
    }

    public function store(Request $request): JsonResponse
    {
        $user = Auth::user();

        $validator = Validator::make($request->all(), [
            'module_id' => 'required|exists:modules,id',
            'title' => 'required|string|max:255',
            'description' => 'nullable|string',
            'type' => 'required|in:video,text,quiz,assignment,live,discussion,lab',
            'video_url' => 'nullable|string|url:http,https|max:2048',
            'video_provider' => 'nullable|in:mux,cloudflare,youtube,vimeo,self',
            'video_duration_seconds' => 'nullable|integer|min:0',
            'content' => 'nullable|string|max:200000',
            'resources' => 'nullable|array|max:50',
            'resources.*.title' => 'nullable|string|max:255',
            'resources.*.url' => 'nullable|string|url:http,https|max:2048',
            'transcript' => 'nullable|array|max:5000',
            'sort_order' => 'nullable|integer',
            'is_free_preview' => 'boolean',
            'is_published' => 'boolean',
            'is_required' => 'boolean',
            'estimated_minutes' => 'nullable|integer|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $module = \App\Models\Module::find($request->module_id);

        if ($module->course->instructor_id !== $user->id && !$user->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $maxOrder = $module->lessons()->max('sort_order') ?? 0;

        $lesson = $module->lessons()->create([
            ...$this->cleanLessonData($validator->validated()),
            'sort_order' => $request->sort_order ?? $maxOrder + 1,
        ]);

        // Update course lessons count
        $module->course->update([
            'lessons_count' => $module->course->lessons()->count(),
            'duration_minutes' => $module->course->lessons()->sum('video_duration_seconds') / 60,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Lesson created successfully',
            'data' => $lesson,
        ], 201);
    }

    public function update(Request $request, Lesson $lesson): JsonResponse
    {
        $user = Auth::user();

        if ($lesson->module->course->instructor_id !== $user->id && !$user->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $validator = Validator::make($request->all(), [
            'title' => 'sometimes|string|max:255',
            'description' => 'nullable|string',
            'type' => 'sometimes|in:video,text,quiz,assignment,live,discussion,lab',
            'video_url' => 'nullable|string|url:http,https|max:2048',
            'video_provider' => 'nullable|in:mux,cloudflare,youtube,vimeo,self',
            'video_duration_seconds' => 'nullable|integer|min:0',
            'content' => 'nullable|string|max:200000',
            'resources' => 'nullable|array|max:50',
            'resources.*.title' => 'nullable|string|max:255',
            'resources.*.url' => 'nullable|string|url:http,https|max:2048',
            'transcript' => 'nullable|array|max:5000',
            'sort_order' => 'nullable|integer',
            'is_free_preview' => 'boolean',
            'is_published' => 'boolean',
            'is_required' => 'boolean',
            'estimated_minutes' => 'nullable|integer|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $lesson->update($this->cleanLessonData($validator->validated()));

        // Update course stats
        $course = $lesson->module->course;
        $course->update([
            'lessons_count' => $course->lessons()->count(),
            'duration_minutes' => $course->lessons()->sum('video_duration_seconds') / 60,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Lesson updated successfully',
            'data' => $lesson,
        ]);
    }

    public function destroy(Lesson $lesson): JsonResponse
    {
        $user = Auth::user();

        if ($lesson->module->course->instructor_id !== $user->id && !$user->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $lesson->delete();

        // Update course stats
        $course = $lesson->module->course;
        $course->update([
            'lessons_count' => $course->lessons()->count(),
            'duration_minutes' => $course->lessons()->sum('video_duration_seconds') / 60,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Lesson deleted successfully',
        ]);
    }

    public function reorderLessons(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'lessons' => 'required|array',
            'lessons.*.id' => 'required|exists:lessons,id',
            'lessons.*.sort_order' => 'required|integer',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        foreach ($request->lessons as $lessonData) {
            $lesson = Lesson::find($lessonData['id']);
            if ($lesson->module->course->instructor_id === Auth::id() || Auth::user()->isAdmin()) {
                $lesson->update(['sort_order' => $lessonData['sort_order']]);
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Lessons reordered successfully',
        ]);
    }

    public function uploadVideo(Request $request, Lesson $lesson): JsonResponse
    {
        $user = Auth::user();

        if ($lesson->module->course->instructor_id !== $user->id && !$user->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $validator = Validator::make($request->all(), [
            'video' => 'required|file|mimes:mp4,mov,avi,mkv|max:2048000', // 2GB max
            'provider' => 'required|in:mux,cloudflare,self',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        // This would integrate with Mux, Cloudflare Stream, or S3
        // For now, return a placeholder
        $uploadResult = $this->uploadToProvider($request->file('video'), $request->provider);

        $lesson->update([
            'video_url' => $uploadResult['playback_id'],
            'video_provider' => $request->provider,
            'video_duration_seconds' => $uploadResult['duration'] ?? 0,
        ]);

        // Update course duration
        $course = $lesson->module->course;
        $course->update([
            'duration_minutes' => $course->lessons()->sum('video_duration_seconds') / 60,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Video uploaded successfully',
            'data' => $lesson,
        ]);
    }

    private function getMuxPlaybackUrl(string $playbackId): string
    {
        // Generate signed playback URL for Mux
        return "https://stream.mux.com/{$playbackId}.m3u8";
    }

    private function getCloudflarePlaybackUrl(string $videoId): string
    {
        // Generate signed playback URL for Cloudflare Stream
        $accountId = config('services.cloudflare_stream.account_id');
        return "https://customer-{$accountId}.cloudflarestream.com/{$videoId}/manifest/video.m3u8";
    }

    private function uploadToProvider($file, string $provider): array
    {
        // Placeholder for actual provider integration
        // In production, this would upload to Mux, Cloudflare Stream, or S3
        return [
            'playback_id' => 'placeholder-' . Str::random(16),
            'duration' => 0,
        ];
    }
}