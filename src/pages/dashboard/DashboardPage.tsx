import React from 'react';
import { Card, Row, Col, Typography, Button, Space, Tag, Progress } from 'antd';
import {
  UserOutlined,
  BookOutlined,
  TeamOutlined,
  DollarOutlined,
  BarChartOutlined,
  BellOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuth, usePermissions } from '../../stores/authStore';

const { Title, Text } = Typography;

type StatCardInfo = {
  key: string;
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  color: string;
};

const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const permissions = usePermissions();

  const stats = {
    totalUsers: 1250,
    totalCourses: 45,
    totalStudents: 980,
    totalRevenue: 125000000,
    activeClasses: 12,
    completedLessons: 2340,
  };

  const summaryCards: StatCardInfo[] = [
    {
      key: 'users',
      title: 'Tổng người dùng',
      value: stats.totalUsers.toLocaleString(),
      subtitle: '+120 so với tháng trước',
      icon: <UserOutlined />,
      color: '#38bdf8',
    },
    {
      key: 'courses',
      title: 'Khóa học đang mở',
      value: stats.totalCourses,
      subtitle: '8 khóa học mới',
      icon: <BookOutlined />,
      color: '#f97316',
    },
    {
      key: 'students',
      title: 'Học viên hoạt động',
      value: stats.totalStudents.toLocaleString(),
      subtitle: 'Tỷ lệ hoạt động 86%',
      icon: <TeamOutlined />,
      color: '#22c55e',
    },
    {
      key: 'revenue',
      title: 'Doanh thu (VNĐ)',
      value: stats.totalRevenue.toLocaleString(),
      subtitle: 'Tăng trưởng +12%',
      icon: <DollarOutlined />,
      color: '#facc15',
    },
  ];

  const secondaryCards = [
    {
      key: 'classes',
      title: 'Lớp học đang mở',
      value: stats.activeClasses,
      badge: '12 lớp',
      color: '#8b5cf6',
    },
    {
      key: 'lessons',
      title: 'Bài học đã hoàn thành',
      value: stats.completedLessons,
      badge: 'Theo dõi chi tiết',
      color: '#06b6d4',
    },
  ];

  const quickActions = [
    {
      key: 'users',
      label: 'Quản lý người dùng',
      icon: <UserOutlined />,
      path: '/users',
      disabled: !permissions.canManageUsers,
    },
    {
      key: 'courses',
      label: 'Quản lý khóa học',
      icon: <BookOutlined />,
      path: '/courses',
      disabled: !(permissions.canManageCourses || permissions.canManageCoursesTeacher),
    },
    {
      key: 'lessons',
      label: 'Quản lý bài học',
      icon: <BookOutlined />,
      path: '/lessons',
      disabled: !(permissions.canManageLessons || permissions.canManageLessonsTeacher),
    },
    {
      key: 'classes',
      label: 'Quản lý lớp học',
      icon: <TeamOutlined />,
      path: '/classes',
      disabled: !(permissions.canManageClasses || permissions.canManageClassesTeacher),
    },
    {
      key: 'progress',
      label: 'Tiến độ học tập',
      icon: <BarChartOutlined />,
      path: '/progress',
      disabled: !(
        permissions.canViewProgress ||
        permissions.canViewProgressTeacher ||
        permissions.canViewProgressSalesStaff
      ),
    },
    {
      key: 'payments',
      label: 'Thanh toán',
      icon: <DollarOutlined />,
      path: '/payments',
      disabled: !(
        permissions.canManagePayments ||
        permissions.canManagePaymentsSalesStaff ||
        permissions.canViewPayments
      ),
    },
    {
      key: 'notifications',
      label: 'Quản lý thông báo',
      icon: <BellOutlined />,
      path: '/notifications-management',
      disabled: !(isAdmin || permissions.canManageNotifications || permissions.canManageNotificationsTeacher),
    },
    {
      key: 'settings',
      label: 'Cài đặt hệ thống',
      icon: <SettingOutlined />,
      path: '/system',
      disabled: !permissions.canConfigureSystem,
    },
  ];

  const recentActivities = [
    {
      id: 1,
      color: '#22c55e',
      title: 'Nguyễn Văn A hoàn thành khóa "IELTS Foundation - Lesson 1"',
      time: '2 phút trước',
    },
    {
      id: 2,
      color: '#3b82f6',
      title: 'Trần Thị B đăng ký khóa "TOEIC Advanced"',
      time: '15 phút trước',
    },
    {
      id: 3,
      color: '#f97316',
      title: 'Lớp học "IELTS Speaking" đã bắt đầu',
      time: '1 giờ trước',
    },
    {
      id: 4,
      color: '#ef4444',
      title: 'Hệ thống gửi thông báo "Lịch học tuần này"',
      time: '3 giờ trước',
    },
  ];

  const performanceMetrics = [
    {
      id: 'completion',
      label: 'Tỷ lệ hoàn thành khóa học',
      value: 78,
      color: '#22c55e',
    },
    {
      id: 'active',
      label: 'Học viên tích cực',
      value: 85,
      color: '#3b82f6',
    },
    {
      id: 'rating',
      label: 'Đánh giá trung bình',
      value: 96,
      color: '#facc15',
      suffix: ' (4.8/5)',
    },
  ];

  return (
    <div className="space-y-6">
      <Card
        className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white border-none shadow-lg"
        bodyStyle={{ padding: 24 }}
      >
        <div className="flex flex-col gap-2">
          <Title level={3} style={{ color: 'white', marginBottom: 0 }}>
            Tổng quan hệ thống
          </Title>
          <span className="text-white/70">
            Chào mừng bạn trở lại! Dưới đây là trạng thái hoạt động mới nhất của nền tảng.
          </span>
          <Space size="large" className="mt-4 flex-wrap">
            <Tag color="blue">Tháng 11/2025</Tag>
            <Tag color="green">Tỉ lệ hoàn thành +12%</Tag>
            <Tag color="geekblue">Server: Bình thường</Tag>
          </Space>
        </div>
      </Card>

      <Row gutter={[16, 16]}>
        {summaryCards.map((card) => (
          <Col key={card.key} xs={24} sm={12} xl={6}>
            <Card className="shadow-md border-0 hover:shadow-xl transition">
              <div className="flex justify-between items-start">
                <div>
                  <Text className="text-sm text-gray-500">{card.title}</Text>
                  <div className="mt-2 text-2xl font-semibold text-slate-900">{card.value}</div>
                  {card.subtitle && (
                    <div className="mt-2 text-xs text-gray-400">{card.subtitle}</div>
                  )}
                </div>
                <div className="p-3 rounded-xl text-white" style={{ background: card.color }}>
                  {card.icon}
                </div>
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      <Row gutter={[16, 16]}>
        {secondaryCards.map((card) => (
          <Col key={card.key} xs={24} sm={12} xl={6}>
            <Card className="shadow-sm border-dashed border-slate-200">
              <div className="text-sm text-gray-500">{card.title}</div>
              <div className="mt-3 flex items-center justify-between">
                <div className="text-2xl font-semibold text-slate-800">
                  {card.value.toLocaleString()}
                </div>
                <Tag color={card.color}>{card.badge}</Tag>
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      <Card title="Chức năng nhanh" className="shadow-sm border-0" bodyStyle={{ paddingBottom: 8 }}>
        <Row gutter={[16, 16]}>
          {quickActions.map((action) => (
            <Col key={action.key} xs={24} sm={12} xl={6}>
              <Button
                block
                size="large"
                icon={action.icon}
                disabled={action.disabled}
                onClick={() => navigate(action.path)}
                className="flex items-center justify-center gap-2 h-14 rounded-xl border border-slate-200 hover:border-sky-500 hover:text-sky-600 transition"
              >
                {action.label}
              </Button>
            </Col>
          ))}
        </Row>
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title="Hoạt động gần đây" className="shadow-sm border-0 h-full" bodyStyle={{ minHeight: 260 }}>
            <Space direction="vertical" size="large" className="w-full">
              {recentActivities.map((item) => (
                <div key={item.id} className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center text-white text-sm font-semibold"
                    style={{ background: item.color }}
                  >
                    ●
                  </div>
                  <div>
                    <div className="text-sm font-medium text-slate-900">{item.title}</div>
                    <div className="text-xs text-gray-500">{item.time}</div>
                  </div>
                </div>
              ))}
            </Space>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title="Hiệu suất học tập" className="shadow-sm border-0 h-full" bodyStyle={{ minHeight: 260 }}>
            <Space direction="vertical" size="large" className="w-full">
              {performanceMetrics.map((metric) => (
                <div key={metric.id}>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">{metric.label}</span>
                    <span className="text-sm font-semibold text-slate-900">
                      {metric.value}% {metric.suffix ?? ''}
                    </span>
                  </div>
                  <Progress
                    percent={metric.value}
                    strokeColor={metric.color}
                    showInfo={false}
                    strokeWidth={12}
                    className="mt-2"
                  />
                </div>
              ))}
            </Space>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default DashboardPage;
