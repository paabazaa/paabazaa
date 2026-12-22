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

interface User {
  id: number;
  name: string;
  email: string;
  role: { name: string; display_name: string };
  is_active: boolean;
  email_verified_at: string | null;
  created_at: string;
  profile?: { avatar: string | null };
}

interface PlatformStats {
  total_users: number;
  total_instructors: number;
  total_students: number;
  total_courses: number;
  published_courses: number;
  pending_courses: number;
  total_revenue: number;
  monthly_revenue: Record<string, number>;
  monthly_users: Record<string, number>;
}

interface Course {
  id: number;
  title: string;
  slug: string;
  status: string;
  price_type: string;
  price: number;
  instructor: { name: string };
  category: { name: string };
  enrollments_count: number;
  created_at: string;
}

interface Payment {
  id: number;
  payment_reference: string;
  amount: number;
  currency: string;
  status: string;
  gateway: string;
  user: { name: string; email: string };
  course?: { title: string };
  created_at: string;
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<PlatformStats>({
    total_users: 0,
    total_instructors: 0,
    total_students: 0,
    total_courses: 0,
    published_courses: 0,
    pending_courses: 0,
    total_revenue: 0,
    monthly_revenue: {},
    monthly_users: {},
  });
  const [users, setUsers] = useState<User[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'courses' | 'payments' | 'analytics'>('overview');

  useEffect(() => {
    const fetchDashboard = async () => {
      const token = localStorage.getItem('auth_token');
      if (!token) {
        window.location.href = '/login';
        return;
      }

      try {
        const [statsRes, usersRes, coursesRes, paymentsRes] = await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/admin/analytics/overview`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/admin/users?page=1&per_page=10`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/admin/courses?page=1&per_page=10`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/admin/payments?page=1&per_page=10`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        const [statsData, usersData, coursesData, paymentsData] = await Promise.all([
          statsRes.json(),
          usersRes.json(),
          coursesRes.json(),
          paymentsRes.json(),
        ]);

        if (statsData.success) setStats(statsData.data);
        if (usersData.success) setUsers(usersData.data.data);
        if (coursesData.success) setCourses(coursesData.data.data);
        if (paymentsData.success) setPayments(paymentsData.data.data);
      } catch (error) {
        console.error('Failed to fetch admin dashboard:', error);
        // Mock data
        setStats({
          total_users: 52430,
          total_instructors: 142,
          total_students: 52288,
          total_courses: 528,
          published_courses: 485,
          pending_courses: 23,
          total_revenue: 1254320.75,
          monthly_revenue: { '2025-01': 98450, '2024-12': 112300, '2024-11': 89200 },
          monthly_users: { '2025-01': 2340, '2024-12': 1980, '2024-11': 2150 },
        });
        setUsers([
          { id: 1, name: 'John Smith', email: 'john@example.com', role: { name: 'student', display_name: 'Student' }, is_active: true, email_verified_at: '2024-01-15T00:00:00Z', created_at: '2024-01-10T00:00:00Z' },
          { id: 2, name: 'Sarah Johnson', email: 'sarah@example.com', role: { name: 'instructor', display_name: 'Instructor' }, is_active: true, email_verified_at: '2023-06-20T00:00:00Z', created_at: '2023-06-15T00:00:00Z' },
          { id: 3, name: 'Admin User', email: 'admin@learnhub.com', role: { name: 'admin', display_name: 'Administrator' }, is_active: true, email_verified_at: '2023-01-01T00:00:00Z', created_at: '2023-01-01T00:00:00Z' },
        ]);
        setCourses([
          { id: 1, title: 'Complete Web Development Bootcamp', slug: 'complete-web-development-bootcamp', status: 'published', price_type: 'paid', price: 89.99, instructor: { name: 'Sarah Johnson' }, category: { name: 'Web Development' }, enrollments_count: 12450, created_at: '2024-01-15T00:00:00Z' },
          { id: 2, title: 'New Course Pending', slug: 'new-course-pending', status: 'pending_review', price_type: 'paid', price: 79.99, instructor: { name: 'New Instructor' }, category: { name: 'Data Science' }, enrollments_count: 0, created_at: '2025-01-10T00:00:00Z' },
        ]);
        setPayments([
          { id: 1, payment_reference: 'PAY-ABC123', amount: 49.99, currency: 'USD', status: 'completed', gateway: 'stripe', user: { name: 'Alex M.', email: 'alex@example.com' }, course: { title: 'Complete Web Development Bootcamp' }, created_at: '2025-01-15T10:30:00Z' },
          { id: 2, payment_reference: 'PAY-DEF456', amount: 59.99, currency: 'USD', status: 'completed', gateway: 'paystack', user: { name: 'Priya S.', email: 'priya@example.com' }, course: { title: 'React Masterclass' }, created_at: '2025-01-14T16:45:00Z' },
        ]);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, []);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
  };

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat('en-US').format(num);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const getStatusBadge = (status: string, type: 'user' | 'course' | 'payment' = 'course') => {
    if (type === 'user') {
      return status === 'active'
        ? <Badge variant="success" size="sm">Active</Badge>
        : <Badge variant="outline" size="sm">Inactive</Badge>;
    }
    if (type === 'payment') {
      switch (status) {
        case 'completed':
          return <Badge variant="success" size="sm">Completed</Badge>;
        case 'pending':
          return <Badge variant="warning" size="sm">Pending</Badge>;
        case 'failed':
          return <Badge variant="danger" size="sm">Failed</Badge>;
        case 'refunded':
          return <Badge variant="info" size="sm">Refunded</Badge>;
        default:
          return <Badge variant="outline" size="sm">{status}</Badge>;
      }
    }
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
          <div className="mb-8">
            <h1 className="heading-1 mb-2 text-slate-900 dark:text-slate-50">Admin Dashboard</h1>
            <p className="text-slate-600 dark:text-slate-400">Platform administration and management</p>
          </div>

          {/* Tabs */}
          <div className="border-b border-slate-200 dark:border-slate-800 mb-8">
            <nav className="flex gap-8 overflow-x-auto" aria-label="Admin tabs">
              {[
                { id: 'overview', label: 'Overview', icon: (
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                  </svg>
                )},
                { id: 'users', label: 'Users', icon: (
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                )},
                { id: 'courses', label: 'Courses', icon: (
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                )},
                { id: 'payments', label: 'Payments', icon: (
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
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
                  className={`flex items-center gap-2 py-4 px-1 border-b-2 font-medium text-sm transition-colors whitespace-nowrap ${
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
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{formatNumber(stats.total_users)}</p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Total Users</p>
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
                      <p className="text-sm text-slate-500 dark:text-slate-400">Published Courses</p>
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

              {/* Quick Stats */}
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 mb-8">
                <Card className="p-5">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-xl bg-purple-100 flex items-center justify-center text-purple-600 dark:bg-purple-900/30 dark:text-purple-400">
                      <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{formatNumber(stats.total_instructors)}</p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Instructors</p>
                    </div>
                  </div>
                </Card>

                <Card className="p-5">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-xl bg-indigo-100 flex items-center justify-center text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400">
                      <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{formatNumber(stats.total_students)}</p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Students</p>
                    </div>
                  </div>
                </Card>

                <Card className="p-5">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-xl bg-pink-100 flex items-center justify-center text-pink-600 dark:bg-pink-900/30 dark:text-pink-400">
                      <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{formatNumber(stats.pending_courses)}</p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Pending Review</p>
                    </div>
                  </div>
                </Card>

                <Card className="p-5">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-xl bg-orange-100 flex items-center justify-center text-orange-600 dark:bg-orange-900/30 dark:text-orange-400">
                      <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{formatNumber(stats.total_instructors)}</p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Active Instructors</p>
                    </div>
                  </div>
                </Card>
              </div>

              {/* Charts */}
              <div className="grid gap-6 lg:grid-cols-2 mb-8">
                <Card>
                  <CardHeader>
                    <CardTitle>Monthly Revenue</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64 flex items-end gap-2">
                      {Object.entries(stats.monthly_revenue).map(([month, revenue]) => (
                        <div key={month} className="flex-1 flex flex-col items-center">
                          <div
                            className="w-full bg-primary-500 rounded-t transition-all duration-300 hover:bg-primary-600"
                            style={{ height: `${(revenue / Math.max(...Object.values(stats.monthly_revenue))) * 100}%` }}
                          />
                          <span className="text-xs text-slate-500 dark:text-slate-400 mt-2">{month}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Monthly User Registrations</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64 flex items-end gap-2">
                      {Object.entries(stats.monthly_users).map(([month, users]) => (
                        <div key={month} className="flex-1 flex flex-col items-center">
                          <div
                            className="w-full bg-green-500 rounded-t transition-all duration-300 hover:bg-green-600"
                            style={{ height: `${(users / Math.max(...Object.values(stats.monthly_users))) * 100}%` }}
                          />
                          <span className="text-xs text-slate-500 dark:text-slate-400 mt-2">{month}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Recent Activity */}
              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle>Recent Users</CardTitle>
                    <Link href="/admin/users" className="text-primary-600 dark:text-primary-400 hover:underline text-sm">View All</Link>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {users.slice(0, 5).map((user) => (
                        <div key={user.id} className="flex items-center gap-4 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                          <div className="h-10 w-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-medium dark:bg-primary-900/30 dark:text-primary-400">
                            {user.name.charAt(0)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-slate-900 dark:text-slate-50 truncate">{user.name}</p>
                            <p className="text-sm text-slate-500 dark:text-slate-400 truncate">{user.email}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant={user.role.name === 'admin' ? 'danger' : user.role.name === 'instructor' ? 'success' : 'outline'} size="sm">
                              {user.role.display_name}
                            </Badge>
                            {getStatusBadge(user.is_active ? 'active' : 'inactive', 'user')}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle>Pending Courses</CardTitle>
                    <Link href="/admin/courses?status=pending_review" className="text-primary-600 dark:text-primary-400 hover:underline text-sm">View All</Link>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {courses.filter(c => c.status === 'pending_review').slice(0, 5).map((course) => (
                        <div key={course.id} className="flex items-center gap-4 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-slate-900 dark:text-slate-50 truncate">{course.title}</p>
                            <p className="text-sm text-slate-500 dark:text-slate-400">By {course.instructor.name} • {course.category.name}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant="warning" size="sm">Pending Review</Badge>
                          </div>
                        </div>
                      ))}
                      {courses.filter(c => c.status === 'pending_review').length === 0 && (
                        <p className="text-slate-500 dark:text-slate-400 text-center py-4">No pending courses</p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {/* Users Tab */}
          {activeTab === 'users' && (
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                <h2 className="heading-3 text-slate-900 dark:text-slate-50">User Management</h2>
                <div className="flex gap-2">
                  <Input placeholder="Search users..." className="w-64" />
                  <Select
                    options={[
                      { value: '', label: 'All Roles' },
                      { value: 'student', label: 'Students' },
                      { value: 'instructor', label: 'Instructors' },
                      { value: 'admin', label: 'Admins' },
                    ]}
                    placeholder="All Roles"
                    className="w-40"
                  />
                  <Select
                    options={[
                      { value: '', label: 'All Status' },
                      { value: 'active', label: 'Active' },
                      { value: 'inactive', label: 'Inactive' },
                    ]}
                    placeholder="All Status"
                    className="w-40"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left text-sm text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
                      <th className="pb-3 font-medium">User</th>
                      <th className="pb-3 font-medium">Role</th>
                      <th className="pb-3 font-medium">Status</th>
                      <th className="pb-3 font-medium">Joined</th>
                      <th className="pb-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                    {users.map((user) => (
                      <tr key={user.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="py-4">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-medium dark:bg-primary-900/30 dark:text-primary-400">
                              {user.name.charAt(0)}
                            </div>
                            <div>
                              <p className="font-medium text-slate-900 dark:text-slate-50">{user.name}</p>
                              <p className="text-sm text-slate-500 dark:text-slate-400">{user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4">
                          <Badge variant={user.role.name === 'admin' ? 'danger' : user.role.name === 'instructor' ? 'success' : 'outline'} size="sm">
                            {user.role.display_name}
                          </Badge>
                        </td>
                        <td className="py-4">
                          {getStatusBadge(user.is_active ? 'active' : 'inactive', 'user')}
                        </td>
                        <td className="py-4 text-slate-600 dark:text-slate-400">
                          {formatDate(user.created_at)}
                        </td>
                        <td className="py-4">
                          <div className="flex items-center gap-2">
                            <Button variant="ghost" size="sm" className="text-primary-600 dark:text-primary-400">Edit</Button>
                            <Button variant="ghost" size="sm" className={user.is_active ? 'text-red-600' : 'text-green-600'}>
                              {user.is_active ? 'Deactivate' : 'Activate'}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Courses Tab */}
          {activeTab === 'courses' && (
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                <h2 className="heading-3 text-slate-900 dark:text-slate-50">Course Management</h2>
                <div className="flex gap-2">
                  <Input placeholder="Search courses..." className="w-64" />
                  <Select
                    options={[
                      { value: '', label: 'All Status' },
                      { value: 'published', label: 'Published' },
                      { value: 'pending_review', label: 'Pending Review' },
                      { value: 'draft', label: 'Draft' },
                      { value: 'archived', label: 'Archived' },
                    ]}
                    placeholder="All Status"
                    className="w-48"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left text-sm text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
                      <th className="pb-3 font-medium">Course</th>
                      <th className="pb-3 font-medium">Instructor</th>
                      <th className="pb-3 font-medium">Category</th>
                      <th className="pb-3 font-medium">Status</th>
                      <th className="pb-3 font-medium">Students</th>
                      <th className="pb-3 font-medium">Price</th>
                      <th className="pb-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                    {courses.map((course) => (
                      <tr key={course.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="py-4">
                          <p className="font-medium text-slate-900 dark:text-slate-50 truncate max-w-xs">{course.title}</p>
                        </td>
                        <td className="py-4 text-slate-600 dark:text-slate-400">{course.instructor.name}</td>
                        <td className="py-4 text-slate-600 dark:text-slate-400">{course.category.name}</td>
                        <td className="py-4">{getStatusBadge(course.status)}</td>
                        <td className="py-4 text-slate-600 dark:text-slate-400">{formatNumber(course.enrollments_count)}</td>
                        <td className="py-4">
                          <span className="font-medium text-slate-900 dark:text-slate-50">{formatCurrency(course.price)}</span>
                        </td>
                        <td className="py-4">
                          <div className="flex items-center gap-2">
                            {course.status === 'pending_review' && (
                              <>
                                <Button variant="primary" size="sm" className="bg-green-600 hover:bg-green-700">Approve</Button>
                                <Button variant="outline" size="sm" className="border-red-500 text-red-600">Reject</Button>
                              </>
                            )}
                            <Button variant="ghost" size="sm" className="text-primary-600 dark:text-primary-400">View</Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Payments Tab */}
          {activeTab === 'payments' && (
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                <h2 className="heading-3 text-slate-900 dark:text-slate-50">Payment Management</h2>
                <div className="flex gap-2">
                  <Input placeholder="Search payments..." className="w-64" />
                  <Select
                    options={[
                      { value: '', label: 'All Status' },
                      { value: 'completed', label: 'Completed' },
                      { value: 'pending', label: 'Pending' },
                      { value: 'failed', label: 'Failed' },
                      { value: 'refunded', label: 'Refunded' },
                    ]}
                    placeholder="All Status"
                    className="w-40"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left text-sm text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
                      <th className="pb-3 font-medium">Reference</th>
                      <th className="pb-3 font-medium">User</th>
                      <th className="pb-3 font-medium">Course</th>
                      <th className="pb-3 font-medium">Amount</th>
                      <th className="pb-3 font-medium">Gateway</th>
                      <th className="pb-3 font-medium">Status</th>
                      <th className="pb-3 font-medium">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                    {payments.map((payment) => (
                      <tr key={payment.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="py-4 font-mono text-sm">{payment.payment_reference}</td>
                        <td className="py-4">
                          <p className="font-medium text-slate-900 dark:text-slate-50">{payment.user.name}</p>
                          <p className="text-sm text-slate-500 dark:text-slate-400">{payment.user.email}</p>
                        </td>
                        <td className="py-4 text-slate-600 dark:text-slate-400">{payment.course?.title || 'N/A'}</td>
                        <td className="py-4 font-medium text-slate-900 dark:text-slate-50">{formatCurrency(payment.amount)}</td>
                        <td className="py-4 text-slate-600 dark:text-slate-400 capitalize">{payment.gateway}</td>
                        <td className="py-4">{getStatusBadge(payment.status, 'payment')}</td>
                        <td className="py-4 text-slate-600 dark:text-slate-400">{formatDate(payment.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Analytics Tab */}
          {activeTab === 'analytics' && (
            <div>
              <h2 className="heading-3 mb-6 text-slate-900 dark:text-slate-50">Platform Analytics</h2>
              <div className="grid gap-6 lg:grid-cols-2 mb-8">
                <Card>
                  <CardHeader>
                    <CardTitle>Monthly Revenue</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64 flex items-end gap-2">
                      {Object.entries(stats.monthly_revenue).map(([month, revenue]) => (
                        <div key={month} className="flex-1 flex flex-col items-center">
                          <div
                            className="w-full bg-primary-500 rounded-t transition-all duration-300 hover:bg-primary-600"
                            style={{ height: `${(revenue / Math.max(...Object.values(stats.monthly_revenue))) * 100}%` }}
                          />
                          <span className="text-xs text-slate-500 dark:text-slate-400 mt-2">{month}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Monthly User Growth</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64 flex items-end gap-2">
                      {Object.entries(stats.monthly_users).map(([month, users]) => (
                        <div key={month} className="flex-1 flex flex-col items-center">
                          <div
                            className="w-full bg-green-500 rounded-t transition-all duration-300 hover:bg-green-600"
                            style={{ height: `${(users / Math.max(...Object.values(stats.monthly_users))) * 100}%` }}
                          />
                          <span className="text-xs text-slate-500 dark:text-slate-400 mt-2">{month}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-6 lg:grid-cols-4">
                <Card className="p-5">
                  <p className="text-sm text-slate-500 dark:text-slate-400">Total Users</p>
                  <p className="text-3xl font-bold text-slate-900 dark:text-slate-50">{formatNumber(stats.total_users)}</p>
                </Card>
                <Card className="p-5">
                  <p className="text-sm text-slate-500 dark:text-slate-400">Total Courses</p>
                  <p className="text-3xl font-bold text-slate-900 dark:text-slate-50">{formatNumber(stats.total_courses)}</p>
                </Card>
                <Card className="p-5">
                  <p className="text-sm text-slate-500 dark:text-slate-400">Published Courses</p>
                  <p className="text-3xl font-bold text-slate-900 dark:text-slate-50">{formatNumber(stats.published_courses)}</p>
                </Card>
                <Card className="p-5">
                  <p className="text-sm text-slate-500 dark:text-slate-400">Total Revenue</p>
                  <p className="text-3xl font-bold text-slate-900 dark:text-slate-50">{formatCurrency(stats.total_revenue)}</p>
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