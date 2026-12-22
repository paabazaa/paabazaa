<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Assessment;
use App\Models\Question;
use App\Models\AssessmentAttempt;
use App\Models\Enrollment;
use App\Models\Course;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\DB;

class AssessmentController extends Controller
{
    public function show(Assessment $assessment): JsonResponse
    {
        $user = Auth::user();
        $course = $assessment->course;

        $isOwnerOrAdmin = $user->isAdmin()
            || ($user->isInstructor() && (int) $course->instructor_id === (int) $user->id);

        if ((!$assessment->isAvailable() || $course->status !== 'published') && !$isOwnerOrAdmin) {
            return response()->json(['success' => false, 'message' => 'Assessment not found'], 404);
        }

        $enrollment = Enrollment::where('user_id', $user->id)
            ->where('course_id', $course->id)
            ->whereIn('status', ['active', 'completed'])
            ->first();

        if ($enrollment && !$enrollment->hasAccess()) {
            $enrollment = null;
        }

        $canAccess = $enrollment || $isOwnerOrAdmin;

        if (!$canAccess) {
            return response()->json([
                'success' => false,
                'message' => 'Enrollment required',
            ], 403);
        }

        $assessment->load('questions');

        // Hide correct answers for students taking assessment
        if ($enrollment && !$user->isInstructor() && !$user->isAdmin()) {
            $assessment->questions->transform(function ($question) {
                unset($question->correct_answer);
                return $question;
            });
        }

        // Get user's previous attempts
        $attempts = $enrollment
            ? $assessment->userAttempts($user)->latest()->get()
            : collect();

        return response()->json([
            'success' => true,
            'data' => [
                'assessment' => $assessment,
                'attempts' => $attempts,
                'remaining_attempts' => $enrollment ? $assessment->getRemainingAttempts($user) : 0,
                'can_attempt' => $enrollment ? $assessment->canAttempt($user) : false,
            ],
        ]);
    }

    public function startAttempt(Request $request, Assessment $assessment): JsonResponse
    {
        $user = Auth::user();
        $course = $assessment->course;

        if ($course->status !== 'published' || !$assessment->isAvailable()) {
            return response()->json(['success' => false, 'message' => 'Assessment is not available'], 404);
        }

        $enrollment = Enrollment::where('user_id', $user->id)
            ->where('course_id', $course->id)
            ->where('status', 'active')
            ->first();

        if (!$enrollment || !$enrollment->hasAccess()) {
            return response()->json([
                'success' => false,
                'message' => 'Enrollment required',
            ], 403);
        }

        $attempt = DB::transaction(function () use ($assessment, $user, $enrollment) {
            $lockedAssessment = Assessment::whereKey($assessment->id)->lockForUpdate()->first();
            if (!$lockedAssessment || !$lockedAssessment->canAttempt($user)) {
                return null;
            }

            $attemptNumber = $lockedAssessment->userAttempts($user)->count() + 1;

            return AssessmentAttempt::create([
                'assessment_id' => $lockedAssessment->id,
                'user_id' => $user->id,
                'enrollment_id' => $enrollment->id,
                'attempt_number' => $attemptNumber,
                'status' => 'in_progress',
                'started_at' => now(),
                'max_score' => $lockedAssessment->questions()->sum('points'),
            ]);
        });

        if (!$attempt) {
            return response()->json([
                'success' => false,
                'message' => 'No attempts remaining or assessment not available',
            ], 422);
        }

        $assessment->load('questions');

        // Hide correct answers
        $assessment->questions->transform(function ($question) {
            unset($question->correct_answer);
            return $question;
        });

        return response()->json([
            'success' => true,
            'data' => [
                'attempt' => $attempt,
                'assessment' => $assessment,
                'time_limit' => $assessment->time_limit_minutes,
            ],
        ], 201);
    }

    public function updateAttempt(Request $request, AssessmentAttempt $attempt): JsonResponse
    {
        if ($attempt->user_id !== Auth::id()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        if ($attempt->status !== 'in_progress') {
            return response()->json([
                'success' => false,
                'message' => 'Attempt already submitted',
            ], 422);
        }

        $timeLimit = $attempt->assessment->time_limit_minutes;
        if ($timeLimit && $attempt->started_at
            && $attempt->started_at->copy()->addMinutes($timeLimit)->isPast()) {
            $attempt->submit();

            return response()->json([
                'success' => false,
                'message' => 'The assessment time limit expired. Your current answers have been submitted.',
                'data' => $attempt->fresh(),
            ], 422);
        }

        $validator = Validator::make($request->all(), [
            'answers' => 'required|array|max:100',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $attempt->answers = $request->answers;
        $attempt->save();

        return response()->json([
            'success' => true,
            'message' => 'Answers saved',
            'data' => $attempt,
        ]);
    }

    public function submitAttempt(AssessmentAttempt $attempt): JsonResponse
    {
        if ($attempt->user_id !== Auth::id()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        if ($attempt->status !== 'in_progress') {
            return response()->json([
                'success' => false,
                'message' => 'Attempt already submitted',
            ], 422);
        }

        $attempt->submit();

        // If passed, check if course can be completed
        if ($attempt->status === 'passed') {
            $enrollment = $attempt->enrollment;
            $course = $enrollment->course;

            // Check if all assessments passed
            $allAssessmentsPassed = true;
            foreach ($course->assessments()->where('is_published', true)->get() as $assessment) {
                $passedAttempt = $enrollment->assessmentAttempts()
                    ->where('assessment_id', $assessment->id)
                    ->where('status', 'passed')
                    ->first();
                if (!$passedAttempt) {
                    $allAssessmentsPassed = false;
                    break;
                }
            }

            // Check if all required lessons completed
            $allLessonsComplete = $enrollment->overall_progress >= 100;

            if ($allAssessmentsPassed && $allLessonsComplete && $enrollment->status === 'active') {
                $enrollment->completeCourse();
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Assessment submitted',
            'data' => [
                'attempt' => $attempt->fresh(),
                'course_completed' => $attempt->enrollment->fresh()->status === 'completed',
            ],
        ]);
    }

    public function getResults(AssessmentAttempt $attempt): JsonResponse
    {
        $user = Auth::user();

        if ($attempt->user_id !== $user->id
            && !($user->isInstructor() && (int) $attempt->assessment->course->instructor_id === (int) $user->id)
            && !$user->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $attempt->load('assessment.questions');

        $isPrivileged = $user->isAdmin()
            || ($user->isInstructor() && (int) $attempt->assessment->course->instructor_id === (int) $user->id);

        if (!$isPrivileged) {
            $mayRevealAnswers = $attempt->status !== 'in_progress'
                && (bool) $attempt->assessment->show_correct_answers;
            $mayRevealExplanations = $attempt->status !== 'in_progress'
                && (bool) $attempt->assessment->show_explanations;

            $attempt->assessment->questions->transform(function ($question) use ($mayRevealAnswers, $mayRevealExplanations) {
                if (!$mayRevealAnswers) unset($question->correct_answer);
                if (!$mayRevealExplanations) unset($question->explanation);
                return $question;
            });
        }

        return response()->json([
            'success' => true,
            'data' => $attempt,
        ]);
    }

    // Instructor methods
    public function store(Request $request): JsonResponse
    {
        $user = Auth::user();

        $validator = Validator::make($request->all(), [
            'course_id' => 'required|exists:courses,id',
            'lesson_id' => 'nullable|exists:lessons,id',
            'title' => 'required|string|max:255',
            'description' => 'nullable|string|max:5000',
            'type' => 'required|in:quiz,exam,assignment,project',
            'grading_type' => 'required|in:auto,manual,mixed',
            'time_limit_minutes' => 'nullable|integer|min:1|max:600',
            'max_attempts' => 'nullable|integer|min:0|max:1000',
            'passing_score' => 'required|integer|min:0|max:100',
            'shuffle_questions' => 'boolean',
            'shuffle_answers' => 'boolean',
            'show_correct_answers' => 'boolean',
            'show_explanations' => 'boolean',
            'available_from' => 'nullable|date',
            'available_until' => 'nullable|date|after:available_from',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $course = Course::find($request->course_id);

        if ($course->instructor_id !== $user->id && !$user->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        if ($request->lesson_id) {
            $lesson = \App\Models\Lesson::find($request->lesson_id);
            if ($lesson->module->course_id !== $course->id) {
                return response()->json([
                    'success' => false,
                    'message' => 'Lesson does not belong to this course',
                ], 422);
            }
        }

        $assessment = Assessment::create([
            ...$validator->validated(),
            'questions_count' => 0,
            'total_points' => 0,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Assessment created successfully',
            'data' => $assessment,
        ], 201);
    }

    public function update(Request $request, Assessment $assessment): JsonResponse
    {
        $user = Auth::user();

        if ($assessment->course->instructor_id !== $user->id && !$user->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $validator = Validator::make($request->all(), [
            'title' => 'sometimes|string|max:255',
            'description' => 'nullable|string|max:5000',
            'type' => 'sometimes|in:quiz,exam,assignment,project',
            'grading_type' => 'sometimes|in:auto,manual,mixed',
            'time_limit_minutes' => 'nullable|integer|min:1|max:600',
            'max_attempts' => 'nullable|integer|min:0|max:1000',
            'passing_score' => 'sometimes|integer|min:0|max:100',
            'shuffle_questions' => 'boolean',
            'shuffle_answers' => 'boolean',
            'show_correct_answers' => 'boolean',
            'show_explanations' => 'boolean',
            'available_from' => 'nullable|date',
            'available_until' => 'nullable|date|after:available_from',
            'is_published' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $assessment->update($validator->validated());

        return response()->json([
            'success' => true,
            'message' => 'Assessment updated successfully',
            'data' => $assessment,
        ]);
    }

    public function destroy(Assessment $assessment): JsonResponse
    {
        $user = Auth::user();

        if ($assessment->course->instructor_id !== $user->id && !$user->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $assessment->delete();

        return response()->json([
            'success' => true,
            'message' => 'Assessment deleted successfully',
        ]);
    }

    public function createQuestion(Request $request, Assessment $assessment): JsonResponse
    {
        $user = Auth::user();

        if ($assessment->course->instructor_id !== $user->id && !$user->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $validator = Validator::make($request->all(), [
            'type' => 'required|in:multiple_choice,true_false,short_answer,essay,file_upload,matching,ordering',
            'question_text' => 'required|string|max:10000',
            'options' => 'required_if:type,multiple_choice|nullable|array|max:20',
            'correct_answer' => 'required|array|max:20',
            'explanation' => 'nullable|string|max:10000',
            'points' => 'required|integer|min:1|max:1000',
            'sort_order' => 'nullable|integer',
            'metadata' => 'nullable|array',
            'is_required' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $maxOrder = $assessment->questions()->max('sort_order') ?? 0;

        $question = $assessment->questions()->create([
            ...$validator->validated(),
            'sort_order' => $request->sort_order ?? $maxOrder + 1,
        ]);

        // Update assessment stats
        $assessment->update([
            'questions_count' => $assessment->questions()->count(),
            'total_points' => $assessment->questions()->sum('points'),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Question created successfully',
            'data' => $question,
        ], 201);
    }

    public function updateQuestion(Request $request, Question $question): JsonResponse
    {
        $user = Auth::user();

        if ($question->assessment->course->instructor_id !== $user->id && !$user->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $validator = Validator::make($request->all(), [
            'type' => 'sometimes|in:multiple_choice,true_false,short_answer,essay,file_upload,matching,ordering',
            'question_text' => 'sometimes|string|max:10000',
            'options' => 'nullable|array|max:20',
            'correct_answer' => 'sometimes|array|max:20',
            'explanation' => 'nullable|string|max:10000',
            'points' => 'sometimes|integer|min:1|max:1000',
            'sort_order' => 'nullable|integer',
            'metadata' => 'nullable|array',
            'is_required' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $question->update($validator->validated());

        // Update assessment stats
        $assessment = $question->assessment;
        $assessment->update([
            'questions_count' => $assessment->questions()->count(),
            'total_points' => $assessment->questions()->sum('points'),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Question updated successfully',
            'data' => $question,
        ]);
    }

    public function deleteQuestion(Question $question): JsonResponse
    {
        $user = Auth::user();

        if ($question->assessment->course->instructor_id !== $user->id && !$user->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $question->delete();

        // Update assessment stats
        $assessment = $question->assessment;
        $assessment->update([
            'questions_count' => $assessment->questions()->count(),
            'total_points' => $assessment->questions()->sum('points'),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Question deleted successfully',
        ]);
    }

    public function attempts(Assessment $assessment): JsonResponse
    {
        $user = Auth::user();

        if ($assessment->course->instructor_id !== $user->id && !$user->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $attempts = $assessment->attempts()
            ->with(['user:id,name', 'user.profile:id,user_id,avatar,headline'])
            ->latest()
            ->paginate(20);

        return response()->json([
            'success' => true,
            'data' => $attempts,
        ]);
    }

    public function showAttempt(AssessmentAttempt $attempt): JsonResponse
    {
        $user = Auth::user();

        if ($attempt->assessment->course->instructor_id !== $user->id && !$user->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $attempt->load(['user:id,name', 'user.profile:id,user_id,avatar,headline', 'assessment.questions']);

        return response()->json([
            'success' => true,
            'data' => $attempt,
        ]);
    }

    public function gradeAttempt(Request $request, AssessmentAttempt $attempt): JsonResponse
    {
        $user = Auth::user();

        if ($attempt->assessment->course->instructor_id !== $user->id && !$user->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $validator = Validator::make($request->all(), [
            'score' => 'required|integer|min:0|max:' . $attempt->max_score,
            'feedback' => 'nullable|array',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $attempt->manualGrade($request->score, $user, $request->feedback ?? []);

        return response()->json([
            'success' => true,
            'message' => 'Attempt graded successfully',
            'data' => $attempt->fresh(),
        ]);
    }
}