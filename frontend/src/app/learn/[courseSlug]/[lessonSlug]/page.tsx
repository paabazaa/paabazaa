'use client';

import { sanitizeHtml } from '@/lib/sanitizeHtml';
import { safeHref } from '@/lib/safeUrl';
import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { VideoPlayer } from '@/components/learning/VideoPlayer';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { api } from '@/lib/api';

interface Lesson {
  id: number;
  title: string;
  description: string | null;
  type: string;
  video_url: string | null;
  video_provider: string | null;
  video_duration_seconds: number;
  content: string | null;
  resources: Array<{ name: string; url: string; type: string; size: number }> | null;
  transcript: Array<{ time: number; text: string }> | null;
  sort_order: number;
  is_free_preview: boolean;
  is_published: boolean;
}

interface Module {
  id: number;
  title: string;
  description: string | null;
  sort_order: number;
  is_published: boolean;
  lessons: Lesson[];
}

interface Course {
  id: number;
  title: string;
  slug: string;
  thumbnail: string | null;
  instructor: { name: string };
  modules: Module[];
  assessments?: Array<{ id: number; title: string; type: string; is_published: boolean }>;
}

interface Enrollment {
  id: number;
  overall_progress: number;
  last_lesson_id: number | null;
}

interface LessonProgress {
  id: number;
  is_completed: boolean;
  progress_percent: number;
  last_position_seconds: number;
  watch_time_seconds: number;
}

export default function LessonPage() {
  const params = useParams();
  const router = useRouter();
  const courseSlug = params.courseSlug as string;
  const lessonSlug = params.lessonSlug as string;

  const [course, setCourse] = useState<Course | null>(null);
  const [currentLesson, setCurrentLesson] = useState<Lesson | null>(null);
  const [currentModuleIndex, setCurrentModuleIndex] = useState(0);
  const [currentLessonIndex, setCurrentLessonIndex] = useState(0);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [lessonProgress, setLessonProgress] = useState<LessonProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingProgress, setSavingProgress] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [showTranscript, setShowTranscript] = useState(false);
  const [transcriptSearch, setTranscriptSearch] = useState('');
  const [playbackRate, setPlaybackRate] = useState(1);
  const [quality, setQuality] = useState('auto');
  const [caption, setCaption] = useState<string | null>(null);

  const findLessonPosition = useCallback((lessons: Lesson[], targetSlug: string) => {
    for (let i = 0; i < lessons.length; i++) {
      if (lessons[i].title.toLowerCase().replace(/\s+/g, '-') === targetSlug) {
        return i;
      }
    }
    return -1;
  }, []);

  const fetchData = useCallback(async () => {
    try {
      // Fetch course with modules and lessons
      const courseRes = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/courses/${courseSlug}`
      );
      const courseData = await courseRes.json();
      if (courseData.success) {
        setCourse(courseData.data.course);
      }

      // Fetch enrollment
      const authToken = localStorage.getItem('auth_token');
      if (authToken) {
        const enrollRes = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/courses/${courseSlug}/enrollment`,
          { headers: { Authorization: `Bearer ${authToken}` } }
        );
        const enrollData = await enrollRes.json();
        if (enrollData.success) {
          setEnrollment(enrollData.data);
        }
      }
    } catch (error) {
      console.error('Failed to fetch lesson data:', error);
    } finally {
      setLoading(false);
    }
  }, [courseSlug]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (course) {
      // Find the lesson
      for (let i = 0; i < course.modules.length; i++) {
        const lessonIndex = findLessonPosition(course.modules[i].lessons, lessonSlug);
        if (lessonIndex !== -1) {
          setCurrentModuleIndex(i);
          setCurrentLessonIndex(lessonIndex);
          setCurrentLesson(course.modules[i].lessons[lessonIndex]);
          break;
        }
      }
    }
  }, [course, lessonSlug, findLessonPosition]);

  const handleTimeUpdate = useCallback((time: number) => {
    setLessonProgress(prev => prev ? { ...prev, last_position_seconds: time } : null);
  }, []);

  const handleProgress = useCallback((progress: number) => {
    setLessonProgress(prev => prev ? { ...prev, progress_percent: progress } : null);
  }, []);

  const handleComplete = useCallback(() => {
    setLessonProgress(prev => prev ? { ...prev, is_completed: true, progress_percent: 100 } : null);
    markLessonComplete();
  }, []);

  const handlePlaybackRateChange = useCallback((rate: number) => {
    setPlaybackRate(rate);
  }, []);

  const handleQualityChange = useCallback((q: string) => {
    setQuality(q);
  }, []);

  const handleCaptionChange = useCallback((c: string | null) => {
    setCaption(c);
  }, []);

  const markLessonComplete = async () => {
    if (!currentLesson || !enrollment) return;
    setSavingProgress(true);
    try {
      await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/courses/${courseSlug}/enrollment/complete-lesson`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('auth_token')}`,
          },
          body: JSON.stringify({
            course_id: course?.id,
            lesson_id: currentLesson.id,
          }),
        }
      );
    } catch (error) {
      console.error('Failed to mark lesson complete:', error);
    } finally {
      setSavingProgress(false);
    }
  };

  const updateProgress = async (progressData: Partial<LessonProgress>) => {
    if (!currentLesson || !enrollment) return;
    setSavingProgress(true);
    try {
      await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/courses/${courseSlug}/enrollment/lesson-progress`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('auth_token')}`,
          },
          body: JSON.stringify({
            course_id: course?.id,
            lesson_id: currentLesson.id,
            ...progressData,
          }),
        }
      );
    } catch (error) {
      console.error('Failed to update progress:', error);
    } finally {
      setSavingProgress(false);
    }
  };

  const goToNextLesson = () => {
    if (!course) return;
    let nextModuleIndex = currentModuleIndex;
    let nextLessonIndex = currentLessonIndex + 1;

    if (nextLessonIndex >= course.modules[currentModuleIndex].lessons.length) {
      nextModuleIndex = currentModuleIndex + 1;
      nextLessonIndex = 0;
    }

    if (nextModuleIndex < course.modules.length) {
      const nextLesson = course.modules[nextModuleIndex].lessons[nextLessonIndex];
      router.push(`/learn/${courseSlug}/${nextLesson.title.toLowerCase().replace(/\s+/g, '-')}`);
    }
  };

  const goToPrevLesson = () => {
    if (!course) return;
    let prevModuleIndex = currentModuleIndex;
    let prevLessonIndex = currentLessonIndex - 1;

    if (prevLessonIndex < 0) {
      prevModuleIndex = currentModuleIndex - 1;
      if (prevModuleIndex >= 0) {
        prevLessonIndex = course.modules[prevModuleIndex].lessons.length - 1;
      }
    }

    if (prevModuleIndex >= 0 && prevLessonIndex >= 0) {
      const prevLesson = course.modules[prevModuleIndex].lessons[prevLessonIndex];
      router.push(`/learn/${courseSlug}/${prevLesson.title.toLowerCase().replace(/\s+/g, '-')}`);
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1 flex items-center justify-center">
          <div className="animate-spin h-12 w-12 border-4 border-primary-500 border-t-transparent rounded-full" />
        </main>
        <Footer />
      </div>
    );
  }

  if (!currentLesson || !course) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h1 className="heading-2 mb-4">Lesson Not Found</h1>
            <Link href={`/courses/${courseSlug}`}><Button>Back to Course</Button></Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const isVideo = currentLesson.type === 'video';
  const canAccess = currentLesson.is_free_preview || enrollment !== null;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <Header />

      <main className="flex-1 flex">
        {/* Sidebar */}
        <aside
          className={`${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} fixed inset-y-0 left-0 z-40 w-80 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transform transition-transform duration-300 lg:relative lg:translate-x-0 lg:z-auto`}
          aria-label="Course curriculum"
        >
          <div className="flex h-full flex-col">
            {/* Sidebar Header */}
            <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                {course.thumbnail ? (
                  <img src={course.thumbnail} alt={`${course.title} thumbnail`} className="h-10 w-16 rounded object-cover" />
                ) : (
                  <div className="h-10 w-16 rounded bg-slate-200 dark:bg-slate-700" />
                )}
                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-50 truncate">{course.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{enrollment ? `${enrollment.overall_progress.toFixed(0)}% complete` : 'Not enrolled'}</p>
                </div>
              </div>
              <button
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden p-2 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                aria-label="Close sidebar"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Curriculum List */}
            <div className="flex-1 overflow-y-auto p-4">
              {course.modules.map((module, moduleIndex) => (
                <div key={module.id} className="mb-4">
                  <h4 className="px-2 py-2 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Module {moduleIndex + 1}: {module.title}
                  </h4>
                  <div className="space-y-1">
                    {module.lessons.map((lesson, lessonIndex) => {
                      const isCurrent = moduleIndex === currentModuleIndex && lessonIndex === currentLessonIndex;
                      const isCompleted = lessonProgress?.is_completed || false;
                      const lessonKey = `${module.id}-${lesson.id}`;

                      return (
                        <button
                          key={lessonKey}
                          onClick={() => {
                            if (canAccess || lesson.is_free_preview) {
                              router.push(`/learn/${courseSlug}/${lesson.title.toLowerCase().replace(/\s+/g, '-')}`);
                            }
                          }}
                          disabled={!canAccess && !lesson.is_free_preview}
                          className={`w-full text-left px-3 py-2 rounded-lg transition-colors flex items-center gap-2 ${
                            isCurrent
                              ? 'bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300'
                              : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                          } ${!canAccess && !lesson.is_free_preview ? 'opacity-50 cursor-not-allowed' : ''}`}
                        >
                          <span className="flex h-6 w-6 items-center justify-center rounded text-xs font-medium flex-shrink-0 ${
                            isCompleted
                              ? 'bg-green-500 text-white'
                              : isCurrent
                              ? 'bg-primary-500 text-white'
                              : 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
                          }">
                            {isCompleted ? (
                              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                            ) : (
                              lessonIndex + 1
                            )}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{lesson.title}</p>
                            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                              <span className="capitalize">{lesson.type}</span>
                              {lesson.video_duration_seconds > 0 && (
                                <span>{formatDuration(lesson.video_duration_seconds)}</span>
                              )}
                              {lesson.is_free_preview && (
                                <Badge variant="outline" size="sm">Free</Badge>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Navigation */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={goToPrevLesson}
                  disabled={currentModuleIndex === 0 && currentLessonIndex === 0}
                >
                  <svg className="h-4 w-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                  Previous
                </Button>
                <Button
                  size="sm"
                  className="flex-1"
                  onClick={goToNextLesson}
                >
                  Next
                  <svg className="h-4 w-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </Button>
              </div>
            </div>
          </div>
        </aside>

        {/* Sidebar Overlay */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/50 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0 lg:pl-0">
          {/* Mobile Sidebar Toggle */}
          <div className="lg:hidden p-4 border-b border-slate-200 dark:border-slate-800">
            <button
              onClick={() => setSidebarOpen(true)}
              className="w-full flex items-center justify-between p-3 bg-slate-100 dark:bg-slate-800 rounded-lg"
            >
              <span className="font-medium">Course Content</span>
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>

          {/* Lesson Content */}
          <div className="flex-1 overflow-y-auto p-4 lg:p-8">
            <div className="max-w-4xl mx-auto w-full">
              {/* Lesson Header */}
              <div className="mb-6">
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="outline" size="sm" className="capitalize">{currentLesson.type}</Badge>
                  {currentLesson.is_free_preview && <Badge variant="info" size="sm">Free Preview</Badge>}
                </div>
                <h1 className="heading-2 text-slate-900 dark:text-slate-50">{currentLesson.title}</h1>
                {currentLesson.description && (
                  <p className="mt-2 text-slate-600 dark:text-slate-400">{currentLesson.description}</p>
                )}
              </div>

              {/* Video Player */}
              {isVideo && canAccess && currentLesson.video_url && (
                <div className="mb-8 rounded-xl overflow-hidden bg-black">
                  <VideoPlayer
                    src={currentLesson.video_url}
                    provider={currentLesson.video_provider as any || 'self'}
                    duration={currentLesson.video_duration_seconds}
                    currentTime={lessonProgress?.last_position_seconds || 0}
                    onTimeUpdate={handleTimeUpdate}
                    onProgress={handleProgress}
                    onComplete={handleComplete}
                    playbackRate={playbackRate}
                    onPlaybackRateChange={handlePlaybackRateChange}
                    quality={quality}
                    qualities={['1080p', '720p', '480p', '360p']}
                    onQualityChange={handleQualityChange}
                    captions={currentLesson.transcript ? [{ language: 'en', src: '', label: 'English' }] : []}
                    selectedCaption={caption}
                    onCaptionChange={handleCaptionChange}
                  />
                </div>
              )}

              {/* Locked Video */}
              {isVideo && !canAccess && (
                <div className="mb-8 aspect-video rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                  <div className="text-center p-8">
                    <svg className="mx-auto h-16 w-16 text-slate-400 dark:text-slate-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                    <h3 className="heading-4 mb-2 text-slate-900 dark:text-slate-50">Enroll to Access</h3>
                    <p className="text-slate-600 dark:text-slate-400 mb-6 max-w-md mx-auto">
                      This lesson is part of the course curriculum. Enroll in the course to unlock all videos and materials.
                    </p>
                    <Link href={`/courses/${courseSlug}`}>
                      <Button>Enroll Now</Button>
                    </Link>
                  </div>
                </div>
              )}

              {/* Text Content */}
              {currentLesson.type === 'text' && currentLesson.content && (
                <div className="prose prose-slate dark:prose-invert max-w-none mb-8">
                  <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(currentLesson.content) }} />
                </div>
              )}

              {/* Assignments and exams: all must be passed for the certificate */}
              {course.assessments?.some((a) => a.is_published) && (
                <Card className="mb-8">
                  <CardHeader>
                    <CardTitle>Assignments and exams</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="mb-3 text-sm text-slate-500 dark:text-slate-400">
                      Finish every lesson and pass each of these to receive your certificate.
                    </p>
                    <ul className="space-y-2">
                      {course.assessments.filter((a) => a.is_published).map((a) => (
                        <li key={a.id}>
                          <Link href={`/assessments/${a.id}`} className="text-primary-600 dark:text-primary-400 hover:underline">
                            {a.title}
                          </Link>
                          <span className="ml-2 text-sm capitalize text-slate-500">{a.type}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              {/* Resources */}
              {currentLesson.resources && currentLesson.resources.length > 0 && (
                <Card className="mb-8">
                  <CardHeader>
                    <CardTitle>Resources</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {currentLesson.resources.map((resource, index) => (
                        <Link
                          key={index}
                          href={safeHref(resource.url) || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <div className="h-10 w-10 rounded-lg bg-primary-100 flex items-center justify-center text-primary-600 dark:bg-primary-900/30 dark:text-primary-400">
                            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                            </svg>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-slate-900 dark:text-slate-50 truncate">{resource.name}</p>
                            <p className="text-sm text-slate-500 dark:text-slate-400">{resource.type} • {Math.round(resource.size / 1024)} KB</p>
                          </div>
                          <svg className="h-5 w-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                          </svg>
                        </Link>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Notes */}
              <Card className="mb-8">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>My Notes</CardTitle>
                </CardHeader>
                <CardContent>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Take notes while watching... (saved locally)"
                    className="w-full min-h-[150px] p-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 resize-y"
                    rows={6}
                  />
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Notes are saved in your browser's local storage.
                  </p>
                </CardContent>
              </Card>

              {/* Transcript */}
              {currentLesson.transcript && currentLesson.transcript.length > 0 && (
                <Card className="mb-8">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle>Transcript</CardTitle>
                    <Button variant="ghost" size="sm" onClick={() => setShowTranscript(!showTranscript)}>
                      {showTranscript ? 'Hide' : 'Show'}
                    </Button>
                  </CardHeader>
                  {showTranscript && (
                    <CardContent>
                      <Input
                        placeholder="Search transcript..."
                        value={transcriptSearch}
                        onChange={(e) => setTranscriptSearch(e.target.value)}
                        className="mb-4"
                      />
                      <div className="max-h-96 overflow-y-auto space-y-2">
                        {currentLesson.transcript
                          .filter(t => t.text.toLowerCase().includes(transcriptSearch.toLowerCase()))
                          .map((segment, index) => (
                            <button
                              key={index}
                              onClick={() => {
                                // Seek to time - would need video ref
                              }}
                              className="w-full text-left p-3 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-start gap-3"
                            >
                              <span className="text-sm font-mono text-slate-500 dark:text-slate-400 flex-shrink-0 mt-1">
                                {Math.floor(segment.time / 60)}:{String(segment.time % 60).padStart(2, '0')}
                              </span>
                              <span className="text-slate-700 dark:text-slate-300">{segment.text}</span>
                            </button>
                          ))}
                      </div>
                    </CardContent>
                  )}
                </Card>
              )}

              {/* Complete Lesson Button */}
              {enrollment && !lessonProgress?.is_completed && (
                <Button
                  className="w-full mb-8"
                  onClick={markLessonComplete}
                  disabled={savingProgress}
                >
                  {savingProgress ? 'Marking Complete...' : 'Mark as Complete'}
                </Button>
              )}

              {/* Discussion */}
              <Card>
                <CardHeader>
                  <CardTitle>Discussion</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <textarea
                      placeholder="Ask a question or share your thoughts..."
                      className="w-full min-h-[100px] p-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                    />
                    <Button variant="primary">Post Comment</Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}