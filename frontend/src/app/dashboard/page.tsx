'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';

interface Enrollment {
  id: number;
  course: {
    id: number;
    title: string;
    slug: string;
    thumbnail: string | null;
    instructor: { name: string };
    category: { name: string };
    duration_minutes: number;
    lessons_count: number;
    price_type: string;
  };
  status: string;
  overall_progress: number;
  last_lesson_id: number | null;
  last_accessed_at: string | null;
  enrolled_at: string;
  completed_at?: string | null;
}

interface Certificate {
  id: number;
  certificate_number: string;
  course_title: string;
  instructor_name: string | null;
  issued_at: string;
  verification_url: string;
  pdf_path: string | null;
}

interface LearningPathEnrollment {
  id: number;
  learning_path: {
    id: number;
    title: string;
    slug: string;
    thumbnail: string | null;
    difficulty: string;
    courses_count: number;
    has_certificate?: boolean;
  };
  overall_progress: number;
  completed_courses_count: number;
}

interface DashboardStats {
  total_courses: number;
  completed_courses: number;
  in_progress_courses: number;
  total_learning_hours: number;
  certificates_earned: number;
  current_streak: number;
  longest_streak: number;
}

interface Activity {
  id: number;
  type: string;
  description: string;
  created_at: string;
  course?: { title: string; slug: string };
  lesson?: { title: string };
}

export default function DashboardPage() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [learningPaths, setLearningPaths] = useState<LearningPathEnrollment[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    total_courses: 0,
    completed_courses: 0,
    in_progress_courses: 0,
    total_learning_hours: 0,
    certificates_earned: 0,
    current_streak: 0,
    longest_streak: 0,
  });
  const [recentActivity, setRecentActivity] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [studentNumber, setStudentNumber] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'learning' | 'certificates' | 'paths' | 'activity'>('learning');

  // The student's own ID, shown under the page title.
  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    if (!token) return;
    fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((json) => setStudentNumber(json?.data?.user?.student_number ?? null))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const fetchDashboard = async () => {
      const token = localStorage.getItem('auth_token');
      if (!token) return;

      try {
        const [enrollRes, certRes, pathRes, statsRes, activityRes] = await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/dashboard/enrollments`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/certificates`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/dashboard/learning-paths`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/dashboard/stats`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/dashboard/activity`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        const [enrollData, certData, pathData, statsData, activityData] = await Promise.all([
          enrollRes.json(),
          certRes.json(),
          pathRes.json(),
          statsRes.json(),
          activityRes.json(),
        ]);

        if (enrollData.success) setEnrollments(enrollData.data);
        if (certData.success) setCertificates(certData.data);
        if (pathData.success) setLearningPaths(pathData.data);
        if (statsData.success) setStats(statsData.data);
        if (activityData.success) setRecentActivity(activityData.data);
      } catch (error) {
        console.error('Failed to fetch dashboard:', error);
        // Set mock data for development
        setEnrollments([
          {
            id: 1,
            course: { id: 1, title: 'Complete Web Development Bootcamp', slug: 'complete-web-development-bootcamp', thumbnail: null, instructor: { name: 'Sarah Johnson' }, category: { name: 'Web Development' }, duration_minutes: 3600, lessons_count: 120, price_type: 'paid' },
            status: 'active',
            overall_progress: 45,
            last_lesson_id: 15,
            last_accessed_at: '2025-01-15T10:30:00Z',
            enrolled_at: '2025-01-01T00:00:00Z',
          },
          {
            id: 2,
            course: { id: 2, title: 'Data Science with Python', slug: 'data-science-python', thumbnail: null, instructor: { name: 'Dr. Michael Chen' }, category: { name: 'Data Science' }, duration_minutes: 2400, lessons_count: 85, price_type: 'paid' },
            status: 'active',
            overall_progress: 12,
            last_lesson_id: 8,
            last_accessed_at: '2025-01-10T14:20:00Z',
            enrolled_at: '2025-01-05T00:00:00Z',
          },
          {
            id: 3,
            course: { id: 3, title: 'React Masterclass: Advanced Patterns', slug: 'react-masterclass-advanced', thumbnail: null, instructor: { name: 'Alex Rodriguez' }, category: { name: 'Frontend Development' }, duration_minutes: 1800, lessons_count: 60, price_type: 'paid' },
            status: 'completed',
            overall_progress: 100,
            last_lesson_id: 60,
            last_accessed_at: '2025-01-08T09:15:00Z',
            enrolled_at: '2024-12-20T00:00:00Z',
          },
        ]);
        setCertificates([
          { id: 1, certificate_number: 'CERT-ABC123XYZ', course_title: 'React Masterclass: Advanced Patterns', instructor_name: 'Alex Rodriguez', issued_at: '2025-01-08', verification_url: '/verify/CERT-ABC123XYZ', pdf_path: null },
        ]);
        setLearningPaths([
          { id: 1, learning_path: { id: 1, title: 'Full-Stack Web Development', slug: 'full-stack-web-development', thumbnail: null, difficulty: 'beginner', courses_count: 6 }, overall_progress: 50, completed_courses_count: 3 },
        ]);
        setStats({
          total_courses: 3,
          completed_courses: 1,
          in_progress_courses: 2,
          total_learning_hours: 45,
          certificates_earned: 1,
          current_streak: 5,
          longest_streak: 12,
        });
        setRecentActivity([
          { id: 1, type: 'lesson_completed', description: 'Completed "Flexbox and Grid Layout"', created_at: '2025-01-15T10:30:00Z', course: { title: 'Complete Web Development Bootcamp', slug: 'complete-web-development-bootcamp' }, lesson: { title: 'Flexbox and Grid Layout' } },
          { id: 2, type: 'lesson_completed', description: 'Completed "CSS Basics and Box Model"', created_at: '2025-01-14T16:45:00Z', course: { title: 'Complete Web Development Bootcamp', slug: 'complete-web-development-bootcamp' }, lesson: { title: 'CSS Basics and Box Model' } },
          { id: 3, type: 'certificate_earned', description: 'Earned certificate for "React Masterclass: Advanced Patterns"', created_at: '2025-01-08T09:15:00Z', course: { title: 'React Masterclass: Advanced Patterns', slug: 'react-masterclass-advanced' } },
        ]);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, []);

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'lesson_completed':
        return (
          <svg className="h-5 w-5 text-green-500" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
        );
      case 'certificate_earned':
        return (
          <svg className="h-5 w-5 text-yellow-500" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
        );
      case 'course_enrolled':
        return (
          <svg className="h-5 w-5 text-blue-500" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
        );
      default:
        return (
          <svg className="h-5 w-5 text-slate-500" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
        );
    }
  };

  const inProgressCourses = enrollments.filter(e => e.status === 'active');
  const completedCourses = enrollments.filter(e => e.status === 'completed');
  // /certificates returns a paginated object; link by certificate id, not enrollment id.
  const certificateList: Certificate[] = Array.isArray(certificates)
    ? certificates
    : ((certificates as unknown as { data?: Certificate[] }).data ?? []);
  const certificatePath = (courseId: number) => {
    const match = certificateList.find((c) => (c as unknown as { course_id: number }).course_id === courseId);
    return match ? `/certificates/${match.id}` : '/dashboard/certificates';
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
          {/* Dashboard Header */}
          <div className="mb-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="heading-1 mb-2 text-slate-900 dark:text-slate-50">Dashboard</h1>
                <p className="mb-2 text-sm"><Link href="/dashboard/account" className="text-primary-600 hover:underline">Account and privacy</Link></p>
                <p className="text-slate-600 dark:text-slate-400">Track your learning progress and continue where you left off</p>
                {studentNumber && (
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                    Student ID: <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{studentNumber}</span>
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <Link href="/courses">
                  <Button variant="outline">Browse Courses</Button>
                </Link>
                <Link href="/learning-paths">
                  <Button variant="outline">Learning Paths</Button>
                </Link>
              </div>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 mb-8">
            <Card className="p-5">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-xl bg-primary-100 flex items-center justify-center text-primary-600 dark:bg-primary-900/30 dark:text-primary-400">
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{stats.total_courses}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Total Courses</p>
                </div>
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-xl bg-green-100 flex items-center justify-center text-green-600 dark:bg-green-900/30 dark:text-green-400">
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{stats.completed_courses}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Completed</p>
                </div>
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-xl bg-orange-100 flex items-center justify-center text-orange-600 dark:bg-orange-900/30 dark:text-orange-400">
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{stats.total_learning_hours}h</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Learning Hours</p>
                </div>
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-xl bg-purple-100 flex items-center justify-center text-purple-600 dark:bg-purple-900/30 dark:text-purple-400">
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{stats.certificates_earned}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Certificates</p>
                </div>
              </div>
            </Card>
          </div>

          {/* Streak */}
          <div className="grid gap-6 md:grid-cols-2 mb-8">
            <Card className="p-5">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-xl bg-red-100 flex items-center justify-center text-red-600 dark:bg-red-900/30 dark:text-red-400">
                  <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </svg>
                </div>
                <div>
                  <p className="text-3xl font-bold text-slate-900 dark:text-slate-50">{stats.current_streak}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Current Streak (days)</p>
                </div>
                <div className="ml-auto text-right">
                  <p className="text-sm text-slate-500 dark:text-slate-400">Longest: {stats.longest_streak} days</p>
                </div>
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{stats.in_progress_courses}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">In Progress</p>
                </div>
                <div className="ml-auto">
                  <Link href="/courses" className="text-primary-600 dark:text-primary-400 hover:underline text-sm font-medium">
                    Continue Learning →
                  </Link>
                </div>
              </div>
            </Card>
          </div>

          {/* Tabs */}
          <div className="border-b border-slate-200 dark:border-slate-800 mb-6">
            <nav className="flex gap-8" aria-label="Dashboard tabs">
              {[
                { id: 'learning', label: 'My Learning', count: inProgressCourses.length },
                { id: 'certificates', label: 'Certificates', count: certificates.length },
                { id: 'paths', label: 'Learning Paths', count: learningPaths.length },
                { id: 'activity', label: 'Recent Activity', count: recentActivity.length },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                    activeTab === tab.id
                      ? 'border-primary-600 text-primary-600 dark:text-primary-400'
                      : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  {tab.label}
                  {tab.count > 0 && (
                    <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-primary-100 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300">
                      {tab.count}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          </div>

          {/* Tab Panels */}
          {activeTab === 'learning' && (
            <div>
              {/* Continue Learning */}
              {inProgressCourses.length > 0 && (
                <div className="mb-8">
                  <h2 className="heading-3 mb-4 text-slate-900 dark:text-slate-50">Continue Learning</h2>
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {inProgressCourses.map((enrollment) => (
                      <Card key={enrollment.id} className="overflow-hidden hover:shadow-md transition-shadow">
                        <div className="relative aspect-video bg-slate-100 dark:bg-slate-800">
                          {enrollment.course.thumbnail ? (
                            <img src={enrollment.course.thumbnail} alt={`${enrollment.course.title} thumbnail`} className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <svg className="h-16 w-16 text-slate-300 dark:text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                              </svg>
                            </div>
                          )}
                          <div className="absolute bottom-3 left-3 right-3 bg-black/70 px-3 py-2 rounded">
                            <div className="w-full bg-slate-700 rounded-full h-2">
                              <div
                                className="bg-primary-500 h-2 rounded-full transition-all duration-300"
                                style={{ width: `${enrollment.overall_progress}%` }}
                              />
                            </div>
                            <p className="text-xs text-white mt-1 text-right">{enrollment.overall_progress.toFixed(0)}% complete</p>
                          </div>
                        </div>
                        <div className="p-4">
                          <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">{enrollment.course.category.name}</p>
                          <h3 className="font-semibold text-slate-900 dark:text-slate-50 mb-2 line-clamp-1">
                            <Link href={`/learn/${enrollment.course.slug}`}>{enrollment.course.title}</Link>
                          </h3>
                          <div className="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
                            <span>{formatDuration(enrollment.course.duration_minutes)}</span>
                            <Link
                              href={`/learn/${enrollment.course.slug}`}
                              className="text-primary-600 dark:text-primary-400 hover:underline font-medium"
                            >
                              Continue →
                            </Link>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* Completed Courses */}
              {completedCourses.length > 0 && (
                <div>
                  <h2 className="heading-3 mb-4 text-slate-900 dark:text-slate-50">Completed Courses</h2>
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {completedCourses.slice(0, 6).map((enrollment) => (
                      <Card key={enrollment.id} className="overflow-hidden">
                        <div className="relative aspect-video bg-slate-100 dark:bg-slate-800">
                          {enrollment.course.thumbnail ? (
                            <img src={enrollment.course.thumbnail} alt={`${enrollment.course.title} thumbnail`} className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <svg className="h-16 w-16 text-slate-300 dark:text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                              </svg>
                            </div>
                          )}
                          <div className="absolute top-3 right-3">
                            <Badge variant="success" size="sm">Completed</Badge>
                          </div>
                        </div>
                        <div className="p-4">
                          <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">{enrollment.course.category.name}</p>
                          <h3 className="font-semibold text-slate-900 dark:text-slate-50 mb-2 line-clamp-1">
                            <Link href={`/courses/${enrollment.course.slug}`}>{enrollment.course.title}</Link>
                          </h3>
                          <div className="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
                            <span>Completed {formatDate(enrollment.completed_at || enrollment.enrolled_at)}</span>
                            <Link
                              href={certificatePath(enrollment.course.id)}
                              className="text-primary-600 dark:text-primary-400 hover:underline font-medium"
                            >
                              View Certificate
                            </Link>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                  {completedCourses.length > 6 && (
                    <div className="mt-4 text-center">
                      <Link href="/dashboard/certificates" className="text-primary-600 dark:text-primary-400 hover:underline font-medium">
                        View all {completedCourses.length} completed courses →
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {inProgressCourses.length === 0 && completedCourses.length === 0 && (
                <Card className="p-12 text-center">
                  <svg className="mx-auto h-16 w-16 text-slate-300 dark:text-slate-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                  <h3 className="heading-4 mb-2 text-slate-900 dark:text-slate-50">No courses yet</h3>
                  <p className="text-slate-600 dark:text-slate-400 mb-6 max-w-md mx-auto">
                    Start your learning journey by exploring our course catalog. Find courses that match your goals and interests.
                  </p>
                  <Link href="/courses">
                    <Button>Browse Courses</Button>
                  </Link>
                </Card>
              )}
            </div>
          )}

          {activeTab === 'certificates' && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <h2 className="heading-3 text-slate-900 dark:text-slate-50">Your Certificates</h2>
                {certificates.length > 0 && (
                  <span className="text-sm text-slate-500 dark:text-slate-400">{certificates.length} certificate{certificates.length !== 1 ? 's' : ''} earned</span>
                )}
              </div>

              {certificates.length > 0 ? (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {certificates.map((certificate) => (
                    <Card key={certificate.id} className="overflow-hidden hover:shadow-md transition-shadow">
                      <div className="p-6">
                        <div className="flex items-start justify-between mb-4">
                          <div className="h-12 w-12 rounded-lg bg-primary-100 flex items-center justify-center text-primary-600 dark:bg-primary-900/30 dark:text-primary-400">
                            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                            </svg>
                          </div>
                          <Badge variant="success" size="sm">Verified</Badge>
                        </div>
                        <h3 className="font-semibold text-slate-900 dark:text-slate-50 mb-1">{certificate.course_title}</h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
                          Instructor: {certificate.instructor_name || 'PAABAZAA'}
                        </p>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                          Issued: {formatDate(certificate.issued_at)}
                        </p>
                        <div className="flex gap-2">
                          <Button variant="outline" size="sm" className="flex-1" onClick={() => window.open(certificate.verification_url, '_blank')}>
                            Verify
                          </Button>
                          <Button variant="outline" size="sm" className="flex-1" onClick={() => window.open(certificate.verification_url, '_blank')}>
                            Share
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card className="p-12 text-center">
                  <svg className="mx-auto h-16 w-16 text-slate-300 dark:text-slate-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  <h3 className="heading-4 mb-2 text-slate-900 dark:text-slate-50">No certificates yet</h3>
                  <p className="text-slate-600 dark:text-slate-400 mb-6 max-w-md mx-auto">
                    Complete courses with assessments to earn verified certificates. Showcase your achievements on LinkedIn and your resume.
                  </p>
                  <Link href="/courses">
                    <Button>Explore Courses</Button>
                  </Link>
                </Card>
              )}
            </div>
          )}

          {activeTab === 'paths' && (
            <div>
              <h2 className="heading-3 mb-4 text-slate-900 dark:text-slate-50">Learning Paths</h2>
              {learningPaths.length > 0 ? (
                <div className="grid gap-6">
                  {learningPaths.map((pathEnrollment) => (
                    <Card key={pathEnrollment.id} className="overflow-hidden">
                      <div className="p-6">
                        <div className="flex flex-col md:flex-row gap-6">
                          <div className="md:w-48 flex-shrink-0">
                            <div className="aspect-video rounded-lg bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              {pathEnrollment.learning_path.thumbnail ? (
                                <img src={pathEnrollment.learning_path.thumbnail} alt={`${pathEnrollment.learning_path.title} thumbnail`} className="h-full w-full object-cover" />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center">
                                  <svg className="h-12 w-12 text-slate-300 dark:text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                  </svg>
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <Badge variant="outline" size="sm" className="capitalize">{pathEnrollment.learning_path.difficulty}</Badge>
                              {pathEnrollment.learning_path.has_certificate && (
                                <Badge variant="success" size="sm">Certificate</Badge>
                              )}
                            </div>
                            <h3 className="heading-4 mb-1 text-slate-900 dark:text-slate-50">
                              <Link href={`/learning-paths/${pathEnrollment.learning_path.slug}`}>{pathEnrollment.learning_path.title}</Link>
                            </h3>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                              {pathEnrollment.learning_path.courses_count} courses • {pathEnrollment.completed_courses_count} completed
                            </p>
                            <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-3 mb-4">
                              <div
                                className="bg-primary-500 h-3 rounded-full transition-all duration-300"
                                style={{ width: `${pathEnrollment.overall_progress}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-slate-500 dark:text-slate-400">{pathEnrollment.overall_progress.toFixed(0)}% complete</span>
                              <Link
                                href={`/learning-paths/${pathEnrollment.learning_path.slug}`}
                                className="text-primary-600 dark:text-primary-400 hover:underline font-medium"
                              >
                                Continue Path →
                              </Link>
                            </div>
                          </div>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card className="p-12 text-center">
                  <svg className="mx-auto h-16 w-16 text-slate-300 dark:text-slate-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  <h3 className="heading-4 mb-2 text-slate-900 dark:text-slate-50">No learning paths yet</h3>
                  <p className="text-slate-600 dark:text-slate-400 mb-6 max-w-md mx-auto">
                    Enroll in a structured learning path to master a complete skill set from beginner to job-ready.
                  </p>
                  <Link href="/learning-paths">
                    <Button>Browse Learning Paths</Button>
                  </Link>
                </Card>
              )}
            </div>
          )}

          {activeTab === 'activity' && (
            <div>
              <h2 className="heading-3 mb-4 text-slate-900 dark:text-slate-50">Recent Activity</h2>
              {recentActivity.length > 0 ? (
                <div className="space-y-0">
                  {recentActivity.map((activity) => (
                    <div
                      key={activity.id}
                      className="flex items-start gap-4 p-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <div className="flex-shrink-0 h-10 w-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                        {getActivityIcon(activity.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-slate-900 dark:text-slate-50">{activity.description}</p>
                        <div className="flex items-center gap-4 mt-1 text-sm text-slate-500 dark:text-slate-400">
                          <time>{formatDate(activity.created_at)}</time>
                          {activity.course && (
                            <Link href={`/courses/${activity.course.slug}`} className="text-primary-600 dark:text-primary-400 hover:underline">
                              {activity.course.title}
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <Card className="p-12 text-center">
                  <p className="text-slate-600 dark:text-slate-400">No recent activity</p>
                </Card>
              )}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}