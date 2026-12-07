'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';

interface LearningPath {
  id: number;
  title: string;
  slug: string;
  description: string;
  short_description: string | null;
  thumbnail: string | null;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimated_hours: number;
  courses_count: number;
  has_certificate: boolean;
  is_featured: boolean;
  learning_outcomes: string[] | null;
  prerequisites: string[] | null;
  courses: Course[];
}

interface Course {
  id: number;
  title: string;
  slug: string;
  thumbnail: string | null;
  instructor: { name: string };
  duration_minutes: number;
  lessons_count: number;
}

export default function LearningPathsPage() {
  const [paths, setPaths] = useState<LearningPath[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<'all' | 'featured'>('all');

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/learning-paths`)
      .then(res => res.json())
      .then(data => {
        if (data.success) setPaths(data.data);
      })
      .catch(() => {
        // Mock data
        setPaths([
          {
            id: 1,
            title: 'Full-Stack Web Development',
            slug: 'full-stack-web-development',
            description: 'Master the complete web development stack from frontend to backend. Build production-ready applications.',
            short_description: 'Complete path from HTML/CSS to full-stack applications',
            thumbnail: null,
            difficulty: 'beginner',
            estimated_hours: 120,
            courses_count: 6,
            has_certificate: true,
            is_featured: true,
            learning_outcomes: ['Build responsive websites', 'Create REST APIs', 'Deploy to cloud', 'Database design'],
            prerequisites: ['Basic computer literacy'],
            courses: [
              { id: 1, title: 'HTML & CSS Fundamentals', slug: 'html-css-fundamentals', thumbnail: null, instructor: { name: 'Sarah Johnson' }, duration_minutes: 600, lessons_count: 20 },
              { id: 2, title: 'JavaScript Essentials', slug: 'javascript-essentials', thumbnail: null, instructor: { name: 'Alex Rodriguez' }, duration_minutes: 800, lessons_count: 25 },
              { id: 3, title: 'React Masterclass', slug: 'react-masterclass', thumbnail: null, instructor: { name: 'Maria Chen' }, duration_minutes: 1200, lessons_count: 35 },
              { id: 4, title: 'Node.js Backend Development', slug: 'nodejs-backend', thumbnail: null, instructor: { name: 'James Wilson' }, duration_minutes: 1000, lessons_count: 30 },
              { id: 5, title: 'Database Design & SQL', slug: 'database-sql', thumbnail: null, instructor: { name: 'Lisa Park' }, duration_minutes: 600, lessons_count: 20 },
              { id: 6, title: 'Deployment & DevOps Basics', slug: 'deployment-devops', thumbnail: null, instructor: { name: 'David Kim' }, duration_minutes: 400, lessons_count: 15 },
            ],
          },
          {
            id: 2,
            title: 'Data Science & Machine Learning',
            slug: 'data-science-ml',
            description: 'From data analysis to machine learning models. Learn Python, statistics, and ML algorithms.',
            short_description: 'Complete data science journey from basics to ML',
            thumbnail: null,
            difficulty: 'intermediate',
            estimated_hours: 150,
            courses_count: 7,
            has_certificate: true,
            is_featured: true,
            learning_outcomes: ['Data analysis with pandas', 'Statistical modeling', 'ML algorithms', 'Model deployment'],
            prerequisites: ['Basic Python', 'High school math'],
            courses: [
              { id: 7, title: 'Python for Data Science', slug: 'python-data-science', thumbnail: null, instructor: { name: 'Dr. Michael Chen' }, duration_minutes: 800, lessons_count: 25 },
              { id: 8, title: 'Statistics & Probability', slug: 'statistics-probability', thumbnail: null, instructor: { name: 'Prof. Anna Kowalski' }, duration_minutes: 600, lessons_count: 20 },
              { id: 9, title: 'Machine Learning Fundamentals', slug: 'ml-fundamentals', thumbnail: null, instructor: { name: 'Dr. Michael Chen' }, duration_minutes: 1200, lessons_count: 35 },
              { id: 10, title: 'Deep Learning with TensorFlow', slug: 'deep-learning-tensorflow', thumbnail: null, instructor: { name: 'Dr. Michael Chen' }, duration_minutes: 1000, lessons_count: 30 },
              { id: 11, title: 'Data Visualization', slug: 'data-visualization', thumbnail: null, instructor: { name: 'Sarah Johnson' }, duration_minutes: 400, lessons_count: 15 },
              { id: 12, title: 'ML Model Deployment', slug: 'ml-deployment', thumbnail: null, instructor: { name: 'David Kim' }, duration_minutes: 400, lessons_count: 12 },
              { id: 13, title: 'Capstone Project', slug: 'ml-capstone', thumbnail: null, instructor: { name: 'Dr. Michael Chen' }, duration_minutes: 600, lessons_count: 10 },
            ],
          },
          {
            id: 3,
            title: 'Cybersecurity Professional',
            slug: 'cybersecurity-professional',
            description: 'Comprehensive cybersecurity training from fundamentals to advanced penetration testing.',
            short_description: 'Complete cybersecurity career path',
            thumbnail: null,
            difficulty: 'advanced',
            estimated_hours: 200,
            courses_count: 8,
            has_certificate: true,
            is_featured: false,
            learning_outcomes: ['Network security', 'Ethical hacking', 'Incident response', 'Compliance'],
            prerequisites: ['Networking basics', 'Linux command line'],
            courses: [
              { id: 14, title: 'Network Security Fundamentals', slug: 'network-security', thumbnail: null, instructor: { name: 'Security Expert' }, duration_minutes: 800, lessons_count: 25 },
              { id: 15, title: 'Ethical Hacking & Penetration Testing', slug: 'ethical-hacking', thumbnail: null, instructor: { name: 'Security Expert' }, duration_minutes: 1200, lessons_count: 35 },
              { id: 16, title: 'Incident Response & Forensics', slug: 'incident-response', thumbnail: null, instructor: { name: 'Security Expert' }, duration_minutes: 800, lessons_count: 20 },
            ],
          },
        ]);
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredPaths = activeFilter === 'featured' ? paths.filter(p => p.is_featured) : paths;

  const formatDuration = (hours: number) => {
    if (hours < 100) return `${hours} hours`;
    return `${Math.floor(hours / 100) * 100}+ hours`;
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1">
        {/* Page Header */}
        <section className="bg-slate-50 py-12 lg:py-16 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <h1 className="heading-1 mb-4 text-slate-900 dark:text-slate-50">Learning Paths</h1>
              <p className="text-body-lg text-slate-600 dark:text-slate-400">
                Structured programs designed to take you from beginner to job-ready. Each path includes multiple courses, hands-on projects, and a career certificate.
              </p>
            </div>
          </div>
        </section>

        {/* Learning Paths Grid */}
        <section className="py-12 lg:py-16">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            {/* Filter Tabs */}
            <div className="flex gap-4 mb-8 flex-wrap">
              <button
                onClick={() => setActiveFilter('all')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activeFilter === 'all'
                    ? 'bg-primary-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                All Paths ({paths.length})
              </button>
              <button
                onClick={() => setActiveFilter('featured')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activeFilter === 'featured'
                    ? 'bg-primary-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                Featured ({paths.filter(p => p.is_featured).length})
              </button>
            </div>

            {loading ? (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {[...Array(6)].map((_, i) => (
                  <Card key={i} className="animate-pulse overflow-hidden">
                    <div className="aspect-video bg-slate-200 dark:bg-slate-700" />
                    <div className="p-5 space-y-4">
                      <div className="h-5 bg-slate-200 dark:bg-slate-700 rounded w-1/4" />
                      <div className="h-6 bg-slate-200 dark:bg-slate-700 rounded w-3/4" />
                      <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-full" />
                      <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-2/3" />
                    </div>
                  </Card>
                ))}
              </div>
            ) : filteredPaths.length === 0 ? (
              <div className="text-center py-16">
                <svg className="mx-auto h-16 w-16 text-slate-300 dark:text-slate-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                <h3 className="heading-4 mb-2 text-slate-900 dark:text-slate-50">No learning paths found</h3>
                <p className="text-slate-600 dark:text-slate-400">Check back soon for new programs</p>
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {filteredPaths.map((path) => (
                  <Link key={path.id} href={`/learning-paths/${path.slug}`} className="card-hover overflow-hidden flex flex-col h-full">
                    <div className="relative aspect-video overflow-hidden bg-slate-100 dark:bg-slate-800">
                      {path.thumbnail ? (
                        <img src={path.thumbnail} alt={path.title} className="h-full w-full object-cover transition-transform duration-300 hover:scale-105" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <svg className="h-16 w-16 text-slate-300 dark:text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                          </svg>
                        </div>
                      )}
                      <div className="absolute top-3 right-3 flex flex-col gap-2">
                        <Badge variant="default" size="sm" className="capitalize">{path.difficulty}</Badge>
                        {path.is_featured && <Badge variant="warning" size="sm">Featured</Badge>}
                      </div>
                    </div>

                    <div className="p-5 flex-1 flex flex-col">
                      <h3 className="heading-4 mb-2 text-slate-900 dark:text-slate-50 hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
                        {path.title}
                      </h3>

                      <p className="text-sm text-slate-600 dark:text-slate-400 mb-4 flex-1 line-clamp-2">
                        {path.short_description || path.description.slice(0, 120)}...
                      </p>

                      {/* Stats */}
                      <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500 dark:text-slate-400 mb-4">
                        <span className="flex items-center gap-1">
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                          </svg>
                          {path.courses_count} courses
                        </span>
                        <span className="flex items-center gap-1">
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          {formatDuration(path.estimated_hours)}
                        </span>
                      </div>

                      {/* Learning Outcomes Preview */}
                      {path.learning_outcomes && path.learning_outcomes.length > 0 && (
                        <div className="mb-4">
                          <h4 className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2 uppercase tracking-wider">What you'll learn</h4>
                          <div className="flex flex-wrap gap-1.5">
                            {path.learning_outcomes.slice(0, 4).map((outcome) => (
                              <Badge key={outcome} variant="outline" size="sm">{outcome}</Badge>
                            ))}
                            {path.learning_outcomes.length > 4 && (
                              <Badge variant="outline" size="sm">+{path.learning_outcomes.length - 4} more</Badge>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Footer */}
                      <div className="pt-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
                        {path.has_certificate && (
                          <Badge variant="success" size="sm">
                            <svg className="h-3 w-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                            </svg>
                            Certificate
                          </Badge>
                        )}
                        <Button variant="ghost" size="sm" className="text-primary-600 dark:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-900/20">
                          View Path
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        </Button>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Why Learning Paths */}
        <section className="bg-slate-50 py-20 lg:py-28 dark:bg-slate-900">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mx-auto mb-16 max-w-2xl text-center">
              <h2 className="heading-2 mb-4 text-slate-900 dark:text-slate-50">
                Why Choose a Learning Path?
              </h2>
              <p className="text-body-lg text-slate-600 dark:text-slate-400">
                Structured, comprehensive programs that guide you from zero to job-ready
              </p>
            </div>

            <div className="grid gap-8 md:grid-cols-3">
              {[
                {
                  icon: (
                    <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  ),
                  title: 'Structured Curriculum',
                  description: 'Courses arranged in logical sequence with prerequisites. No guessing what to learn next.',
                },
                {
                  icon: (
                    <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  ),
                  title: 'Hands-On Projects',
                  description: 'Real-world projects in every course. Build a portfolio that proves your skills to employers.',
                },
                {
                  icon: (
                    <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                  ),
                  title: 'Career Certificate',
                  description: 'Earn a verified certificate upon completion. Share on LinkedIn and validate your expertise.',
                },
                {
                  icon: (
                    <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                  ),
                  title: 'Expert Instructors',
                  description: 'Learn from industry professionals with real-world experience at top tech companies.',
                },
                {
                  icon: (
                    <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  ),
                  title: 'Flexible Learning',
                  description: 'Self-paced with lifetime access. Learn on your schedule, revisit anytime.',
                },
                {
                  icon: (
                    <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
                    </svg>
                  ),
                  title: 'Job-Ready Skills',
                  description: 'Curriculum designed with hiring managers. Learn exactly what employers are looking for.',
                },
              ].map((feature, index) => (
                <Card key={index} className="p-6 text-center">
                  <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-100 text-primary-600 dark:bg-primary-900/30 dark:text-primary-400">
                    {feature.icon}
                  </div>
                  <h3 className="heading-4 mb-2 text-slate-900 dark:text-slate-50">{feature.title}</h3>
                  <p className="text-body text-slate-600 dark:text-slate-400">{feature.description}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="bg-primary-600 py-20 lg:py-28">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="heading-2 mb-4 text-white">
              Start Your Career Transformation Today
            </h2>
            <p className="text-body-lg text-primary-100 mx-auto mb-10 max-w-2xl">
              Choose a learning path and get unlimited access to all courses. Build real projects, earn certificates, and launch your new career.
            </p>
            <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link href="/learning-paths/full-stack-web-development">
                <Button size="lg" variant="secondary" className="w-full sm:w-auto bg-white text-primary-600 hover:bg-primary-50">
                  Explore Full-Stack Path
                </Button>
              </Link>
              <Link href="/learning-paths">
                <Button size="lg" variant="outline" className="w-full sm:w-auto border-white text-white hover:bg-primary-700">
                  View All Paths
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