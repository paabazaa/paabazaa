'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';

interface Course {
  id: number;
  title: string;
  slug: string;
  short_description: string;
  thumbnail: string | null;
  instructor: { name: string; avatar: string | null };
  category: { name: string };
  level: string;
  duration_minutes: number;
  lessons_count: number;
  price_type: string;
  price: number;
  sale_price: number | null;
  reviews_avg_rating: number;
  reviews_count: number;
  is_featured: boolean;
}

interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  courses_count: number;
}

export default function HomePage() {
  const [featuredCourses, setFeaturedCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [stats, setStats] = useState({
    students: 50000,
    courses: 500,
    instructors: 150,
    countries: 120,
  });

  useEffect(() => {
    // Fetch featured courses
    fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/courses/featured`)
      .then(res => res.json())
      .then(data => {
        if (data.success) setFeaturedCourses(data.data);
      })
      .catch(() => {
        // Fallback mock data
        setFeaturedCourses([
          {
            id: 1,
            title: 'Complete Web Development Bootcamp',
            slug: 'complete-web-development-bootcamp',
            short_description: 'Learn HTML, CSS, JavaScript, React, Node.js and more',
            thumbnail: null,
            instructor: { name: 'Sarah Johnson', avatar: null },
            category: { name: 'Web Development' },
            level: 'beginner',
            duration_minutes: 3600,
            lessons_count: 120,
            price_type: 'paid',
            price: 89.99,
            sale_price: 49.99,
            reviews_avg_rating: 4.8,
            reviews_count: 12450,
            is_featured: true,
          },
          {
            id: 2,
            title: 'Data Science with Python',
            slug: 'data-science-python',
            short_description: 'Master pandas, numpy, matplotlib, scikit-learn and ML',
            thumbnail: null,
            instructor: { name: 'Dr. Michael Chen', avatar: null },
            category: { name: 'Data Science' },
            level: 'intermediate',
            duration_minutes: 2400,
            lessons_count: 85,
            price_type: 'paid',
            price: 79.99,
            sale_price: null,
            reviews_avg_rating: 4.9,
            reviews_count: 8920,
            is_featured: true,
          },
          {
            id: 3,
            title: 'React Masterclass: Advanced Patterns',
            slug: 'react-masterclass-advanced',
            short_description: 'Deep dive into hooks, context, performance, and testing',
            thumbnail: null,
            instructor: { name: 'Alex Rodriguez', avatar: null },
            category: { name: 'Frontend Development' },
            level: 'advanced',
            duration_minutes: 1800,
            lessons_count: 60,
            price_type: 'paid',
            price: 99.99,
            sale_price: 59.99,
            reviews_avg_rating: 4.7,
            reviews_count: 5630,
            is_featured: true,
          },
        ]);
      });

    // Fetch categories
    fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/categories`)
      .then(res => res.json())
      .then(data => {
        if (data.success) setCategories(data.data);
      })
      .catch(() => {
        setCategories([
          { id: 1, name: 'Web Development', slug: 'web-development', description: 'Build modern websites and applications', icon: 'code', color: '#3b82f6', courses_count: 120 },
          { id: 2, name: 'Data Science', slug: 'data-science', description: 'Analyze data and build ML models', icon: 'chart-bar', color: '#10b981', courses_count: 85 },
          { id: 3, name: 'Mobile Development', slug: 'mobile-development', description: 'Create iOS and Android apps', icon: 'mobile', color: '#f59e0b', courses_count: 65 },
          { id: 4, name: 'DevOps & Cloud', slug: 'devops-cloud', description: 'Deploy and scale applications', icon: 'cloud', color: '#8b5cf6', courses_count: 55 },
          { id: 5, name: 'Cybersecurity', slug: 'cybersecurity', description: 'Protect systems and data', icon: 'shield', color: '#ef4444', courses_count: 45 },
          { id: 6, name: 'UI/UX Design', slug: 'ui-ux-design', description: 'Design beautiful user experiences', icon: 'palette', color: '#ec4899', courses_count: 50 },
        ]);
      });
  }, []);

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden pt-32 pb-20 lg:pt-40 lg:pb-28" aria-labelledby="hero-heading">
          <div className="absolute inset-0 bg-gradient-to-br from-primary-500/10 via-transparent to-purple-500/10 dark:from-primary-500/20 dark:to-purple-500/20" aria-hidden="true" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-primary-500/5 via-transparent to-transparent" aria-hidden="true" />

          <div className="relative container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-4xl text-center">
              <div className="animate-in mb-6 inline-flex items-center gap-2 rounded-full bg-primary-50 px-4 py-1.5 text-sm font-medium text-primary-700 dark:bg-primary-900/30 dark:text-primary-300">
                <span className="relative flex h-2 w-2">
                  <span className="bg-primary-500 absolute inline-flex h-full w-full animate-ping rounded-full opacity-75" />
                  <span className="bg-primary-500 relative inline-flex h-2 w-2 rounded-full" />
                </span>
                New courses added weekly • 50,000+ learners worldwide
              </div>

              <h1 id="hero-heading" className="heading-1 mb-6 text-balance text-slate-900 dark:text-slate-50">
                Master In-Demand Skills with{' '}
                <span className="text-primary-600 dark:text-primary-400">Expert-Led Courses</span>
              </h1>

              <p className="text-body-lg text-slate-600 dark:text-slate-400 mx-auto mb-10 max-w-2xl text-balance">
                Learn from industry professionals, build real projects, and earn certificates that advance your career.
                Join our global community of learners today.
              </p>

              <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
                <Link href="/courses">
                  <Button size="lg" className="w-full sm:w-auto">
                    Explore Courses
                  </Button>
                </Link>
                <Link href="/register">
                  <Button variant="outline" size="lg" className="w-full sm:w-auto">
                    Start Learning Free
                  </Button>
                </Link>
              </div>

              {/* Trust indicators */}
              <div className="mt-12 flex flex-wrap items-center justify-center gap-8 text-sm text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-1.5">
                  <svg className="h-5 w-5 text-primary-500" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  <span>30-day money-back guarantee</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <svg className="h-5 w-5 text-primary-500" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  <span>Lifetime access to courses</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <svg className="h-5 w-5 text-primary-500" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  <span>Certificate of completion</span>
                </div>
              </div>
            </div>

            {/* Hero Illustration/Stats */}
            <div className="mt-16 grid gap-8 md:grid-cols-4">
              {[
                { value: '50K+', label: 'Active Learners' },
                { value: '500+', label: 'Courses Available' },
                { value: '150+', label: 'Expert Instructors' },
                { value: '120+', label: 'Countries' },
              ].map((stat, index) => (
                <div key={index} className="animate-in text-center" style={{ animationDelay: `${index * 100}ms` }}>
                  <div className="text-3xl lg:text-4xl font-bold text-slate-900 dark:text-slate-50">{stat.value}</div>
                  <div className="mt-1 text-sm text-slate-600 dark:text-slate-400">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Categories Section */}
        <section id="categories" className="bg-white py-20 lg:py-28 dark:bg-slate-950" aria-labelledby="categories-heading">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mx-auto mb-16 max-w-2xl text-center">
              <h2 id="categories-heading" className="heading-2 mb-4 text-slate-900 dark:text-slate-50">
                Explore Categories
              </h2>
              <p className="text-body-lg text-slate-600 dark:text-slate-400">
                Find courses in the topics you're passionate about
              </p>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {categories.map((category) => (
                <Link
                  key={category.id}
                  href={`/categories/${category.slug}`}
                  className="card-hover p-6 group"
                >
                  <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary-100 text-primary-600 dark:bg-primary-900/30 dark:text-primary-400 group-hover:scale-110 transition-transform">
                    <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                    </svg>
                  </div>
                  <h3 className="heading-4 mb-1 text-slate-900 dark:text-slate-50 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
                    {category.name}
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-3 line-clamp-2">
                    {category.description || `Explore ${category.courses_count} courses in ${category.name}`}
                  </p>
                  <div className="flex items-center justify-between">
                    <Badge variant="outline" size="sm">
                      {category.courses_count} courses
                    </Badge>
                    <svg className="h-5 w-5 text-slate-400 group-hover:text-primary-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </Link>
              ))}
            </div>

            <div className="mt-10 text-center">
              <Link href="/categories" className="btn-outline inline-flex">
                View All Categories
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </div>
          </div>
        </section>

        {/* Featured Courses Section */}
        <section id="featured-courses" className="bg-slate-50 py-20 lg:py-28 dark:bg-slate-900" aria-labelledby="featured-heading">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-12">
              <div>
                <h2 id="featured-heading" className="heading-2 mb-2 text-slate-900 dark:text-slate-50">
                  Featured Courses
                </h2>
                <p className="text-body-lg text-slate-600 dark:text-slate-400">
                  Hand-picked by our learning team
                </p>
              </div>
              <Link href="/courses" className="btn-outline hidden sm:inline-flex">
                View All Courses
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featuredCourses.map((course, index) => (
                <article key={course.id} className="card-hover group">
                  <div className="relative aspect-video overflow-hidden rounded-t-xl bg-slate-100 dark:bg-slate-800">
                    {course.thumbnail ? (
                      <img
                        src={course.thumbnail}
                        alt=""
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <svg className="h-16 w-16 text-slate-300 dark:text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                      </div>
                    )}
                    <div className="absolute top-3 right-3 flex gap-2">
                      {course.sale_price && course.sale_price < course.price && (
                        <Badge variant="danger" size="sm">
                          -{Math.round((1 - course.sale_price / course.price) * 100)}%
                        </Badge>
                      )}
                      <Badge variant={course.price_type === 'free' ? 'success' : 'default'} size="sm">
                        {course.price_type === 'free' ? 'Free' : `$${course.sale_price || course.price}`}
                      </Badge>
                    </div>
                  </div>

                  <div className="p-5">
                    <div className="flex items-center gap-2 mb-3">
                      <Badge variant="outline" size="sm">{course.category.name}</Badge>
                      <Badge variant="outline" size="sm" className="capitalize">{course.level}</Badge>
                    </div>

                    <h3 className="heading-4 mb-2 text-slate-900 dark:text-slate-50 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
                      <Link href={`/courses/${course.slug}`}>{course.title}</Link>
                    </h3>

                    <p className="text-sm text-slate-600 dark:text-slate-400 mb-4 line-clamp-2">
                      {course.short_description}
                    </p>

                    <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-1 text-sm text-slate-500 dark:text-slate-400">
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>{formatDuration(course.duration_minutes)}</span>
                        <span className="mx-2">•</span>
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                        </svg>
                        <span>{course.lessons_count} lessons</span>
                      </div>
                      <div className="flex items-center gap-1 text-sm">
                        <svg className="h-4 w-4 text-yellow-500 fill-current" viewBox="0 0 20 20" aria-hidden="true">
                          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                        </svg>
                        <span className="font-medium">{course.reviews_avg_rating?.toFixed(1) || '4.8'}</span>
                        <span className="text-slate-500 dark:text-slate-400">({course.reviews_count?.toLocaleString() || '12K'})</span>
                      </div>
                    </div>
                  </div>
                </article>
              ))}

              {/* Show placeholder cards if no courses */}
              {featuredCourses.length === 0 && [...Array(3)].map((_, i) => (
                <article key={i} className="card-hover">
                  <div className="aspect-video bg-slate-200 dark:bg-slate-800 rounded-t-xl animate-pulse" />
                  <div className="p-5 space-y-4">
                    <div className="h-5 bg-slate-200 dark:bg-slate-700 rounded w-1/4 animate-pulse" />
                    <div className="h-6 bg-slate-200 dark:bg-slate-700 rounded w-3/4 animate-pulse" />
                    <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-full animate-pulse" />
                    <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-2/3 animate-pulse" />
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="bg-white py-20 lg:py-28 dark:bg-slate-950" aria-labelledby="how-it-works-heading">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mx-auto mb-16 max-w-2xl text-center">
              <h2 id="how-it-works-heading" className="heading-2 mb-4 text-slate-900 dark:text-slate-50">
                How It Works
              </h2>
              <p className="text-body-lg text-slate-600 dark:text-slate-400">
                Start learning in three simple steps
              </p>
            </div>

            <div className="grid gap-8 md:grid-cols-3">
              {[
                {
                  number: '01',
                  title: 'Choose Your Course',
                  description: 'Browse 500+ courses across 15+ categories. Filter by level, duration, price, and ratings to find your perfect match.',
                  icon: (
                    <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                    </svg>
                  ),
                },
                {
                  number: '02',
                  title: 'Learn at Your Pace',
                  description: 'Watch video lessons, complete hands-on projects, and track your progress. Learn anytime, anywhere on any device.',
                  icon: (
                    <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                  ),
                },
                {
                  number: '03',
                  title: 'Earn Certificates',
                  description: 'Complete courses and assessments to earn verified certificates. Share on LinkedIn and showcase your skills to employers.',
                  icon: (
                    <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                  ),
                },
              ].map((step, index) => (
                <div key={index} className="card p-6 text-center">
                  <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-100 text-primary-600 dark:bg-primary-900/30 dark:text-primary-400">
                    {step.icon}
                  </div>
                  <div className="mb-2 text-2xl font-bold text-primary-600 dark:text-primary-400">{step.number}</div>
                  <h3 className="heading-4 mb-2 text-slate-900 dark:text-slate-50">{step.title}</h3>
                  <p className="text-body text-slate-600 dark:text-slate-400">{step.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Testimonials */}
        <section className="bg-slate-50 py-20 lg:py-28 dark:bg-slate-900" aria-labelledby="testimonials-heading">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mx-auto mb-16 max-w-2xl text-center">
              <h2 id="testimonials-heading" className="heading-2 mb-4 text-slate-900 dark:text-slate-50">
                Trusted by Learners Worldwide
              </h2>
              <p className="text-body-lg text-slate-600 dark:text-slate-400">
                See what our students have to say about their learning journey
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {[
                {
                  quote: "LearnHub completely changed my career trajectory. I went from knowing nothing about coding to landing a frontend developer role in 6 months. The project-based approach made all the difference.",
                  author: "Sarah Mitchell",
                  role: "Frontend Developer at TechCorp",
                  avatar: null,
                  rating: 5,
                },
                {
                  quote: "The Data Science track was incredibly comprehensive. The instructors are industry experts who explain complex concepts clearly. I use what I learned every day in my new role.",
                  author: "James Chen",
                  role: "Data Scientist at Analytics Inc",
                  avatar: null,
                  rating: 5,
                },
                {
                  quote: "As a busy professional, I needed flexibility. LearnHub's self-paced courses let me learn on my schedule. The certificates helped me negotiate a 30% salary increase.",
                  author: "Maria Rodriguez",
                  role: "Project Manager at GlobalSoft",
                  avatar: null,
                  rating: 5,
                },
              ].map((testimonial, index) => (
                <div key={index} className="card p-6">
                  <div className="flex gap-1 mb-4">
                    {[...Array(testimonial.rating)].map((_, i) => (
                      <svg key={i} className="h-5 w-5 text-yellow-500 fill-current" viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                    ))}
                  </div>
                  <p className="text-body text-slate-700 dark:text-slate-300 mb-6">"{testimonial.quote}"</p>
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-medium dark:bg-primary-900/30 dark:text-primary-400">
                      {testimonial.author.charAt(0)}
                    </div>
                    <div>
                      <div className="font-medium text-slate-900 dark:text-slate-50">{testimonial.author}</div>
                      <div className="text-sm text-slate-500 dark:text-slate-400">{testimonial.role}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="bg-primary-600 py-20 lg:py-28" aria-labelledby="cta-heading">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 id="cta-heading" className="heading-2 mb-4 text-white">
              Ready to Start Your Learning Journey?
            </h2>
            <p className="text-body-lg text-primary-100 mx-auto mb-10 max-w-2xl">
              Join 50,000+ learners worldwide. Get unlimited access to all courses with a subscription or buy individual courses.
            </p>
            <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link href="/register">
                <Button size="lg" variant="secondary" className="w-full sm:w-auto bg-white text-primary-600 hover:bg-primary-50">
                  Get Started Free
                </Button>
              </Link>
              <Link href="/pricing">
                <Button size="lg" variant="outline" className="w-full sm:w-auto border-white text-white hover:bg-primary-700">
                  View Pricing
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}