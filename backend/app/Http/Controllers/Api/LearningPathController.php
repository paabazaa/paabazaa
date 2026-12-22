<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\LearningPath;
use App\Models\LearningPathEnrollment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class LearningPathController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = LearningPath::published()
            ->withCount(['courses' => fn ($query) => $query->where('courses.status', 'published'), 'enrollments'])
            ->with(['courses' => fn ($query) => $query->where('courses.status', 'published')->select('courses.id', 'title', 'slug', 'thumbnail', 'level', 'status')]);

        if ($request->filled('q')) {
            $term = trim((string) $request->input('q'));
            $query->where(function ($builder) use ($term) {
                $builder->where('title', 'like', "%{$term}%")
                    ->orWhere('short_description', 'like', "%{$term}%");
            });
        }

        $perPage = min(max((int) $request->input('per_page', 12), 1), 50);

        return response()->json(['success' => true, 'data' => $query->latest('published_at')->paginate($perPage)]);
    }

    public function featured(): JsonResponse
    {
        $paths = LearningPath::featured()
            ->withCount(['courses' => fn ($query) => $query->where('courses.status', 'published'), 'enrollments'])
            ->with(['courses' => fn ($query) => $query->where('courses.status', 'published')->select('courses.id', 'title', 'slug', 'thumbnail', 'level', 'status')])
            ->latest('published_at')
            ->limit(8)
            ->get();

        return response()->json(['success' => true, 'data' => $paths]);
    }

    public function show(LearningPath $learningPath): JsonResponse
    {
        $user = Auth::guard('sanctum')->user() ?? Auth::user();
        if ($learningPath->status !== 'published' && !$user?->isAdmin()) {
            return response()->json(['success' => false, 'message' => 'Learning path not found'], 404);
        }

        $courseQuery = $learningPath->courses();
        if ($learningPath->status === 'published' && !Auth::user()?->isAdmin()) {
            $courseQuery->where('courses.status', 'published');
        }
        $learningPath->setRelation('courses', $courseQuery->get([
            'courses.id', 'title', 'slug', 'thumbnail', 'level', 'status', 'price', 'currency', 'short_description',
        ]));
        $learningPath->setAttribute('courses_count', $learningPath->courses->count());
        $learningPath->loadCount('enrollments');

        return response()->json(['success' => true, 'data' => $learningPath]);
    }

    public function curriculum(LearningPath $learningPath): JsonResponse
    {
        $user = Auth::guard('sanctum')->user() ?? Auth::user();
        if ($learningPath->status !== 'published' && !$user?->isAdmin()) {
            return response()->json(['success' => false, 'message' => 'Learning path not found'], 404);
        }

        $courses = $learningPath->courses()
            ->where('courses.status', 'published')
            ->with(['modules.lessons' => function ($query) {
                $query->where('is_published', true)->orderBy('sort_order');
            }])
            ->get();

        foreach ($courses as $course) {
            $isOwnerOrAdmin = $user && ($user->isAdmin()
                || ($user->isInstructor() && (int) $course->instructor_id === (int) $user->id));
            $enrollment = $user ? Enrollment::where('user_id', $user->id)
                ->where('course_id', $course->id)
                ->whereIn('status', ['active', 'completed'])
                ->first() : null;
            $isEnrolled = $enrollment !== null && $enrollment->hasAccess();
            if ($isOwnerOrAdmin || $isEnrolled) {
                continue;
            }

            foreach ($course->modules as $module) {
                foreach ($module->lessons as $lesson) {
                    if (!$lesson->is_free_preview) {
                        $lesson->makeHidden([
                            'content',
                            'video_url',
                            'video_provider',
                            'video_duration_seconds',
                            'resources',
                            'transcript',
                        ]);
                    }
                }
            }
        }

        return response()->json(['success' => true, 'data' => $courses]);
    }

    public function enroll(Request $request, LearningPath $learningPath): JsonResponse
    {
        $user = $request->user();

        if ($learningPath->status !== 'published') {
            return response()->json(['success' => false, 'message' => 'Learning path is not available'], 404);
        }

        $courses = $learningPath->courses()->where('courses.status', 'published')->get();
        if ($courses->isEmpty()) {
            return response()->json(['success' => false, 'message' => 'This learning path has no published courses'], 422);
        }

        $priceTotal = (float) $courses->sum(fn ($course) => $course->effective_price);
        if ($priceTotal > 0) {
            return response()->json([
                'success' => false,
                'message' => 'This learning path requires a verified purchase before enrollment.',
                'requires_payment' => true,
            ], 402);
        }

        $enrollment = DB::transaction(function () use ($user, $learningPath, $courses) {
            $pathEnrollment = LearningPathEnrollment::firstOrCreate(
                ['user_id' => $user->id, 'learning_path_id' => $learningPath->id],
                ['status' => 'active', 'enrolled_at' => now(), 'started_at' => now()]
            );

            if ($pathEnrollment->status === 'dropped') {
                $pathEnrollment->update(['status' => 'active', 'enrolled_at' => now(), 'started_at' => now()]);
            }

            foreach ($courses as $course) {
                $courseEnrollment = Enrollment::firstOrNew([
                    'user_id' => $user->id,
                    'course_id' => $course->id,
                ]);

                if (!$courseEnrollment->exists
                    || in_array($courseEnrollment->status, ['refunded', 'expired', 'dropped'], true)) {
                    $courseEnrollment->fill([
                        'status' => 'active',
                        'enrollment_type' => 'free',
                        'price_paid' => 0,
                        'currency' => $course->currency ?? 'USD',
                        'expires_at' => null,
                        'enrolled_at' => now(),
                        'started_at' => now(),
                    ]);
                    $courseEnrollment->save();
                }
            }

            return $pathEnrollment->fresh('learningPath.courses');
        });

        return response()->json([
            'success' => true,
            'message' => 'Successfully enrolled in the free learning path.',
            'data' => $enrollment,
        ], 201);
    }

    public function enrollment(Request $request, LearningPath $learningPath): JsonResponse
    {
        $enrollment = LearningPathEnrollment::with('learningPath.courses')
            ->where('user_id', $request->user()->id)
            ->where('learning_path_id', $learningPath->id)
            ->first();

        if (!$enrollment) {
            return response()->json(['success' => false, 'message' => 'Enrollment not found'], 404);
        }

        return response()->json(['success' => true, 'data' => $enrollment]);
    }

    public function adminIndex(Request $request): JsonResponse
    {
        $query = LearningPath::withCount(['courses', 'enrollments'])->latest();
        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $perPage = min(max((int) $request->input('per_page', 20), 1), 100);
        return response()->json(['success' => true, 'data' => $query->paginate($perPage)]);
    }

    public function store(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'title' => 'required|string|max:255',
            'slug' => 'nullable|string|max:255|unique:learning_paths,slug',
            'description' => 'required|string|max:20000',
            'short_description' => 'nullable|string|max:500',
            'thumbnail' => 'nullable|string|max:2048',
            'learning_outcomes' => 'nullable|array|max:30',
            'learning_outcomes.*' => 'string|max:500',
            'prerequisites' => 'nullable|array|max:30',
            'prerequisites.*' => 'string|max:500',
            'difficulty' => 'nullable|in:beginner,intermediate,advanced',
            'estimated_hours' => 'nullable|integer|min:0|max:10000',
            'has_certificate' => 'sometimes|boolean',
            'certificate_template' => 'nullable|string|max:255',
            'status' => 'sometimes|in:draft,published,archived',
            'is_featured' => 'sometimes|boolean',
            'course_ids' => 'nullable|array|max:100',
            'course_ids.*' => 'integer|distinct|exists:courses,id',
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation failed', 'errors' => $validator->errors()], 422);
        }

        $data = $validator->validated();
        $courseIds = $data['course_ids'] ?? [];
        unset($data['course_ids']);
        $baseSlug = Str::slug($data['slug'] ?? $data['title']);
        $slug = $baseSlug;
        $suffix = 2;
        while (LearningPath::where('slug', $slug)->exists()) {
            $slug = $baseSlug . '-' . $suffix++;
        }
        $data['slug'] = $slug;
        $data['status'] = $data['status'] ?? 'draft';
        $data['published_at'] = $data['status'] === 'published' ? now() : null;

        $path = DB::transaction(function () use ($data, $courseIds) {
            $path = LearningPath::create($data);
            $this->syncCourses($path, $courseIds);
            return $path->fresh('courses');
        });

        return response()->json(['success' => true, 'message' => 'Learning path created', 'data' => $path], 201);
    }

    public function update(Request $request, LearningPath $learningPath): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'title' => 'sometimes|required|string|max:255',
            'slug' => 'sometimes|required|string|max:255|unique:learning_paths,slug,' . $learningPath->id,
            'description' => 'sometimes|required|string|max:20000',
            'short_description' => 'nullable|string|max:500',
            'thumbnail' => 'nullable|string|max:2048',
            'learning_outcomes' => 'nullable|array|max:30',
            'learning_outcomes.*' => 'string|max:500',
            'prerequisites' => 'nullable|array|max:30',
            'prerequisites.*' => 'string|max:500',
            'difficulty' => 'sometimes|in:beginner,intermediate,advanced',
            'estimated_hours' => 'sometimes|integer|min:0|max:10000',
            'has_certificate' => 'sometimes|boolean',
            'certificate_template' => 'nullable|string|max:255',
            'status' => 'sometimes|in:draft,published,archived',
            'is_featured' => 'sometimes|boolean',
            'course_ids' => 'sometimes|array|max:100',
            'course_ids.*' => 'integer|distinct|exists:courses,id',
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation failed', 'errors' => $validator->errors()], 422);
        }

        $data = $validator->validated();
        $courseIds = $data['course_ids'] ?? null;
        unset($data['course_ids']);

        if (($data['status'] ?? null) === 'published' && !$learningPath->published_at) {
            $data['published_at'] = now();
        }
        if (($data['status'] ?? null) !== null && $data['status'] !== 'published') {
            $data['is_featured'] = false;
        }

        DB::transaction(function () use ($learningPath, $data, $courseIds) {
            $learningPath->update($data);
            if ($courseIds !== null) {
                $this->syncCourses($learningPath, $courseIds);
            }
        });

        return response()->json(['success' => true, 'message' => 'Learning path updated', 'data' => $learningPath->fresh('courses')]);
    }

    public function destroy(LearningPath $learningPath): JsonResponse
    {
        $learningPath->delete();
        return response()->json(['success' => true, 'message' => 'Learning path archived']);
    }

    private function syncCourses(LearningPath $learningPath, array $courseIds): void
    {
        $sync = [];
        foreach (array_values($courseIds) as $index => $courseId) {
            $sync[$courseId] = [
                'sort_order' => $index,
                'is_required' => true,
                'prerequisites' => null,
            ];
        }

        $learningPath->courses()->sync($sync);
        $learningPath->update(['courses_count' => count($courseIds)]);
    }
}
