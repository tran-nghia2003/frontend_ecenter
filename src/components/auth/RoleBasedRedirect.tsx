import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../stores/authStore';

const RoleBasedRedirect: React.FC = () => {
  const { user } = useAuth();

  if (!user || !user.roles || user.roles.length === 0) {
    return <Navigate to="/login" replace />;
  }

  // Redirect theo role chính của user
  const primaryRole = user.roles[0];
  
  switch (primaryRole) {
    case 'system_admin':
      return <Navigate to="/admin" replace />;
    case 'academic_manager':
      return <Navigate to="/academic" replace />;
    case 'sales_staff':
      return <Navigate to="/sales" replace />;
    case 'teacher':
      return <Navigate to="/teacher" replace />;
    case 'student':
      return <Navigate to="/dashboard" replace />;
    default:
      return <Navigate to="/dashboard" replace />;
  }
};

export default RoleBasedRedirect;
