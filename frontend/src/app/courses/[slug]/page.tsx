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
  description: string;
  thumbnail: string | null;
  preview_video_url: string | null;
  instructor: { id: number; name: string; avatar: string | null; headline: string | null; bio: string | null };
  category: { id: number; name: string; slug: string };
  level: 'beginner' | 'intermediate' | 'advanced';
  duration_minutes: number;
  lessons_count: number;
  price_type: 'free' | 'paid' | 'subscription';
  price: number;
  sale_price: number | null;
  sale_ends_at: string | null;
  learning_objectives: string[] | null;
  prerequisites: string[] | null;
  skills_gained: string[] | null;
  target_audience: string[] | null;
  has_certificate: boolean;
  passing_score: number;
  reviews_avg_rating: number;
  reviews_count: number;
  is_featured: boolean;
  modules: Module[];
}

interface Module {
  id: number;
  title: string;
  description: string | null;
  sort_order: number;
  is_published: boolean;
  lessons: Lesson[];
}

interface Lesson {
  id: number;
  title: string;
  description: string | null;
  type: string;
  video_duration_seconds: number;
  is_free_preview: boolean;
  is_published: boolean;
  sort_order: number;
}

export default function CourseDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'curriculum' | 'instructor' | 'reviews'>('overview');

  useEffect(() => {
    params.then(({ slug }) => {
      fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/courses/${slug}`)
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            setCourse(data.data.course);
          }
        })
        .catch(() => {
          // Mock data
          setCourse({
            id: 1,
            title: 'Complete Web Development Bootcamp',
            slug: 'complete-web-development-bootcamp',
            short_description: 'Learn HTML, CSS, JavaScript, React, Node.js and more',
            description: 'This comprehensive course covers everything you need to become a full-stack web developer. Starting from the basics of HTML and CSS, you\'ll progress through JavaScript, React, Node.js, databases, and deployment. By the end, you\'ll have built multiple real-world projects for your portfolio.',
            thumbnail: null,
            preview_video_url: null,
            instructor: {
              id: 1,
              name: 'Sarah Johnson',
              avatar: null,
              headline: 'Senior Full-Stack Developer & Instructor',
              bio: 'Sarah has 10+ years of experience building web applications for Fortune 500 companies. She has taught over 50,000 students worldwide and is passionate about making coding accessible to everyone.',
            },
            category: { id: 1, name: 'Web Development', slug: 'web-development' },
            level: 'beginner',
            duration_minutes: 3600,
            lessons_count: 120,
            price_type: 'paid',
            price: 89.99,
            sale_price: 49.99,
            sale_ends_at: '2025-12-31T23:59:59Z',
            learning_objectives: [
              'Build responsive websites with HTML5 and CSS3',
              'Create interactive web applications with JavaScript',
              'Build modern UIs with React and hooks',
              'Develop REST APIs with Node.js and Express',
              'Work with databases (SQL and MongoDB)',
              'Deploy applications to the cloud',
            ],
            prerequisites: ['Basic computer literacy', 'No prior coding experience required'],
            skills_gained: ['HTML5', 'CSS3', 'JavaScript', 'React', 'Node.js', 'Express', 'MongoDB', 'Git', 'Deployment'],
            target_audience: ['Complete beginners', 'Career changers', 'Students', 'Entrepreneurs'],
            has_certificate: true,
            passing_score: 70,
            reviews_avg_rating: 4.8,
            reviews_count: 12450,
            is_featured: true,
            modules: [
              {
                id: 1,
                title: 'Getting Started with Web Development',
                description: 'Learn the fundamentals of how the web works and set up your development environment.',
                sort_order: 1,
                is_published: true,
                lessons: [
                  { id: 1, title: 'Course Introduction', description: null, type: 'video', video_duration_seconds: 600, is_free_preview: true, is_published: true, sort_order: 1 },
                  { id: 2, title: 'How the Web Works', description: null, type: 'video', video_duration_seconds: 900, is_free_preview: true, is_published: true, sort_order: 2 },
                  { id: 3, title: 'Setting Up Your Development Environment', description: null, type: 'video', video_duration_seconds: 1200, is_free_preview: false, is_published: true, sort_order: 3 },
                  { id: 4, title: 'Introduction to HTML', description: null, type: 'video', video_duration_seconds: 1800, is_free_preview: false, is_published: true, sort_order: 4 },
                ],
              },
              {
                id: 2,
                title: 'HTML & CSS Fundamentals',
                description: 'Master the building blocks of web pages.',
                sort_order: 2,
                is_published: true,
                lessons: [
                  { id: 5, title: 'HTML Structure and Semantics', description: null, type: 'video', video_duration_seconds: 2400, is_free_preview: false, is_published: true, sort_order: 1 },
                  { id: 6, title: 'CSS Basics and Box Model', description: null, type: 'video', video_duration_seconds: 2100, is_free_preview: false, is_published: true, sort_order: 2 },
                  { id: 7, title: 'Flexbox and Grid Layout', description: null, type: 'video', video_duration_seconds: 2700, is_free_preview: false, is_published: true, sort_order: 3 },
                  { id: 8, title: 'Responsive Design Principles', description: null, type: 'video', video_duration_seconds: 1800, is_free_preview: false, is_published: true, sort_order: 4 },
                  { id: 9, title: 'Project: Build a Landing Page', description: null, type: 'assignment', video_duration_seconds: 0, is_free_preview: false, is_published: true, sort_order: 5 },
                ],
              },
              {
                id: 3,
                title: 'JavaScript Essentials',
                description: 'Learn the programming language of the web.',
                sort_order: 3,
                is_published: true,
                lessons: [
                  { id: 10, title: 'Variables, Data Types, and Operators', description: null, type: 'video', video_duration_seconds: 1800, is_free_preview: false, is_published: true, sort_order: 1 },
                  { id: 11, title: 'Control Flow and Functions', description: null, type: 'video', video_duration_seconds: 2100, is_free_preview: false, is_published: true, sort_order: 2 },
                  { id: 12, title: 'DOM Manipulation', description: null, type: 'video', video_duration_seconds: 2400, is_free_preview: false, is_published: true, sort_order: 3 },
                  { id: 13, title: 'Async JavaScript and Fetch API', description: null, type: 'video', video_duration_seconds: 2700, is_free_preview: false, is_published: true, sort_order: 4 },
                ],
              },
            ],
          });
        })
        .finally(() => setLoading(false));
    });
  }, [params]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="animate-pulse space-y-8">
              <div className="h-8 bg-slate-200 dark:bg-slate-700 rounded w-1/3" />
              <div className="grid gap-8 lg:grid-cols-3">
                <div className="lg:col-span-2 h-96 bg-slate-200 dark:bg-slate-700 rounded-xl" />
                <div className="space-y-4">
                  <div className="h-48 bg-slate-200 dark:bg-slate-700 rounded-xl" />
                  <div className="h-32 bg-slate-200 dark:bg-slate-700 rounded-xl" />
                </div>
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h1 className="heading-2 mb-4">Course Not Found</h1>
            <Link href="/courses"><Button>Browse Courses</Button></Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0 ? `${mins}:${secs.toString().padStart(2, '0')}` : `0:${secs.toString().padStart(2, '0')}`;
  };

  const getTotalDuration = () => {
    return course.modules.reduce((total, module) => {
      return total + module.lessons.reduce((sum, lesson) => sum + lesson.video_duration_seconds, 0);
    }, 0);
  };

  const getEffectivePrice = () => {
    if (course.sale_price && course.sale_ends_at && new Date(course.sale_ends_at) > new Date()) {
      return course.sale_price;
    }
    return course.price;
  };

  const isOnSale = () => {
    return course.sale_price && course.sale_ends_at && new Date(course.sale_ends_at) > new Date() && course.sale_price < course.price;
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1">
        {/* Course Header */}
        <section className="bg-slate-50 py-12 lg:py-16 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-3">
              {/* Thumbnail */}
              <div className="lg:col-span-1">
                <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                  {course.thumbnail ? (
                    <img src={course.thumbnail} alt={course.title} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <svg className="h-24 w-24 text-slate-300 dark:text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                    </div>
                  )}
                  {course.preview_video_url && (
                    <button className="absolute inset-0 flex items-center justify-center bg-black/30 hover:bg-black/40 transition-colors" aria-label="Play preview">
                      <svg className="h-16 w-16 text-white" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </button>
                  )}
                  {isOnSale() && (
                    <div className="absolute top-3 left-3">
                      <Badge variant="danger">-{Math.round((1 - (course.sale_price || 0) / course.price) * 100)}%</Badge>
                    </div>
                  )}
                </div>
              </div>

              {/* Course Info */}
              <div className="lg:col-span-2">
                <div className="flex items-center gap-2 mb-4 flex-wrap">
                  <Link href={`/categories/${course.category.slug}`}>
                    <Badge variant="outline" size="sm">{course.category.name}</Badge>
                  </Link>
                  <Badge variant="outline" size="sm" className="capitalize">{course.level}</Badge>
                  {course.has_certificate && (
                    <Badge variant="success" size="sm">
                      <svg className="h-3 w-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                      Certificate
                    </Badge>
                  )}
                </div>

                <h1 className="heading-1 mb-4 text-slate-900 dark:text-slate-50">{course.title}</h1>

                <p className="text-body-lg text-slate-600 dark:text-slate-400 mb-6">{course.short_description}</p>

                {/* Rating & Meta */}
                <div className="flex flex-wrap items-center gap-6 mb-6">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <svg key={i} className={`h-5 w-5 ${i < Math.floor(course.reviews_avg_rating || 4.8) ? 'text-yellow-500 fill-current' : 'text-slate-300 dark:text-slate-600'}`} viewBox="0 0 20 20" aria-hidden="true">
                          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                        </svg>
                      ))}
                    </div>
                    <span className="font-semibold text-slate-900 dark:text-slate-50">{(course.reviews_avg_rating || 4.8).toFixed(1)}</span>
                    <span className="text-slate-500 dark:text-slate-400">({course.reviews_count.toLocaleString()} reviews)</span>
                  </div>
                  <div className="flex items-center gap-4 text-sm text-slate-600 dark:text-slate-400">
                    <span className="flex items-center gap-1">
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      {Math.floor(getTotalDuration() / 3600)}h {Math.floor((getTotalDuration() % 3600) / 60)}m
                    </span>
                    <span className="flex items-center gap-1">
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                      </svg>
                      {course.lessons_count} lessons
                    </span>
                  </div>
                </div>

                {/* Price & Enroll Button */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-6 border-t border-slate-200 dark:border-slate-700">
                  <div className="flex items-baseline gap-3">
                    {isOnSale() && (
                      <span className="text-xl font-bold text-slate-900 dark:text-slate-50">${getEffectivePrice().toFixed(2)}</span>
                    )}
                    <span className={`text-3xl font-bold ${course.price_type === 'free' ? 'text-green-600' : 'text-slate-900 dark:text-slate-50'}`}>
                      {course.price_type === 'free' ? 'Free' : `$${getEffectivePrice().toFixed(2)}`}
                    </span>
                    {isOnSale() && (
                      <span className="text-sm text-slate-500 dark:text-slate-400 line-through">${course.price.toFixed(2)}</span>
                    )}
                    {course.price_type === 'subscription' && (
                      <span className="text-sm text-primary-600 dark:text-primary-400">Included with subscription</span>
                    )}
                  </div>
                  <Button size="lg" className="w-full sm:w-auto" onClick={() => alert('Enrollment flow would open here')}>
                    {course.price_type === 'free' ? 'Enroll for Free' : 'Buy Now'}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Tabs */}
        <section className="py-8">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="border-b border-slate-200 dark:border-slate-800">
              <nav className="flex gap-8" aria-label="Course tabs">
                {[
                  { id: 'overview', label: 'Overview' },
                  { id: 'curriculum', label: 'Curriculum' },
                  { id: 'instructor', label: 'Instructor' },
                  { id: 'reviews', label: `Reviews (${course.reviews_count.toLocaleString()})` },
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
                  </button>
                ))}
              </nav>
            </div>

            {/* Tab Panels */}
            <div className="mt-8">
              {activeTab === 'overview' && (
                <div className="prose prose-slate dark:prose-invert max-w-none">
                  <h2 className="heading-3 mb-4">What You'll Learn</h2>
                  <ul className="space-y-2 mb-8">
                    {course.learning_objectives?.map((objective, i) => (
                      <li key={i} className="flex items-start gap-3">
                        <svg className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                        <span>{objective}</span>
                      </li>
                    ))}
                  </ul>

                  {course.prerequisites && course.prerequisites.length > 0 && (
                    <div className="mb-8">
                      <h3 className="heading-4 mb-3">Prerequisites</h3>
                      <ul className="space-y-2">
                        {course.prerequisites.map((prereq, i) => (
                          <li key={i} className="flex items-start gap-3">
                            <svg className="h-5 w-5 text-primary-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                            </svg>
                            <span>{prereq}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {course.skills_gained && course.skills_gained.length > 0 && (
                    <div className="mb-8">
                      <h3 className="heading-4 mb-3">Skills You'll Gain</h3>
                      <div className="flex flex-wrap gap-2">
                        {course.skills_gained.map((skill) => (
                          <Badge key={skill} variant="outline">{skill}</Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {course.target_audience && course.target_audience.length > 0 && (
                    <div>
                      <h3 className="heading-4 mb-3">Who This Course Is For</h3>
                      <ul className="space-y-2">
                        {course.target_audience.map((audience, i) => (
                          <li key={i} className="flex items-start gap-3">
                            <svg className="h-5 w-5 text-purple-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                            <span>{audience}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'curriculum' && (
                <div className="space-y-6">
                  {course.modules.map((module, moduleIndex) => (
                    <Card key={module.id} className="overflow-hidden">
                      <div className="bg-slate-50 dark:bg-slate-800/50 px-6 py-4 border-b border-slate-200 dark:border-slate-700">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-medium text-primary-600 dark:text-primary-400">
                              Module {moduleIndex + 1}
                            </span>
                            <h3 className="font-semibold text-slate-900 dark:text-slate-50">{module.title}</h3>
                          </div>
                          <div className="flex items-center gap-4 text-sm text-slate-500 dark:text-slate-400">
                            <span>{module.lessons.length} lessons</span>
                            <span>{Math.floor(module.lessons.reduce((sum, l) => sum + l.video_duration_seconds, 0) / 60)} min</span>
                          </div>
                        </div>
                        {module.description && (
                          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{module.description}</p>
                        )}
                      </div>
                      <div className="divide-y divide-slate-200 dark:divide-slate-700">
                        {module.lessons.map((lesson, lessonIndex) => (
                          <div key={lesson.id} className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-100 text-primary-600 text-sm font-medium dark:bg-primary-900/30 dark:text-primary-400">
                              {lessonIndex + 1}
                            </span>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <h4 className="font-medium text-slate-900 dark:text-slate-50 truncate">{lesson.title}</h4>
                                {lesson.is_free_preview && (
                                  <Badge variant="outline" size="sm">Free Preview</Badge>
                                )}
                              </div>
                              {lesson.description && (
                                <p className="text-sm text-slate-500 dark:text-slate-400 truncate">{lesson.description}</p>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
                              <span className="capitalize">{lesson.type}</span>
                              {lesson.video_duration_seconds > 0 && (
                                <span>{formatDuration(lesson.video_duration_seconds)}</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </Card>
                  ))}
                </div>
              )}

              {activeTab === 'instructor' && (
                <Card className="p-6">
                  <div className="flex flex-col md:flex-row gap-8">
                    <div className="flex items-center gap-4 md:items-start">
                      <div className="h-24 w-24 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-bold text-3xl dark:bg-primary-900/30 dark:text-primary-400">
                        {course.instructor.name.charAt(0)}
                      </div>
                      <div>
                        <h3 className="heading-4 text-slate-900 dark:text-slate-50">{course.instructor.name}</h3>
                        {course.instructor.headline && (
                          <p className="text-primary-600 dark:text-primary-400 mt-1">{course.instructor.headline}</p>
                        )}
                        <div className="mt-4 flex items-center gap-4 text-sm text-slate-500 dark:text-slate-400">
                          <span className="flex items-center gap-1">
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                            </svg>
                            4.8 (12K reviews)
                          </span>
                          <span className="flex items-center gap-1">
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                            150K students
                          </span>
                          <span className="flex items-center gap-1">
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                            </svg>
                            12 courses
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="prose prose-slate dark:prose-invert mt-6 md:mt-0">
                      <h4 className="heading-4 mb-3">About the Instructor</h4>
                      <p>{course.instructor.bio || 'Experienced instructor passionate about teaching and helping students achieve their goals.'}</p>
                    </div>
                  </div>
                </Card>
              )}

              {activeTab === 'reviews' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="heading-3">Student Reviews</h3>
                    <div className="flex items-center gap-4">
                      <div className="text-3xl font-bold text-slate-900 dark:text-slate-50">{(course.reviews_avg_rating || 4.8).toFixed(1)}</div>
                      <div className="flex gap-0.5">
                        {[...Array(5)].map((_, i) => (
                          <svg key={i} className={`h-6 w-6 ${i < Math.floor(course.reviews_avg_rating || 4.8) ? 'text-yellow-500 fill-current' : 'text-slate-300 dark:text-slate-600'}`} viewBox="0 0 20 20" aria-hidden="true">
                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                          </svg>
                        ))}
                      </div>
                      <span className="text-slate-500 dark:text-slate-400">({course.reviews_count.toLocaleString()} reviews)</span>
                    </div>
                  </div>

                  {/* Mock reviews */}
                  {[
                    { author: 'Alex M.', rating: 5, date: '2 weeks ago', content: 'Absolutely phenomenal course! Sarah explains everything so clearly. The projects are challenging but rewarding. Got my first dev job 2 months after completing this.' },
                    { author: 'Priya S.', rating: 5, date: '1 month ago', content: 'Best investment I\'ve made in my education. The curriculum is comprehensive and up-to-date. Sarah responds to questions quickly. Highly recommend!' },
                    { author: 'Jordan K.', rating: 4, date: '2 months ago', content: 'Great content overall. Some sections could be updated for newer React versions, but the fundamentals are solid. Good value for money.' },
                  ].map((review, index) => (
                    <Card key={index} className="p-6">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-medium dark:bg-primary-900/30 dark:text-primary-400">
                            {review.author.charAt(0)}
                          </div>
                          <div>
                            <div className="font-medium text-slate-900 dark:text-slate-50">{review.author}</div>
                            <div className="text-sm text-slate-500 dark:text-slate-400">{review.date}</div>
                          </div>
                        </div>
                        <div className="flex gap-0.5">
                          {[...Array(5)].map((_, i) => (
                            <svg key={i} className={`h-5 w-5 ${i < review.rating ? 'text-yellow-500 fill-current' : 'text-slate-300 dark:text-slate-600'}`} viewBox="0 0 20 20" aria-hidden="true">
                              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                            </svg>
                          ))}
                        </div>
                      </div>
                      <p className="mt-4 text-slate-700 dark:text-slate-300">{review.content}</p>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}