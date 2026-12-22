'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { AssessmentPlayer } from '@/components/learning/AssessmentPlayer';

interface Question {
  id: number;
  type: 'multiple_choice' | 'true_false' | 'short_answer' | 'essay' | 'file_upload' | 'matching' | 'ordering';
  question_text: string;
  options: Array<{ id: string; text: string; is_correct?: boolean }> | null;
  explanation: string | null;
  points: number;
  sort_order: number;
  metadata: Record<string, any> | null;
  is_required: boolean;
  correct_answer?: any;
}

interface Assessment {
  id: number;
  title: string;
  description: string | null;
  type: 'quiz' | 'exam' | 'assignment' | 'project';
  grading_type: 'auto' | 'manual' | 'mixed';
  time_limit_minutes: number | null;
  max_attempts: number;
  passing_score: number;
  questions_count: number;
  total_points: number;
  shuffle_questions: boolean;
  shuffle_answers: boolean;
  show_correct_answers: boolean;
  show_explanations: boolean;
  available_from: string | null;
  available_until: string | null;
  is_published: boolean;
  questions: Question[];
}

interface Attempt {
  id: number;
  assessment_id: number;
  user_id: number;
  enrollment_id: number;
  attempt_number: number;
  status: 'in_progress' | 'submitted' | 'graded' | 'passed' | 'failed';
  answers: Record<number, any> | null;
  score: number;
  max_score: number;
  percentage: number;
  started_at: string;
  submitted_at: string | null;
  graded_at: string | null;
  graded_by: number | null;
  feedback: Record<number, any> | null;
}

export default function AssessmentPage() {
  const params = useParams();
  const router = useRouter();
  const assessmentId = params.assessmentId as string;

  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [currentAttempt, setCurrentAttempt] = useState<Attempt | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [viewMode, setViewMode] = useState<'attempt' | 'results' | 'list'>('list');
  const [remainingAttempts, setRemainingAttempts] = useState(0);

  useEffect(() => {
    const fetchAssessment = async () => {
      const token = localStorage.getItem('auth_token');
      if (!token) {
        router.push('/login');
        return;
      }

      try {
        const [assessmentRes, attemptsRes] = await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/assessments/${assessmentId}`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/assessments/${assessmentId}/attempts`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        const [assessmentData, attemptsData] = await Promise.all([
          assessmentRes.json(),
          attemptsRes.json(),
        ]);

        if (assessmentData.success) {
          setAssessment(assessmentData.data.assessment);
        }

        if (attemptsData.success) {
          const attemptList = attemptsData.data.attempts || [];
          setAttempts(attemptList);

          // Find the latest attempt
          const latestAttempt = attemptList[0];
          if (latestAttempt) {
            setRemainingAttempts(assessmentData.data.remaining_attempts || 0);

            if (latestAttempt.status === 'in_progress') {
              setCurrentAttempt(latestAttempt);
              setViewMode('attempt');
            } else if (latestAttempt.status === 'submitted' || latestAttempt.status === 'graded' || latestAttempt.status === 'passed' || latestAttempt.status === 'failed') {
              setCurrentAttempt(latestAttempt);
              setViewMode('results');
            } else {
              setViewMode('list');
            }
          }
        }
      } catch (error) {
        console.error('Failed to fetch assessment:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchAssessment();
  }, [assessmentId, router]);

  const handleStartAttempt = async () => {
    const token = localStorage.getItem('auth_token');
    if (!token) return;

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/assessments/${assessmentId}/attempt`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        }
      );
      const data = await res.json();
      if (data.success) {
        setCurrentAttempt(data.data.attempt);
        setAttempts([data.data.attempt, ...attempts]);
        setViewMode('attempt');
        setRemainingAttempts(prev => prev - 1);
      }
    } catch (error) {
      console.error('Failed to start attempt:', error);
    }
  };

  const handleSave = async (answers: Record<number, any>) => {
    if (!currentAttempt) return;

    const token = localStorage.getItem('auth_token');
    if (!token) return;

    try {
      await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/assessment-attempts/${currentAttempt.id}`,
        {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ answers }),
        }
      );
    } catch (error) {
      console.error('Failed to save attempt:', error);
    }
  };

  const handleSubmit = async (answers: Record<number, any>) => {
    if (!currentAttempt) return;

    setSubmitting(true);
    const token = localStorage.getItem('auth_token');
    if (!token) return;

    try {
      await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/assessment-attempts/${currentAttempt.id}/submit`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ answers }),
        }
      );

      // Refresh attempts
      const attemptsRes = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/assessments/${assessmentId}/attempts`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const attemptsData = await attemptsRes.json();
      if (attemptsData.success) {
        const latestAttempt = attemptsData.data.attempts?.[0];
        if (latestAttempt) {
          setCurrentAttempt(latestAttempt);
          setAttempts(attemptsData.data.attempts);
          setViewMode('results');
        }
      }
    } catch (error) {
      console.error('Failed to submit attempt:', error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewAttempt = (attempt: Attempt) => {
    setCurrentAttempt(attempt);
    setViewMode('results');
  };

  const formatDuration = (minutes: number | null) => {
    if (!minutes) return 'No time limit';
    if (minutes < 60) return `${minutes} minutes`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'passed':
        return <Badge variant="success">Passed</Badge>;
      case 'failed':
        return <Badge variant="danger">Failed</Badge>;
      case 'submitted':
        return <Badge variant="info">Submitted</Badge>;
      case 'graded':
        return <Badge variant="warning">Graded</Badge>;
      case 'in_progress':
        return <Badge variant="info">In Progress</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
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

  if (!assessment) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
        <Header />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h1 className="heading-2 mb-4">Assessment Not Found</h1>
            <Link href="/dashboard"><Button>Back to Dashboard</Button></Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const isAvailable = assessment.available_from ? new Date(assessment.available_from) <= new Date() : true;
  const isExpired = assessment.available_until ? new Date(assessment.available_until) < new Date() : false;
  const canAttempt = remainingAttempts > 0 && isAvailable && !isExpired;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <Header />

      <main className="flex-1">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Assessment Header */}
          <div className="mb-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="outline" size="sm" className="capitalize">{assessment.type}</Badge>
                  <Badge variant="outline" size="sm" className="capitalize">{assessment.grading_type} graded</Badge>
                  {assessment.time_limit_minutes && (
                    <Badge variant="outline" size="sm">
                      <svg className="h-3 w-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      {formatDuration(assessment.time_limit_minutes)}
                    </Badge>
                  )}
                </div>
                <h1 className="heading-1 text-slate-900 dark:text-slate-50">{assessment.title}</h1>
              </div>
              {viewMode === 'list' && canAttempt && (
                <Button size="lg" onClick={handleStartAttempt} disabled={!canAttempt}>
                  Start Attempt
                  <svg className="h-5 w-5 ml-1" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </Button>
              )}
            </div>

            {assessment.description && (
              <p className="text-slate-600 dark:text-slate-400 mb-6">{assessment.description}</p>
            )}

            {/* Assessment Info */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
              <Card className="p-4">
                <p className="text-sm text-slate-500 dark:text-slate-400">Questions</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{assessment.questions_count}</p>
              </Card>
              <Card className="p-4">
                <p className="text-sm text-slate-500 dark:text-slate-400">Total Points</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{assessment.total_points}</p>
              </Card>
              <Card className="p-4">
                <p className="text-sm text-slate-500 dark:text-slate-400">Passing Score</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{assessment.passing_score}%</p>
              </Card>
              <Card className="p-4">
                <p className="text-sm text-slate-500 dark:text-slate-400">Max Attempts</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                  {assessment.max_attempts === 0 ? 'Unlimited' : assessment.max_attempts}
                </p>
              </Card>
            </div>

            {/* Availability */}
            {(assessment.available_from || assessment.available_until) && (
              <Card className="p-4 mb-6 bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-4 text-sm">
                  <svg className="h-5 w-5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div>
                    {assessment.available_from && (
                      <p>Available from: <span className="font-medium">{formatDate(assessment.available_from)}</span></p>
                    )}
                    {assessment.available_until && (
                      <p>Available until: <span className="font-medium">{formatDate(assessment.available_until)}</span></p>
                    )}
                    {!isAvailable && <p className="text-red-600">Not yet available</p>}
                    {isExpired && <p className="text-red-600">Assessment has expired</p>}
                  </div>
                </div>
              </Card>
            )}

            {/* Attempt History */}
            <div className="mb-6">
              <h2 className="heading-3 mb-4 text-slate-900 dark:text-slate-50">Your Attempts</h2>
              {attempts.length > 0 ? (
                <div className="space-y-3">
                  {attempts.map((attempt) => (
                    <Card key={attempt.id} className="p-4">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <div className="flex-shrink-0 h-12 w-12 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-bold dark:bg-primary-900/30 dark:text-primary-400">
                            #{attempt.attempt_number}
                          </div>
                          <div>
                            <p className="font-medium text-slate-900 dark:text-slate-50">Attempt #{attempt.attempt_number}</p>
                            <p className="text-sm text-slate-500 dark:text-slate-400">Started: {formatDate(attempt.started_at)}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{attempt.percentage.toFixed(1)}%</p>
                            <p className="text-sm text-slate-500 dark:text-slate-400">{attempt.score} / {attempt.max_score} pts</p>
                          </div>
                          {getStatusBadge(attempt.status)}
                          {attempt.status === 'in_progress' && (
                            <Button variant="primary" size="sm" onClick={() => { setCurrentAttempt(attempt); setViewMode('attempt'); }}>
                              Continue
                            </Button>
                          )}
                          {['submitted', 'graded', 'passed', 'failed'].includes(attempt.status) && (
                            <Button variant="outline" size="sm" onClick={() => handleReviewAttempt(attempt)}>
                              Review
                            </Button>
                          )}
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card className="p-8 text-center">
                  <p className="text-slate-600 dark:text-slate-400 mb-4">No attempts yet</p>
                  {canAttempt && (
                    <Button onClick={handleStartAttempt} size="lg">
                      Start Your First Attempt
                    </Button>
                  )}
                  {!isAvailable && <p className="text-slate-500 dark:text-slate-400">Assessment is not yet available</p>}
                  {isExpired && <p className="text-slate-500 dark:text-slate-400">Assessment has expired</p>}
                  {!canAttempt && isAvailable && !isExpired && (
                    <p className="text-slate-500 dark:text-slate-400">You have used all allowed attempts</p>
                  )}
                </Card>
              )}
            </div>
          </div>

          {/* Attempt View */}
          {viewMode === 'attempt' && currentAttempt && (
            <div className="max-w-4xl mx-auto">
              <AssessmentPlayer
                assessment={assessment}
                attempt={currentAttempt}
                onSave={handleSave}
                onSubmit={handleSubmit}
              />
            </div>
          )}

          {/* Results View */}
          {viewMode === 'results' && currentAttempt && (
            <div className="max-w-4xl mx-auto">
              <div className="mb-8">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                  <div>
                    <h1 className="heading-1 text-slate-900 dark:text-slate-50">Assessment Results</h1>
                    <p className="text-slate-600 dark:text-slate-400">Attempt #{currentAttempt.attempt_number}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-center">
                      <p className="text-4xl font-bold text-slate-900 dark:text-slate-50">{currentAttempt.percentage.toFixed(1)}%</p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Score</p>
                    </div>
                    <div className="w-px h-12 bg-slate-200 dark:bg-slate-700" />
                    <div className="text-center">
                      <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">{currentAttempt.score} / {currentAttempt.max_score}</p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Points</p>
                    </div>
                    <div className="w-px h-12 bg-slate-200 dark:bg-slate-700" />
                    {getStatusBadge(currentAttempt.status)}
                  </div>
                </div>

                {currentAttempt.submitted_at && (
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                    Submitted: {formatDate(currentAttempt.submitted_at)}
                    {currentAttempt.graded_at && <span className="ml-4">Graded: {formatDate(currentAttempt.graded_at)}</span>}
                  </p>
                )}

                {/* Question Review */}
                <div className="space-y-4">
                  <h2 className="heading-3 text-slate-900 dark:text-slate-50">Question Review</h2>
                  {assessment.questions.map((question, index) => {
                    const feedback = currentAttempt.feedback?.[question.id];
                    const userAnswer = currentAttempt.answers?.[question.id];
                    const isCorrect = feedback?.is_correct;
                    const earnedPoints = feedback?.score || 0;

                    return (
                      <Card key={question.id} className="overflow-hidden" style={{ borderLeft: `4px solid ${isCorrect ? '#22c55e' : isCorrect === false ? '#ef4444' : '#f59e0b'}` }}>
                        <CardHeader className="pb-4">
                          <div className="flex items-center gap-3 mb-2">
                            <Badge variant="outline" size="sm" className="capitalize">{question.type}</Badge>
                            <Badge variant={isCorrect ? 'success' : isCorrect === false ? 'danger' : 'warning'} size="sm">
                              {isCorrect ? 'Correct' : isCorrect === false ? 'Incorrect' : 'Pending'}
                            </Badge>
                            <span className="text-sm text-slate-500 dark:text-slate-400">
                              {earnedPoints} / {question.points} pts
                            </span>
                          </div>
                          <p className="text-lg font-medium text-slate-900 dark:text-slate-50">
                            Q{index + 1}. {question.question_text}
                          </p>
                        </CardHeader>
                        <CardContent>
                          {/* Show user answer and correct answer */}
                          <div className="space-y-4">
                            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                              <p className="font-medium text-slate-900 dark:text-slate-100 mb-2">Your Answer:</p>
                              <pre className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{JSON.stringify(userAnswer, null, 2)}</pre>
                            </div>

                            {question.correct_answer && (
                              <div className="p-4 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
                                <p className="font-medium text-green-800 dark:text-green-300 mb-2">Correct Answer:</p>
                                <pre className="text-green-700 dark:text-green-300 whitespace-pre-wrap">{JSON.stringify(question.correct_answer, null, 2)}</pre>
                              </div>
                            )}

                            {feedback?.feedback && (
                              <div className="p-4 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
                                <p className="font-medium text-blue-800 dark:text-blue-300 mb-2">Feedback:</p>
                                <p className="text-blue-700 dark:text-blue-300">{feedback.feedback}</p>
                              </div>
                            )}

                            {question.explanation && (
                              <div className="p-4 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                                <p className="font-medium text-slate-900 dark:text-slate-100 mb-2">Explanation:</p>
                                <p className="text-slate-700 dark:text-slate-300">{question.explanation}</p>
                              </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>

                <div className="mt-8 flex gap-4">
                  <Button variant="outline" onClick={() => setViewMode('list')}>
                    Back to Attempts
                  </Button>
                  {remainingAttempts > 0 && (
                    <Button onClick={handleStartAttempt}>
                      Retry Assessment
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}