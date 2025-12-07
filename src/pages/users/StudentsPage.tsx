import React, { useState } from 'react';
import {
  Card,
  Table,
  Button,
  Input,
  Space,
  Tag,
  Avatar,
  Row,
  Col,
  Statistic,
} from 'antd';
import {
  SearchOutlined,
  UserOutlined,
  BookOutlined,
  BarChartOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { usersApi } from '../../services/api';
import type { User } from '../../types';

const { Search } = Input;

const StudentsPage: React.FC = () => {
  const [searchText, setSearchText] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const navigate = useNavigate();

  // Fetch students using the recommended endpoint
  const { data: studentsData, isLoading } = useQuery({
    queryKey: ['students', currentPage, pageSize, searchText],
    queryFn: () => usersApi.getStudents({
      page: currentPage,
      limit: pageSize,
      search: searchText || undefined,
    }),
  });

  const students = (studentsData as any)?.data || [];
  const total = (studentsData as any)?.total || 0;

  const columns = [
    {
      title: 'Avatar',
      dataIndex: 'avatar_url',
      key: 'avatar',
      width: 80,
      render: (avatar: string, _record: User) => (
        <Avatar
          src={avatar}
          icon={<UserOutlined />}
          size="large"
        />
      ),
    },
    {
      title: 'Họ tên',
      dataIndex: 'full_name',
      key: 'full_name',
      sorter: true,
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
      sorter: true,
    },
    {
      title: 'Số điện thoại',
      dataIndex: 'phone',
      key: 'phone',
    },
    {
      title: 'Khóa học đã đăng ký',
      key: 'registrations',
      render: (record: any) => (
        <Space>
          {record.registrations?.map((reg: any, index: number) => (
            <Tag key={index} color="blue">
              {reg.courses?.title}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: 'Tiến độ học tập',
      key: 'progress',
      render: (record: any) => {
        const totalProgress = record.progress?.length || 0;
        const completedProgress = record.progress?.filter((p: any) => p.status === 'completed').length || 0;
        const percentage = totalProgress > 0 ? Math.round((completedProgress / totalProgress) * 100) : 0;
        
        return (
          <div>
            <div className="text-sm">{percentage}%</div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-green-500 h-2 rounded-full" 
                style={{ width: `${percentage}%` }}
              ></div>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Tag color={status === 'active' ? 'green' : status === 'inactive' ? 'orange' : 'red'}>
          {status === 'active' ? 'Hoạt động' : status === 'inactive' ? 'Không hoạt động' : 'Bị khóa'}
        </Tag>
      ),
    },
    {
      title: 'Ngày đăng ký',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date: string) => new Date(date).toLocaleDateString('vi-VN'),
    },
    {
      title: 'Hành động',
      key: 'actions',
      width: 100,
      render: (record: User) => (
        <Button
          type="link"
          onClick={() => navigate(`/users/${record.user_id}`)}
        >
          Xem chi tiết
        </Button>
      ),
    },
  ];

  // Calculate statistics
  const stats = {
    totalStudents: total,
    activeStudents: students.filter((s: any) => s.status === 'active').length,
    totalRegistrations: students.reduce((sum: number, s: any) => sum + (s.registrations?.length || 0), 0),
    avgProgress: students.reduce((sum: number, s: any) => {
      const totalProgress = s.progress?.length || 0;
      const completedProgress = s.progress?.filter((p: any) => p.status === 'completed').length || 0;
      return sum + (totalProgress > 0 ? (completedProgress / totalProgress) * 100 : 0);
    }, 0) / (students.length || 1),
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Quản lý học viên</h1>
        <p className="text-gray-600">Quản lý danh sách học viên và theo dõi tiến độ học tập</p>
      </div>

      {/* Statistics Cards */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Tổng học viên"
              value={stats.totalStudents}
              prefix={<UserOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Học viên hoạt động"
              value={stats.activeStudents}
              prefix={<TeamOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Tổng đăng ký"
              value={stats.totalRegistrations}
              prefix={<BookOutlined />}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Tiến độ TB"
              value={Math.round(stats.avgProgress)}
              suffix="%"
              prefix={<BarChartOutlined />}
              valueStyle={{ color: '#722ed1' }}
            />
          </Card>
        </Col>
      </Row>

      <Card>
        <div className="mb-4">
          <Search
            placeholder="Tìm kiếm học viên theo tên hoặc email..."
            allowClear
            enterButton={<SearchOutlined />}
            size="large"
            onSearch={setSearchText}
            onChange={(e) => !e.target.value && setSearchText('')}
          />
        </div>

        <Table
          columns={columns}
          dataSource={students}
          loading={isLoading}
          rowKey="user_id"
          pagination={{
            current: currentPage,
            pageSize: pageSize,
            total: total,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total, range) =>
              `${range[0]}-${range[1]} của ${total} học viên`,
            onChange: (page, size) => {
              setCurrentPage(page);
              setPageSize(size || 10);
            },
          }}
        />
      </Card>
    </div>
  );
};

export default StudentsPage;