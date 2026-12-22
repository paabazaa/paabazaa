'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { TextareaAutosize } from '@/components/ui/Textarea';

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
  type: string;
  grading_type: string;
  time_limit_minutes: number | null;
  max_attempts: number;
  passing_score: number;
  questions: Question[];
}

interface Attempt {
  id: number;
  assessment_id: number;
  attempt_number: number;
  status: string;
  answers: Record<number, any> | null;
  score: number;
  max_score: number;
  percentage: number;
  started_at: string;
  submitted_at: string | null;
  graded_at: string | null;
  feedback: Record<number, any> | null;
}

interface AssessmentPlayerProps {
  assessment: Assessment;
  attempt?: Attempt;
  isReview?: boolean;
  onSubmit: (answers: Record<number, any>) => Promise<void>;
  onSave: (answers: Record<number, any>) => Promise<void>;
}

export function AssessmentPlayer({
  assessment,
  attempt,
  isReview = false,
  onSubmit,
  onSave,
}: AssessmentPlayerProps) {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, any>>(
    attempt?.answers || {}
  );
  const [timeRemaining, setTimeRemaining] = useState<number | null>(
    assessment.time_limit_minutes ? assessment.time_limit_minutes * 60 : null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [flaggedQuestions, setFlaggedQuestions] = useState<Set<number>>(new Set());

  const currentQuestion = assessment.questions[currentQuestionIndex];
  const totalQuestions = assessment.questions.length;
  const answeredCount = Object.keys(answers).filter(key => {
    const answer = answers[parseInt(key)];
    if (answer === null || answer === undefined) return false;
    if (Array.isArray(answer)) return answer.length > 0;
    if (typeof answer === 'object') return Object.keys(answer).length > 0;
    return String(answer).trim() !== '';
  }).length;

  // Timer
  useEffect(() => {
    if (!timeRemaining || timeRemaining <= 0 || isReview) return;

    const interval = setInterval(() => {
      setTimeRemaining(prev => {
        if (prev === null || prev <= 1) {
          clearInterval(interval);
          if (prev !== null && prev <= 1) {
            handleAutoSubmit();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [timeRemaining, isReview]);

  const handleAutoSubmit = async () => {
    await onSubmit(answers);
  };

  const handleAnswerChange = (questionId: number, answer: any) => {
    setAnswers(prev => ({ ...prev, [questionId]: answer }));
  };

  const handleNext = () => {
    if (currentQuestionIndex < totalQuestions - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
    }
  };

  const handleFlag = (questionId: number) => {
    setFlaggedQuestions(prev => {
      const newSet = new Set(prev);
      if (newSet.has(questionId)) {
        newSet.delete(questionId);
      } else {
        newSet.add(questionId);
      }
      return newSet;
    });
  };

  const handleSave = async () => {
    await onSave(answers);
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      await onSubmit(answers);
    } finally {
      setIsSubmitting(false);
      setShowSubmitConfirm(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const renderQuestion = () => {
    if (!currentQuestion) return null;

    const answer = answers[currentQuestion.id];
    const isAnswered = answer !== undefined && answer !== null && answer !== '';

    switch (currentQuestion.type) {
      case 'multiple_choice':
        return (
          <div className="space-y-3">
            {currentQuestion.options?.map((option) => (
              <label
                key={option.id}
                className={`flex items-center gap-3 p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                  answer?.selected?.includes(option.id)
                    ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                    : 'border-slate-200 dark:border-slate-700 hover:border-primary-300 dark:hover:border-primary-700'
                }`}
              >
                <input
                  type="checkbox"
                  checked={answer?.selected?.includes(option.id) || false}
                  onChange={(e) => {
                    const currentSelected = answer?.selected || [];
                    const newSelected = e.target.checked
                      ? [...currentSelected, option.id]
                      : currentSelected.filter((id: string) => id !== option.id);
                    handleAnswerChange(currentQuestion.id, { selected: newSelected });
                  }}
                  disabled={isReview}
                  className="h-4 w-4 text-primary-600 rounded border-slate-300 focus:ring-2 focus:ring-primary-500"
                />
                <span className="text-slate-900 dark:text-slate-100">{option.text}</span>
                {isReview && option.is_correct && (
                  <Badge variant="success" size="sm">Correct</Badge>
                )}
                {isReview && answer?.selected?.includes(option.id) && !option.is_correct && (
                  <Badge variant="danger" size="sm">Incorrect</Badge>
                )}
              </label>
            ))}
            {isReview && currentQuestion.explanation && (
              <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                <p className="font-medium text-slate-900 dark:text-slate-100 mb-1">Explanation:</p>
                <p className="text-slate-700 dark:text-slate-300">{currentQuestion.explanation}</p>
              </div>
            )}
          </div>
        );

      case 'true_false':
        return (
          <div className="space-y-3">
            {[
              { id: 'true', value: true, label: 'True' },
              { id: 'false', value: false, label: 'False' },
            ].map((option) => (
              <label
                key={option.id}
                className={`flex items-center gap-3 p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                  answer?.value === option.value
                    ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                    : 'border-slate-200 dark:border-slate-700 hover:border-primary-300 dark:hover:border-primary-700'
                }`}
              >
                <input
                  type="radio"
                  name={`question-${currentQuestion.id}`}
                  value={String(option.value)}
                  checked={answer?.value === option.value}
                  onChange={() => handleAnswerChange(currentQuestion.id, { value: option.value })}
                  disabled={isReview}
                  className="h-4 w-4 text-primary-600 border-slate-300 focus:ring-2 focus:ring-primary-500"
                />
                <span className="text-slate-900 dark:text-slate-100">{option.label}</span>
                {isReview && currentQuestion.correct_answer?.value === option.value && (
                  <Badge variant="success" size="sm">Correct</Badge>
                )}
                {isReview && answer?.value === option.value && currentQuestion.correct_answer?.value !== option.value && (
                  <Badge variant="danger" size="sm">Incorrect</Badge>
                )}
              </label>
            ))}
            {isReview && currentQuestion.explanation && (
              <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                <p className="font-medium text-slate-900 dark:text-slate-100 mb-1">Explanation:</p>
                <p className="text-slate-700 dark:text-slate-300">{currentQuestion.explanation}</p>
              </div>
            )}
          </div>
        );

      case 'short_answer':
        return (
          <div className="space-y-3">
            <Input
              placeholder="Enter your answer..."
              value={answer?.text || ''}
              onChange={(e) => handleAnswerChange(currentQuestion.id, { text: e.target.value })}
              disabled={isReview}
              className="w-full"
            />
            {isReview && currentQuestion.correct_answer && (
              <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                <p className="font-medium text-slate-900 dark:text-slate-100 mb-1">Expected Answer:</p>
                <p className="text-slate-700 dark:text-slate-300">{currentQuestion.correct_answer.text || currentQuestion.correct_answer}</p>
                {currentQuestion.explanation && (
                  <p className="font-medium text-slate-900 dark:text-slate-100 mt-3 mb-1">Explanation:</p>
                )}
                {currentQuestion.explanation && (
                  <p className="text-slate-700 dark:text-slate-300">{currentQuestion.explanation}</p>
                )}
              </div>
            )}
          </div>
        );

      case 'essay':
        return (
          <div className="space-y-3">
            <TextareaAutosize
              placeholder="Write your response here..."
              value={answer?.text || ''}
              onChange={(e) => handleAnswerChange(currentQuestion.id, { text: e.target.value })}
              disabled={isReview}
              className="w-full min-h-[200px] p-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              rows={10}
            />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {answer?.text?.length || 0} characters
            </p>
            {isReview && currentQuestion.explanation && (
              <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                <p className="font-medium text-slate-900 dark:text-slate-100 mb-1">Grading Guidelines:</p>
                <p className="text-slate-700 dark:text-slate-300">{currentQuestion.explanation}</p>
              </div>
            )}
          </div>
        );

      case 'file_upload':
        return (
          <div className="space-y-3">
            <div
              className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
                answer?.file ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20' : 'border-slate-300 dark:border-slate-600 hover:border-primary-300 dark:hover:border-primary-700'
              }`}
            >
              <input
                type="file"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleAnswerChange(currentQuestion.id, { file, fileName: file.name });
                }}
                disabled={isReview}
                className="hidden"
                id={`file-upload-${currentQuestion.id}`}
              />
              <label htmlFor={`file-upload-${currentQuestion.id}`} className="cursor-pointer">
                <svg className="mx-auto h-12 w-12 text-slate-400 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                <p className="text-slate-900 dark:text-slate-100 mb-1">Drag & drop a file or click to browse</p>
                <p className="text-sm text-slate-500 dark:text-slate-400">Supports PDF, DOC, DOCX, ZIP (max 10MB)</p>
              </label>
            </div>
            {answer?.file && (
              <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-3">
                  <svg className="h-8 w-8 text-primary-500" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                    <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd" />
                  </svg>
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">{answer.fileName}</p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{(answer.file.size / 1024).toFixed(1)} KB</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleAnswerChange(currentQuestion.id, { file: null, fileName: '' })}
                  disabled={isReview}
                  className="text-red-600 hover:text-red-700"
                >
                  Remove
                </button>
              </div>
            )}
            {isReview && currentQuestion.explanation && (
              <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                <p className="font-medium text-slate-900 dark:text-slate-100 mb-1">Requirements:</p>
                <p className="text-slate-700 dark:text-slate-300">{currentQuestion.explanation}</p>
              </div>
            )}
          </div>
        );

      case 'matching':
        const leftItems = currentQuestion.metadata?.left || [];
        const rightItems = currentQuestion.metadata?.right || [];
        const pairs = answer?.pairs || {};

        return (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="font-medium text-slate-900 dark:text-slate-100 mb-3">Match the following:</p>
                <div className="space-y-2">
                  {leftItems.map((item: any, index: number) => (
                    <div key={item.id || index} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{item.text}</p>
                      <Select
                        placeholder="Select match"
                        value={pairs[item.id || index] || ''}
                        onChange={(e) => {
                          const newPairs = { ...pairs, [item.id || index]: e.target.value };
                          handleAnswerChange(currentQuestion.id, { pairs: newPairs });
                        }}
                        options={rightItems.map((r: any) => ({ value: r.id || String(index), label: r.text }))}
                        disabled={isReview}
                      />
                      {isReview && pairs[item.id || index] === currentQuestion.correct_answer?.pairs?.[item.id || index] && (
                        <Badge variant="success" size="sm" className="mt-1">Correct</Badge>
                      )}
                      {isReview && pairs[item.id || index] && pairs[item.id || index] !== currentQuestion.correct_answer?.pairs?.[item.id || index] && (
                        <Badge variant="danger" size="sm" className="mt-1">Incorrect</Badge>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="font-medium text-slate-900 dark:text-slate-100 mb-3">Available options:</p>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {rightItems.map((item: any, index: number) => (
                    <div key={item.id || index} className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700">
                      <p className="text-slate-900 dark:text-slate-100">{item.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {isReview && currentQuestion.explanation && (
              <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                <p className="font-medium text-slate-900 dark:text-slate-100 mb-1">Explanation:</p>
                <p className="text-slate-700 dark:text-slate-300">{currentQuestion.explanation}</p>
              </div>
            )}
          </div>
        );

      case 'ordering':
        const items = currentQuestion.metadata?.items || [];
        const order = answer?.order || items.map((_: any, i: number) => i);

        const moveItem = (fromIndex: number, toIndex: number) => {
          const newOrder = [...order];
          const [removed] = newOrder.splice(fromIndex, 1);
          newOrder.splice(toIndex, 0, removed);
          handleAnswerChange(currentQuestion.id, { order: newOrder });
        };

        return (
          <div className="space-y-3">
            <p className="text-slate-600 dark:text-slate-400">Drag and drop to reorder:</p>
            <div className="space-y-2">
              {order.map((itemIndex: number, displayIndex: number) => {
                const item = items[itemIndex];
                return (
                  <div
                    key={item.id || itemIndex}
                    className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700"
                  >
                    <span className="w-8 text-center font-medium text-slate-900 dark:text-slate-100">{displayIndex + 1}.</span>
                    <span className="flex-1 text-slate-900 dark:text-slate-100">{item.text}</span>
                    {!isReview && (
                      <div className="flex gap-1">
                        <button
                          onClick={() => displayIndex > 0 && moveItem(displayIndex, displayIndex - 1)}
                          disabled={displayIndex === 0}
                          className="p-1 text-slate-500 hover:text-primary-600 disabled:opacity-50"
                          aria-label="Move up"
                        >
                          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                          </svg>
                        </button>
                        <button
                          onClick={() => displayIndex < order.length - 1 && moveItem(displayIndex, displayIndex + 1)}
                          disabled={displayIndex === order.length - 1}
                          className="p-1 text-slate-500 hover:text-primary-600 disabled:opacity-50"
                          aria-label="Move down"
                        >
                          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l7-7m7 7v-18" />
                          </svg>
                        </button>
                      </div>
                    )}
                    {isReview && currentQuestion.correct_answer?.order?.[displayIndex] === itemIndex && (
                      <Badge variant="success" size="sm">Correct</Badge>
                    )}
                    {isReview && currentQuestion.correct_answer?.order?.[displayIndex] !== itemIndex && (
                      <Badge variant="danger" size="sm">Incorrect</Badge>
                    )}
                  </div>
                );
              })}
            </div>
            {isReview && currentQuestion.explanation && (
              <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                <p className="font-medium text-slate-900 dark:text-slate-100 mb-1">Explanation:</p>
                <p className="text-slate-700 dark:text-slate-300">{currentQuestion.explanation}</p>
              </div>
            )}
          </div>
        );

      default:
        return (
          <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
            <p className="text-slate-600 dark:text-slate-400">Question type not supported for display</p>
          </div>
        );
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-10">
        <div className="flex items-center gap-4">
          <h2 className="heading-4 text-slate-900 dark:text-slate-50">{assessment.title}</h2>
          {assessment.time_limit_minutes && (
            <div
              className={`flex items-center gap-2 px-3 py-1 rounded-lg font-mono text-lg ${
                timeRemaining !== null && timeRemaining < 300
                  ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 animate-pulse'
                  : 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
              }`}
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {timeRemaining !== null ? formatTime(timeRemaining) : 'No limit'}
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-600 dark:text-slate-400">
            Question {currentQuestionIndex + 1} of {totalQuestions}
          </span>
          <span className="text-sm text-slate-600 dark:text-slate-400">
            {answeredCount}/{totalQuestions} answered
          </span>
          {!isReview && (
            <Button variant="outline" size="sm" onClick={handleSave}>
              Save Draft
            </Button>
          )}
        </div>
      </div>

      {/* Question Navigation */}
      <div className="flex flex-wrap gap-1 px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        {assessment.questions.map((question, index) => {
          const answer = answers[question.id];
          const isAnswered = answer !== undefined && answer !== null && answer !== '';
          const isFlagged = flaggedQuestions.has(question.id);

          let statusClass = 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400';
          if (index === currentQuestionIndex) {
            statusClass = 'bg-primary-600 text-white ring-2 ring-primary-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-950';
          } else if (isAnswered) {
            statusClass = 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300';
          } else if (isFlagged) {
            statusClass = 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300';
          }

          return (
            <button
              key={question.id}
              onClick={() => setCurrentQuestionIndex(index)}
              className={`flex h-10 w-10 items-center justify-center rounded-lg text-sm font-medium transition-colors ${statusClass}`}
              aria-label={`Question ${index + 1}${isAnswered ? ' (answered)' : ''}${isFlagged ? ' (flagged)' : ''}`}
              aria-current={index === currentQuestionIndex ? 'true' : 'false'}
            >
              {isFlagged && (
                <svg className="absolute -top-1 -right-1 h-4 w-4 text-yellow-500" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fillRule="evenodd" d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l7-7z" clipRule="evenodd" />
                </svg>
              )}
              {index + 1}
            </button>
          );
        })}
      </div>

      {/* Question Content */}
      <div className="flex-1 overflow-y-auto p-6">
        <Card className="max-w-3xl mx-auto">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="outline" size="sm" className="capitalize">{currentQuestion?.type}</Badge>
              <Badge variant="outline" size="sm">{currentQuestion?.points} pts</Badge>
              {currentQuestion?.is_required && <Badge variant="info" size="sm">Required</Badge>}
            </div>
            <CardTitle className="text-xl">{currentQuestion?.question_text}</CardTitle>
          </CardHeader>
          <CardContent>
            {renderQuestion()}
          </CardContent>
        </Card>

        {/* Question Feedback (Review Mode) */}
        {isReview && attempt?.feedback && currentQuestion && attempt.feedback[currentQuestion.id] && (
          <Card className="max-w-3xl mx-auto mt-4 border-blue-200 dark:border-blue-800">
            <CardHeader className="pb-2">
              <CardTitle className="text-blue-700 dark:text-blue-300">Feedback</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant={attempt.feedback[currentQuestion.id]?.is_correct ? 'success' : 'danger'} size="sm">
                    {attempt.feedback[currentQuestion.id]?.is_correct ? 'Correct' : 'Incorrect'}
                  </Badge>
                  <span className="text-sm text-slate-600 dark:text-slate-400">
                    {attempt.feedback[currentQuestion.id]?.score} / {currentQuestion.points} points
                  </span>
                </div>
                <p className="text-slate-700 dark:text-slate-300">{attempt.feedback[currentQuestion.id]?.feedback}</p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Navigation Footer */}
      <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 sticky bottom-0 z-10">
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrev}
            disabled={currentQuestionIndex === 0}
          >
            <svg className="h-4 w-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Previous
          </Button>

          {!isReview && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleFlag(currentQuestion?.id)}
              className={flaggedQuestions.has(currentQuestion?.id || 0) ? 'bg-yellow-50 text-yellow-700 border-yellow-200' : ''}
            >
              <svg className="h-4 w-4 mr-1" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path fillRule="evenodd" d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l7-7z" clipRule="evenodd" />
              </svg>
              {flaggedQuestions.has(currentQuestion?.id || 0) ? 'Unflag' : 'Flag'}
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={handleNext}
            disabled={currentQuestionIndex === totalQuestions - 1}
          >
            Next
            <svg className="h-4 w-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </Button>
        </div>

        {!isReview && (
          <Button
            size="lg"
            onClick={() => setShowSubmitConfirm(true)}
            disabled={isSubmitting}
            className="bg-primary-600 hover:bg-primary-700"
          >
            {isSubmitting ? 'Submitting...' : 'Submit Assessment'}
          </Button>
        )}
      </div>

      {/* Submit Confirmation Modal */}
      {showSubmitConfirm && !isReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-md">
            <CardHeader className="text-center">
              <svg className="mx-auto h-12 w-12 text-primary-600 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <CardTitle>Submit Assessment?</CardTitle>
              <p className="text-slate-600 dark:text-slate-400 mt-2">
                You have answered {answeredCount} out of {totalQuestions} questions.
                {answeredCount < totalQuestions && ' Some questions are unanswered.'}
                This will be attempt #{attempt ? attempt.attempt_number + 1 : 1}.
              </p>
            </CardHeader>
            <CardContent className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setShowSubmitConfirm(false)}>
                Cancel
              </Button>
              <Button className="flex-1" onClick={handleSubmit} disabled={isSubmitting}>
                {isSubmitting ? 'Submitting...' : 'Confirm Submit'}
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}