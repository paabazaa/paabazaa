<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\Category;
use App\Models\LearningPath;
use App\Models\User;
use App\Models\Forum;
use App\Models\ForumPost;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;

class SearchController extends Controller
{
    public function search(Request $request): JsonResponse
    {
        $query = $request->get('q', '');
        $type = $request->get('type', 'all'); // all, courses, paths, instructors, forums
        $category = $request->get('category');
        $level = $request->get('level');
        $priceType = $request->get('price_type');
        $sort = $request->get('sort', 'relevance');
        $limit = min($request->get('limit', 20), 50);

        if (strlen($query) < 2) {
            return response()->json([
                'success' => true,
                'data' => [
                    'courses' => [],
                    'learning_paths' => [],
                    'instructors' => [],
                    'forums' => [],
                    'total' => 0,
                ],
            ]);
        }

        $results = [];

        // Search courses
        if (in_array($type, ['all', 'courses'])) {
            $courseQuery = Course::published()
                ->with(['instructor:id,name', 'category'])
                ->withCount(['enrollments', 'reviews'])
                ->withAvg('reviews', 'rating')
                ->where(function ($q) use ($query) {
                    $q->where('title', 'like', "%{$query}%")
                      ->orWhere('short_description', 'like', "%{$query}%")
                      ->orWhere('description', 'like', "%{$query}%")
                      ->orWhere('skills_gained', 'like', "%{$query}%")
                      ->orWhereHas('instructor', function ($iq) use ($query) {
                          $iq->where('name', 'like', "%{$query}%");
                      });
                });

            if ($category) {
                $courseQuery->where('category_id', $category);
            }
            if ($level) {
                $courseQuery->where('level', $level);
            }
            if ($priceType) {
                $courseQuery->where('price_type', $priceType);
            }

            // Apply sorting
            switch ($sort) {
                case 'popular':
                    $courseQuery->orderBy('enrollments_count', 'desc');
                    break;
                case 'rating':
                    $courseQuery->orderBy('reviews_avg_rating', 'desc');
                    break;
                case 'price_low':
                    $courseQuery->orderBy('price', 'asc');
                    break;
                case 'price_high':
                    $courseQuery->orderBy('price', 'desc');
                    break;
                case 'duration':
                    $courseQuery->orderBy('duration_minutes', 'asc');
                    break;
                case 'newest':
                    $courseQuery->latest('published_at');
                    break;
                default:
                    // Relevance: prioritize title matches, then description
                    $courseQuery->orderByRaw("
                        CASE
                            WHEN title LIKE ? THEN 3
                            WHEN short_description LIKE ? THEN 2
                            WHEN description LIKE ? THEN 1
                            ELSE 0
                        END DESC
                    ", ["%{$query}%", "%{$query}%", "%{$query}%"]);
            }

            $results['courses'] = $courseQuery->limit($limit)->get();
        }

        // Search learning paths
        if (in_array($type, ['all', 'paths'])) {
            $pathQuery = LearningPath::published()
                ->with(['courses' => fn ($courses) => $courses->where('courses.status', 'published')->select('courses.id', 'title', 'slug', 'thumbnail', 'level', 'price', 'currency')])
                ->where(function ($q) use ($query) {
                    $q->where('title', 'like', "%{$query}%")
                      ->orWhere('description', 'like', "%{$query}%")
                      ->orWhere('short_description', 'like', "%{$query}%");
                });

            if ($level) {
                $pathQuery->where('difficulty', $level);
            }

            $results['learning_paths'] = $pathQuery->limit($limit)->get();
        }

        // Search instructors
        if (in_array($type, ['all', 'instructors'])) {
            $instructorQuery = User::where('role_id', function ($q) {
                $q->select('id')->from('roles')->where('name', 'instructor');
            })
                ->where('is_active', true)
                ->whereHas('profile')
                ->with('profile:id,user_id,avatar,headline,bio,website,linkedin,twitter,github,skills')
                ->where(function ($q) use ($query) {
                    $q->where('name', 'like', "%{$query}%")
                      ->orWhereHas('profile', function ($pq) use ($query) {
                          $pq->where('headline', 'like', "%{$query}%")
                             ->orWhere('bio', 'like', "%{$query}%")
                             ->orWhere('skills', 'like', "%{$query}%");
                      });
                })
                ->withCount(['taughtCourses' => function ($q) {
                    $q->where('status', 'published');
                }])
                ->withAvg('taughtCourses as avg_rating', 'reviews_avg_rating');

            $results['instructors'] = $instructorQuery->limit($limit)->get();
            $results['instructors']->each(fn ($instructor) => $instructor->makeHidden(['email', 'remember_token', 'admin_mfa_secret']));
        }

        // Search forums/posts
        if (in_array($type, ['all', 'forums'])) {
            $forumQuery = ForumPost::where('is_approved', true)
                ->whereNull('parent_id')
                ->whereHas('forum', fn ($forums) => $forums->whereNull('course_id'))
                ->with(['user:id,name', 'forum:id,title,course_id'])
                ->where(function ($q) use ($query) {
                    $q->where('title', 'like', "%{$query}%")
                      ->orWhere('content', 'like', "%{$query}%");
                });

            $results['forums'] = $forumQuery->limit($limit)->get();
        }

        // Calculate total results
        $total = 0;
        foreach ($results as $items) {
            $total += $items->count();
        }

        return response()->json([
            'success' => true,
            'data' => [
                'query' => $query,
                'type' => $type,
                'total' => $total,
                'results' => $results,
            ],
        ]);
    }

    public function suggestions(Request $request): JsonResponse
    {
        $query = $request->get('q', '');
        $limit = min($request->get('limit', 10), 20);

        if (strlen($query) < 2) {
            return response()->json([
                'success' => true,
                'data' => [],
            ]);
        }

        $suggestions = [];

        // Course title suggestions
        $courses = Course::published()
            ->where('title', 'like', "%{$query}%")
            ->select('title', 'slug')
            ->limit($limit)
            ->get()
            ->map(function ($course) {
                return [
                    'type' => 'course',
                    'text' => $course->title,
                    'url' => "/courses/{$course->slug}",
                ];
            });

        $suggestions = array_merge($suggestions, $courses->toArray());

        // Category suggestions
        $categories = \App\Models\Category::where('is_active', true)
            ->where('name', 'like', "%{$query}%")
            ->select('name', 'slug')
            ->limit(5)
            ->get()
            ->map(function ($category) {
                return [
                    'type' => 'category',
                    'text' => $category->name,
                    'url' => "/categories/{$category->slug}",
                ];
            });

        $suggestions = array_merge($suggestions, $categories->toArray());

        // Learning path suggestions
        $paths = LearningPath::published()
            ->where('title', 'like', "%{$query}%")
            ->select('title', 'slug')
            ->limit(5)
            ->get()
            ->map(function ($path) {
                return [
                    'type' => 'learning_path',
                    'text' => $path->title,
                    'url' => "/learning-paths/{$path->slug}",
                ];
            });

        $suggestions = array_merge($suggestions, $paths->toArray());

        return response()->json([
            'success' => true,
            'data' => array_slice($suggestions, 0, $limit),
        ]);
    }

    public function popularSearches(): JsonResponse
    {
        // In production, this would come from analytics
        $popular = [
            'web development',
            'python programming',
            'data science',
            'machine learning',
            'react',
            'javascript',
            'cybersecurity',
            'devops',
            'mobile development',
            'ui/ux design',
        ];

        return response()->json([
            'success' => true,
            'data' => $popular,
        ]);
    }

    public function trendingTopics(): JsonResponse
    {
        // Get trending based on recent enrollments, forum activity, etc.
        $trendingCourses = Course::published()
            ->with('category')
            ->withCount('enrollments')
            ->orderBy('enrollments_count', 'desc')
            ->limit(10)
            ->get(['id', 'title', 'slug', 'category_id']);

        $trendingCategories = \App\Models\Category::where('is_active', true)
            ->withCount(['courses' => function ($q) {
                $q->where('status', 'published');
            }])
            ->orderBy('courses_count', 'desc')
            ->limit(10)
            ->get(['id', 'name', 'slug']);

        return response()->json([
            'success' => true,
            'data' => [
                'courses' => $trendingCourses,
                'categories' => $trendingCategories,
            ],
        ]);
    }
}