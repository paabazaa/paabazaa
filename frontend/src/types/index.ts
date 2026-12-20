export interface Role {
  id: number;
  name: 'student' | 'instructor' | 'admin';
  display_name: string;
  description: string | null;
  permissions: string[] | null;
}

export interface UserProfile {
  id: number;
  user_id: number;
  avatar: string | null;
  avatar_url?: string | null;
  headline: string | null;
  bio: string | null;
  website: string | null;
  linkedin: string | null;
  twitter: string | null;
  github: string | null;
  location: string | null;
  timezone: string;
  language: string;
  date_of_birth: string | null;
  skills: string[] | null;
  interests: string[] | null;
  learning_goals: string[] | null;
  total_learning_hours: number;
  courses_completed: number;
  certificates_earned: number;
  current_streak_days: number;
  longest_streak_days: number;
  last_learning_date: string | null;
}

export interface User {
  id: number;
  name: string;
  email: string;
  student_number?: string;
  email_verified_at: string | null;
  role_id: number;
  is_active: boolean;
  role?: Role;
  profile?: UserProfile;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  parent_id: number | null;
  sort_order: number;
  is_active: boolean;
  children?: Category[];
  parent?: Category;
  courses_count?: number;
  created_at: string;
  updated_at: string;
}

export interface Course {
  id: number;
  title: string;
  slug: string;
  short_description: string;
  description: string;
  thumbnail: string | null;
  preview_video_url: string | null;
  instructor_id: number;
  category_id: number;
  level: 'beginner' | 'intermediate' | 'advanced';
  status: 'draft' | 'pending_review' | 'published' | 'archived';
  price_type: 'free' | 'paid' | 'subscription';
  price: number;
  sale_price: number | null;
  sale_ends_at: string | null;
  duration_minutes: number;
  lessons_count: number;
  learning_objectives: string[] | null;
  prerequisites: string[] | null;
  skills_gained: string[] | null;
  target_audience: string[] | null;
  has_certificate: boolean;
  certificate_template: string | null;
  passing_score: number;
  conditional_pass_policy?: 'reassessment' | 'conditional_pass';
  allow_reviews: boolean;
  is_featured: boolean;
  published_at: string | null;
  organization_id?: number | null;
  language_code?: string;
  allow_audit?: boolean;
  cached_rating_avg?: number;
  cached_rating_count?: number;
  cached_enrollment_count?: number;
  instructor?: User;
  category?: Category;
  modules?: Module[];
  reviews_count?: number;
  reviews_avg_rating?: number;
  enrollments_count?: number;
  created_at: string;
  updated_at: string;
}

export interface Module {
  id: number;
  course_id: number;
  title: string;
  description: string | null;
  sort_order: number;
  is_published: boolean;
  lessons?: Lesson[];
  lessons_count?: number;
  created_at: string;
  updated_at: string;
}

export interface Lesson {
  id: number;
  module_id: number;
  title: string;
  description: string | null;
  type: 'video' | 'text' | 'quiz' | 'assignment' | 'live' | 'discussion' | 'lab';
  video_url: string | null;
  video_provider: 'mux' | 'cloudflare' | 'youtube' | 'vimeo' | 'self' | null;
  video_duration_seconds: number;
  content: string | null;
  resources: Array<{ name: string; url: string; type: string; size: number }> | null;
  transcript: Array<{ time: number; text: string }> | null;
  sort_order: number;
  is_free_preview: boolean;
  is_published: boolean;
  is_required: boolean;
  estimated_minutes: number;
  module?: Module;
  created_at: string;
  updated_at: string;
}

export interface Enrollment {
  id: number;
  user_id: number;
  course_id: number;
  status: 'active' | 'completed' | 'dropped' | 'refunded' | 'expired';
  enrollment_type: 'purchased' | 'subscription' | 'free' | 'gifted' | 'admin';
  enrollment_mode?: 'audit' | 'verified';
  final_grade?: number | null;
  price_paid: number;
  currency: string;
  enrolled_at: string;
  started_at: string | null;
  completed_at: string | null;
  expires_at: string | null;
  overall_progress: number;
  last_lesson_id: number | null;
  last_accessed_at: string | null;
  course?: Course;
  user?: User;
  created_at: string;
  updated_at: string;
}

export interface LessonProgress {
  id: number;
  enrollment_id: number;
  lesson_id: number;
  is_completed: boolean;
  progress_percent: number;
  last_position_seconds: number;
  watch_time_seconds: number;
  started_at: string | null;
  completed_at: string | null;
  video_heatmap: number[] | null;
  created_at: string;
  updated_at: string;
}

export interface Assessment {
  id: number;
  course_id: number;
  lesson_id: number | null;
  title: string;
  description: string | null;
  type: 'quiz' | 'exam' | 'assignment' | 'project' | 'peer_assignment' | 'programming';
  is_graded?: boolean;
  weight?: number;
  due_at?: string | null;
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
  questions?: Question[];
  attempts_count?: number;
  created_at: string;
  updated_at: string;
}

export interface Question {
  id: number;
  assessment_id: number;
  type: 'multiple_choice' | 'true_false' | 'short_answer' | 'essay' | 'file_upload' | 'matching' | 'ordering';
  question_text: string;
  options: Array<{ id: string; text: string; is_correct?: boolean }> | null;
  explanation: string | null;
  points: number;
  sort_order: number;
  metadata: Record<string, any> | null;
  is_required: boolean;
  created_at: string;
  updated_at: string;
}

export interface AssessmentAttempt {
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
  assessment?: Assessment;
  user?: User;
  created_at: string;
  updated_at: string;
}

export interface Certificate {
  id: number;
  certificate_number: string;
  user_id: number;
  course_id: number;
  enrollment_id: number;
  student_name: string;
  course_title: string;
  instructor_name: string | null;
  issued_at: string;
  valid_until: string | null;
  verification_url: string;
  qr_code_path: string | null;
  pdf_path: string | null;
  metadata: Record<string, any> | null;
  status: 'active' | 'revoked' | 'expired';
  revocation_reason: string | null;
  course?: Course;
  user?: User;
  created_at: string;
  updated_at: string;
}

export interface LearningPath {
  id: number;
  title: string;
  slug: string;
  description: string;
  thumbnail: string | null;
  short_description: string | null;
  learning_outcomes: string[] | null;
  prerequisites: string[] | null;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimated_hours: number;
  courses_count: number;
  has_certificate: boolean;
  certificate_template: string | null;
  status: 'draft' | 'published' | 'archived';
  is_featured: boolean;
  published_at: string | null;
  courses?: Course[];
  created_at: string;
  updated_at: string;
}

export interface Review {
  id: number;
  course_id: number;
  user_id: number;
  enrollment_id: number;
  rating: number;
  title: string | null;
  content: string | null;
  pros: string[] | null;
  cons: string[] | null;
  is_verified: boolean;
  is_approved: boolean;
  helpful_count: number;
  user?: User;
  created_at: string;
  updated_at: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  errors?: Record<string, string[]>;
}