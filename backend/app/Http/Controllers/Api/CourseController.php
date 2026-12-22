<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\Category;
use App\Models\Enrollment;
use App\Models\Review;
use App\Models\Module;
use App\Models\Lesson;
use App\Models\LearningPath;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class CourseController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Course::published()
            ->with(['instructor', 'category'])
            ->withCount(['enrollments', 'reviews'])
            ->withAvg('reviews', 'rating');

        // Filters
        if ($request->has('category')) {
            $query->where('category_id', $request->category);
        }
        if ($request->has('level')) {
            $query->where('level', $request->level);
        }
        if ($request->has('price_type')) {
            $query->where('price_type', $request->price_type);
        }
        if ($request->has('search')) {
            $query->where(function ($q) use ($request) {
                $q->where('title', 'like', "%{$request->search}%")
                  ->orWhere('short_description', 'like', "%{$request->search}%")
                  ->orWhere('description', 'like', "%{$request->search}%");
            });
        }
        if ($request->has('instructor')) {
            $query->where('instructor_id', $request->instructor);
        }

        // Sorting
        $sort = $request->get('sort', 'latest');
        switch ($sort) {
            case 'popular':
                $query->orderBy('enrollments_count', 'desc');
                break;
            case 'rating':
                $query->orderBy('reviews_avg_rating', 'desc');
                break;
            case 'price_low':
                $query->orderBy('price', 'asc');
                break;
            case 'price_high':
                $query->orderBy('price', 'desc');
                break;
            case 'duration':
                $query->orderBy('duration_minutes', 'asc');
                break;
            default:
                $query->latest('published_at');
        }

        $perPage = min($request->get('per_page', 12), 50);
        $courses = $query->paginate($perPage);
        $courses->getCollection()->each(fn ($course) => $this->hidePublicInstructorEmail($course));

        return response()->json([
            'success' => true,
            'data' => $courses,
        ]);
    }

    public function featured(): JsonResponse
    {
        $courses = Course::published()
            ->featured()
            ->with(['instructor', 'category'])
            ->withCount(['enrollments', 'reviews'])
            ->withAvg('reviews', 'rating')
            ->take(8)
            ->get();
        $courses->each(fn ($course) => $this->hidePublicInstructorEmail($course));

        return response()->json([
            'success' => true,
            'data' => $courses,
        ]);
    }

    public function search(Request $request): JsonResponse
    {
        $query = $request->get('q', '');
        $limit = min($request->get('limit', 10), 50);

        $courses = Course::published()
            ->where(function ($q) use ($query) {
                $q->where('title', 'like', "%{$query}%")
                  ->orWhere('short_description', 'like', "%{$query}%")
                  ->orWhere('skills_gained', 'like', "%{$query}%");
            })
            ->with(['instructor', 'category'])
            ->withCount(['enrollments', 'reviews'])
            ->withAvg('reviews', 'rating')
            ->limit($limit)
            ->get();
        $courses->each(fn ($course) => $this->hidePublicInstructorEmail($course));

        return response()->json([
            'success' => true,
            'data' => $courses,
        ]);
    }

    public function show(Course $course): JsonResponse
    {
        $user = Auth::guard('sanctum')->user() ?? Auth::user();
        $isOwnerOrAdmin = $user && ($user->isAdmin() || ($user->isInstructor() && (int) $course->instructor_id === (int) $user->id));

        if ($course->status !== 'published' && !$isOwnerOrAdmin) {
            return response()->json([
                'success' => false,
                'message' => 'Course not found',
            ], 404);
        }

        $enrollment = $user
            ? Enrollment::where('user_id', $user->id)
                ->where('course_id', $course->id)
                ->whereIn('status', ['active', 'completed'])
                ->first()
            : null;
        $isEnrolled = $enrollment !== null && $enrollment->hasAccess();
        if (!$isEnrolled) {
            $enrollment = null;
        }
        $canAccess = $isOwnerOrAdmin || $isEnrolled;

        $course->load([
            'instructor:id,name',
            'instructor.profile:id,user_id,avatar,headline,bio,website,linkedin,twitter,github',
            'category',
            'modules.lessons' => function ($query) use ($isOwnerOrAdmin) {
                if (!$isOwnerOrAdmin) {
                    $query->where('is_published', true);
                }
            },
            'learningPaths',
        ]);

        if ($canAccess) {
            $course->load('assessments');
        } else {
            $course->unsetRelation('assessments');
        }

        $this->hidePublicInstructorEmail($course);
        $this->sanitizeLessonContent($course->modules, $canAccess);
        $course->loadCount(['enrollments', 'reviews']);
        $course->loadAvg('reviews', 'rating');

        return response()->json([
            'success' => true,
            'data' => [
                'course' => $course,
                'is_enrolled' => $isEnrolled,
                'enrollment' => $enrollment,
                'can_access' => $canAccess,
            ],
        ]);
    }

    public function curriculum(Course $course): JsonResponse
    {
        $user = Auth::guard('sanctum')->user() ?? Auth::user();
        $isOwnerOrAdmin = $user && ($user->isAdmin() || ($user->isInstructor() && (int) $course->instructor_id === (int) $user->id));

        if ($course->status !== 'published' && !$isOwnerOrAdmin) {
            return response()->json([
                'success' => false,
                'message' => 'Course not found',
            ], 404);
        }

        $enrollment = $user ? Enrollment::where('user_id', $user->id)
            ->where('course_id', $course->id)
            ->whereIn('status', ['active', 'completed'])
            ->first() : null;
        $enrolled = $enrollment !== null && $enrollment->hasAccess();
        $canAccess = $isOwnerOrAdmin || $enrolled;

        $modules = $course->modules()
            ->with(['lessons' => function ($query) use ($isOwnerOrAdmin) {
                if (!$isOwnerOrAdmin) {
                    $query->where('is_published', true);
                }
            }])
            ->orderBy('sort_order')
            ->get();

        $this->sanitizeLessonContent($modules, $canAccess);

        return response()->json([
            'success' => true,
            'data' => $modules,
        ]);
    }

    private function sanitizeLessonContent($modules, bool $canAccess): void
    {
        foreach ($modules as $module) {
            foreach ($module->lessons as $lesson) {
                if (!$canAccess && !$lesson->is_free_preview) {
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

    public function reviews(Course $course, Request $request): JsonResponse
    {
        $query = $course->reviews()->with(['user:id,name', 'user.profile:id,user_id,avatar,headline'])->latest();

        $perPage = min($request->get('per_page', 10), 50);
        $reviews = $query->paginate($perPage);
        $reviews->getCollection()->each(function ($review) {
            $review->user?->makeHidden(['email', 'remember_token', 'admin_mfa_secret']);
        });

        return response()->json([
            'success' => true,
            'data' => $reviews,
        ]);
    }

    public function createReview(Request $request, Course $course): JsonResponse
    {
        $user = Auth::user();

        // Check if user is enrolled and completed
        $enrollment = Enrollment::where('user_id', $user->id)
            ->where('course_id', $course->id)
            ->where('status', 'completed')
            ->first();

        if (!$enrollment) {
            return response()->json([
                'success' => false,
                'message' => 'You must complete the course to leave a review',
            ], 403);
        }

        // Check if already reviewed
        $existing = Review::where('user_id', $user->id)
            ->where('course_id', $course->id)
            ->first();

        if ($existing) {
            return response()->json([
                'success' => false,
                'message' => 'You have already reviewed this course',
            ], 422);
        }

        $validator = Validator::make($request->all(), [
            'rating' => 'required|integer|min:1|max:5',
            'title' => 'nullable|string|max:255',
            'content' => 'nullable|string',
            'pros' => 'nullable|array',
            'cons' => 'nullable|array',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $review = Review::create([
            'course_id' => $course->id,
            'user_id' => $user->id,
            'enrollment_id' => $enrollment->id,
            'rating' => $request->rating,
            'title' => $request->title,
            'content' => $request->content,
            'pros' => $request->pros,
            'cons' => $request->cons,
            'is_verified' => true,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Review submitted successfully',
            'data' => $review->load('user.profile'),
        ], 201);
    }

    public function updateReview(Request $request, Review $review): JsonResponse
    {
        if ($review->user_id !== Auth::id()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $validator = Validator::make($request->all(), [
            'rating' => 'sometimes|integer|min:1|max:5',
            'title' => 'nullable|string|max:255',
            'content' => 'nullable|string',
            'pros' => 'nullable|array',
            'cons' => 'nullable|array',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $review->update($request->only(['rating', 'title', 'content', 'pros', 'cons']));

        return response()->json([
            'success' => true,
            'message' => 'Review updated successfully',
            'data' => $review->load('user.profile'),
        ]);
    }

    public function deleteReview(Review $review): JsonResponse
    {
        if ($review->user_id !== Auth::id() && !Auth::user()->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $review->delete();

        return response()->json([
            'success' => true,
            'message' => 'Review deleted successfully',
        ]);
    }

    // Instructor methods
    public function instructorIndex(Request $request): JsonResponse
    {
        $query = Course::where('instructor_id', Auth::id())
            ->with(['category', 'modules.lessons'])
            ->withCount(['enrollments', 'reviews'])
            ->withAvg('reviews', 'rating');

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        $perPage = min($request->get('per_page', 12), 50);
        $courses = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'data' => $courses,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'title' => 'required|string|max:255',
            'short_description' => 'required|string|max:500',
            'description' => 'required|string',
            'category_id' => 'required|exists:categories,id',
            'level' => 'required|in:beginner,intermediate,advanced',
            'price_type' => 'required|in:free,paid,subscription',
            'price' => 'required_if:price_type,paid|nullable|numeric|min:0',
            'learning_objectives' => 'nullable|array',
            'prerequisites' => 'nullable|array',
            'skills_gained' => 'nullable|array',
            'target_audience' => 'nullable|array',
            'has_certificate' => 'boolean',
            'passing_score' => 'integer|min:0|max:100',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $course = Course::create([
            ...$validator->validated(),
            'instructor_id' => Auth::id(),
            'slug' => Str::slug($request->title) . '-' . Str::random(6),
            'status' => 'draft',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Course created successfully',
            'data' => $course,
        ], 201);
    }

    public function instructorShow(Course $course): JsonResponse
    {
        if ($course->instructor_id !== Auth::id() && !Auth::user()->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $course->load(['category', 'modules.lessons', 'assessments.questions']);

        return response()->json([
            'success' => true,
            'data' => $course,
        ]);
    }

    public function update(Request $request, Course $course): JsonResponse
    {
        if ($course->instructor_id !== Auth::id() && !Auth::user()->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $validator = Validator::make($request->all(), [
            'title' => 'sometimes|string|max:255',
            'short_description' => 'sometimes|string|max:500',
            'description' => 'sometimes|string',
            'category_id' => 'sometimes|exists:categories,id',
            'level' => 'sometimes|in:beginner,intermediate,advanced',
            'price_type' => 'sometimes|in:free,paid,subscription',
            'price' => 'sometimes|nullable|numeric|min:0',
            'sale_price' => 'nullable|numeric|min:0',
            'sale_ends_at' => 'nullable|date|after:now',
            'learning_objectives' => 'nullable|array',
            'prerequisites' => 'nullable|array',
            'skills_gained' => 'nullable|array',
            'target_audience' => 'nullable|array',
            'has_certificate' => 'boolean',
            'certificate_template' => 'nullable|string',
            'passing_score' => 'integer|min:0|max:100',
            'allow_reviews' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        if ($request->has('title')) {
            $request->merge(['slug' => Str::slug($request->title) . '-' . Str::random(6)]);
        }

        $course->update($validator->validated());

        return response()->json([
            'success' => true,
            'message' => 'Course updated successfully',
            'data' => $course,
        ]);
    }

    public function destroy(Course $course): JsonResponse
    {
        if ($course->instructor_id !== Auth::id() && !Auth::user()->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $course->delete();

        return response()->json([
            'success' => true,
            'message' => 'Course deleted successfully',
        ]);
    }

    public function publish(Course $course): JsonResponse
    {
        if ($course->instructor_id !== Auth::id() && !Auth::user()->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        if ($course->modules()->count() === 0) {
            return response()->json([
                'success' => false,
                'message' => 'Course must have at least one module',
            ], 422);
        }

        if ($course->lessons()->count() === 0) {
            return response()->json([
                'success' => false,
                'message' => 'Course must have at least one lesson',
            ], 422);
        }

        $course->update([
            'status' => 'pending_review',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Course submitted for review',
            'data' => $course,
        ]);
    }

    public function unpublish(Course $course): JsonResponse
    {
        if ($course->instructor_id !== Auth::id() && !Auth::user()->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $course->update([
            'status' => 'draft',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Course unpublished',
            'data' => $course,
        ]);
    }

    public function createModule(Request $request, Course $course): JsonResponse
    {
        if ($course->instructor_id !== Auth::id() && !Auth::user()->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $validator = Validator::make($request->all(), [
            'title' => 'required|string|max:255',
            'description' => 'nullable|string',
            'sort_order' => 'nullable|integer',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $maxOrder = $course->modules()->max('sort_order') ?? 0;
        $module = $course->modules()->create([
            ...$validator->validated(),
            'sort_order' => $request->sort_order ?? $maxOrder + 1,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Module created successfully',
            'data' => $module,
        ], 201);
    }

    public function updateModule(Request $request, Module $module): JsonResponse
    {
        if ($module->course->instructor_id !== Auth::id() && !Auth::user()->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $validator = Validator::make($request->all(), [
            'title' => 'sometimes|string|max:255',
            'description' => 'nullable|string',
            'sort_order' => 'nullable|integer',
            'is_published' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $module->update($validator->validated());

        return response()->json([
            'success' => true,
            'message' => 'Module updated successfully',
            'data' => $module,
        ]);
    }

    public function deleteModule(Module $module): JsonResponse
    {
        if ($module->course->instructor_id !== Auth::id() && !Auth::user()->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $module->delete();

        return response()->json([
            'success' => true,
            'message' => 'Module deleted successfully',
        ]);
    }

    public function reorderModules(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'modules' => 'required|array',
            'modules.*.id' => 'required|exists:modules,id',
            'modules.*.sort_order' => 'required|integer',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        foreach ($request->modules as $moduleData) {
            $module = Module::find($moduleData['id']);
            if ($module->course->instructor_id === Auth::id() || Auth::user()->isAdmin()) {
                $module->update(['sort_order' => $moduleData['sort_order']]);
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Modules reordered successfully',
        ]);
    }

    public function analytics(Course $course): JsonResponse
    {
        if ($course->instructor_id !== Auth::id() && !Auth::user()->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $enrollments = $course->enrollments()
            ->with('user.profile')
            ->get();

        $stats = [
            'total_enrollments' => $enrollments->count(),
            'active_students' => $enrollments->where('status', 'active')->count(),
            'completed_students' => $enrollments->where('status', 'completed')->count(),
            'completion_rate' => $enrollments->count() > 0
                ? round(($enrollments->where('status', 'completed')->count() / $enrollments->count()) * 100, 2)
                : 0,
            'average_progress' => $enrollments->avg('overall_progress') ?? 0,
            'total_revenue' => $enrollments->where('enrollment_type', 'purchased')->sum('price_paid'),
            'average_rating' => $course->reviews_avg_rating ?? 0,
            'reviews_count' => $course->reviews_count ?? 0,
        ];

        $monthlyEnrollments = $enrollments
            ->groupBy(function ($e) {
                return $e->enrolled_at->format('Y-m');
            })
            ->map->count();

        $progressDistribution = $enrollments
            ->where('status', 'active')
            ->groupBy(function ($e) {
                $progress = (int) $e->overall_progress;
                if ($progress === 0) return '0%';
                if ($progress <= 25) return '1-25%';
                if ($progress <= 50) return '26-50%';
                if ($progress <= 75) return '51-75%';
                return '76-99%';
            })
            ->map->count();

        return response()->json([
            'success' => true,
            'data' => [
                'stats' => $stats,
                'monthly_enrollments' => $monthlyEnrollments,
                'progress_distribution' => $progressDistribution,
            ],
        ]);
    }

    public function overviewAnalytics(): JsonResponse
    {
        $courses = Course::where('instructor_id', Auth::id())->get();

        $totalCourses = $courses->count();
        $publishedCourses = $courses->where('status', 'published')->count();
        $totalStudents = $courses->sum('enrollments_count');
        $totalRevenue = $courses->flatMap->enrollments
            ->where('enrollment_type', 'purchased')
            ->sum('price_paid');

        return response()->json([
            'success' => true,
            'data' => [
                'total_courses' => $totalCourses,
                'published_courses' => $publishedCourses,
                'draft_courses' => $totalCourses - $publishedCourses,
                'total_students' => $totalStudents,
                'total_revenue' => $totalRevenue,
            ],
        ]);
    }

    // Admin methods
    public function adminIndex(Request $request): JsonResponse
    {
        $query = Course::with(['instructor', 'category'])
            ->withCount(['enrollments', 'reviews'])
            ->withAvg('reviews', 'rating');

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        $perPage = min($request->get('per_page', 20), 100);
        $courses = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'data' => $courses,
        ]);
    }

    public function adminShow(Course $course): JsonResponse
    {
        $course->load(['instructor.profile', 'category', 'modules.lessons', 'assessments.questions', 'enrollments.user.profile']);

        return response()->json([
            'success' => true,
            'data' => $course,
        ]);
    }

    public function approve(Course $course): JsonResponse
    {
        $course->update([
            'status' => 'published',
            'published_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Course approved and published',
            'data' => $course,
        ]);
    }

    public function reject(Course $course): JsonResponse
    {
        $course->update([
            'status' => 'draft',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Course rejected',
            'data' => $course,
        ]);
    }

    public function feature(Course $course): JsonResponse
    {
        $course->update(['is_featured' => true]);

        return response()->json([
            'success' => true,
            'message' => 'Course featured',
            'data' => $course,
        ]);
    }

    public function unfeature(Course $course): JsonResponse
    {
        $course->update(['is_featured' => false]);

        return response()->json([
            'success' => true,
            'message' => 'Course unfeatured',
            'data' => $course,
        ]);
    }
    private function hidePublicInstructorEmail(Course $course): void
    {
        if ($course->relationLoaded('instructor') && $course->instructor) {
            $course->instructor->makeHidden(['email', 'remember_token', 'admin_mfa_secret']);
        }
    }

}