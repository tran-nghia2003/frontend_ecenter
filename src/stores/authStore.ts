import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AuthUser } from '../types';
import { UserRoleEnum, Permission } from '../types';

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (user: AuthUser, token: string) => void;
  logout: () => void;
  setLoading: (loading: boolean) => void;
  hasRole: (role: UserRoleEnum) => boolean;
  hasPermission: (permission: Permission) => boolean;
  hasAnyRole: (roles: UserRoleEnum[]) => boolean;
  hasAnyPermission: (permissions: Permission[]) => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,

      login: (user: AuthUser, token: string) => {
        localStorage.setItem('access_token', token);
        set({ user, isAuthenticated: true });
      },

      logout: () => {
        localStorage.removeItem('access_token');
        localStorage.removeItem('user');
        set({ user: null, isAuthenticated: false });
      },

      setLoading: (loading: boolean) => {
        set({ isLoading: loading });
      },

      hasRole: (role: UserRoleEnum) => {
        const { user } = get();
        return user?.roles.includes(role) || false;
      },

      hasPermission: (permission: Permission) => {
        const { user } = get();
        return user?.permissions.includes(permission) || false;
      },

      hasAnyRole: (roles: UserRoleEnum[]) => {
        const { user } = get();
        return roles.some(role => user?.roles.includes(role)) || false;
      },

      hasAnyPermission: (permissions: Permission[]) => {
        const { user } = get();
        return permissions.some(permission => user?.permissions.includes(permission)) || false;
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
    }
  )
);

// Helper hooks for common role/permission checks
export const useAuth = () => {
  const store = useAuthStore();
  return {
    ...store,
    isAdmin: store.hasRole(UserRoleEnum.SYSTEM_ADMIN),
    isAcademicManager: store.hasRole(UserRoleEnum.ACADEMIC_MANAGER),
    isSalesStaff: store.hasRole(UserRoleEnum.SALES_STAFF),
    isTeacher: store.hasRole(UserRoleEnum.TEACHER),
    isStudent: store.hasRole(UserRoleEnum.STUDENT),
  };
};

export const usePermissions = () => {
  const { hasPermission, hasAnyPermission } = useAuthStore();
  return {
    hasPermission,
    hasAnyPermission,
    canViewUsers: hasPermission(Permission.USER_MANAGE),
    canCreateUsers: hasPermission(Permission.USER_MANAGE),
    canUpdateUsers: hasPermission(Permission.USER_MANAGE),
    canDeleteUsers: hasPermission(Permission.USER_MANAGE),
    canManageUsers: hasPermission(Permission.USER_MANAGE),
    canManageRoles: hasPermission(Permission.ROLE_MANAGE),
    canManagePermissions: hasPermission(Permission.PERMISSION_MANAGE),
    canManageLessons: hasPermission(Permission.LESSON_MANAGE),
    canManageLessonsTeacher: hasPermission(Permission.LESSON_MANAGE_TEACHER),
    canManageContent: hasPermission(Permission.CONTENT_MANAGE),
    canApproveContent: hasPermission(Permission.CONTENT_APPROVE),
    canManageClasses: hasPermission(Permission.CLASS_MANAGE),
    canManageClassesTeacher: hasPermission(Permission.CLASS_MANAGE_TEACHER),
    canManageAttendance: hasPermission(Permission.ATTENDANCE_GRADING_MANAGE),
    canManageAttendanceTeacher: hasPermission(Permission.ATTENDANCE_GRADING_TEACHER),
    canTeachClasses: hasPermission(Permission.CLASS_TEACH),
    canViewProgress:
      hasPermission(Permission.PROGRESS_VIEW) ||
      hasPermission(Permission.PROGRESS_VIEW_SALES_STAFF) ||
      hasPermission(Permission.PROGRESS_VIEW_TEACHER),
    canViewProgressTeacher: hasPermission(Permission.PROGRESS_VIEW_TEACHER),
    canViewProgressSalesStaff: hasPermission(Permission.PROGRESS_VIEW_SALES_STAFF),
    // Back-compat getters (some pages may still reference these)
    canViewAllProgress: hasPermission(Permission.PROGRESS_VIEW) || hasPermission(Permission.PROGRESS_VIEW_ALL),
    canViewCourseProgress: hasPermission(Permission.PROGRESS_VIEW_TEACHER) || hasPermission(Permission.PROGRESS_VIEW_COURSE) || hasPermission(Permission.PROGRESS_VIEW_SALES_STAFF),
    canManagePayments: hasPermission(Permission.PAYMENT_MANAGE),
    canManagePaymentsSalesStaff: hasPermission(Permission.PAYMENT_MANAGE_SALES_STAFF),
    canRecordPayments: hasPermission(Permission.PAYMENT_RECORD),
    canViewPayments: hasPermission(Permission.PAYMENT_VIEW),
    canManageCertificates: hasPermission(Permission.CERTIFICATE_MANAGE),
    canViewCertificates: hasPermission(Permission.CERTIFICATE_VIEW),
    canManageReviews: hasPermission(Permission.REVIEW_MANAGE),
    canManageChat: hasPermission(Permission.CHAT_MANAGE),
    canSendNotifications: hasPermission(Permission.NOTIFICATION_SEND),
    canManageNotifications: hasPermission(Permission.NOTIFICATION_MANAGE),
    canManageNotificationsTeacher: hasPermission(Permission.NOTIFICATION_MANAGE_TEACHER),
    canManageMinigames: hasPermission(Permission.MINIGAME_MANAGE),
    canManagePosts: hasPermission(Permission.POSTS_MANAGE),
    canConfigureSystem: hasPermission(Permission.SYSTEM_CONFIG),
    canManageUtilities: hasPermission(Permission.UTILITIES_MANAGE),
    canManageActivityLogs: hasPermission(Permission.ACTIVITY_MANAGE),
    canViewActivityLogs: hasPermission(Permission.ACTIVITY_MANAGE),
    canManageCourses: hasPermission(Permission.COURSE_MANAGE),
    canManageCoursesTeacher: hasPermission(Permission.COURSE_MANAGE_TEACHER),
    canManageRegistrations: hasPermission(Permission.REGISTRATION_MANAGE_SALES_STAFF),
  };
};
