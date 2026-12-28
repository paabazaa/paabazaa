<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CourseController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\EnrollmentController;
use App\Http\Controllers\Api\LessonController;
use App\Http\Controllers\Api\AssessmentController;
use App\Http\Controllers\Api\CertificateController;
use App\Http\Controllers\Api\LearningPathController;
use App\Http\Controllers\Api\ForumController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\SubscriptionController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\AiController;
use App\Http\Controllers\Api\SearchController;
use Illuminate\Support\Facades\Route;

// Public routes
// Profile photos: private storage, reachable only with a signed, expiring link
Route::get('/profile-photos/{profile}', [\App\Http\Controllers\Api\ProfilePhotoController::class, 'show'])->middleware(['signed', 'throttle:120,1'])->name('profile-photo');
Route::post('/contact', [\App\Http\Controllers\Api\ContactController::class, 'store'])->middleware('throttle:5,1');
Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:register');
Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:login');
Route::post('/auth/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:password-reset');
Route::post('/auth/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:password-reset');
Route::post('/auth/email/resend', [AuthController::class, 'resendVerification'])->middleware('throttle:password-reset');
// Opened from the link in the email, so it has no login: the signed URL and the hash are the proof.
Route::get('/auth/email/verify/{id}/{hash}', [AuthController::class, 'verifyEmail'])->middleware(['signed', 'throttle:verify-email'])->name('verification.verify');

// Payment providers call these. They have no login, so each request must carry a valid provider signature.
Route::post('/payments/webhook/stripe', [PaymentController::class, 'stripeWebhook'])->middleware('throttle:webhook');
Route::post('/payments/webhook/paystack', [PaymentController::class, 'paystackWebhook'])->middleware('throttle:webhook');

// Public course browsing
Route::get('/categories', [CategoryController::class, 'index']);
Route::get('/categories/{category}', [CategoryController::class, 'show']);
Route::get('/categories/{category}/courses', [CategoryController::class, 'courses']);

Route::get('/courses', [CourseController::class, 'index']);
Route::get('/courses/featured', [CourseController::class, 'featured']);
Route::get('/courses/search', [CourseController::class, 'search']);
Route::get('/courses/{course}', [CourseController::class, 'show']);
Route::get('/courses/{course}/curriculum', [CourseController::class, 'curriculum']);
Route::get('/courses/{course}/reviews', [CourseController::class, 'reviews']);

Route::get('/learning-paths', [LearningPathController::class, 'index']);
Route::get('/learning-paths/featured', [LearningPathController::class, 'featured']);
Route::get('/learning-paths/{learningPath}', [LearningPathController::class, 'show']);
Route::get('/learning-paths/{learningPath}/curriculum', [LearningPathController::class, 'curriculum']);

// Public certificate verification
Route::get('/verify/{certificateNumber}', [CertificateController::class, 'verify']);

// Search routes
Route::get('/search', [SearchController::class, 'search']);
Route::get('/search/suggestions', [SearchController::class, 'suggestions']);
Route::get('/search/popular', [SearchController::class, 'popularSearches']);
Route::get('/search/trending', [SearchController::class, 'trendingTopics']);

// AI routes (public but require auth for personalized features)
Route::middleware(['auth:sanctum', 'audit.actor', 'throttle:ai'])->group(function () {
    Route::post('/ai/recommend-courses', [AiController::class, 'recommendCourses']);
    Route::post('/ai/explain-topic', [AiController::class, 'explainTopic']);
    Route::post('/ai/generate-study-plan', [AiController::class, 'generateStudyPlan']);
    Route::post('/ai/generate-practice-questions', [AiController::class, 'generatePracticeQuestions']);
    Route::post('/ai/summarize', [AiController::class, 'summarizeContent']);
    Route::post('/ai/chat', [AiController::class, 'chatAssistant']);
});

// Protected routes
Route::middleware(['auth:sanctum', 'audit.actor'])->group(function () {
    // Auth
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::post('/auth/logout-all', [AuthController::class, 'logoutAll']);
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::put('/auth/profile', [AuthController::class, 'updateProfile']);
    Route::put('/auth/password', [AuthController::class, 'updatePassword']);
    Route::post('/auth/avatar', [AuthController::class, 'uploadAvatar']);
    Route::delete('/auth/account', [AuthController::class, 'deleteAccount'])->middleware('throttle:account');
    Route::post('/auth/email/verify', [AuthController::class, 'sendVerificationEmail'])->middleware('throttle:verify-email');
    // Administrator two-step sign-in (authenticator app)
    Route::post('/auth/mfa/setup', [\App\Http\Controllers\Api\MfaController::class, 'setup'])->middleware('throttle:mfa');
    Route::post('/auth/mfa/confirm', [\App\Http\Controllers\Api\MfaController::class, 'confirm'])->middleware('throttle:mfa');
    Route::post('/auth/mfa/verify', [\App\Http\Controllers\Api\MfaController::class, 'verify'])->middleware('throttle:mfa');

    // User dashboard
    Route::get('/dashboard', [UserController::class, 'dashboard']);
    Route::get('/dashboard/enrollments', [UserController::class, 'enrollments']);
    Route::get('/dashboard/certificates', [UserController::class, 'certificates']);
    Route::get('/dashboard/learning-paths', [UserController::class, 'learningPaths']);
    Route::get('/dashboard/payments', [UserController::class, 'payments']);
    Route::get('/dashboard/subscriptions', [UserController::class, 'subscriptions']);
    Route::get('/dashboard/activity', [UserController::class, 'activity']);
    Route::get('/dashboard/stats', [UserController::class, 'stats']);

    // Courses - enrollment
    Route::post('/courses/{course}/enroll', [EnrollmentController::class, 'enroll']);
    Route::get('/courses/{course}/enrollment', [EnrollmentController::class, 'show']);
    Route::post('/courses/{course}/enrollment/lesson-progress', [LessonController::class, 'updateProgress']);
    Route::post('/courses/{course}/enrollment/complete-lesson', [LessonController::class, 'completeLesson']);

    // Lessons
    Route::get('/lessons/{lesson}', [LessonController::class, 'show']);
    Route::get('/lessons/{lesson}/content', [LessonController::class, 'getContent']);

    // Assessments
    Route::get('/assessments/{assessment}', [AssessmentController::class, 'show']);
    Route::post('/assessments/{assessment}/attempt', [AssessmentController::class, 'startAttempt']);
    Route::put('/assessment-attempts/{attempt}', [AssessmentController::class, 'updateAttempt']);
    Route::post('/assessment-attempts/{attempt}/submit', [AssessmentController::class, 'submitAttempt']);
    Route::get('/assessment-attempts/{attempt}/results', [AssessmentController::class, 'getResults']);

    // Peer review: classmates grade each other's assignments
    Route::get('/assessments/{assessment}/peer-reviews/queue', [\App\Http\Controllers\Api\PeerReviewController::class, 'queue']);
    Route::post('/assessment-attempts/{attempt}/peer-reviews', [\App\Http\Controllers\Api\PeerReviewController::class, 'store']);

    // Certificates
    Route::get('/completion-certificates', [CertificateController::class, 'completionIndex']);
    Route::get('/completion-certificates/{completionCertificate}', [CertificateController::class, 'completionShow']);
    Route::get('/certificates', [CertificateController::class, 'index']);
    Route::get('/certificates/{certificate}', [CertificateController::class, 'show']);
    Route::get('/certificates/{certificate}/download', [CertificateController::class, 'download']);

    // Learning Paths
    Route::post('/learning-paths/{learningPath}/enroll', [LearningPathController::class, 'enroll']);
    Route::get('/learning-paths/{learningPath}/enrollment', [LearningPathController::class, 'enrollment']);

    // Forums
    Route::get('/forums', [ForumController::class, 'index']);
    Route::get('/forums/{forum}', [ForumController::class, 'show']);
    Route::post('/forums', [ForumController::class, 'store']);
    Route::put('/forums/{forum}', [ForumController::class, 'update']);
    Route::delete('/forums/{forum}', [ForumController::class, 'destroy']);

    Route::get('/forums/{forum}/posts', [ForumController::class, 'posts']);
    Route::post('/forums/{forum}/posts', [ForumController::class, 'createPost']);
    Route::get('/posts/{post}', [ForumController::class, 'showPost']);
    Route::put('/posts/{post}', [ForumController::class, 'updatePost']);
    Route::delete('/posts/{post}', [ForumController::class, 'deletePost']);
    Route::post('/posts/{post}/reply', [ForumController::class, 'reply']);
    Route::post('/posts/{post}/like', [ForumController::class, 'likePost']);
    Route::post('/posts/{post}/solution', [ForumController::class, 'markSolution']);

    // Payments
    Route::post('/payments/checkout', [PaymentController::class, 'checkout'])->middleware('payments.enabled');
    Route::get('/payments/{payment}', [PaymentController::class, 'show'])->middleware('payments.enabled');
    Route::get('/payments/{payment}/receipt', [PaymentController::class, 'receipt'])->middleware('payments.enabled');

    // Subscriptions
    Route::get('/subscriptions', [SubscriptionController::class, 'index'])->middleware('payments.enabled');
    Route::post('/subscriptions/{subscription}/subscribe', [SubscriptionController::class, 'subscribe'])->middleware('payments.enabled');
    Route::post('/subscriptions/{subscription}/cancel', [SubscriptionController::class, 'cancel'])->middleware('payments.enabled');
    Route::post('/subscriptions/{subscription}/resume', [SubscriptionController::class, 'resume'])->middleware('payments.enabled');

    // Coupons
    Route::post('/coupons/validate', [PaymentController::class, 'validateCoupon'])->middleware('payments.enabled');

    // Notifications
    Route::get('/notifications', [UserController::class, 'notifications']);
    Route::put('/notifications/{notification}/read', [UserController::class, 'markNotificationRead']);
    Route::put('/notifications/read-all', [UserController::class, 'markAllNotificationsRead']);

    // Reviews
    Route::post('/courses/{course}/reviews', [CourseController::class, 'createReview']);
    Route::put('/reviews/{review}', [CourseController::class, 'updateReview']);
    Route::delete('/reviews/{review}', [CourseController::class, 'deleteReview']);
});

// Instructor routes
Route::middleware(['auth:sanctum', 'audit.actor', 'role:instructor,admin'])->prefix('instructor')->group(function () {
    // Courses
    Route::get('/courses', [CourseController::class, 'instructorIndex']);
    Route::post('/courses', [CourseController::class, 'store']);
    Route::get('/courses/{course}', [CourseController::class, 'instructorShow']);
    Route::put('/courses/{course}', [CourseController::class, 'update']);
    Route::delete('/courses/{course}', [CourseController::class, 'destroy']);
    Route::post('/courses/{course}/publish', [CourseController::class, 'publish']);
    Route::post('/courses/{course}/unpublish', [CourseController::class, 'unpublish']);

    // Modules
    Route::post('/courses/{course}/modules', [CourseController::class, 'createModule']);
    Route::put('/modules/{module}', [CourseController::class, 'updateModule']);
    Route::delete('/modules/{module}', [CourseController::class, 'deleteModule']);
    Route::post('/modules/reorder', [CourseController::class, 'reorderModules']);

    // Lessons
    Route::post('/modules/{module}/lessons', [LessonController::class, 'store']);
    Route::put('/lessons/{lesson}', [LessonController::class, 'update']);
    Route::delete('/lessons/{lesson}', [LessonController::class, 'destroy']);
    Route::post('/lessons/reorder', [LessonController::class, 'reorderLessons']);
    Route::post('/lessons/{lesson}/upload-video', [LessonController::class, 'uploadVideo']);

    // Assessments
    Route::post('/courses/{course}/assessments', [AssessmentController::class, 'store']);
    Route::put('/assessments/{assessment}', [AssessmentController::class, 'update']);
    Route::delete('/assessments/{assessment}', [AssessmentController::class, 'destroy']);
    Route::post('/assessments/{assessment}/questions', [AssessmentController::class, 'createQuestion']);
    Route::put('/questions/{question}', [AssessmentController::class, 'updateQuestion']);
    Route::delete('/questions/{question}', [AssessmentController::class, 'deleteQuestion']);

    // Grading
    Route::get('/assessments/{assessment}/attempts', [AssessmentController::class, 'attempts']);
    Route::get('/assessment-attempts/{attempt}', [AssessmentController::class, 'showAttempt']);
    Route::post('/assessment-attempts/{attempt}/grade', [AssessmentController::class, 'gradeAttempt']);

    // Analytics
    Route::get('/courses/{course}/analytics', [CourseController::class, 'analytics']);
    Route::get('/analytics/overview', [CourseController::class, 'overviewAnalytics']);

    // Announcements
    Route::post('/courses/{course}/announcements', [ForumController::class, 'createAnnouncement']);
    Route::put('/announcements/{announcement}', [ForumController::class, 'updateAnnouncement']);
    Route::delete('/announcements/{announcement}', [ForumController::class, 'deleteAnnouncement']);
});

// Admin routes
Route::middleware(['auth:sanctum', 'audit.actor', 'role:admin', 'admin.mfa'])->prefix('admin')->group(function () {
    // Users
    Route::get('/users', [UserController::class, 'adminIndex']);
    Route::get('/users/{user}', [UserController::class, 'adminShow']);
    Route::put('/users/{user}', [UserController::class, 'adminUpdate']);
    Route::delete('/users/{user}', [UserController::class, 'adminDestroy']);
    Route::post('/users/{user}/activate', [UserController::class, 'activate']);
    Route::post('/users/{user}/deactivate', [UserController::class, 'deactivate']);
    Route::post('/users/{user}/make-instructor', [UserController::class, 'makeInstructor']);
    Route::post('/users/{user}/revoke-instructor', [UserController::class, 'revokeInstructor']);

    // Courses
    Route::get('/courses', [CourseController::class, 'adminIndex']);
    Route::get('/courses/{course}', [CourseController::class, 'adminShow']);
    Route::put('/courses/{course}/approve', [CourseController::class, 'approve']);
    Route::put('/courses/{course}/reject', [CourseController::class, 'reject']);
    Route::put('/courses/{course}/feature', [CourseController::class, 'feature']);
    Route::put('/courses/{course}/unfeature', [CourseController::class, 'unfeature']);

    // Categories
    Route::get('/categories', [CategoryController::class, 'adminIndex']);
    Route::post('/categories', [CategoryController::class, 'store']);
    Route::put('/categories/{category}', [CategoryController::class, 'update']);
    Route::delete('/categories/{category}', [CategoryController::class, 'destroy']);

    // Learning Paths
    Route::get('/learning-paths', [LearningPathController::class, 'adminIndex']);
    Route::post('/learning-paths', [LearningPathController::class, 'store']);
    Route::put('/learning-paths/{learningPath}', [LearningPathController::class, 'update']);
    Route::delete('/learning-paths/{learningPath}', [LearningPathController::class, 'destroy']);

    // Payments
    Route::get('/payments', [PaymentController::class, 'adminIndex']);
    Route::get('/payments/{payment}', [PaymentController::class, 'adminShow']);
    Route::post('/payments/{payment}/refund', [PaymentController::class, 'refund']);

    // Subscriptions
    Route::get('/subscriptions', [SubscriptionController::class, 'adminIndex']);
    Route::post('/subscriptions', [SubscriptionController::class, 'store']);
    Route::put('/subscriptions/{subscription}', [SubscriptionController::class, 'update']);
    Route::delete('/subscriptions/{subscription}', [SubscriptionController::class, 'destroy']);

    // Coupons
    Route::get('/coupons', [PaymentController::class, 'couponsIndex']);
    Route::post('/coupons', [PaymentController::class, 'createCoupon']);
    Route::put('/coupons/{coupon}', [PaymentController::class, 'updateCoupon']);
    Route::delete('/coupons/{coupon}', [PaymentController::class, 'deleteCoupon']);

    // Analytics
    Route::get('/analytics/overview', [UserController::class, 'platformAnalytics']);
    Route::get('/analytics/users', [UserController::class, 'userAnalytics']);
    Route::get('/analytics/courses', [UserController::class, 'courseAnalytics']);
    Route::get('/analytics/revenue', [UserController::class, 'revenueAnalytics']);

    // Settings
    Route::get('/settings', [UserController::class, 'getSettings']);
    Route::put('/settings', [UserController::class, 'updateSettings']);
});