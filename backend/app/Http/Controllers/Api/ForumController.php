<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Forum;
use App\Models\ForumPost;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class ForumController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = Forum::with(['course:id,title,slug', 'creator:id,name', 'lastPoster:id,name'])
            ->withCount(['allPosts as approved_posts_count' => fn ($posts) => $posts->where('is_approved', true)]);

        if (!$user->isAdmin()) {
            $query->where(function ($builder) use ($user) {
                $builder->whereNull('course_id')
                    ->orWhereHas('course', function ($course) use ($user) {
                        $course->where('status', 'published')
                            ->where(function ($access) use ($user) {
                                $access->where('instructor_id', $user->id)
                                    ->orWhereHas('enrollments', fn ($enrollments) => $enrollments
                                        ->where('user_id', $user->id)
                                        ->whereIn('status', ['active', 'completed']));
                            });
                    });
            });
        }

        $perPage = min(max((int) $request->input('per_page', 20), 1), 50);
        return response()->json(['success' => true, 'data' => $query->latest('last_post_at')->paginate($perPage)]);
    }

    public function show(Request $request, Forum $forum): JsonResponse
    {
        if (!$this->canViewForum($request->user(), $forum)) {
            return response()->json(['success' => false, 'message' => 'Forum not found'], 404);
        }

        $forum->load(['course:id,title,slug', 'creator:id,name', 'lastPoster:id,name']);
        $forum->loadCount(['allPosts as approved_posts_count' => fn ($posts) => $posts->where('is_approved', true)]);

        return response()->json(['success' => true, 'data' => $forum]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        if (!$user->isAdmin() && !$user->isInstructor()) {
            return response()->json(['success' => false, 'message' => 'Only instructors and administrators can create forums'], 403);
        }

        $validator = Validator::make($request->all(), [
            'course_id' => 'nullable|exists:courses,id',
            'title' => 'required|string|max:255',
            'description' => 'nullable|string|max:5000',
            'type' => 'required|in:general,announcements,qna,study_group',
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation failed', 'errors' => $validator->errors()], 422);
        }

        $course = $request->filled('course_id') ? Course::find($request->course_id) : null;
        if ($course && !$user->isAdmin() && $course->instructor_id !== $user->id) {
            return response()->json(['success' => false, 'message' => 'You cannot create a forum for this course'], 403);
        }

        $forum = Forum::create([
            'course_id' => $course?->id,
            'title' => $request->title,
            'description' => $request->description,
            'type' => $request->type,
            'created_by' => $user->id,
        ]);

        return response()->json(['success' => true, 'message' => 'Forum created', 'data' => $forum], 201);
    }

    public function update(Request $request, Forum $forum): JsonResponse
    {
        if (!$this->canManageForum($request->user(), $forum)) {
            return response()->json(['success' => false, 'message' => 'Forbidden'], 403);
        }

        $validator = Validator::make($request->all(), [
            'title' => 'sometimes|required|string|max:255',
            'description' => 'nullable|string|max:5000',
            'type' => 'sometimes|in:general,announcements,qna,study_group',
            'is_pinned' => 'sometimes|boolean',
            'is_locked' => 'sometimes|boolean',
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation failed', 'errors' => $validator->errors()], 422);
        }

        $forum->update($validator->validated());
        return response()->json(['success' => true, 'message' => 'Forum updated', 'data' => $forum->fresh()]);
    }

    public function destroy(Request $request, Forum $forum): JsonResponse
    {
        if (!$this->canManageForum($request->user(), $forum)) {
            return response()->json(['success' => false, 'message' => 'Forbidden'], 403);
        }

        $forum->delete();
        return response()->json(['success' => true, 'message' => 'Forum deleted']);
    }

    public function posts(Request $request, Forum $forum): JsonResponse
    {
        if (!$this->canViewForum($request->user(), $forum)) {
            return response()->json(['success' => false, 'message' => 'Forum not found'], 404);
        }

        $perPage = min(max((int) $request->input('per_page', 20), 1), 50);
        $posts = $forum->allPosts()
            ->whereNull('parent_id')
            ->where('is_approved', true)
            ->with(['user:id,name', 'user.profile:id,user_id,avatar,headline', 'replies.user:id,name', 'replies.user.profile:id,user_id,avatar,headline'])
            ->latest('last_activity_at')
            ->paginate($perPage);

        return response()->json(['success' => true, 'data' => $posts]);
    }

    public function createPost(Request $request, Forum $forum): JsonResponse
    {
        if (!$this->canViewForum($request->user(), $forum)) {
            return response()->json(['success' => false, 'message' => 'Forum not found'], 404);
        }
        if ($forum->is_locked) {
            return response()->json(['success' => false, 'message' => 'This forum is locked'], 423);
        }

        $validator = Validator::make($request->all(), [
            'title' => 'nullable|string|max:255',
            'content' => 'required|string|min:1|max:20000',
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation failed', 'errors' => $validator->errors()], 422);
        }

        return DB::transaction(function () use ($request, $forum) {
            $post = ForumPost::create([
                'forum_id' => $forum->id,
                'user_id' => $request->user()->id,
                'title' => $request->input('title'),
                'content' => $request->input('content'),
                'type' => 'post',
                'is_approved' => true,
                'last_activity_at' => now(),
            ]);

            $forum->increment('posts_count');
            $forum->update(['last_post_by' => $request->user()->id, 'last_post_at' => now()]);

            return response()->json(['success' => true, 'message' => 'Post created', 'data' => $post->load('user:id,name')], 201);
        });
    }

    public function showPost(Request $request, ForumPost $post): JsonResponse
    {
        if (!$this->canViewForum($request->user(), $post->forum)) {
            return response()->json(['success' => false, 'message' => 'Post not found'], 404);
        }
        if (!$post->is_approved && $post->user_id !== $request->user()->id && !$this->canManageForum($request->user(), $post->forum)) {
            return response()->json(['success' => false, 'message' => 'Post not found'], 404);
        }

        return response()->json(['success' => true, 'data' => $post->load(['user:id,name', 'user.profile:id,user_id,avatar,headline,bio,website,linkedin,twitter,github', 'replies.user:id,name', 'replies.user.profile:id,user_id,avatar,headline,bio,website,linkedin,twitter,github'])]);
    }

    public function updatePost(Request $request, ForumPost $post): JsonResponse
    {
        if (!$this->canViewForum($request->user(), $post->forum)) {
            return response()->json(['success' => false, 'message' => 'Post not found'], 404);
        }
        if ($post->user_id !== $request->user()->id && !$this->canManageForum($request->user(), $post->forum)) {
            return response()->json(['success' => false, 'message' => 'Forbidden'], 403);
        }

        $validator = Validator::make($request->all(), [
            'title' => 'sometimes|nullable|string|max:255',
            'content' => 'sometimes|required|string|min:1|max:20000',
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation failed', 'errors' => $validator->errors()], 422);
        }

        $post->update($validator->validated());
        return response()->json(['success' => true, 'message' => 'Post updated', 'data' => $post->fresh()]);
    }

    public function deletePost(Request $request, ForumPost $post): JsonResponse
    {
        if (!$this->canViewForum($request->user(), $post->forum)) {
            return response()->json(['success' => false, 'message' => 'Post not found'], 404);
        }
        if ($post->user_id !== $request->user()->id && !$this->canManageForum($request->user(), $post->forum)) {
            return response()->json(['success' => false, 'message' => 'Forbidden'], 403);
        }

        $forum = $post->forum;
        $post->delete();
        $forum->decrement('posts_count');
        return response()->json(['success' => true, 'message' => 'Post deleted']);
    }

    public function reply(Request $request, ForumPost $post): JsonResponse
    {
        $forum = $post->forum;
        if (!$this->canViewForum($request->user(), $forum)) {
            return response()->json(['success' => false, 'message' => 'Post not found'], 404);
        }
        if ($forum->is_locked || $post->is_locked) {
            return response()->json(['success' => false, 'message' => 'Replies are disabled for this post'], 423);
        }

        $validator = Validator::make($request->all(), ['content' => 'required|string|min:1|max:20000']);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation failed', 'errors' => $validator->errors()], 422);
        }

        return DB::transaction(function () use ($request, $post, $forum) {
            $reply = ForumPost::create([
                'forum_id' => $forum->id,
                'user_id' => $request->user()->id,
                'parent_id' => $post->id,
                'content' => $request->input('content'),
                'type' => 'reply',
                'is_approved' => true,
                'last_activity_at' => now(),
            ]);
            $post->increment('replies_count');
            $forum->increment('posts_count');
            $forum->update(['last_post_by' => $request->user()->id, 'last_post_at' => now()]);

            return response()->json(['success' => true, 'message' => 'Reply created', 'data' => $reply->load('user:id,name')], 201);
        });
    }

    public function likePost(Request $request, ForumPost $post): JsonResponse
    {
        if (!$post->is_approved || !$this->canViewForum($request->user(), $post->forum)) {
            return response()->json(['success' => false, 'message' => 'Post not found'], 404);
        }

        $key = 'forum-post-like:' . $post->id . ':' . $request->user()->id;
        if (Cache::add($key, true, now()->addDay())) {
            $post->increment('likes_count');
        }

        return response()->json(['success' => true, 'data' => ['likes_count' => $post->fresh()->likes_count]]);
    }

    public function markSolution(Request $request, ForumPost $post): JsonResponse
    {
        $forum = $post->forum;
        $user = $request->user();
        $canMark = $this->canManageForum($user, $forum)
            || ($post->parent && $post->parent->user_id === $user->id);

        if (!$canMark || !$post->is_approved) {
            return response()->json(['success' => false, 'message' => 'Forbidden'], 403);
        }

        DB::transaction(function () use ($post) {
            $forum = $post->forum;
            $forum->allPosts()->where('parent_id', $post->parent_id ?? $post->id)->update(['is_solution' => false]);
            $post->update(['is_solution' => true]);
        });

        return response()->json(['success' => true, 'message' => 'Solution marked', 'data' => $post->fresh()]);
    }

    public function createAnnouncement(Request $request, Course $course): JsonResponse
    {
        $user = $request->user();
        if (!$user->isAdmin() && $course->instructor_id !== $user->id) {
            return response()->json(['success' => false, 'message' => 'Forbidden'], 403);
        }

        $validator = Validator::make($request->all(), [
            'title' => 'required|string|max:255',
            'content' => 'required|string|min:1|max:20000',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation failed', 'errors' => $validator->errors()], 422);
        }

        $forum = Forum::firstOrCreate(
            ['course_id' => $course->id, 'type' => 'announcements'],
            ['title' => $course->title . ' Announcements', 'created_by' => $user->id]
        );

        $post = ForumPost::create([
            'forum_id' => $forum->id,
            'user_id' => $user->id,
            'title' => $request->title,
            'content' => $request->content,
            'type' => 'announcement',
            'is_approved' => true,
        ]);

        $forum->increment('posts_count');
        $forum->update(['last_post_by' => $user->id, 'last_post_at' => now()]);

        return response()->json(['success' => true, 'message' => 'Announcement created', 'data' => $post], 201);
    }

    public function updateAnnouncement(Request $request, ForumPost $announcement): JsonResponse
    {
        if ($announcement->type !== 'announcement' || !$this->canManageForum($request->user(), $announcement->forum)) {
            return response()->json(['success' => false, 'message' => 'Forbidden'], 403);
        }

        $validator = Validator::make($request->all(), [
            'title' => 'sometimes|required|string|max:255',
            'content' => 'sometimes|required|string|min:1|max:20000',
        ]);
        if ($validator->fails()) {
            return response()->json(['success' => false, 'message' => 'Validation failed', 'errors' => $validator->errors()], 422);
        }

        $announcement->update($validator->validated());
        return response()->json(['success' => true, 'message' => 'Announcement updated', 'data' => $announcement->fresh()]);
    }

    public function deleteAnnouncement(Request $request, ForumPost $announcement): JsonResponse
    {
        if ($announcement->type !== 'announcement' || !$this->canManageForum($request->user(), $announcement->forum)) {
            return response()->json(['success' => false, 'message' => 'Forbidden'], 403);
        }

        $announcement->delete();
        $announcement->forum()->decrement('posts_count');
        return response()->json(['success' => true, 'message' => 'Announcement deleted']);
    }

    private function canViewForum($user, Forum $forum): bool
    {
        if (!$forum->course_id) return true;
        $course = $forum->course;
        if (!$course) return false;
        if ($user->isAdmin() || $course->instructor_id === $user->id) return true;

        if ($course->status !== 'published') return false;

        $enrollment = Enrollment::where('user_id', $user->id)
            ->where('course_id', $course->id)
            ->whereIn('status', ['active', 'completed'])
            ->first();

        return $enrollment !== null && $enrollment->hasAccess();
    }

    private function canManageForum($user, Forum $forum): bool
    {
        return $user->isAdmin()
            || ($user->isInstructor() && !$forum->course_id && $forum->created_by === $user->id)
            || ($forum->course && $forum->course->instructor_id === $user->id);
    }
}
