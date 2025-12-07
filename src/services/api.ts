import axios from 'axios';
import type { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { message } from 'antd';

// Base API configuration
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors() {
    // Request interceptor to add auth token
    this.client.interceptors.request.use(
      (config) => {
        const token = localStorage.getItem('access_token');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // Response interceptor for error handling
    this.client.interceptors.response.use(
      (response: AxiosResponse) => {
        return response;
      },
      (error) => {
        if (error.response?.status === 401) {
          // Unauthorized - clear token and redirect to login
          localStorage.removeItem('access_token');
          localStorage.removeItem('user');
          window.location.href = '/login';
        } else if (error.response?.status === 403) {
          message.error('Bạn không có quyền thực hiện hành động này');
        } else if (error.response?.status >= 500) {
          message.error('Lỗi máy chủ. Vui lòng thử lại sau');
        } else if (error.response?.data?.message) {
          message.error(error.response.data.message);
        } else {
          message.error('Có lỗi xảy ra. Vui lòng thử lại');
        }
        return Promise.reject(error);
      }
    );
  }

  // Generic request methods
  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.get<T>(url, config);
    return response.data;
  }

  async post<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.post<T>(url, data, config);
    return response.data;
  }

  async put<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.put<T>(url, data, config);
    return response.data;
  }

  async patch<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.patch<T>(url, data, config);
    return response.data;
  }

  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.delete<T>(url, config);
    return response.data;
  }

  // File upload method
  async uploadFile<T>(url: string, file: File, additionalData?: any, customTimeout?: number): Promise<T> {
    const formData = new FormData();
    formData.append('file', file);
    
    if (additionalData) {
      Object.keys(additionalData).forEach(key => {
        formData.append(key, additionalData[key]);
      });
    }

    // Tính timeout dựa trên kích thước file (tối thiểu 60 giây, tối đa 10 phút)
    // Ước tính: 1MB = 5 giây upload (tăng lên để đảm bảo đủ thời gian cho file lớn)
    const fileSizeMB = file.size / (1024 * 1024);
    const estimatedTime = customTimeout || Math.max(60000, Math.min(600000, fileSizeMB * 5000)); // 60s - 10min

    console.log(`📤 [ApiClient] Uploading file: ${file.name} (${fileSizeMB.toFixed(2)} MB), timeout: ${(estimatedTime / 1000).toFixed(0)}s`);

    const response = await this.client.post<T>(url, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: estimatedTime,
    });
    return response.data;
  }
}

// Create and export the API client instance
export const apiClient = new ApiClient();

// Auth API
export const authApi = {
  login: (credentials: { email: string; password: string }) =>
    apiClient.post('/auth/login', credentials),
  
  register: (userData: any) =>
    apiClient.post('/auth/register', userData),
  
  getProfile: () =>
    apiClient.get('/auth/profile'),
  
  logout: () =>
    apiClient.post('/auth/logout'),
};

// Users API
export const usersApi = {
  getAll: (params?: { page?: number; limit?: number; search?: string; role?: string }) =>
    apiClient.get('/users', { params }),
  getTeachers: (params?: { page?: number; limit?: number; search?: string }) =>
    apiClient.get('/users/teachers', { params }),
  
  getStudents: (params?: { page?: number; limit?: number; search?: string }) =>
    apiClient.get('/users/students', { params }),
  
  getStudentsByExclusion: (params?: { page?: number; limit?: number; search?: string }) =>
    apiClient.get('/users/students-by-exclusion', { params }),
  
  getStudentsByRegistration: (params?: { page?: number; limit?: number; search?: string }) =>
    apiClient.get('/users/students-by-registration', { params }),
  
  getStudentsByProgress: (params?: { page?: number; limit?: number; search?: string }) =>
    apiClient.get('/users/students-by-progress', { params }),
  
  getById: (id: number) =>
    apiClient.get(`/users/${id}`),
  
  create: (userData: any) =>
    apiClient.post('/users', userData),
  
  update: (id: number, userData: any) =>
    apiClient.patch(`/users/${id}`, userData),
  
  delete: (id: number) =>
    apiClient.delete(`/users/${id}`),
  
  updateStatus: (id: number, status: string) =>
    apiClient.patch(`/users/${id}/status`, { status }),
  
  assignRole: (userId: number, roleId: number) =>
    apiClient.post(`/users/${userId}/roles/${roleId}`),
  
  removeRole: (userId: number, roleId: number) =>
    apiClient.delete(`/users/${userId}/roles/${roleId}`),
  
  uploadAvatar: (userId: number, file: File) =>
    apiClient.uploadFile(`/users/${userId}/avatar`, file),
};

// Roles API (assumes backend exposes /roles)
export const rolesApi = {
  getAll: (params?: { page?: number; limit?: number; search?: string }) =>
    apiClient.get('/roles', { params }),
  create: (data: { role_name: string; display_name?: string; description?: string }) =>
    apiClient.post('/roles', data),
  update: (id: number, data: { display_name?: string; description?: string }) =>
    apiClient.patch(`/roles/${id}`, data),
  delete: (id: number) => apiClient.delete(`/roles/${id}`),
  getPermissions: (id: number) => apiClient.get(`/roles/${id}/permissions`),
  setPermissions: (id: number, permKeys: string[]) =>
    apiClient.put(`/roles/${id}/permissions`, { perm_keys: permKeys }),
};

// Courses API
export const coursesApi = {
  getAll: (params?: { page?: number; limit?: number; search?: string }) =>
    apiClient.get('/courses', { params }),
  
  getById: (id: number) =>
    apiClient.get(`/courses/${id}`),
  
  getStats: (id: number) =>
    apiClient.get(`/courses/${id}/stats`),
  
  create: (courseData: any) =>
    apiClient.post('/courses', courseData),
  
  update: (id: number, courseData: any) =>
    apiClient.patch(`/courses/${id}`, courseData),
  
  delete: (id: number) =>
    apiClient.delete(`/courses/${id}`),
  
  assignTeacher: (courseId: number, teacherId: number, roleInCourse?: string) =>
    apiClient.post(`/courses/${courseId}/teachers/${teacherId}`, { roleInCourse }),
  
  removeTeacher: (courseId: number, teacherId: number) =>
    apiClient.delete(`/courses/${courseId}/teachers/${teacherId}`),
  
  addPrerequisite: (courseId: number, prereqCourseId: number) =>
    apiClient.post(`/courses/${courseId}/prerequisites/${prereqCourseId}`),
  
  removePrerequisite: (courseId: number, prereqCourseId: number) =>
    apiClient.delete(`/courses/${courseId}/prerequisites/${prereqCourseId}`),
  
  uploadThumbnail: (courseId: number, file: File) =>
    apiClient.uploadFile(`/courses/${courseId}/thumbnail`, file),
  
  uploadMedia: (courseId: number, file: File) =>
    apiClient.uploadFile(`/courses/${courseId}/media`, file),
};

// Lessons API
export const lessonsApi = {
  getAll: (params?: { page?: number; limit?: number; search?: string; courseId?: number }) =>
    apiClient.get('/lessons', { params }),

  getById: (id: number) =>
    apiClient.get(`/lessons/${id}`),

  create: (lessonData: any) =>
    apiClient.post('/lessons', lessonData),

  update: (id: number, lessonData: any) =>
    apiClient.patch(`/lessons/${id}`, lessonData),

  delete: (id: number) =>
    apiClient.delete(`/lessons/${id}`),

  // Media by URL
  getMedia: (lessonId: number) =>
    apiClient.get(`/lessons/${lessonId}/media`),
  createMedia: (
    lessonId: number,
    data: {
      media_type: 'video' | 'image' | 'pdf';
      media_url: string;
      duration_seconds?: number;
      total_pages?: number;
    },
  ) =>
    apiClient.post(`/lessons/${lessonId}/media`, data),
  deleteMedia: (mediaId: number) =>
    apiClient.delete(`/lessons/media/${mediaId}`),

  // Vocabularies
  getVocabularies: (lessonId: number) =>
    apiClient.get(`/lessons/${lessonId}/vocabularies`),
  createVocabulary: (lessonId: number, data: any) =>
    apiClient.post(`/lessons/${lessonId}/vocabularies`, data),
  updateVocabulary: (vocabId: number, data: any) =>
    apiClient.patch(`/lessons/vocabularies/${vocabId}`, data),
  deleteVocabulary: (vocabId: number) =>
    apiClient.delete(`/lessons/vocabularies/${vocabId}`),
  uploadVocabularyAudio: (lessonId: number, file: File) =>
    apiClient.uploadFile<{ url: string }>(`/lessons/${lessonId}/vocabularies/upload-audio`, file),
  uploadVocabularyImage: (lessonId: number, file: File) =>
    apiClient.uploadFile<{ url: string }>(`/lessons/${lessonId}/vocabularies/upload-image`, file),

  // Listening
  getListeningExercises: (lessonId: number) =>
    apiClient.get(`/lessons/${lessonId}/listening-exercises`),
  createListeningExercise: (lessonId: number, data: any) =>
    apiClient.post(`/lessons/${lessonId}/listening-exercises`, data),
  updateListeningExercise: (exerciseId: number, data: any) =>
    apiClient.patch(`/lessons/listening-exercises/${exerciseId}`, data),
  deleteListeningExercise: (exerciseId: number) =>
    apiClient.delete(`/lessons/listening-exercises/${exerciseId}`),
  uploadListeningAudio: (lessonId: number, file: File) =>
    apiClient.uploadFile<{ url: string }>(`/lessons/${lessonId}/listening-exercises/upload-audio`, file),
  createListeningQuestion: (exerciseId: number, data: any) =>
    apiClient.post(`/lessons/listening-exercises/${exerciseId}/questions`, data),
  updateListeningQuestion: (questionId: number, data: any) =>
    apiClient.patch(`/lessons/listening-questions/${questionId}`, data),
  deleteListeningQuestion: (questionId: number) =>
    apiClient.delete(`/lessons/listening-questions/${questionId}`),

  // Quizzes
  getQuizzes: (lessonId: number) =>
    apiClient.get(`/lessons/${lessonId}/quizzes`),
  createQuiz: (lessonId: number, data: any) =>
    apiClient.post(`/lessons/${lessonId}/quizzes`, data),
  updateQuiz: (quizId: number, data: any) =>
    apiClient.patch(`/lessons/quizzes/${quizId}`, data),
  deleteQuiz: (quizId: number) =>
    apiClient.delete(`/lessons/quizzes/${quizId}`),

  // Writing
  getWritingExercises: (lessonId: number) =>
    apiClient.get(`/lessons/${lessonId}/writing-exercises`),
  createWritingExercise: (lessonId: number, data: any) =>
    apiClient.post(`/lessons/${lessonId}/writing-exercises`, data),
  updateWritingExercise: (exerciseId: number, data: any) =>
    apiClient.patch(`/lessons/writing-exercises/${exerciseId}`, data),
  deleteWritingExercise: (exerciseId: number) =>
    apiClient.delete(`/lessons/writing-exercises/${exerciseId}`),

  // Writing submissions
  getWritingSubmissions: (exerciseId: number) =>
    apiClient.get(`/lessons/writing-exercises/${exerciseId}/submissions`),
  gradeWritingSubmission: (submissionId: number, data: { grade: number; feedback?: string }) =>
    apiClient.patch(`/lessons/writing-submissions/${submissionId}/grade`, data),
};

export const classesApi = {
  // CRUD
  getAll: (params?: { page?: number; limit?: number; search?: string; courseId?: number }) =>
    apiClient.get('/classes', { params }),
  getById: (id: number) => apiClient.get(`/classes/${id}`),
  create: (data: any) => apiClient.post('/classes', data),
  update: (id: number, data: any) => apiClient.patch(`/classes/${id}`, data),
  delete: (id: number) => apiClient.delete(`/classes/${id}`),

  // Attendance
  getParticipants: (classId: number) => apiClient.get(`/classes/${classId}/participants`),
  getRoster: (classId: number) => apiClient.get(`/classes/${classId}/roster`),
  setAttendance: (
    classId: number,
    userId: number,
    data: { attendance_status?: string; feedback?: string },
  ) =>
    apiClient.patch(`/classes/${classId}/participants/${userId}`, data),

  // Grading (offline classes)
  getExamScores: (classId: number) => apiClient.get(`/classes/${classId}/exam-scores`),
  gradeStudent: (classId: number, payload: { user_id: number; listening_score?: number; speaking_score?: number; reading_score?: number; writing_score?: number; feedback?: string }) =>
    apiClient.patch(`/classes/${classId}/exam-scores`, payload),

  // Teaching Schedule
  getTeachingSchedule: (weekStart?: string) =>
    apiClient.get('/classes/teaching-schedule', { params: weekStart ? { weekStart } : undefined }),
};

export const classGroupsApi = {
  getAll: (params?: {
    page?: number;
    limit?: number;
    search?: string;
    courseId?: number;
    status?: string;
    teacherId?: number;
  }) => apiClient.get('/class-groups', { params }),
  getById: (id: number) => apiClient.get(`/class-groups/${id}`),
  create: (data: any) => apiClient.post('/class-groups', data),
  update: (id: number, data: any) => apiClient.patch(`/class-groups/${id}`, data),
  delete: (id: number) => apiClient.delete(`/class-groups/${id}`),
  getMembers: (id: number, params?: { search?: string }) =>
    apiClient.get(`/class-groups/${id}/members`, { params }),
  addMember: (id: number, data: { user_id: number; status?: string }) =>
    apiClient.post(`/class-groups/${id}/members`, data),
  updateMember: (memberId: number, data: { status?: string }) =>
    apiClient.patch(`/class-groups/members/${memberId}`, data),
  removeMember: (memberId: number) => apiClient.delete(`/class-groups/members/${memberId}`),
  transferMember: (
    id: number,
    data: { user_id: number; target_class_group_id: number; reason?: string; note?: string },
  ) =>
    apiClient.post(`/class-groups/${id}/members/transfer`, data),
  getClasses: (id: number) => apiClient.get(`/class-groups/${id}/classes`),
};

export const studyShiftsApi = {
  getAll: (params?: { includeInactive?: boolean; search?: string; day?: string; active?: boolean }) =>
    apiClient.get('/study-shifts', { params }),
  getById: (id: number) => apiClient.get(`/study-shifts/${id}`),
  create: (data: any) => apiClient.post('/study-shifts', data),
  update: (id: number, data: any) => apiClient.patch(`/study-shifts/${id}`, data),
  delete: (id: number) => apiClient.delete(`/study-shifts/${id}`),
};

// Progress API
export const progressApi = {
  listStudents: (params?: { page?: number; limit?: number; search?: string; courseId?: number; classGroupId?: number }) =>
    apiClient.get('/progress/students', { params }),

  getStudentCourseLessons: (userId: number, courseId: number) =>
    apiClient.get(`/progress/students/${userId}/courses/${courseId}/lessons`),

  getStudentProgress: () => apiClient.get('/progress/student'),
  getCourseProgress: (courseId: number) => apiClient.get(`/progress/course/${courseId}`),
  getAllProgress: (params?: { page?: number; limit?: number; search?: string }) => apiClient.get('/progress', { params }),
  updateProgress: (progressData: any) => apiClient.patch('/progress', progressData),

  getQuizAttemptHistory: (userId: number, lessonId: number) =>
    apiClient.get(`/progress/students/${userId}/lessons/${lessonId}/quiz-history`),

  getListeningAttemptHistory: (userId: number, exerciseId: number) =>
    apiClient.get(`/progress/students/${userId}/exercises/${exerciseId}/listening-history`),

  getWritingSubmissionHistory: (userId: number, lessonId: number) =>
    apiClient.get(`/progress/students/${userId}/lessons/${lessonId}/writing-history`),

  getLessonProgressStatistics: (userId: number, lessonId: number) =>
    apiClient.get(`/progress/students/${userId}/lessons/${lessonId}/statistics`),
};

// Payments API
export const paymentsApi = {
  getAll: (params?: { page?: number; limit?: number; search?: string; courseId?: number }) =>
    apiClient.get('/payments', { params }),
  
  getById: (id: number) =>
    apiClient.get(`/payments/${id}`),
  
  create: (paymentData: any) =>
    apiClient.post('/payments', paymentData),
  
  update: (id: number, paymentData: any) =>
    apiClient.patch(`/payments/${id}`, paymentData),
  
  updateStatus: (id: number, status: string) =>
    apiClient.patch(`/payments/${id}/status`, { status }),
  
  getStats: () =>
    apiClient.get('/payments/stats'),
};

// Registrations API
export const registrationsApi = {
  getAll: (params?: { page?: number; limit?: number; search?: string; courseId?: number; registrationStatus?: string }) =>
    apiClient.get('/registrations', { params }),
  
  getById: (id: number) =>
    apiClient.get(`/registrations/${id}`),
  
  create: (registrationData: any) =>
    apiClient.post('/registrations', registrationData),
  
  update: (id: number, registrationData: any) =>
    apiClient.patch(`/registrations/${id}`, registrationData),
  
  updateStatus: (id: number, status: string) =>
    apiClient.patch(`/registrations/${id}/status`, { status }),
  
  delete: (id: number) =>
    apiClient.delete(`/registrations/${id}`),
};

// Classes API
// (removed duplicate classesApi block)

// Notifications API
export const notificationsApi = {
  getAll: (params?: { page?: number; limit?: number; search?: string }) =>
    apiClient.get('/notifications', { params }),
  
  getAllForManagement: (params?: { page?: number; limit?: number; search?: string; courseId?: number; targetAudience?: string }) =>
    apiClient.get('/notifications/manage', { params }),
  
  getUsersForSelection: (params?: { page?: number; limit?: number; search?: string; courseId?: number; classGroupId?: number }) =>
    apiClient.get('/notifications/users-for-selection', { params }),
  
  getTeacherCourses: () =>
    apiClient.get('/notifications/teacher-courses'),
  
  getTeacherClassGroups: (params?: { courseId?: number }) =>
    apiClient.get('/notifications/teacher-class-groups', { params }),
  
  getById: (id: number) =>
    apiClient.get(`/notifications/${id}`),
  
  getByIdForManagement: (id: number) =>
    apiClient.get(`/notifications/manage/${id}`),
  
  create: (notificationData: any) =>
    apiClient.post('/notifications', notificationData),
  
  update: (id: number, notificationData: any) =>
    apiClient.patch(`/notifications/${id}`, notificationData),
  
  markAsRead: (id: number) =>
    apiClient.patch(`/notifications/${id}/read`),
  
  markAllAsRead: () =>
    apiClient.patch('/notifications/read-all'),
  
  delete: (id: number) =>
    apiClient.delete(`/notifications/${id}`),
};

// Certificates API
export const certificatesApi = {
  getAll: (params?: { page?: number; limit?: number; search?: string; courseId?: number }) =>
    apiClient.get('/certificates', { params }),

  getManagementList: (params?: {
    page?: number;
    limit?: number;
    search?: string;
    courseId?: number;
    classGroupId?: number;
    status?: 'all' | 'issued' | 'eligible' | 'not_eligible';
  }) => apiClient.get('/certificates/management', { params }),

  getEligibleStudents: (params?: { page?: number; limit?: number; search?: string; courseId?: number }) =>
    apiClient.get('/certificates/eligible-students', { params }),

  getById: (id: number) =>
    apiClient.get(`/certificates/${id}`),

  create: (certificateData: any) =>
    apiClient.post('/certificates', certificateData),

  generate: (userId: number, courseId: number) =>
    apiClient.post('/certificates/generate', { userId, courseId }),

  update: (id: number, certificateData: any) =>
    apiClient.patch(`/certificates/${id}`, certificateData),

  delete: (id: number) =>
    apiClient.delete(`/certificates/${id}`),
};

// Minigames API
export const minigamesApi = {
  getAll: (params?: { page?: number; limit?: number }) => apiClient.get('/minigames', { params }),
  getAllManage: (params?: { page?: number; limit?: number; search?: string; createdBy?: number }) =>
    apiClient.get('/minigames/manage', { params }),
  getById: (id: number) => apiClient.get(`/minigames/${id}`),
  create: (data: { name: string; description?: string }) => apiClient.post('/minigames', data),
  update: (id: number, data: { name?: string; description?: string }) => apiClient.patch(`/minigames/${id}`, data),
  delete: (id: number) => apiClient.delete(`/minigames/${id}`),
  getLeaderboard: (gameId: number, params?: { limit?: number }) => apiClient.get(`/minigames/${gameId}/leaderboard`, { params }),
  getLeaderboardManage: (gameId: number, params?: { page?: number; limit?: number; userId?: number; fromDate?: string; toDate?: string; search?: string; sort?: 'score' | 'time' }) =>
    apiClient.get(`/minigames/${gameId}/leaderboard/manage`, { params }),
};

// Reviews API
export const reviewsApi = {
  // Management list with filters/search
  getAll: (params?: {
    page?: number; limit?: number; search?: string; courseId?: number; rating?: number; fromDate?: string; toDate?: string; is_visible?: boolean;
  }) => apiClient.get('/reviews/manage', { params }),

  getStats: (courseId?: number) => apiClient.get('/reviews/stats', { params: courseId ? { courseId } : undefined }),

  getById: (id: number) => apiClient.get(`/reviews/${id}`),

  create: (data: { user_id: number; course_id: number; rating: number; comment?: string; is_visible?: boolean }) =>
    apiClient.post('/reviews', data),

  update: (id: number, data: Partial<{ rating: number; comment: string; is_visible: boolean }>) =>
    apiClient.patch(`/reviews/${id}`, data),

  toggleVisibility: (id: number, is_visible: boolean) => apiClient.post(`/reviews/${id}/visibility`, { is_visible }),

  delete: (id: number) => apiClient.delete(`/reviews/${id}`),
};

// System API
export const systemApi = {
  getHealth: () =>
    apiClient.get('/system/health'),
  
  getSettings: () => apiClient.get('/system/settings'),
  getSettingsList: (params?: { page?: number; limit?: number; search?: string; createdBy?: number }) =>
    apiClient.get('/system/settings/manage', { params }),
  
  updateSetting: (key: string, value: string) =>
    apiClient.patch(`/system/settings/${key}`, { value }),

  createSetting: (key: string, value: string) =>
    apiClient.post('/system/settings', { key, value }),
  
  deleteSetting: (key: string) =>
    apiClient.delete(`/system/settings/${key}`),
  
  getUtilities: () =>
    apiClient.get('/system/utilities'),
  
  createUtility: (utilityData: any) =>
    apiClient.post('/system/utilities', utilityData),
  
  updateUtility: (id: number, utilityData: any) =>
    apiClient.patch(`/system/utilities/${id}`, utilityData),
  
  deleteUtility: (id: number) =>
    apiClient.delete(`/system/utilities/${id}`),
  
  getUserUtilities: () =>
    apiClient.get('/system/utilities/my'),
  
  updateUserUtility: (utilityId: number, userUtilityData: any) =>
    apiClient.patch(`/system/utilities/${utilityId}/user`, userUtilityData),

  // Admin management of user utilities per utility
  getUtilityUsers: (utilityId: number, params?: { page?: number; limit?: number; search?: string; enabled?: boolean; pinned?: boolean }) =>
    apiClient.get(`/system/utilities/${utilityId}/users`, { params }),
  updateUserUtilityByAdmin: (utilityId: number, userId: number, payload: { is_enabled?: boolean; pinned?: boolean; customized_label?: string }) =>
    apiClient.patch(`/system/utilities/${utilityId}/users/${userId}`, payload),
};

export default apiClient;
// Permissions API
export const chatApi = {
  getUsersWithMessages: () =>
    apiClient.get('/chat/users'),

  getChatHistory: (params?: { userId?: number; limit?: number }) =>
    apiClient.get('/chat', { params }),

  createMessage: (data: { user_id: number; sender: 'student' | 'teacher' | 'ai'; message: string }) =>
    apiClient.post('/chat', data),

  markAsRead: (id: number, readerType: 'student' | 'teacher') =>
    apiClient.post(`/chat/${id}/read`, { readerType }),

  markAllAsRead: (readerType: 'student' | 'teacher', userId?: number) =>
    apiClient.post('/chat/read-all', { readerType, ...(userId && { userId }) }),

  getUnreadCount: (readerType: 'student' | 'teacher') =>
    apiClient.get('/chat/unread/count', { params: { readerType } }),

  deleteMessage: (id: number) =>
    apiClient.delete(`/chat/${id}`),
};

// Posts Management API
export const postsApi = {
  getAllManage: (params?: { page?: number; limit?: number; search?: string; userId?: number; category?: string; status?: 'active' | 'hidden' | 'deleted' }) =>
    apiClient.get('/posts/manage', { params }),
  getById: (id: number) => apiClient.get(`/posts/${id}`),
  create: (data: { title: string; content: string; category?: string; media_url?: string; media_type?: 'image' | 'video' | 'text'; user_id?: number }) =>
    apiClient.post('/posts', data),
  update: (id: number, data: any) => apiClient.patch(`/posts/${id}`, data),
  setStatus: (id: number, status: 'active' | 'hidden' | 'deleted') => apiClient.post(`/posts/${id}/status`, { status }),
  getReactionsSummary: (id: number) => apiClient.get(`/posts/${id}/reactions/summary`),
  getReactionsManage: (id: number, params?: { page?: number; limit?: number; type?: 'like' | 'dislike' }) =>
    apiClient.get(`/posts/${id}/reactions/manage`, { params }),
  getCommentsManage: (id: number, params?: { page?: number; limit?: number; status?: 'active' | 'hidden' | 'deleted' }) =>
    apiClient.get(`/posts/${id}/comments/manage`, { params }),
  setCommentStatus: (commentId: number, status: 'active' | 'hidden' | 'deleted') =>
    apiClient.post(`/posts/comments/${commentId}/status`, { status }),
};

export const permissionsApi = {
  getAll: (params?: { page?: number; limit?: number; search?: string }) =>
    apiClient.get('/permissions', { params }),
  create: (data: { perm_key: string; module?: string; description?: string }) =>
    apiClient.post('/permissions', data),
  update: (id: number, data: { module?: string; description?: string }) =>
    apiClient.patch(`/permissions/${id}`, data),
  delete: (id: number) => apiClient.delete(`/permissions/${id}`),
};

// Activity Logs API
export const activityApi = {
  getLogs: (params?: { page?: number; limit?: number; search?: string; action?: string; role?: string; fromDate?: string; toDate?: string }) =>
    apiClient.get('/activity/logs', { params }),
  exportLogs: (params?: { action?: string; role?: string; fromDate?: string; toDate?: string }) =>
    apiClient.get('/activity/logs/export', { params }),
};
