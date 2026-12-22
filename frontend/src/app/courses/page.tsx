'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';

interface Course {
  id: number;
  title: string;
  slug: string;
  short_description: string;
  description: string;
  thumbnail: string | null;
  instructor: { name: string; avatar: string | null };
  category: { name: string; slug: string };
  level: 'beginner' | 'intermediate' | 'advanced';
  duration_minutes: number;
  lessons_count: number;
  price_type: 'free' | 'paid' | 'subscription';
  price: number;
  sale_price: number | null;
  sale_ends_at: string | null;
  reviews_avg_rating: number;
  reviews_count: number;
  is_featured: boolean;
  skills_gained: string[] | null;
}

interface Category {
  id: number;
  children?: Category[];
  name: string;
  slug: string;
  courses_count: number;
}

interface PaginatedResponse<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

const LEVELS = [
  { value: '', label: 'All Levels' },
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
];

const PRICE_TYPES = [
  { value: '', label: 'All Prices' },
  { value: 'free', label: 'Free' },
  { value: 'paid', label: 'Paid' },
];

const SORT_OPTIONS = [
  { value: 'latest', label: 'Latest' },
  { value: 'popular', label: 'Most Popular' },
  { value: 'rating', label: 'Highest Rated' },
  { value: 'price_low', label: 'Price: Low to High' },
  { value: 'price_high', label: 'Price: High to Low' },
  { value: 'duration', label: 'Shortest Duration' },
];

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [filters, setFilters] = useState({
    search: '',
    category: '',
    level: '',
    price_type: '',
    sort: 'latest',
  });

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.append(key, value);
      });
      params.append('page', String(pagination.current_page));
      params.append('per_page', '12');

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/courses?${params}`
      );
      const data = await response.json();
      if (data.success) {
        setCourses(data.data.data);
        setPagination({
          current_page: data.data.current_page,
          last_page: data.data.last_page,
          total: data.data.total,
        });
      }
    } catch {
      // Fallback mock data
      setCourses([
        {
          id: 1,
          title: 'Complete Web Development Bootcamp',
          slug: 'complete-web-development-bootcamp',
          short_description: 'Learn HTML, CSS, JavaScript, React, Node.js and more',
          description: 'Full description...',
          thumbnail: null,
          instructor: { name: 'Sarah Johnson', avatar: null },
          category: { name: 'Web Development', slug: 'web-development' },
          level: 'beginner',
          duration_minutes: 3600,
          lessons_count: 120,
          price_type: 'paid',
          price: 89.99,
          sale_price: 49.99,
          sale_ends_at: null,
          reviews_avg_rating: 4.8,
          reviews_count: 12450,
          is_featured: true,
          skills_gained: ['HTML', 'CSS', 'JavaScript', 'React', 'Node.js'],
        },
      ]);
      setPagination({ current_page: 1, last_page: 1, total: 1 });
    } finally {
      setLoading(false);
    }
  }, [filters, pagination.current_page]);

  const fetchCategories = useCallback(async () => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/categories`);
      const data = await response.json();
      if (data.success) {
        setCategories(data.data.flatMap((cat: Category) => [cat, ...(cat.children || [])]));
      }
    } catch {
      setCategories([
        { id: 1, name: 'Web Development', slug: 'web-development', courses_count: 120 },
        { id: 2, name: 'Data Science', slug: 'data-science', courses_count: 85 },
        { id: 3, name: 'Mobile Development', slug: 'mobile-development', courses_count: 65 },
        { id: 4, name: 'DevOps & Cloud', slug: 'devops-cloud', courses_count: 55 },
        { id: 5, name: 'Cybersecurity', slug: 'cybersecurity', courses_count: 45 },
        { id: 6, name: 'UI/UX Design', slug: 'ui-ux-design', courses_count: 50 },
      ]);
    }
  }, []);

  useEffect(() => {
    fetchCourses();
    fetchCategories();
  }, [fetchCourses, fetchCategories]);

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  };

  const getEffectivePrice = (course: Course) => {
    if (course.sale_price && course.sale_ends_at && new Date(course.sale_ends_at) > new Date()) {
      return course.sale_price;
    }
    return course.price;
  };

  const isOnSale = (course: Course) => {
    return course.sale_price && course.sale_ends_at && new Date(course.sale_ends_at) > new Date() && course.sale_price < course.price;
  };

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value, page: 1 }));
    setPagination(prev => ({ ...prev, current_page: 1 }));
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1">
        {/* Page Header */}
        <section className="bg-slate-50 py-12 lg:py-16 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <h1 className="heading-1 mb-4 text-slate-900 dark:text-slate-50">Explore Courses</h1>
              <p className="text-body-lg text-slate-600 dark:text-slate-400">
                Discover 500+ expert-led courses across 15+ categories. Find the perfect course to advance your career.
              </p>
            </div>
          </div>
        </section>

        {/* Course Catalogue */}
        <section className="py-12 lg:py-16">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-4">
              {/* Filters Sidebar */}
              <aside className="lg:col-span-1">
                <div className="sticky top-24 space-y-6">
                  {/* Search */}
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-slate-50 mb-3">Search Courses</h3>
                    <Input
                      placeholder="Search courses..."
                      value={filters.search}
                      onChange={(e) => handleFilterChange('search', e.target.value)}
                      className="w-full"
                    />
                  </div>

                  {/* Category Filter */}
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-slate-50 mb-3">Categories</h3>
                    <Select
                      value={filters.category}
                      onChange={(e) => handleFilterChange('category', e.target.value)}
                      options={[
                        { value: '', label: 'All Categories' },
                        ...categories.map(cat => ({ value: cat.slug, label: `${cat.name} (${cat.courses_count})` })),
                      ]}
                      placeholder="All Categories"
                    />
                  </div>

                  {/* Level Filter */}
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-slate-50 mb-3">Level</h3>
                    <Select
                      value={filters.level}
                      onChange={(e) => handleFilterChange('level', e.target.value)}
                      options={LEVELS}
                      placeholder="All Levels"
                    />
                  </div>

                  {/* Price Filter */}
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-slate-50 mb-3">Price</h3>
                    <Select
                      value={filters.price_type}
                      onChange={(e) => handleFilterChange('price_type', e.target.value)}
                      options={PRICE_TYPES}
                      placeholder="All Prices"
                    />
                  </div>

                  {/* Sort */}
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-slate-50 mb-3">Sort By</h3>
                    <Select
                      value={filters.sort}
                      onChange={(e) => handleFilterChange('sort', e.target.value)}
                      options={SORT_OPTIONS}
                      placeholder="Latest"
                    />
                  </div>

                  {/* Clear Filters */}
                  {(filters.search || filters.category || filters.level || filters.price_type) && (
                    <Button variant="outline" className="w-full" onClick={() => {
                      setFilters({ search: '', category: '', level: '', price_type: '', sort: 'latest' });
                      setPagination(prev => ({ ...prev, current_page: 1 }));
                    }}>
                      Clear All Filters
                    </Button>
                  )}
                </div>
              </aside>

              {/* Course Grid */}
              <div className="lg:col-span-3">
                {/* Results Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                  <div className="flex items-center gap-4 text-sm text-slate-600 dark:text-slate-400">
                    <span>{pagination.total} courses found</span>
                    {filters.search && (
                      <Badge variant="outline" size="sm">
                        Search: "{filters.search}"
                      </Badge>
                    )}
                    {filters.category && (
                      <Badge variant="outline" size="sm">
                        Category: {filters.category}
                      </Badge>
                    )}
                    {filters.level && (
                      <Badge variant="outline" size="sm">
                        Level: {filters.level}
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Course Cards */}
                {loading ? (
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {[...Array(6)].map((_, i) => (
                      <article key={i} className="card animate-pulse">
                        <div className="aspect-video bg-slate-200 dark:bg-slate-700 rounded-t-xl" />
                        <div className="p-5 space-y-4">
                          <div className="h-5 bg-slate-200 dark:bg-slate-700 rounded w-1/4" />
                          <div className="h-6 bg-slate-200 dark:bg-slate-700 rounded w-3/4" />
                          <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-full" />
                          <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-2/3" />
                        </div>
                      </article>
                    ))}
                  </div>
                ) : courses.length === 0 ? (
                  <div className="text-center py-16">
                    <svg className="mx-auto h-16 w-16 text-slate-300 dark:text-slate-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <h3 className="heading-4 mb-2 text-slate-900 dark:text-slate-50">No courses found</h3>
                    <p className="text-slate-600 dark:text-slate-400 mb-6">Try adjusting your filters or search terms</p>
                    <Button variant="outline" onClick={() => {
                      setFilters({ search: '', category: '', level: '', price_type: '', sort: 'latest' });
                    }}>
                      Clear Filters
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                      {courses.map((course) => (
                        <article key={course.id} className="card-hover group">
                          <Link href={`/courses/${course.slug}`}>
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
                                {isOnSale(course) && (
                                  <Badge variant="danger" size="sm">
                                    -{Math.round((1 - (course.sale_price || 0) / course.price) * 100)}%
                                  </Badge>
                                )}
                                <Badge variant={course.price_type === 'free' ? 'success' : 'default'} size="sm">
                                  {course.price_type === 'free' ? 'Free' : `$${getEffectivePrice(course)}`}
                                </Badge>
                              </div>
                              {course.is_featured && (
                                <div className="absolute top-3 left-3">
                                  <Badge variant="warning" size="sm">Featured</Badge>
                                </div>
                              )}
                            </div>
                          </Link>

                          <div className="p-5">
                            <div className="flex items-center gap-2 mb-3 flex-wrap">
                              <Link href={`/categories/${course.category.slug}`}>
                                <Badge variant="outline" size="sm">{course.category.name}</Badge>
                              </Link>
                              <Badge variant="outline" size="sm" className="capitalize">{course.level}</Badge>
                            </div>

                            <h3 className="heading-4 mb-2 text-slate-900 dark:text-slate-50 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
                              <Link href={`/courses/${course.slug}`}>{course.title}</Link>
                            </h3>

                            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4 line-clamp-2">
                              {course.short_description}
                            </p>

                            {/* Skills */}
                            {course.skills_gained && course.skills_gained.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mb-4">
                                {course.skills_gained.slice(0, 4).map((skill) => (
                                  <Badge key={skill} variant="outline" size="sm">{skill}</Badge>
                                ))}
                                {course.skills_gained.length > 4 && (
                                  <Badge variant="outline" size="sm">+{course.skills_gained.length - 4} more</Badge>
                                )}
                              </div>
                            )}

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
                    </div>

                    {/* Pagination */}
                    {pagination.last_page > 1 && (
                      <div className="mt-10 flex items-center justify-center gap-2">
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
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}