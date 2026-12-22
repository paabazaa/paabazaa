'use client';

import { Suspense, useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';

interface Course {
  id: number;
  title: string;
  slug: string;
  short_description: string;
  thumbnail: string | null;
  instructor: { name: string };
  category: { name: string; slug: string };
  level: string;
  duration_minutes: number;
  lessons_count: number;
  price_type: string;
  price: number;
  sale_price: number | null;
  reviews_avg_rating: number;
  reviews_count: number;
}

interface LearningPath {
  id: number;
  title: string;
  slug: string;
  short_description: string | null;
  thumbnail: string | null;
  difficulty: string;
  estimated_hours: number;
  courses_count: number;
}

interface Instructor {
  id: number;
  name: string;
  profile?: { headline: string | null; avatar: string | null };
  taught_courses_count: number;
  avg_rating: number;
}

interface ForumPost {
  id: number;
  title: string | null;
  content: string;
  forum: { id: number; title: string };
  user: { name: string; avatar: string | null };
  created_at: string;
}

interface SearchResults {
  courses: Course[];
  learning_paths: LearningPath[];
  instructors: Instructor[];
  forums: ForumPost[];
  total: number;
}

interface TrendingCourse {
  id: number;
  slug: string;
  title: string;
  thumbnail: string | null;
  category?: { name?: string | null };
}

const TYPES = [
  { value: 'all', label: 'All' },
  { value: 'courses', label: 'Courses' },
  { value: 'paths', label: 'Learning Paths' },
  { value: 'instructors', label: 'Instructors' },
  { value: 'forums', label: 'Community' },
];

const SORT_OPTIONS = [
  { value: 'relevance', label: 'Relevance' },
  { value: 'popular', label: 'Most Popular' },
  { value: 'rating', label: 'Highest Rated' },
  { value: 'newest', label: 'Newest' },
  { value: 'price_low', label: 'Price: Low to High' },
  { value: 'price_high', label: 'Price: High to Low' },
];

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

function SearchPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialQuery = searchParams.get('q') || '';
  const initialType = searchParams.get('type') || 'all';
  const initialCategory = searchParams.get('category') || '';
  const initialLevel = searchParams.get('level') || '';
  const initialPriceType = searchParams.get('price_type') || '';
  const initialSort = searchParams.get('sort') || 'relevance';

  const [query, setQuery] = useState(initialQuery);
  const [type, setType] = useState(initialType);
  const category = initialCategory;
  const [level, setLevel] = useState(initialLevel);
  const [priceType, setPriceType] = useState(initialPriceType);
  const [sort, setSort] = useState(initialSort);
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [popularSearches, setPopularSearches] = useState<string[]>([]);
  const [trendingCourses, setTrendingCourses] = useState<TrendingCourse[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const fetchResults = useCallback(async () => {
    if (!query.trim()) {
      setResults({ courses: [], learning_paths: [], instructors: [], forums: [], total: 0 });
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append('q', query);
      params.append('type', type);
      if (category) params.append('category', category);
      if (level) params.append('level', level);
      if (priceType) params.append('price_type', priceType);
      params.append('sort', sort);
      params.append('limit', '20');

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/search?${params}`
      );
      const data = await response.json();
      if (data.success) {
        setResults(data.data);
      }
    } catch (error) {
      console.error('Search failed:', error);
    } finally {
      setLoading(false);
    }
  }, [query, type, category, level, priceType, sort]);

  const fetchSuggestions = async (value: string) => {
    if (value.length < 2) {
      setSuggestions([]);
      return;
    }
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/search/suggestions?q=${encodeURIComponent(value)}&limit=8`
      );
      const data = (await response.json()) as { success?: boolean; data?: Array<{ text: string }> };
      if (data.success) {
        setSuggestions((data.data ?? []).map(suggestion => suggestion.text));
      }
    } catch (error) {
      console.error('Suggestions failed:', error);
    }
  };

  const fetchPopularSearches = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/search/popular`
      );
      const data = (await response.json()) as { success?: boolean; data?: string[] };
      if (data.success) setPopularSearches(data.data ?? []);
    } catch (error) {
      console.error('Popular searches failed:', error);
    }
  };

  const fetchTrendingCourses = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/search/trending`
      );
      const data = (await response.json()) as { success?: boolean; data?: { courses?: TrendingCourse[] } };
      if (data.success) setTrendingCourses(data.data?.courses ?? []);
    } catch (error) {
      console.error('Trending courses failed:', error);
    }
  };

  const handleSearch = (newQuery?: string) => {
    const searchQuery = newQuery ?? query;
    if (!searchQuery.trim()) return;

    const params = new URLSearchParams();
    params.set('q', searchQuery);
    params.set('type', type);
    if (category) params.set('category', category);
    if (level) params.set('level', level);
    if (priceType) params.set('price_type', priceType);
    params.set('sort', sort);

    router.push(`/search?${params.toString()}`);
    setShowSuggestions(false);
  };

  const handleSuggestionClick = (suggestion: string) => {
    setQuery(suggestion);
    handleSearch(suggestion);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
      inputRef.current?.blur();
    }
  };

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  };

  const getEffectivePrice = (course: Course) => {
    if (course.sale_price && course.sale_price < course.price) return course.sale_price;
    return course.price;
  };

  useEffect(() => {
    if (initialQuery) {
      // Fetching results updates state only after the asynchronous response.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      fetchResults();
    }
    fetchPopularSearches();
    fetchTrendingCourses();
    // Search is triggered by URL query/filter changes, not every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery, initialType, initialCategory, initialLevel, initialPriceType, initialSort]);

  useEffect(() => {
    if (query.length >= 2) {
      // Suggestions update state only after the asynchronous request resolves.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      fetchSuggestions(query);
    }
  }, [query]);

  // Update URL when filters change
  useEffect(() => {
    if (initialQuery) {
      const params = new URLSearchParams();
      params.set('q', query);
      params.set('type', type);
      if (category) params.set('category', category);
      if (level) params.set('level', level);
      if (priceType) params.set('price_type', priceType);
      params.set('sort', sort);
      router.replace(`/search?${params.toString()}`, { scroll: false });
    }
    // URL updates are driven by filter changes; query submission is handled by handleSearch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, category, level, priceType, sort, router]);

  if (!initialQuery && !query) {
    // Show search landing page
    return (
      <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
        <Header />
        <main className="flex-1 flex items-center justify-center py-20">
          <div className="container mx-auto px-4 max-w-3xl text-center">
            <h1 className="heading-1 mb-4 text-slate-900 dark:text-slate-50">Search LearnHub</h1>
            <p className="text-body-lg text-slate-600 dark:text-slate-400 mb-8">
              Find courses, learning paths, instructors, and community discussions
            </p>

            <div className="relative max-w-2xl mx-auto mb-12">
              <Input
                ref={inputRef}
                placeholder="What do you want to learn?"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setShowSuggestions(true); }}
                onKeyDown={handleKeyDown}
                onFocus={() => query.length >= 2 && setShowSuggestions(true)}
                className="text-lg py-4 pr-12"
              />
              <Button
                className="absolute right-3 top-1/2 -translate-y-1/2"
                onClick={() => handleSearch()}
                size="lg"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </Button>
            </div>

            {showSuggestions && query.length >= 2 && suggestions.length > 0 && (
              <div className="absolute z-50 w-full max-w-2xl mx-auto mt-2">
                <Card className="overflow-hidden">
                  <ul className="py-2">
                    {suggestions.map((suggestion) => (
                      <li key={suggestion}>
                        <button
                          onClick={() => handleSuggestionClick(suggestion)}
                          className="w-full px-4 py-3 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors"
                        >
                          <svg className="inline h-4 w-4 mr-2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                          </svg>
                          {suggestion}
                        </button>
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>
            )}

            {/* Popular Searches */}
            {popularSearches.length > 0 && (
              <div className="mb-12">
                <h3 className="heading-4 mb-4 text-slate-900 dark:text-slate-50">Popular Searches</h3>
                <div className="flex flex-wrap gap-2 justify-center">
                  {popularSearches.map((search) => (
                    <Button
                      key={search}
                      variant="ghost"
                      size="sm"
                      className="h-auto px-4 py-2"
                      onClick={() => handleSearch(search)}
                    >
                      {search}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Trending Courses */}
            {trendingCourses.length > 0 && (
              <div>
                <h3 className="heading-4 mb-4 text-slate-900 dark:text-slate-50">Trending Courses</h3>
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {trendingCourses.slice(0, 6).map((course) => (
                    <Link key={course.id} href={`/courses/${course.slug}`} className="card-hover">
                      <div className="aspect-video bg-slate-100 dark:bg-slate-800 rounded-t-xl overflow-hidden">
                        {course.thumbnail ? (
                          <img src={course.thumbnail} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center">
                            <svg className="h-16 w-16 text-slate-300 dark:text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                          </div>
                        )}
                      </div>
                      <div className="p-4">
                          <h4 className="font-semibold text-slate-900 dark:text-slate-50 line-clamp-1">{course.title}</h4>
                          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{course.category?.name}</p>
                        </div>
                      </Link>
                    ))}
                </div>
              </div>
            )}
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // Show search results
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <Header />

      <main className="flex-1">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Search Header */}
          <div className="mb-8">
            <div className="relative max-w-3xl mx-auto mb-6">
              <Input
                ref={inputRef}
                placeholder="Search courses, paths, instructors..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                onFocus={() => query.length >= 2 && setShowSuggestions(true)}
                className="text-lg py-3 pr-12"
              />
              <Button
                className="absolute right-3 top-1/2 -translate-y-1/2"
                onClick={() => handleSearch()}
                size="lg"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </Button>
            </div>

            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute z-50 w-full max-w-3xl mx-auto mt-1">
                <Card className="overflow-hidden">
                  <ul className="py-2">
                    {suggestions.map((suggestion) => (
                      <li key={suggestion}>
                        <button
                          onClick={() => handleSuggestionClick(suggestion)}
                          className="w-full px-4 py-3 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors"
                        >
                          <svg className="inline h-4 w-4 mr-2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                          </svg>
                          {suggestion}
                        </button>
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>
            )}

            <div className="text-center text-slate-600 dark:text-slate-400">
              {results !== null && (
                <>
                  <span>{results.total} results for &ldquo;{query}&rdquo;</span>
                  <span className="mx-2">·</span>
                  <span>{loading ? 'Searching...' : 'Done'}</span>
                </>
              )}
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-4 mb-6">
            <Select
              value={type}
              onChange={(e) => { setType(e.target.value); handleSearch(); }}
              options={TYPES}
              placeholder="All Types"
              className="w-full sm:w-40"
            />
            <Select
              value={level}
              onChange={(e) => { setLevel(e.target.value); handleSearch(); }}
              options={LEVELS}
              placeholder="All Levels"
              className="w-full sm:w-40"
            />
            <Select
              value={priceType}
              onChange={(e) => { setPriceType(e.target.value); handleSearch(); }}
              options={PRICE_TYPES}
              placeholder="All Prices"
              className="w-full sm:w-40"
            />
            <Select
              value={sort}
              onChange={(e) => { setSort(e.target.value); handleSearch(); }}
              options={SORT_OPTIONS}
              placeholder="Relevance"
              className="w-full sm:w-48"
            />
          </div>

          {/* Results Tabs */}
          {results && (
            <div className="border-b border-slate-200 dark:border-slate-800 mb-6">
              <nav className="flex gap-8" aria-label="Result types">
                {[
                  { id: 'courses', label: `Courses (${results.courses.length})`, count: results.courses.length },
                  { id: 'paths', label: `Learning Paths (${results.learning_paths.length})`, count: results.learning_paths.length },
                  { id: 'instructors', label: `Instructors (${results.instructors.length})`, count: results.instructors.length },
                  { id: 'forums', label: `Community (${results.forums.length})`, count: results.forums.length },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setType(tab.id)}
                    className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                      type === tab.id
                        ? 'border-primary-600 text-primary-600 dark:text-primary-400'
                        : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </nav>
            </div>
          )}

          {/* Courses Results */}
          {(type === 'courses' || type === 'all') && results && results.courses.length > 0 && (
            <section className="mb-12" aria-labelledby="courses-heading">
              <h2 id="courses-heading" className="heading-3 mb-6 text-slate-900 dark:text-slate-50">Courses</h2>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {results.courses.map((course) => (
                  <article key={course.id} className="card-hover">
                    <Link href={`/courses/${course.slug}`}>
                      <div className="relative aspect-video overflow-hidden rounded-t-xl bg-slate-100 dark:bg-slate-800">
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
                          {course.sale_price && course.sale_price < course.price && (
                            <Badge variant="danger" size="sm">-{Math.round((1 - course.sale_price / course.price) * 100)}%</Badge>
                          )}
                          <Badge variant={course.price_type === 'free' ? 'success' : 'default'} size="sm">
                            {course.price_type === 'free' ? 'Free' : `$${getEffectivePrice(course)}`}
                          </Badge>
                        </div>
                      </div>
                    </Link>
                    <div className="p-5">
                      <div className="flex items-center gap-2 mb-3">
                        <Link href={`/categories/${course.category.slug}`}>
                          <Badge variant="outline" size="sm">{course.category.name}</Badge>
                        </Link>
                        <Badge variant="outline" size="sm" className="capitalize">{course.level}</Badge>
                      </div>
                      <h3 className="font-semibold text-slate-900 dark:text-slate-50 mb-2 line-clamp-1">
                        <Link href={`/courses/${course.slug}`}>{course.title}</Link>
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400 mb-4 line-clamp-2">{course.short_description}</p>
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
                          <span className="text-slate-500 dark:text-slate-400">({course.reviews_count.toLocaleString()})</span>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Learning Paths Results */}
          {(type === 'paths' || type === 'all') && results && results.learning_paths.length > 0 && (
            <section className="mb-12" aria-labelledby="paths-heading">
              <h2 id="paths-heading" className="heading-3 mb-6 text-slate-900 dark:text-slate-50">Learning Paths</h2>
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {results.learning_paths.map((path) => (
                  <Link key={path.id} href={`/learning-paths/${path.slug}`} className="card-hover overflow-hidden">
                    <div className="relative aspect-video overflow-hidden bg-slate-100 dark:bg-slate-800">
                      {path.thumbnail ? (
                        <img src={path.thumbnail} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <svg className="h-16 w-16 text-slate-300 dark:text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                          </svg>
                        </div>
                      )}
                      <div className="absolute top-3 right-3">
                        <Badge variant="default" size="sm" className="capitalize">{path.difficulty}</Badge>
                      </div>
                    </div>
                    <div className="p-5">
                      <h3 className="font-semibold text-slate-900 dark:text-slate-50 mb-2">{path.title}</h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400 mb-4 line-clamp-2">{path.short_description || ''}</p>
                      <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500 dark:text-slate-400 mb-4">
                        <span>{path.courses_count} courses</span>
                        <span>{path.estimated_hours}h</span>
                      </div>
                      <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-700">
                        <Badge variant="success" size="sm">Certificate</Badge>
                        <Button variant="ghost" size="sm">View Path →</Button>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Instructors Results */}
          {(type === 'instructors' || type === 'all') && results && results.instructors.length > 0 && (
            <section className="mb-12" aria-labelledby="instructors-heading">
              <h2 id="instructors-heading" className="heading-3 mb-6 text-slate-900 dark:text-slate-50">Instructors</h2>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {results.instructors.map((instructor) => (
                  <Link key={instructor.id} href={`/instructors/${instructor.id}`} className="card-hover">
                    <CardContent className="p-5 flex items-center gap-4">
                      <div className="h-16 w-16 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-bold text-2xl dark:bg-primary-900/30 dark:text-primary-400">
                        {instructor.name.charAt(0)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-slate-900 dark:text-slate-50">{instructor.name}</h3>
                        {instructor.profile?.headline && (
                          <p className="text-sm text-primary-600 dark:text-primary-400">{instructor.profile.headline}</p>
                        )}
                        <div className="flex items-center gap-4 mt-2 text-sm text-slate-500 dark:text-slate-400">
                          <span>{instructor.taught_courses_count} courses</span>
                          <span className="flex items-center gap-1">
                            <svg className="h-4 w-4 text-yellow-500 fill-current" viewBox="0 0 20 20" aria-hidden="true">
                              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                            </svg>
                            {instructor.avg_rating?.toFixed(1) || '4.8'}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Forums Results */}
          {(type === 'forums' || type === 'all') && results && results.forums.length > 0 && (
            <section aria-labelledby="forums-heading">
              <h2 id="forums-heading" className="heading-3 mb-6 text-slate-900 dark:text-slate-50">Community Discussions</h2>
              <div className="space-y-4">
                {results.forums.map((post) => (
                  <Link key={post.id} href={`/forums/${post.forum.id}?post=${post.id}`} className="card-hover block">
                    <CardContent className="p-4 flex flex-col sm:flex-row sm:items-start gap-4">
                      <div className="flex-shrink-0 h-10 w-10 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-medium dark:bg-slate-700 dark:text-slate-300">
                        {post.user.name.charAt(0)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {post.title && (
                            <h3 className="font-semibold text-slate-900 dark:text-slate-50">{post.title}</h3>
                          )}
                          <Badge variant="outline" size="sm">{post.forum.title}</Badge>
                        </div>
                        <p className="text-slate-600 dark:text-slate-400 mb-2 line-clamp-2">{post.content}</p>
                        <div className="flex items-center gap-4 text-sm text-slate-500 dark:text-slate-400">
                          <span className="font-medium">{post.user.name}</span>
                          <span>·</span>
                          <time>{new Date(post.created_at).toLocaleDateString()}</time>
                        </div>
                      </div>
                    </CardContent>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* No Results */}
          {results && results.total === 0 && !loading && (
            <div className="text-center py-16">
              <svg className="mx-auto h-16 w-16 text-slate-300 dark:text-slate-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h3 className="heading-4 mb-2 text-slate-900 dark:text-slate-50">No results found</h3>
              <p className="text-slate-600 dark:text-slate-400 mb-6">Try adjusting your search or filters</p>
              <Button variant="outline" onClick={() => { setQuery(''); handleSearch(''); }}>Clear Search</Button>
            </div>
          )}

          {/* Loading */}
          {loading && (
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
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center text-slate-600">Loading search…</main>}>
      <SearchPageContent />
    </Suspense>
  );
}
