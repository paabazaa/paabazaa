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

interface Course {
  id: number;
  title: string;
  slug: string;
  short_description: string;
  thumbnail: string | null;
  status: 'draft' | 'pending_review' | 'published' | 'archived';
  price_type: 'free' | 'paid' | 'subscription';
  price: number;
  sale_price: number | null;
  duration_minutes: number;
  lessons_count: number;
  enrollments_count: number;
  reviews_avg_rating: number;
  reviews_count: number;
  created_at: string;
  published_at: string | null;
}

interface InstructorStats {
  total_courses: number;
  published_courses: number;
  draft_courses: number;
  total_students: number;
  total_revenue: number;
  average_rating: number;
  monthly_enrollments: Record<string, number>;
  monthly_revenue: Record<string, number>;
}

export default function InstructorDashboardPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [stats, setStats] = useState<InstructorStats>({
    total_courses: 0,
    published_courses: 0,
    draft_courses: 0,
    total_students: 0,
    total_revenue: 0,
    average_rating: 0,
    monthly_enrollments: {},
    monthly_revenue: {},
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'courses' | 'analytics' | 'create'>('overview');
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [filters, setFilters] = useState({ status: '', search: '' });

  useEffect(() => {
    const fetchDashboard = async () => {
      const token = localStorage.getItem('auth_token');
      if (!token) {
        window.location.href = '/login';
        return;
      }

      try {
        const [statsRes, coursesRes] = await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/instructor/analytics/overview`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/instructor/courses?page=${pagination.current_page}&per_page=10`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        const [statsData, coursesData] = await Promise.all([
          statsRes.json(),
          coursesRes.json(),
        ]);

        if (statsData.success) setStats(statsData.data);
        if (coursesData.success) {
          setCourses(coursesData.data.data);
          setPagination({
            current_page: coursesData.data.current_page,
            last_page: coursesData.data.last_page,
            total: coursesData.data.total,
          });
        }
      } catch (error) {
        console.error('Failed to fetch instructor dashboard:', error);
        // Mock data
        setStats({
          total_courses: 5,
          published_courses: 3,
          draft_courses: 2,
          total_students: 15420,
          total_revenue: 125430.50,
          average_rating: 4.7,
          monthly_enrollments: { '2025-01': 320, '2024-12': 285, '2024-11': 310 },
          monthly_revenue: { '2025-01': 2840.00, '2024-12': 2560.00, '2024-11': 2780.00 },
        });
        setCourses([
          {
            id: 1,
            title: 'Complete Web Development Bootcamp',
            slug: 'complete-web-development-bootcamp',
            short_description: 'Learn HTML, CSS, JavaScript, React, Node.js and more',
            thumbnail: null,
            status: 'published',
            price_type: 'paid',
            price: 89.99,
            sale_price: 49.99,
            duration_minutes: 3600,
            lessons_count: 120,
            enrollments_count: 12450,
            reviews_avg_rating: 4.8,
            reviews_count: 12450,
            created_at: '2024-01-15T00:00:00Z',
            published_at: '2024-02-01T00:00:00Z',
          },
          {
            id: 2,
            title: 'React Masterclass: Advanced Patterns',
            slug: 'react-masterclass-advanced',
            short_description: 'Deep dive into hooks, context, performance, and testing',
            thumbnail: null,
            status: 'published',
            price_type: 'paid',
            price: 99.99,
            sale_price: 59.99,
            duration_minutes: 1800,
            lessons_count: 60,
            enrollments_count: 5630,
            reviews_avg_rating: 4.7,
            reviews_count: 5630,
            created_at: '2024-03-10T00:00:00Z',
            published_at: '2024-04-01T00:00:00Z',
          },
          {
            id: 3,
            title: 'New Course Draft',
            slug: 'new-course-draft',
            short_description: 'Work in progress',
            thumbnail: null,
            status: 'draft',
            price_type: 'paid',
            price: 79.99,
            sale_price: null,
            duration_minutes: 0,
            lessons_count: 0,
            enrollments_count: 0,
            reviews_avg_rating: 0,
            reviews_count: 0,
            created_at: '2025-01-10T00:00:00Z',
            published_at: null,
          },
        ]);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, [pagination.current_page, filters]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
  };

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat('en-US').format(num);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'published':
        return <Badge variant="success" size="sm">Published</Badge>;
      case 'pending_review':
        return <Badge variant="warning" size="sm">Pending Review</Badge>;
      case 'draft':
        return <Badge variant="outline" size="sm">Draft</Badge>;
      case 'archived':
        return <Badge variant="danger" size="sm">Archived</Badge>;
      default:
        return <Badge variant="outline" size="sm">{status}</Badge>;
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

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <Header />

      <main className="flex-1">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
            <div>
              <h1 className="heading-1 mb-2 text-slate-900 dark:text-slate-50">Instructor Dashboard</h1>
              <p className="text-slate-600 dark:text-slate-400">Manage your courses, track performance, and grow your teaching business</p>
            </div>
            <Link href="/instructor/courses/create">
              <Button>
                <svg className="h-5 w-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Create New Course
              </Button>
            </Link>
          </div>

          {/* Tabs */}
          <div className="border-b border-slate-200 dark:border-slate-800 mb-8">
            <nav className="flex gap-8" aria-label="Instructor tabs">
              {[
                { id: 'overview', label: 'Overview', icon: (
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                  </svg>
                )},
                { id: 'courses', label: 'My Courses', icon: (
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                )},
                { id: 'analytics', label: 'Analytics', icon: (
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                )},
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`flex items-center gap-2 py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                    activeTab === tab.id
                      ? 'border-primary-600 text-primary-600 dark:text-primary-400'
                      : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          {/* Overview Tab */}
          {activeTab === 'overview' && (
            <div>
              {/* Stats Cards */}
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 mb-8">
                <Card className="p-5">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-xl bg-primary-100 flex items-center justify-center text-primary-600 dark:bg-primary-900/30 dark:text-primary-400">
                      <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477 4.5 1.253" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{formatNumber(stats.total_courses)}</p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Total Courses</p>
                    </div>
                  </div>
                </Card>

                <Card className="p-5">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-xl bg-green-100 flex items-center justify-center text-green-600 dark:bg-green-900/30 dark:text-green-400">
                      <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{formatNumber(stats.published_courses)}</p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Published</p>
                    </div>
                  </div>
                </Card>

                <Card className="p-5">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
                      <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{formatNumber(stats.total_students)}</p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Total Students</p>
                    </div>
                  </div>
                </Card>

                <Card className="p-5">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-xl bg-yellow-100 flex items-center justify-center text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400">
                      <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{formatCurrency(stats.total_revenue)}</p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Total Revenue</p>
                    </div>
                  </div>
                </Card>
              </div>

              {/* Quick Actions */}
              <Card className="mb-8">
                <CardHeader>
                  <CardTitle>Quick Actions</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-4">
                    <Link href="/instructor/courses/create">
                      <Button variant="outline">
                        <svg className="h-5 w-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        Create New Course
                      </Button>
                    </Link>
                    <Link href="/instructor/courses">
                      <Button variant="outline">
                        <svg className="h-5 w-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                        </svg>
                        Manage Courses
                      </Button>
                    </Link>
                    <Link href="/instructor/analytics">
                      <Button variant="outline">
                        <svg className="h-5 w-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                        </svg>
                        View Analytics
                      </Button>
                    </Link>
                    <Link href="/instructor/announcements">
                      <Button variant="outline">
                        <svg className="h-5 w-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                        </svg>
                        Post Announcement
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>

              {/* Recent Courses */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="heading-3 text-slate-900 dark:text-slate-50">Your Courses</h2>
                  <Link href="/instructor/courses" className="text-primary-600 dark:text-primary-400 hover:underline text-sm font-medium">
                    View All →
                  </Link>
                </div>
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {courses.slice(0, 6).map((course) => (
                    <Card key={course.id} className="overflow-hidden hover:shadow-md transition-shadow">
                      <div className="relative aspect-video bg-slate-100 dark:bg-slate-800">
                        {course.thumbnail ? (
                          <img src={course.thumbnail} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center">
                            <svg className="h-16 w-16 text-slate-300 dark:text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                          </div>
                        )}
                        <div className="absolute top-3 right-3 flex gap-2">
                          {getStatusBadge(course.status)}
                        </div>
                      </div>
                      <div className="p-4">
                        <h3 className="font-semibold text-slate-900 dark:text-slate-50 mb-2 line-clamp-1">{course.title}</h3>
                        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500 dark:text-slate-400 mb-3">
                          <span>{course.lessons_count} lessons</span>
                          <span>·</span>
                          <span>{Math.floor(course.duration_minutes / 60)}h</span>
                          <span>·</span>
                          <span>{formatNumber(course.enrollments_count)} students</span>
                        </div>
                        <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-700">
                          <div className="flex items-center gap-1">
                            <svg className="h-4 w-4 text-yellow-500 fill-current" viewBox="0 0 20 20" aria-hidden="true">
                              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                            </svg>
                            <span className="font-medium">{course.reviews_avg_rating?.toFixed(1) || '—'}</span>
                          </div>
                          <Link href={`/instructor/courses/${course.id}`} className="text-primary-600 dark:text-primary-400 hover:underline text-sm font-medium">
                            Manage →
                          </Link>
                        </div>
                      </div>
                    </Card>
                  ))}
                  {courses.length === 0 && (
                    <Card className="p-12 text-center lg:col-span-3">
                      <svg className="mx-auto h-16 w-16 text-slate-300 dark:text-slate-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477 4.5 1.253" />
                      </svg>
                      <h3 className="heading-4 mb-2 text-slate-900 dark:text-slate-50">No courses yet</h3>
                      <p className="text-slate-600 dark:text-slate-400 mb-6 max-w-md mx-auto">
                        Create your first course and start sharing your expertise with students worldwide.
                      </p>
                      <Link href="/instructor/courses/create">
                        <Button>Create Your First Course</Button>
                      </Link>
                    </Card>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Courses Tab */}
          {activeTab === 'courses' && (
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                <h2 className="heading-3 text-slate-900 dark:text-slate-50">My Courses</h2>
                <div className="flex gap-2">
                  <Input
                    placeholder="Search courses..."
                    value={filters.search}
                    onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                    className="w-64"
                  />
                  <Select
                    value={filters.status}
                    onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                    options={[
                      { value: '', label: 'All Status' },
                      { value: 'published', label: 'Published' },
                      { value: 'draft', label: 'Draft' },
                      { value: 'pending_review', label: 'Pending Review' },
                      { value: 'archived', label: 'Archived' },
                    ]}
                    placeholder="All Status"
                    className="w-40"
                  />
                </div>
              </div>

              <div className="space-y-4">
                {courses.map((course) => (
                  <Card key={course.id} className="overflow-hidden">
                    <CardContent className="p-4 sm:p-6">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                        <div className="relative h-20 w-32 sm:h-24 sm:w-40 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 flex-shrink-0">
                          {course.thumbnail ? (
                            <img src={course.thumbnail} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <svg className="h-8 w-8 text-slate-300 dark:text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                              </svg>
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold text-slate-900 dark:text-slate-50 truncate">{course.title}</h3>
                            {getStatusBadge(course.status)}
                          </div>
                          <p className="text-sm text-slate-600 dark:text-slate-400 mb-2 line-clamp-1">{course.short_description}</p>
                          <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500 dark:text-slate-400">
                            <span>{course.lessons_count} lessons</span>
                            <span>·</span>
                            <span>{Math.floor(course.duration_minutes / 60)}h {course.duration_minutes % 60}m</span>
                            <span>·</span>
                            <span>{formatNumber(course.enrollments_count)} students</span>
                            <span>·</span>
                            <span>{formatCurrency(course.price)}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 sm:ml-auto">
                          <Link href={`/instructor/courses/${course.id}`} className="btn-secondary">
                            Manage
                          </Link>
                          <Link href={`/courses/${course.slug}`} target="_blank" className="btn-outline" rel="noopener noreferrer">
                            View
                          </Link>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
                {courses.length === 0 && (
                  <Card className="p-12 text-center">
                    <svg className="mx-auto h-16 w-16 text-slate-300 dark:text-slate-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477 4.5 1.253" />
                    </svg>
                    <h3 className="heading-4 mb-2 text-slate-900 dark:text-slate-50">No courses found</h3>
                    <p className="text-slate-600 dark:text-slate-400 mb-6">Create your first course to get started</p>
                    <Link href="/instructor/courses/create">
                      <Button>Create Course</Button>
                    </Link>
                  </Card>
                )}
              </div>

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
          )}

          {/* Analytics Tab */}
          {activeTab === 'analytics' && (
            <div>
              <h2 className="heading-3 mb-6 text-slate-900 dark:text-slate-50">Analytics Overview</h2>
              <div className="grid gap-6 lg:grid-cols-2 mb-8">
                <Card>
                  <CardHeader>
                    <CardTitle>Monthly Enrollments</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64 flex items-end gap-2">
                      {Object.entries(stats.monthly_enrollments).map(([month, count]) => (
                        <div key={month} className="flex-1 flex flex-col items-center">
                          <div
                            className="w-full bg-primary-500 rounded-t transition-all duration-300 hover:bg-primary-600"
                            style={{ height: `${(count / Math.max(...Object.values(stats.monthly_enrollments))) * 100}%` }}
                          />
                          <span className="text-xs text-slate-500 dark:text-slate-400 mt-2">{month}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Monthly Revenue</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64 flex items-end gap-2">
                      {Object.entries(stats.monthly_revenue).map(([month, revenue]) => (
                        <div key={month} className="flex-1 flex flex-col items-center">
                          <div
                            className="w-full bg-green-500 rounded-t transition-all duration-300 hover:bg-green-600"
                            style={{ height: `${(revenue / Math.max(...Object.values(stats.monthly_revenue))) * 100}%` }}
                          />
                          <span className="text-xs text-slate-500 dark:text-slate-400 mt-2">{month}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Course Performance</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {courses.slice(0, 5).map((course) => (
                        <div key={course.id} className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-slate-900 dark:text-slate-50 truncate">{course.title}</p>
                            <p className="text-sm text-slate-500 dark:text-slate-400">{formatNumber(course.enrollments_count)} students</p>
                          </div>
                          <div className="flex items-center gap-4 text-right">
                            <div>
                              <p className="text-lg font-bold text-slate-900 dark:text-slate-50">{formatCurrency(course.price * course.enrollments_count)}</p>
                              <p className="text-sm text-slate-500 dark:text-slate-400">Revenue</p>
                            </div>
                            <div>
                              <p className="text-lg font-bold text-yellow-600 dark:text-yellow-400">{course.reviews_avg_rating?.toFixed(1) || '—'}</p>
                              <p className="text-sm text-slate-500 dark:text-slate-400">Rating</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Key Metrics</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="p-4 bg-primary-50 dark:bg-primary-900/20 rounded-lg">
                        <p className="text-sm text-primary-700 dark:text-primary-300">Avg. Course Rating</p>
                        <p className="text-3xl font-bold text-slate-900 dark:text-slate-50">{stats.average_rating.toFixed(1)} / 5.0</p>
                      </div>
                      <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                        <p className="text-sm text-green-700 dark:text-green-300">Published Courses</p>
                        <p className="text-3xl font-bold text-slate-900 dark:text-slate-50">{stats.published_courses}</p>
                      </div>
                      <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                        <p className="text-sm text-blue-700 dark:text-blue-300">Total Students</p>
                        <p className="text-3xl font-bold text-slate-900 dark:text-slate-50">{formatNumber(stats.total_students)}</p>
                      </div>
                      <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                        <p className="text-sm text-yellow-700 dark:text-yellow-300">Total Revenue</p>
                        <p className="text-3xl font-bold text-slate-900 dark:text-slate-50">{formatCurrency(stats.total_revenue)}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}