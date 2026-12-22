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
import { Textarea } from '@/components/ui/Textarea';
import { AiAssistant } from '@/components/ai/AiAssistant';
import { api } from '@/lib/api';

interface StudyPlan {
  week: number;
  focus: string;
  courses: Array<{ id: number; title: string; duration_minutes: number }>;
  hours: number;
  milestones: string[];
  activities: string[];
}

interface PracticeQuestion {
  question_text: string;
  type: string;
  options?: Array<{ id: string; text: string; is_correct?: boolean }>;
  correct_answer?: any;
  points: number;
  explanation?: string;
}

export default function AiFeaturesPage() {
  const [activeTab, setActiveTab] = useState<'assistant' | 'study-plan' | 'practice' | 'recommendations'>('assistant');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Study Plan state
  const [studyPlanGoal, setStudyPlanGoal] = useState('');
  const [hoursPerWeek, setHoursPerWeek] = useState(10);
  const [durationWeeks, setDurationWeeks] = useState(8);
  const [studyPlan, setStudyPlan] = useState<StudyPlan[]>([]);

  // Practice Questions state
  const [practiceTopic, setPracticeTopic] = useState('');
  const [questionType, setQuestionType] = useState('multiple_choice');
  const [questionCount, setQuestionCount] = useState(5);
  const [difficulty, setDifficulty] = useState('medium');
  const [practiceQuestions, setPracticeQuestions] = useState<PracticeQuestion[]>([]);
  const [showAnswers, setShowAnswers] = useState(false);

  // Recommendations state
  const [recommendations, setRecommendations] = useState<any[]>([]);

  const generateStudyPlan = async () => {
    if (!studyPlanGoal.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const response = await api.post<StudyPlan[]>('/ai/generate-study-plan', {
        goal: studyPlanGoal,
        hours_per_week: hoursPerWeek,
        duration_weeks: durationWeeks,
      });
      if (response.success) {
        setStudyPlan(response.data);
      } else {
        setError(response.message || 'Failed to generate study plan');
      }
    } catch {
      setError('Failed to generate study plan');
    } finally {
      setLoading(false);
    }
  };

  const generatePracticeQuestions = async () => {
    if (!practiceTopic.trim()) return;
    setLoading(true);
    setError(null);
    setShowAnswers(false);
    try {
      const response = await api.post<{ questions: PracticeQuestion[] }>('/ai/generate-practice-questions', {
        topic: practiceTopic,
        question_type: questionType,
        count: questionCount,
        difficulty,
      });
      if (response.success) {
        setPracticeQuestions(response.data.questions);
      } else {
        setError(response.message || 'Failed to generate questions');
      }
    } catch {
      setError('Failed to generate practice questions');
    } finally {
      setLoading(false);
    }
  };

  const fetchRecommendations = async () => {
    setLoading(true);
    try {
      const response = await api.post<{ recommendations: any[] }>('/ai/recommend-courses', {});
      if (response.success) {
        setRecommendations(response.data.recommendations);
      }
    } catch {
      // Silent fail for recommendations
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'recommendations' && recommendations.length === 0) {
      fetchRecommendations();
    }
  }, [activeTab]);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <Header />

      <main className="flex-1">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Page Header */}
          <div className="mb-8">
            <h1 className="heading-1 mb-2 text-slate-900 dark:text-slate-50">AI Learning Tools</h1>
            <p className="text-slate-600 dark:text-slate-400">
              Enhance your learning with AI-powered assistance, personalized study plans, and practice questions
            </p>
          </div>

          {/* Tabs */}
          <div className="border-b border-slate-200 dark:border-slate-800 mb-8">
            <nav className="flex gap-8" aria-label="AI tools tabs">
              {[
                { id: 'assistant', label: 'AI Assistant', icon: (
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                )},
                { id: 'study-plan', label: 'Study Plan Generator', icon: (
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                  </svg>
                )},
                { id: 'practice', label: 'Practice Questions', icon: (
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                )},
                { id: 'recommendations', label: 'Course Recommendations', icon: (
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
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

          {/* Error */}
          {error && (
            <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-400 flex items-center justify-between">
              <span>{error}</span>
              <Button variant="ghost" size="sm" onClick={() => setError(null)}>Dismiss</Button>
            </div>
          )}

          {/* AI Assistant Tab */}
          {activeTab === 'assistant' && (
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2 h-[600px]">
                <AiAssistant
                  initialMessage="Hello! I'm your AI learning assistant. I can help explain concepts, create study plans, generate practice questions, and answer questions about your courses. What would you like help with today?"
                />
              </div>
              <div className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Quick Actions</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Button variant="outline" className="w-full justify-start" onClick={() => setActiveTab('study-plan')}>
                      <svg className="h-5 w-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                      </svg>
                      Create Study Plan
                    </Button>
                    <Button variant="outline" className="w-full justify-start" onClick={() => setActiveTab('practice')}>
                      <svg className="h-5 w-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      Generate Practice Questions
                    </Button>
                    <Button variant="outline" className="w-full justify-start" onClick={() => setActiveTab('recommendations')}>
                      <svg className="h-5 w-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                      Get Course Recommendations
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Suggested Prompts</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {[
                      'Explain machine learning in simple terms',
                      'Create a 4-week study plan for React',
                      'Generate 5 practice questions on JavaScript closures',
                      'Summarize the key points of this lesson',
                      'What should I learn after completing HTML/CSS?',
                    ].map((prompt) => (
                      <Button
                        key={prompt}
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start text-left h-auto px-3 py-2"
                        onClick={() => setActiveTab('assistant')}
                      >
                        {prompt}
                      </Button>
                    ))}
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {/* Study Plan Generator Tab */}
          {activeTab === 'study-plan' && (
            <div className="max-w-3xl mx-auto">
              <Card className="mb-6">
                <CardHeader>
                  <CardTitle>Generate Personalized Study Plan</CardTitle>
                  <p className="text-slate-600 dark:text-slate-400 mt-1">
                    Describe your learning goal and get a structured weekly plan
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Textarea
                    label="Learning Goal"
                    placeholder="e.g., I want to become a full-stack web developer with React and Node.js"
                    value={studyPlanGoal}
                    onChange={(e) => setStudyPlanGoal(e.target.value)}
                    rows={3}
                  />
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Input
                      label="Hours per Week"
                      type="number"
                      value={hoursPerWeek}
                      onChange={(e) => setHoursPerWeek(parseInt(e.target.value) || 0)}
                      min={1}
                      max={40}
                    />
                    <Input
                      label="Duration (Weeks)"
                      type="number"
                      value={durationWeeks}
                      onChange={(e) => setDurationWeeks(parseInt(e.target.value) || 0)}
                      min={1}
                      max={52}
                    />
                  </div>
                  <Button className="w-full" onClick={generateStudyPlan} disabled={loading || !studyPlanGoal.trim()}>
                    {loading ? 'Generating...' : 'Generate Study Plan'}
                  </Button>
                </CardContent>
              </Card>

              {studyPlan.length > 0 && (
                <div className="space-y-4">
                  <h2 className="heading-3 text-slate-900 dark:text-slate-50">Your Study Plan</h2>
                  {studyPlan.map((week) => (
                    <Card key={week.week} className="overflow-hidden">
                      <CardHeader className="bg-slate-50 dark:bg-slate-800/50">
                        <div className="flex items-center justify-between">
                          <CardTitle>Week {week.week}: {week.focus}</CardTitle>
                          <Badge variant="info">{week.hours} hours</Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div>
                          <h4 className="font-medium text-slate-900 dark:text-slate-100 mb-2">Courses</h4>
                          <div className="flex flex-wrap gap-2">
                            {week.courses.map((course) => (
                              <Badge key={course.id} variant="outline" size="sm">
                                {course.title} ({(course.duration_minutes / 60).toFixed(1)}h)
                              </Badge>
                            ))}
                          </div>
                        </div>
                        <div>
                          <h4 className="font-medium text-slate-900 dark:text-slate-100 mb-2">Milestones</h4>
                          <ul className="space-y-1 list-disc list-inside text-slate-700 dark:text-slate-300">
                            {week.milestones.map((milestone, i) => (
                              <li key={i}>{milestone}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <h4 className="font-medium text-slate-900 dark:text-slate-100 mb-2">Suggested Activities</h4>
                          <ul className="space-y-1 list-disc list-inside text-slate-700 dark:text-slate-300">
                            {week.activities.map((activity, i) => (
                              <li key={i}>{activity}</li>
                            ))}
                          </ul>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Practice Questions Tab */}
          {activeTab === 'practice' && (
            <div className="max-w-3xl mx-auto">
              <Card className="mb-6">
                <CardHeader>
                  <CardTitle>Generate Practice Questions</CardTitle>
                  <p className="text-slate-600 dark:text-slate-400 mt-1">
                    Test your knowledge with AI-generated questions
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Input
                    label="Topic"
                    placeholder="e.g., JavaScript closures, React hooks, Python decorators"
                    value={practiceTopic}
                    onChange={(e) => setPracticeTopic(e.target.value)}
                  />
                  <div className="grid gap-4 sm:grid-cols-4">
                    <Select
                      label="Question Type"
                      value={questionType}
                      onChange={(e) => setQuestionType(e.target.value)}
                      options={[
                        { value: 'multiple_choice', label: 'Multiple Choice' },
                        { value: 'true_false', label: 'True/False' },
                        { value: 'short_answer', label: 'Short Answer' },
                      ]}
                      placeholder="Multiple Choice"
                    />
                    <Input
                      label="Number of Questions"
                      type="number"
                      value={questionCount}
                      onChange={(e) => setQuestionCount(parseInt(e.target.value) || 0)}
                      min={1}
                      max={10}
                    />
                    <Select
                      label="Difficulty"
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value)}
                      options={[
                        { value: 'easy', label: 'Easy' },
                        { value: 'medium', label: 'Medium' },
                        { value: 'hard', label: 'Hard' },
                      ]}
                      placeholder="Medium"
                    />
                  </div>
                  <Button className="w-full" onClick={generatePracticeQuestions} disabled={loading || !practiceTopic.trim()}>
                    {loading ? 'Generating...' : 'Generate Questions'}
                  </Button>
                </CardContent>
              </Card>

              {practiceQuestions.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="heading-3 text-slate-900 dark:text-slate-50">Practice Questions</h2>
                    <Button variant="outline" size="sm" onClick={() => setShowAnswers(!showAnswers)}>
                      {showAnswers ? 'Hide Answers' : 'Show Answers'}
                    </Button>
                  </div>
                  {practiceQuestions.map((question, index) => (
                    <Card key={index}>
                      <CardHeader>
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-bold text-slate-900 dark:text-slate-50">Q{index + 1}</span>
                          <Badge variant="outline" size="sm" className="capitalize">{question.type}</Badge>
                          <Badge variant="outline" size="sm">{question.points} pts</Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <p className="text-slate-900 dark:text-slate-100">{question.question_text}</p>

                        {question.type === 'multiple_choice' && question.options && (
                          <div className="space-y-2">
                            {question.options.map((option) => (
                              <label
                                key={option.id}
                                className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                                  showAnswers && option.is_correct
                                    ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
                                    : 'border-slate-200 dark:border-slate-700 hover:border-primary-300'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`q-${index}`}
                                  disabled
                                  className="h-4 w-4 text-primary-600"
                                />
                                <span className="text-slate-900 dark:text-slate-100">{option.text}</span>
                                {showAnswers && option.is_correct && (
                                  <Badge variant="success" size="sm">Correct</Badge>
                                )}
                              </label>
                            ))}
                          </div>
                        )}

                        {question.type === 'true_false' && (
                          <div className="space-y-2">
                            {[
                              { value: true, label: 'True' },
                              { value: false, label: 'False' },
                            ].map((option) => (
                              <label
                                key={option.label}
                                className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                                  showAnswers && question.correct_answer?.value === option.value
                                    ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
                                    : 'border-slate-200 dark:border-slate-700 hover:border-primary-300'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`q-${index}`}
                                  disabled
                                  className="h-4 w-4 text-primary-600"
                                />
                                <span className="text-slate-900 dark:text-slate-100">{option.label}</span>
                                {showAnswers && question.correct_answer?.value === option.value && (
                                  <Badge variant="success" size="sm">Correct</Badge>
                                )}
                              </label>
                            ))}
                          </div>
                        )}

                        {question.type === 'short_answer' && (
                          <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                            <p className="font-medium text-slate-900 dark:text-slate-100 mb-1">Expected Answer:</p>
                            <p className="text-slate-700 dark:text-slate-300">
                              {showAnswers ? (question.correct_answer || 'See explanation below') : 'Click "Show Answers" to reveal'}
                            </p>
                          </div>
                        )}

                        {showAnswers && question.explanation && (
                          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                            <p className="font-medium text-blue-800 dark:text-blue-300 mb-1">Explanation:</p>
                            <p className="text-blue-700 dark:text-blue-300">{question.explanation}</p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Recommendations Tab */}
          {activeTab === 'recommendations' && (
            <div className="max-w-4xl mx-auto">
              <Card className="mb-6">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Personalized Course Recommendations</CardTitle>
                    <p className="text-slate-600 dark:text-slate-400 mt-1">
                      Based on your learning history and goals
                    </p>
                  </div>
                  <Button onClick={fetchRecommendations} disabled={loading}>
                    {loading ? 'Refreshing...' : 'Refresh Recommendations'}
                  </Button>
                </CardHeader>
                <CardContent>
                  {recommendations.length === 0 && !loading ? (
                    <div className="text-center py-12">
                      <svg className="mx-auto h-16 w-16 text-slate-300 dark:text-slate-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                      </svg>
                      <p className="text-slate-600 dark:text-slate-400 mb-4">No recommendations yet</p>
                      <Button onClick={fetchRecommendations}>Generate Recommendations</Button>
                    </div>
                  ) : loading ? (
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                      {[...Array(6)].map((_, i) => (
                        <Card key={i} className="animate-pulse overflow-hidden">
                          <div className="aspect-video bg-slate-200 dark:bg-slate-700" />
                          <div className="p-5 space-y-4">
                            <div className="h-5 bg-slate-200 dark:bg-slate-700 rounded w-1/4" />
                            <div className="h-6 bg-slate-200 dark:bg-slate-700 rounded w-3/4" />
                          </div>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                      {recommendations.map((rec) => (
                        <Card key={rec.course?.id || rec.course_title} className="overflow-hidden">
                          <div className="aspect-video bg-slate-100 dark:bg-slate-800" />
                          <div className="p-5">
                            <div className="flex items-center gap-2 mb-3">
                              <Badge variant="outline" size="sm">{rec.course?.category?.name || 'Course'}</Badge>
                              <Badge variant="info" size="sm">Priority: {rec.priority}/5</Badge>
                            </div>
                            <h3 className="font-semibold text-slate-900 dark:text-slate-50 mb-2">
                              {rec.course?.title || rec.course_title}
                            </h3>
                            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">{rec.reason}</p>
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-slate-500 dark:text-slate-400">~{rec.estimated_hours}h</span>
                              {rec.course && (
                                <Link
                                  href={`/courses/${rec.course.slug}`}
                                  className="inline-flex items-center rounded-lg px-3 py-1.5 text-sm font-medium text-primary-600 hover:bg-slate-100 dark:text-primary-400 dark:hover:bg-slate-800"
                                >
                                  View Course
                                </Link>
                              )}
                            </div>
                          </div>
                        </Card>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}