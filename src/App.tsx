import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';

// Layout Components
import MainLayout from './components/layout/MainLayout';
import AuthLayout from './components/layout/AuthLayout';

// Auth Components
import LoginPage from './pages/auth/LoginPage';
import ProtectedRoute from './components/auth/ProtectedRoute';

// Dashboard Pages
import DashboardPage from './pages/dashboard/DashboardPage';

// Role-based Pages
import SystemAdminPage from './pages/admin/SystemAdminPage';
import AcademicManagerPage from './pages/academic/AcademicManagerPage';
import SalesStaffPage from './pages/sales/SalesStaffPage';
import TeacherPage from './pages/teacher/TeacherPage';

// User Management Pages
import UsersPage from './pages/users/UsersPage';
import StudentsPage from './pages/users/StudentsPage';
import UserDetailPage from './pages/users/UserDetailPage';

// Course Management Pages
import CoursesPage from './pages/courses/CoursesPage';
import CourseDetailPage from './pages/courses/CourseDetailPage';
import CourseCreatePage from './pages/courses/CourseCreatePage';

// Lesson Management Pages
import LessonsPage from './pages/lessons/LessonsPage';
import LessonDetailPage from './pages/lessons/LessonDetailPage';
import LessonContentPage from './pages/lessons/LessonContentPage';
import ClassesManagementPage from './pages/classes/ClassesManagementPage';
import ClassMembersPage from './pages/classes/ClassMembersPage';
import ClassSchedulePage from './pages/classes/ClassSchedulePage';
import AttendancePage from './pages/attendance/AttendancePage';
import AttendanceRosterPage from './pages/attendance/AttendanceRosterPage';
import AttendanceGradingPage from './pages/attendance/AttendanceGradingPage';
import AttendanceGroupClassesPage from './pages/attendance/AttendanceGroupClassesPage';
import TeachingSchedulePage from './pages/teaching-schedule/TeachingSchedulePage';

// Class Management Pages
import ClassDetailPage from './pages/classes/ClassDetailPage';

// Progress Pages
import ProgressPage from './pages/progress/ProgressPage';
import ProgressDetailPage from './pages/progress/ProgressDetailPage';

// Payment Pages
import PaymentsPage from './pages/payments/PaymentsPage';
import CertificatesPage from './pages/certificates/CertificatesPage';
import ReviewsPage from './pages/reviews/ReviewsPage';
import ReviewsManagementPage from './pages/reviews/ReviewsManagementPage';
import RegistrationsPage from './pages/registrations/RegistrationsPage';
import ChatPage from './pages/chat/ChatPage';
import ChatManagementPage from './pages/chat/ChatManagementPage';
import MiniGamesPage from './pages/minigames/MiniGamesPage';
import PostsManagementPage from './pages/posts/PostsManagementPage';
import ActivityLogsPage from './pages/activity/ActivityLogsPage';
import UtilitiesPage from './pages/utilities/UtilitiesPage';

// Notification Pages
import NotificationsManagementPage from './pages/notifications/NotificationsManagementPage';

// System Pages
import SystemSettingsPage from './pages/system/SystemSettingsPage';
import RolesManagementPage from './pages/system/RolesManagementPage';
import PermissionsManagementPage from './pages/system/PermissionsManagementPage';

// Error Pages
import NotFoundPage from './pages/error/NotFoundPage';

// Create a client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <ConfigProvider locale={viVN}>
        <Router>
          <Routes>
            {/* Auth Routes */}
            <Route path="/login" element={
              <AuthLayout>
                <LoginPage />
              </AuthLayout>
            } />

            {/* Protected Routes */}
            <Route path="/" element={
              <ProtectedRoute>
                <MainLayout />
              </ProtectedRoute>
            }>
              {/* Dashboard */}
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />

              {/* Role-based Routes */}
              <Route path="admin" element={<SystemAdminPage />} />
              <Route path="academic" element={<AcademicManagerPage />} />
              <Route path="sales" element={<SalesStaffPage />} />
              <Route path="teacher" element={<TeacherPage />} />

              {/* User Management */}
              <Route path="users" element={<UsersPage />} />
              <Route path="users/students" element={<StudentsPage />} />
              <Route path="users/:id" element={<UserDetailPage />} />

              {/* Course Management */}
              <Route path="courses" element={<CoursesPage />} />
              <Route path="courses/create" element={<CourseCreatePage />} />
              <Route path="courses/:id" element={<CourseDetailPage />} />

              {/* Lesson Management */}
              <Route path="lessons" element={<LessonsPage />} />
              <Route path="lessons/:id" element={<LessonDetailPage />} />
              <Route path="lessons/:id/content" element={<LessonContentPage />} />

              {/* Class Management */}
              <Route path="classes" element={<ClassesManagementPage />} />
              <Route path="classes/:id" element={<ClassDetailPage />} />
              <Route path="classes/:groupId/members" element={<ClassMembersPage />} />
              <Route path="classes/:groupId/schedule" element={<ClassSchedulePage />} />
              <Route path="attendance" element={<AttendancePage />} />
              <Route path="attendance/class-group/:groupId" element={<AttendanceGroupClassesPage />} />
              <Route path="attendance/:classId/roster" element={<AttendanceRosterPage />} />
              <Route path="attendance/:classId/grading" element={<AttendanceGradingPage />} />

              {/* Progress */}
              <Route path="progress" element={<ProgressPage />} />
              <Route path="progress/:userId/courses/:courseId" element={<ProgressDetailPage />} />

              {/* Teaching Schedule */}
              <Route path="teaching-schedule" element={<TeachingSchedulePage />} />

              {/* Payments */}
              <Route path="payments" element={<PaymentsPage />} />

              {/* Certificates */}
              <Route path="certificates" element={<CertificatesPage />} />

              {/* Reviews */}
              <Route path="reviews" element={<ReviewsPage />} />
              <Route path="reviews-management" element={<ReviewsManagementPage />} />

              {/* Registrations */}
              <Route path="registrations" element={<RegistrationsPage />} />

              {/* Chat */}
              <Route path="chat" element={<ChatPage />} />
              <Route path="chat-management" element={<ChatManagementPage />} />

              {/* MiniGames */}
              <Route path="minigames" element={<MiniGamesPage />} />

              {/* Posts Management */}
              <Route path="posts-management" element={<PostsManagementPage />} />

              {/* Activity Logs */}
              <Route path="activity" element={<ActivityLogsPage />} />

              {/* Utilities */}
              <Route path="utilities" element={<UtilitiesPage />} />

              {/* Notifications */}
              <Route path="notifications-management" element={<NotificationsManagementPage />} />

              {/* System */}
              <Route path="system" element={<SystemSettingsPage />} />
              <Route path="roles-management" element={<RolesManagementPage />} />
              <Route path="permissions-management" element={<PermissionsManagementPage />} />
            </Route>

            {/* 404 Page */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Router>
      </ConfigProvider>
    </QueryClientProvider>
  );
};

export default App;