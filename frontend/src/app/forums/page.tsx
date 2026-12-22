'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';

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
  user: { id: number; name: string; avatar: string | null };
}

interface PaginatedResponse<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export default function ForumsPage() {
  const [forums, setForums] = useState<Forum[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  useEffect(() => {
    const fetchForums = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.append('page', String(pagination.current_page));
        params.append('per_page', '20');
        if (search) params.append('search', search);
        if (courseFilter) params.append('course', courseFilter);
        if (typeFilter) params.append('type', typeFilter);

        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/forums?${params}`
        );
        const data = await res.json();
        if (data.success) {
          setForums(data.data.data);
          setPagination({
            current_page: data.data.current_page,
            last_page: data.data.last_page,
            total: data.data.total,
          });
        }
      } catch (error) {
        console.error('Failed to fetch forums:', error);
        // Mock data
        setForums([
          {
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
          },
          {
            id: 2,
            title: 'Web Development Bootcamp - Q&A',
            description: 'Ask questions about the Complete Web Development Bootcamp course',
            type: 'qna',
            course_id: 1,
            course: { id: 1, title: 'Complete Web Development Bootcamp', slug: 'complete-web-development-bootcamp' },
            is_pinned: true,
            is_locked: false,
            posts_count: 89,
            last_post_at: '2025-01-14T16:45:00Z',
            last_post_by: { name: 'Sarah Johnson', avatar: null },
            created_by: { name: 'Sarah Johnson', avatar: null },
          },
          {
            id: 3,
            title: 'Data Science Study Group',
            description: 'Weekly study sessions for Data Science with Python learners',
            type: 'study_group',
            course_id: 2,
            course: { id: 2, title: 'Data Science with Python', slug: 'data-science-python' },
            is_pinned: false,
            is_locked: false,
            posts_count: 45,
            last_post_at: '2025-01-13T09:20:00Z',
            last_post_by: { name: 'Priya S.', avatar: null },
            created_by: { name: 'Dr. Michael Chen', avatar: null },
          },
        ]);
        setPagination({ current_page: 1, last_page: 1, total: 3 });
      } finally {
        setLoading(false);
      }
    };

    fetchForums();
  }, [pagination.current_page, search, courseFilter, typeFilter]);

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
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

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
          {/* Page Header */}
          <div className="mb-8">
            <h1 className="heading-1 mb-2 text-slate-900 dark:text-slate-50">Community Forums</h1>
            <p className="text-slate-600 dark:text-slate-400">
              Connect with fellow learners, ask questions, share insights, and grow together.
            </p>
          </div>

          {/* Filters */}
          <Card className="mb-6">
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1">
                  <Input
                    placeholder="Search forums..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <Select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  options={[
                    { value: '', label: 'All Types' },
                    { value: 'general', label: 'General' },
                    { value: 'announcements', label: 'Announcements' },
                    { value: 'qna', label: 'Q&A' },
                    { value: 'study_group', label: 'Study Groups' },
                  ]}
                  placeholder="All Types"
                  className="w-full sm:w-48"
                />
                <Select
                  value={courseFilter}
                  onChange={(e) => setCourseFilter(e.target.value)}
                  options={[
                    { value: '', label: 'All Courses' },
                    { value: '1', label: 'Web Development Bootcamp' },
                    { value: '2', label: 'Data Science with Python' },
                  ]}
                  placeholder="All Courses"
                  className="w-full sm:w-48"
                />
              </div>
            </CardContent>
          </Card>

          {/* Forums List */}
          {loading ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <Card key={i} className="animate-pulse">
                  <CardContent className="flex items-center gap-4 p-4">
                    <div className="h-12 w-12 rounded-full bg-slate-200 dark:bg-slate-700" />
                    <div className="flex-1 space-y-2">
                      <div className="h-5 bg-slate-200 dark:bg-slate-700 rounded w-1/3" />
                      <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-1/2" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : forums.length === 0 ? (
            <Card className="p-12 text-center">
              <svg className="mx-auto h-16 w-16 text-slate-300 dark:text-slate-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              <h2 className="heading-4 mb-2 text-slate-900 dark:text-slate-50">No forums found</h2>
              <p className="text-slate-600 dark:text-slate-400 mb-6">Try adjusting your filters or search terms</p>
            </Card>
          ) : (
            <div className="space-y-4">
              {forums.map((forum) => (
                <Link key={forum.id} href={`/forums/${forum.id}`} className="card-hover block">
                  <CardContent className="flex flex-col sm:flex-row sm:items-center gap-4 p-4">
                    {/* Forum Icon */}
                    <div className="flex-shrink-0 h-12 w-12 rounded-xl bg-primary-100 flex items-center justify-center text-primary-600 dark:bg-primary-900/30 dark:text-primary-400">
                      {forum.type === 'announcements' ? (
                        <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                        </svg>
                      ) : forum.type === 'qna' ? (
                        <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      ) : forum.type === 'study_group' ? (
                        <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                      ) : (
                        <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                      )}
                    </div>

                    {/* Forum Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <h2 className="font-semibold text-slate-900 dark:text-slate-50 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
                          {forum.title}
                        </h2>
                        {forum.is_pinned && (
                          <Badge variant="warning" size="sm">Pinned</Badge>
                        )}
                        {forum.is_locked && (
                          <Badge variant="danger" size="sm">Locked</Badge>
                        )}
                        {getTypeBadge(forum.type)}
                      </div>
                      {forum.description && (
                        <p className="text-sm text-slate-600 dark:text-slate-400 mb-2 line-clamp-2">
                          {forum.description}
                        </p>
                      )}
                      {forum.course && (
                        <Link
                          href={`/courses/${forum.course.slug}`}
                          className="inline-flex items-center gap-1 text-sm text-primary-600 dark:text-primary-400 hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                          </svg>
                          {forum.course.title}
                        </Link>
                      )}
                    </div>

                    {/* Stats */}
                    <div className="flex flex-col items-end sm:items-center gap-2 text-sm text-slate-500 dark:text-slate-400 w-full sm:w-auto">
                      <div className="flex items-center gap-1">
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                        <span>{forum.posts_count} posts</span>
                      </div>
                      {forum.last_post_at && (
                        <div className="flex items-center gap-1">
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <span>{formatDate(forum.last_post_at)}</span>
                        </div>
                      )}
                      {forum.last_post_by && (
                        <div className="flex items-center gap-1">
                          <div className="h-6 w-6 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 text-xs font-medium dark:bg-primary-900/30 dark:text-primary-400">
                            {forum.last_post_by.name.charAt(0)}
                          </div>
                          <span className="truncate max-w-[100px]">{forum.last_post_by.name}</span>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Link>
              ))}
            </div>
          )}

          {/* Pagination */}
          {pagination.last_page > 1 && (
            <div className="mt-8 flex items-center justify-center gap-2">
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
      </main>

      <Footer />
    </div>
  );
}