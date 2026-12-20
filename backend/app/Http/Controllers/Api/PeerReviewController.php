<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Assessment;
use App\Models\AssessmentAttempt;
use App\Models\Enrollment;
use App\Models\PeerReview;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;

/** Peer-graded assignments: classmates score each other's work, and the average becomes the grade. */
class PeerReviewController extends Controller
{
    /** Classmates' submissions waiting for this learner to review (names hidden). */
    public function queue(Assessment $assessment): JsonResponse
    {
        $user = Auth::user();

        if ($assessment->type !== 'peer_assignment' || !$this->isEnrolled($user->id, $assessment->course_id)) {
            return response()->json(['success' => false, 'message' => 'Not available'], 403);
        }

        $needed = (int) config('platform.peer_reviews_required', 3);

        $attempts = AssessmentAttempt::where('assessment_id', $assessment->id)
            ->where('status', 'submitted')
            ->where('user_id', '!=', $user->id)
            ->whereDoesntHave('peerReviews', fn ($q) => $q->where('reviewer_id', $user->id))
            ->withCount(['peerReviews as reviews_received' => fn ($q) => $q->where('status', 'submitted')])
            ->orderBy('reviews_received')
            ->limit($needed)
            ->get(['id', 'answers', 'submitted_at']);

        return response()->json(['success' => true, 'data' => $attempts]);
    }

    public function store(Request $request, AssessmentAttempt $attempt): JsonResponse
    {
        $user = Auth::user();
        $assessment = $attempt->assessment;

        $validator = Validator::make($request->all(), [
            'score' => 'required|integer|min:0|max:100',
            'feedback' => 'nullable|string|max:2000',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation failed', 'errors' => $validator->errors()], 422);
        }

        if ($assessment->type !== 'peer_assignment' || $attempt->status !== 'submitted') {
            return response()->json(['success' => false, 'message' => 'This work is not waiting for peer review'], 422);
        }
        if ($attempt->user_id === $user->id) {
            return response()->json(['success' => false, 'message' => 'You cannot review your own work'], 403);
        }
        if (!$this->isEnrolled($user->id, $assessment->course_id)) {
            return response()->json(['success' => false, 'message' => 'Only learners on this course can review'], 403);
        }
        if (PeerReview::where('assessment_attempt_id', $attempt->id)->where('reviewer_id', $user->id)->exists()) {
            return response()->json(['success' => false, 'message' => 'You have already reviewed this work'], 409);
        }

        PeerReview::create([
            'assessment_attempt_id' => $attempt->id,
            'reviewer_id' => $user->id,
            'score' => $request->score,
            'feedback' => $request->feedback,
            'status' => 'submitted',
            'submitted_at' => now(),
        ]);

        // Enough reviews? Then the grade is final, and it may complete the course and issue the certificate.
        if ($attempt->applyPeerReviews() && $attempt->status === 'passed') {
            $attempt->enrollment->completeIfEligible();
        }

        return response()->json(['success' => true, 'message' => 'Review submitted. Thank you!']);
    }

    private function isEnrolled(int $userId, int $courseId): bool
    {
        return Enrollment::where('user_id', $userId)->where('course_id', $courseId)
            ->whereIn('status', ['active', 'completed'])->exists();
    }
}
