// User Types
export interface User {
  user_id: number;
  full_name: string;
  email: string;
  phone?: string;
  address?: string;
  date_of_birth?: string;
  avatar_url?: string;
  language_pref?: string;
  status: 'active' | 'inactive' | 'banned';
  created_at: string;
  updated_at: string;
  user_roles?: UserRole[];
}

export interface UserRole {
  roles: {
    role_id: number;
    role_name: string;
    display_name: string;
    description?: string;
  };
}

// Auth Types
export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  user: {
    user_id: number;
    email: string;
    full_name: string;
    roles: string[];
    permissions: string[];
  };
}

export interface AuthUser {
  user_id: number;
  email: string;
  full_name: string;
  roles: string[];
  permissions: string[];
}

// Course Types
export interface Course {
  course_id: number;
  title: string;
  description?: string;
  image_url?: string;
  price: number;
  level: 'beginner' | 'intermediate' | 'advanced';
  duration_weeks: number;
  language: string;
  zalo_link: string;
  status: 'active' | 'inactive' | 'draft';
  teacher_id?: number;
  created_by?: number;
  created_at: string;
  updated_at: string;
}

// Lesson Types
export interface Lesson {
  lesson_id: number;
  course_id: number;
  title: string;
  content?: string;
  order_index: number;
  created_by?: number;
  created_at: string;
  updated_at: string;
}

// Progress Types
export interface Progress {
  progress_id: number;
  user_id: number;
  lesson_id: number;
  progress_percent: number;
  status: 'not_started' | 'in_progress' | 'completed';
  updated_at: string;
}

// Payment Types
export interface Payment {
  payment_id: number;
  user_id: number;
  course_id: number;
  amount: number;
  currency: string;
  payment_method: string;
  payment_status: 'pending' | 'completed' | 'failed' | 'refunded';
  transaction_id?: string;
  payment_note?: string;
  paid_at?: string;
  created_by?: number;
  created_at: string;
  updated_at: string;
}

// Class Types
export interface Class {
  class_id: number;
  course_id: number;
  teacher_id?: number;
  title: string;
  description?: string;
  class_type: 'online' | 'offline';
  start_time: string;
  end_time?: string;
  meeting_link?: string;
  recording_url?: string;
  location?: string;
  exam_type?: string;
  max_score?: number;
  status: 'scheduled' | 'live' | 'completed' | 'cancelled';
  created_by?: number;
  created_at: string;
  updated_at: string;
}

// API Response Types
export interface ApiResponse<T> {
  data: T;
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  search?: string;
}

// Role Types
export const UserRoleEnum = {
  SYSTEM_ADMIN: 'system_admin',
  ACADEMIC_MANAGER: 'academic_manager',
  SALES_STAFF: 'sales_staff',
  TEACHER: 'teacher',
  STUDENT: 'student',
} as const;

export type UserRoleEnum = typeof UserRoleEnum[keyof typeof UserRoleEnum];

// User Status Types
export const UserStatus = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  BANNED: 'banned',
} as const;

export type UserStatus = typeof UserStatus[keyof typeof UserStatus];

// Permission Types
export const Permission = {
  // Users & Roles
  USER_MANAGE: 'user.manage',
  ROLE_MANAGE: 'role.manage',
  PERMISSION_MANAGE: 'permission.manage',

  // Courses & Lessons
  COURSE_MANAGE: 'course.manage',
  COURSE_MANAGE_TEACHER: 'course.manage.teacher',
  LESSON_MANAGE: 'lesson.manage',
  LESSON_MANAGE_TEACHER: 'lesson.manage.teacher',

  // Learning Contents
  CONTENT_MANAGE: 'content.manage',
  CONTENT_APPROVE: 'content.approve',

  // Classes
  CLASS_MANAGE: 'class.manage',
  CLASS_MANAGE_TEACHER: 'class.manage.teacher',
  CLASS_TEACH: 'class.teach',
  ATTENDANCE_GRADING_MANAGE: 'attendance.grading.manage',
  ATTENDANCE_GRADING_TEACHER: 'attendance.grading.teacher',

  // Progress & Analytics
  PROGRESS_VIEW: 'progress.view',
  PROGRESS_VIEW_TEACHER: 'progress.view.teacher',
  PROGRESS_VIEW_SALES_STAFF: 'progress.view.sales_staff',
  // Back-compat (if any old checks remain)
  PROGRESS_VIEW_ALL: 'progress.view_all',
  PROGRESS_VIEW_COURSE: 'progress.view_course',

  // Payments
  PAYMENT_MANAGE: 'payment.manage',
  PAYMENT_MANAGE_SALES_STAFF: 'payment.manage.sales_staff',
  PAYMENT_RECORD: 'payment.record',
  PAYMENT_VIEW: 'payment.view',

  // Registrations
  REGISTRATION_MANAGE_SALES_STAFF: 'registration.manage.sales_staff',

  // Certificates
  CERTIFICATE_MANAGE: 'certificate.manage',
  CERTIFICATE_VIEW: 'certificate.view',

  // Reviews
  REVIEW_MANAGE: 'review.manage',

  // Chat & Notifications
  CHAT_MANAGE: 'chat.manage',
  NOTIFICATION_SEND: 'notification.send',
  NOTIFICATION_MANAGE: 'notification.manage',
  NOTIFICATION_MANAGE_TEACHER: 'notification.manage.teacher',

  // Minigames
  MINIGAME_MANAGE: 'minigame.manage',

  // Posts
  POSTS_MANAGE: 'posts.manage',

  // System Settings
  SYSTEM_CONFIG: 'system.config',

  // App Utilities
  UTILITIES_MANAGE: 'utilities.manage',

  // Activity Logs
  ACTIVITY_MANAGE: 'activity.manage',
} as const;

export type Permission = typeof Permission[keyof typeof Permission];
