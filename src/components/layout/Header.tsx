import React from 'react';
import { Layout, Breadcrumb, Button, Space, Badge, Avatar, Typography } from 'antd';
import { BellOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../stores/authStore';

const { Header: AntHeader } = Layout;
const { Text } = Typography;

const Header: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const breadcrumbItems = [
    {
      title: 'Trang chủ',
      href: '/dashboard',
    },
    // Add more breadcrumb items based on current route
  ];

  const userInitial =
    user?.full_name
      ?.split(' ')
      .filter(Boolean)
      .pop()
      ?.charAt(0)
      .toUpperCase() || 'U';

  return (
    <AntHeader className="bg-white/90 backdrop-blur border-b px-6 h-16 flex items-center justify-between shadow-sm">
      <div className="flex flex-col justify-center">
        <Text className="text-[11px] uppercase tracking-[0.35em] text-gray-400">Dashboard</Text>
        <Breadcrumb
          items={breadcrumbItems}
          separator={<span className="text-gray-300">/</span>}
          className="mt-1 text-[15px] font-medium text-gray-700"
        />
      </div>

      <Space size="large" align="center">
        {/* Notifications */}
        <Badge count={0} size="small">
          <Button
            type="text"
            icon={<BellOutlined />}
            size="large"
            onClick={() => navigate('/notifications-management')}
            className="text-gray-500 hover:text-blue-600"
          />
        </Badge>

        {/* User Info */}
        <div className="flex items-center gap-3">
          <div className="text-right leading-tight">
            <div className="text-xs text-gray-400">Xin chào</div>
            <div className="text-sm font-semibold text-gray-800">{user?.full_name}</div>
          </div>
          <Avatar size={40} className="bg-sky-500 font-semibold">
            {userInitial}
          </Avatar>
          <Button type="primary" ghost size="small" onClick={() => navigate('/system')}>
            Cài đặt
          </Button>
        </div>
      </Space>
    </AntHeader>
  );
};

export default Header;
