import React from 'react';
import { Card, Row, Col, Statistic } from 'antd';
import { UserOutlined, BookOutlined, TeamOutlined, DollarOutlined, BarChartOutlined, TrophyOutlined, ClockCircleOutlined } from '@ant-design/icons';

interface StatCardProps {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  color?: string;
  suffix?: string;
  prefix?: string;
  trend?: {
    value: number;
    type: 'up' | 'down' | 'neutral';
  };
}

const StatCard: React.FC<StatCardProps> = ({ title, value, icon, color = '#1890ff', suffix, prefix, trend }) => (
  <Card>
    <Statistic
      title={title}
      value={value}
      prefix={prefix}
      suffix={suffix}
      valueStyle={{ color }}
    />
    <div className="flex items-center justify-between mt-2">
      <div className="flex items-center text-gray-500">
        {icon}
      </div>
      {trend && (
        <div className={`text-sm ${trend.type === 'up' ? 'text-green-500' : trend.type === 'down' ? 'text-red-500' : 'text-gray-500'}`}>
          {trend.type === 'up' && '↗'} {trend.type === 'down' && '↘'} {trend.value}%
        </div>
      )}
    </div>
  </Card>
);

interface DashboardStatsProps {
  stats: {
    totalUsers?: number;
    totalCourses?: number;
    totalStudents?: number;
    totalRevenue?: number;
    activeClasses?: number;
    completedLessons?: number;
    pendingPayments?: number;
    systemHealth?: number;
  };
}

const DashboardStats: React.FC<DashboardStatsProps> = ({ stats }) => {
  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} sm={12} lg={6}>
        <StatCard
          title="Tổng người dùng"
          value={stats.totalUsers || 0}
          icon={<UserOutlined />}
          color="#1890ff"
          trend={{ value: 12, type: 'up' }}
        />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <StatCard
          title="Khóa học"
          value={stats.totalCourses || 0}
          icon={<BookOutlined />}
          color="#52c41a"
          trend={{ value: 8, type: 'up' }}
        />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <StatCard
          title="Học viên"
          value={stats.totalStudents || 0}
          icon={<TeamOutlined />}
          color="#faad14"
          trend={{ value: 15, type: 'up' }}
        />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <StatCard
          title="Doanh thu (VNĐ)"
          value={stats.totalRevenue?.toLocaleString() || '0'}
          icon={<DollarOutlined />}
          color="#f5222d"
          trend={{ value: 23, type: 'up' }}
        />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <StatCard
          title="Lớp học đang hoạt động"
          value={stats.activeClasses || 0}
          icon={<ClockCircleOutlined />}
          color="#722ed1"
        />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <StatCard
          title="Bài học đã hoàn thành"
          value={stats.completedLessons || 0}
          icon={<TrophyOutlined />}
          color="#13c2c2"
          trend={{ value: 5, type: 'up' }}
        />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <StatCard
          title="Thanh toán chờ xử lý"
          value={stats.pendingPayments || 0}
          icon={<BarChartOutlined />}
          color="#eb2f96"
        />
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <StatCard
          title="Tình trạng hệ thống"
          value={stats.systemHealth || 100}
          suffix="%"
          icon={<BarChartOutlined />}
          color="#52c41a"
        />
      </Col>
    </Row>
  );
};

export default DashboardStats;
