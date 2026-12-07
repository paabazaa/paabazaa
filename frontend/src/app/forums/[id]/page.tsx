'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { TextareaAutosize } from '@/components/ui/Textarea';

interface Forum {
  id: number;
  title: string;
  description: string | null;
  type: string;
  course_id: number | null;
  course?: { id: number; title: string; slug: string };
  is_pinned: boolean;
  is_locked: boolean;
  posts_count: number;
  last_post_at: string | null;
  last_post_by?: { name: string; avatar: string | null };
  created_by: { name: string; avatar: string | null };
}

interface ForumPost {
  id: number;
  title: string | null;
  content: string;
  type: string;
  is_pinned: boolean;
  is_locked: boolean;
  is_solution: boolean;
  likes_count: number;
  replies_count: number;
  last_activity_at: string;
  user: { id: number; name: string; avatar: string | null; headline: string | null };
  parent_id: number | null;
  replies?: ForumPost[];
}

interface PaginatedResponse<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export default function ForumPage() {
  const params = useParams();
  const router = useRouter();
  const forumId = params.id as string;

  const [forum, setForum] = useState<Forum | null>(null);
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostContent, setNewPostContent] = useState('');
  const [creatingPost, setCreatingPost] = useState(false);
  const [replyingTo, setReplyingTo] = useState<number | null>(null);
  const [replyContent, setReplyContent] = useState('');

  useEffect(() => {
    const fetchForum = async () => {
      const token = localStorage.getItem('auth_token');
      if (!token) {
        router.push('/login');
        return;
      }

      try {
        const [forumRes, postsRes] = await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/forums/${forumId}`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/forums/${forumId}/posts?page=${pagination.current_page}&per_page=20`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        const [forumData, postsData] = await Promise.all([
          forumRes.json(),
          postsRes.json(),
        ]);

        if (forumData.success) setForum(forumData.data);
        if (postsData.success) {
          setPosts(postsData.data.data);
          setPagination({
            current_page: postsData.data.current_page,
            last_page: postsData.data.last_page,
            total: postsData.data.total,
          });
        }
      } catch (error) {
        console.error('Failed to fetch forum:', error);
        // Mock data
        setForum({
          id: 1,
          title: 'General Discussion',
          description: 'Introduce yourself and discuss anything related to learning',
          type: 'general',
          course_id: null,
          is_pinned: true,
          is_locked: false,
          posts_count: 125,
          last_post_at: '2025-01-15T10:30:00Z',
          last_post_by: { name: 'Alex M.', avatar: null },
          created_by: { name: 'LearnHub Team', avatar: null },
        });
        setPosts([
          {
            id: 1,
            title: 'Welcome to LearnHub Community!',
            content: 'Welcome everyone! This is the general discussion forum where you can introduce yourself, share your learning goals, and connect with fellow learners.',
            type: 'announcement',
            is_pinned: true,
            is_locked: false,
            is_solution: false,
            likes_count: 45,
            replies_count: 12,
            last_activity_at: '2025-01-15T10:30:00Z',
            user: { id: 1, name: 'LearnHub Team', avatar: null, headline: 'Official LearnHub Account' },
            parent_id: null,
          },
          {
            id: 2,
            title: 'New here - Looking to learn Web Development',
            content: 'Hi everyone! I\'m Alex, a marketing professional looking to transition into web development. I just enrolled in the Complete Web Development Bootcamp. Excited to be here!',
            type: 'post',
            is_pinned: false,
            is_locked: false,
            is_solution: false,
            likes_count: 23,
            replies_count: 8,
            last_activity_at: '2025-01-14T16:45:00Z',
            user: { id: 2, name: 'Alex M.', avatar: null, headline: 'Marketing Professional | Aspiring Developer' },
            parent_id: null,
            replies: [
              {
                id: 3,
                title: null,
                content: 'Welcome Alex! I\'m also in that bootcamp - currently in Module 3. Feel free to ask if you need any help!',
                type: 'reply',
                is_pinned: false,
                is_locked: false,
                is_solution: false,
                likes_count: 5,
                replies_count: 0,
                last_activity_at: '2025-01-14T17:00:00Z',
                user: { id: 3, name: 'Sarah K.', avatar: null, headline: 'Frontend Developer' },
                parent_id: 2,
              },
              {
                id: 4,
                title: null,
                content: 'Great choice! The bootcamp is really comprehensive. I completed it last year and got my first dev job 3 months after.',
                type: 'reply',
                is_pinned: false,
                is_locked: false,
                is_solution: true,
                likes_count: 12,
                replies_count: 0,
                last_activity_at: '2025-01-14T18:30:00Z',
                user: { id: 4, name: 'Jordan P.', avatar: null, headline: 'Full-Stack Developer' },
                parent_id: 2,
              },
            ],
          },
        ]);
        setPagination({ current_page: 1, last_page: 1, total: 2 });
      } finally {
        setLoading(false);
      }
    };

    fetchForum();
  }, [forumId, pagination.current_page, router]);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const handleCreatePost = async () => {
    if (!newPostTitle.trim() || !newPostContent.trim()) return;

    setCreatingPost(true);
    const token = localStorage.getItem('auth_token');
    if (!token) return;

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/forums/${forumId}/posts`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: newPostTitle, content: newPostContent }),
        }
      );
      const data = await res.json();
      if (data.success) {
        setPosts([data.data, ...posts]);
        setNewPostTitle('');
        setNewPostContent('');
      }
    } catch (error) {
      console.error('Failed to create post:', error);
    } finally {
      setCreatingPost(false);
    }
  };

  const handleReply = async (postId: number) => {
    if (!replyContent.trim()) return;

    const token = localStorage.getItem('auth_token');
    if (!token) return;

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/posts/${postId}/reply`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: replyContent }),
        }
      );
      const data = await res.json();
      if (data.success) {
        // Update the post with the new reply
        setPosts(posts.map(post => {
          if (post.id === postId) {
            return { ...post, replies: [...(post.replies || []), data.data], replies_count: post.replies_count + 1 };
          }
          return post;
        }));
        setReplyingTo(null);
        setReplyContent('');
      }
    } catch (error) {
      console.error('Failed to reply:', error);
    }
  };

  const handleLike = async (postId: number) => {
    const token = localStorage.getItem('auth_token');
    if (!token) return;

    try {
      await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/posts/${postId}/like`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      // Optimistic update
      setPosts(posts.map(post => {
        if (post.id === postId) {
          return { ...post, likes_count: post.likes_count + 1 };
        }
        return post;
      }));
    } catch (error) {
      console.error('Failed to like post:', error);
    }
  };

  const handleMarkSolution = async (postId: number) => {
    const token = localStorage.getItem('auth_token');
    if (!token) return;

    try {
      await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/posts/${postId}/solution`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      setPosts(posts.map(post => {
        if (post.id === postId) {
          return { ...post, is_solution: true };
        }
        return post;
      }));
    } catch (error) {
      console.error('Failed to mark solution:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
        <Header />
        <main className="flex-1 flex items-center justify-center">
          <div className="animate-spin h-12 w-12 border-4 border-primary-500 border-t-transparent rounded-full" />
        </main>
        <Footer />
      </div>
    );
  }

  if (!forum) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
        <Header />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h1 className="heading-2 mb-4">Forum Not Found</h1>
            <Link href="/forums"><Button>Back to Forums</Button></Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const getTypeBadge = (type: string) => {
    switch (type) {
      case 'announcements':
        return <Badge variant="info" size="sm">Announcements</Badge>;
      case 'qna':
        return <Badge variant="success" size="sm">Q&A</Badge>;
      case 'study_group':
        return <Badge variant="warning" size="sm">Study Group</Badge>;
      default:
        return <Badge variant="outline" size="sm">General</Badge>;
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <Header />

      <main className="flex-1">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Forum Header */}
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-2">
              {getTypeBadge(forum.type)}
              {forum.is_pinned && <Badge variant="warning" size="sm">Pinned</Badge>}
              {forum.is_locked && <Badge variant="danger" size="sm">Locked</Badge>}
            </div>
            <h1 className="heading-1 mb-2 text-slate-900 dark:text-slate-50">{forum.title}</h1>
            {forum.description && (
              <p className="text-slate-600 dark:text-slate-400 mb-4">{forum.description}</p>
            )}
            {forum.course && (
              <Link
                href={`/courses/${forum.course.slug}`}
                className="inline-flex items-center gap-1 text-sm text-primary-600 dark:text-primary-400 hover:underline"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477 4.5 1.253" />
                </svg>
                {forum.course.title}
              </Link>
            )}
            <div className="flex items-center gap-6 text-sm text-slate-500 dark:text-slate-400 mt-4">
              <span>{forum.posts_count} posts</span>
              <span>Created by {forum.created_by.name}</span>
            </div>
          </div>

          {/* New Post Form */}
          {!forum.is_locked && (
            <Card className="mb-8">
              <CardHeader>
                <CardTitle>Start a New Discussion</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <Input
                    label="Title"
                    placeholder="What's on your mind?"
                    value={newPostTitle}
                    onChange={(e) => setNewPostTitle(e.target.value)}
                  />
                  <TextareaAutosize
                    label="Content"
                    placeholder="Share your question, insight, or experience..."
                    value={newPostContent}
                    onChange={(e) => setNewPostContent(e.target.value)}
                    className="min-h-[150px]"
                  />
                  <Button onClick={handleCreatePost} disabled={creatingPost || !newPostTitle.trim() || !newPostContent.trim()}>
                    {creatingPost ? 'Posting...' : 'Post Discussion'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Posts List */}
          <div className="space-y-6">
            {posts.length === 0 ? (
              <Card className="p-12 text-center">
                <svg className="mx-auto h-16 w-16 text-slate-300 dark:text-slate-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                <h3 className="heading-4 mb-2 text-slate-900 dark:text-slate-50">No posts yet</h3>
                <p className="text-slate-600 dark:text-slate-400 mb-6">Be the first to start a discussion!</p>
              </Card>
            ) : (
              posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  forumId={parseInt(forumId)}
                  onReply={setReplyingTo}
                  onLike={handleLike}
                  onMarkSolution={handleMarkSolution}
                  replyContent={replyContent}
                  setReplyContent={setReplyContent}
                  replyingTo={replyingTo}
                  setReplyingTo={setReplyingTo}
                  handleReply={handleReply}
                />
              ))
            )}

            {/* Pagination */}
            {pagination.last_page > 1 && (
              <div className="flex items-center justify-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPagination(prev => ({ ...prev, current_page: prev.current_page - 1 }))}
                  disabled={pagination.current_page === 1}
                >
                  Previous
                </Button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(pagination.last_page, 5) }, (_, i) => {
                    let pageNum: number;
                    if (pagination.last_page <= 5) {
                      pageNum = i + 1;
                    } else if (pagination.current_page <= 3) {
                      pageNum = i + 1;
                    } else if (pagination.current_page >= pagination.last_page - 2) {
                      pageNum = pagination.last_page - 4 + i;
                    } else {
                      pageNum = pagination.current_page - 2 + i;
                    }
                    return (
                      <Button
                        key={pageNum}
                        variant={pagination.current_page === pageNum ? 'primary' : 'outline'}
                        size="sm"
                        onClick={() => setPagination(prev => ({ ...prev, current_page: pageNum }))}
                      >
                        {pageNum}
                      </Button>
                    );
                  })}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPagination(prev => ({ ...prev, current_page: prev.current_page + 1 }))}
                  disabled={pagination.current_page === pagination.last_page}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

function PostCard({
  post,
  forumId,
  onReply,
  onLike,
  onMarkSolution,
  replyContent,
  setReplyContent,
  replyingTo,
  setReplyingTo,
  handleReply,
}: {
  post: ForumPost;
  forumId: number;
  onReply: (id: number) => void;
  onLike: (id: number) => void;
  onMarkSolution: (id: number) => void;
  replyContent: string;
  setReplyContent: (content: string) => void;
  replyingTo: number | null;
  setReplyingTo: (id: number | null) => void;
  handleReply: (postId: number) => void;
}) {
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const isReplying = replyingTo === post.id;

  return (
    <Card className={post.is_pinned ? 'ring-2 ring-primary-500' : ''}>
      {post.is_pinned && (
        <div className="px-6 py-2 bg-primary-50 dark:bg-primary-900/20 border-b border-primary-100 dark:border-primary-900/30 flex items-center gap-2">
          <svg className="h-4 w-4 text-primary-600 dark:text-primary-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l7-7z" />
          </svg>
          <span className="text-sm font-medium text-primary-700 dark:text-primary-300">Pinned post</span>
        </div>
      )}

      <CardContent className="pt-6">
        <div className="flex gap-4">
          {/* User Avatar */}
          <div className="flex-shrink-0">
            <div className="h-12 w-12 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-bold text-lg dark:bg-primary-900/30 dark:text-primary-400">
              {post.user.name.charAt(0)}
            </div>
          </div>

          {/* Post Content */}
          <div className="flex-1 min-w-0">
            {/* Post Header */}
            <div className="flex items-start justify-between gap-4 mb-3">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  {post.title && (
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100">{post.title}</h3>
                  )}
                  {post.is_solution && (
                    <Badge variant="success" size="sm">Accepted Solution</Badge>
                  )}
                  {post.is_locked && (
                    <Badge variant="danger" size="sm">Locked</Badge>
                  )}
                  {post.type === 'announcement' && (
                    <Badge variant="info" size="sm">Announcement</Badge>
                  )}
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
                  <span className="font-medium">{post.user.name}</span>
                  {post.user.headline && <span>· {post.user.headline}</span>}
                  <span>· {formatDate(post.last_activity_at)}</span>
                </div>
              </div>
            </div>

            {/* Post Body */}
            <div className="prose prose-slate dark:prose-invert max-w-none mb-4">
              <div className="whitespace-pre-wrap">{post.content}</div>
            </div>

            {/* Post Actions */}
            <div className="flex items-center gap-4 pt-4 border-t border-slate-200 dark:border-slate-700">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onLike(post.id)}
                className="flex items-center gap-1 text-slate-500 hover:text-red-600 dark:hover:text-red-400"
              >
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fillRule="evenodd" d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" clipRule="evenodd" />
                </svg>
                <span>{post.likes_count}</span>
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => onReply(post.id)}
                className="flex items-center gap-1 text-slate-500 hover:text-primary-600 dark:hover:text-primary-400"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h12M8 12l-4-4m4 4l4-4M20 12h-12a2 2 0 00-2 2v6a2 2 0 002 2h12a2 2 0 002-2v-6a2 2 0 00-2-2z" />
                </svg>
                <span>{post.replies_count}</span>
              </Button>

              {post.is_solution && (
                <Badge variant="success" size="sm">Solution</Badge>
              )}
            </div>

            {/* Reply Form */}
            {isReplying && (
              <div className="mt-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                <TextareaAutosize
                  placeholder="Write your reply..."
                  value={replyContent}
                  onChange={(e) => setReplyContent(e.target.value)}
                  className="min-h-[100px] mb-2"
                  rows={4}
                />
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => handleReply(post.id)} disabled={!replyContent.trim()}>
                    Reply
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setReplyingTo(null)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {/* Replies */}
            {post.replies && post.replies.length > 0 && (
              <div className="mt-6 ml-12 border-l-2 border-slate-200 dark:border-slate-700 pl-4 space-y-4">
                {post.replies.map((reply) => (
                  <div key={reply.id} className="flex gap-4">
                    <div className="flex-shrink-0">
                      <div className="h-10 w-10 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold dark:bg-slate-700 dark:text-slate-300">
                        {reply.user.name.charAt(0)}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-slate-900 dark:text-slate-100">{reply.user.name}</span>
                        <span className="text-sm text-slate-500 dark:text-slate-400">{formatDate(reply.last_activity_at)}</span>
                        {reply.is_solution && <Badge variant="success" size="sm">Solution</Badge>}
                      </div>
                      <div className="prose prose-slate dark:prose-invert max-w-none text-sm">
                        <div className="whitespace-pre-wrap">{reply.content}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}