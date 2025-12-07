import React, { useState } from 'react';
import { Card, Table, Button, Input, Space, Tag, Modal, Form, Select, message, Popconfirm, Tabs, Row, Col } from 'antd';
import { PlusOutlined, SearchOutlined, EditOutlined, DeleteOutlined, UserOutlined, SettingOutlined, KeyOutlined, LockOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { usersApi, systemApi } from '../../services/api';
import type { User } from '../../types';
import DashboardStats from '../../components/common/DashboardStats';
import { formatVietnamDateOnly } from '../../utils/timestamp.util';

const { Search } = Input;
const { TabPane } = Tabs;

const SystemAdminPage: React.FC = () => {
  const [searchText, setSearchText] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();

  // Fetch users
  const { data: usersData, isLoading } = useQuery({
    queryKey: ['users', currentPage, pageSize, searchText],
    queryFn: () => usersApi.getAll({
      page: currentPage,
      limit: pageSize,
      search: searchText || undefined,
    }),
  });

  const users = (usersData as any)?.data || [];
  const total = (usersData as any)?.total || 0;

  // Fetch system stats
  const { data: systemStats } = useQuery({
    queryKey: ['system-stats'],
    queryFn: () => systemApi.getHealth(),
  });

  // Create user mutation
  const createUserMutation = useMutation({
    mutationFn: usersApi.create,
    onSuccess: () => {
      message.success('Tạo người dùng thành công!');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setIsModalVisible(false);
      form.resetFields();
    },
    onError: () => {
      message.error('Tạo người dùng thất bại!');
    },
  });

  // Update user mutation
  const updateUserMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => usersApi.update(id, data),
    onSuccess: () => {
      message.success('Cập nhật người dùng thành công!');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setIsModalVisible(false);
      form.resetFields();
      setEditingUser(null);
    },
    onError: () => {
      message.error('Cập nhật người dùng thất bại!');
    },
  });

  // Delete user mutation
  const deleteUserMutation = useMutation({
    mutationFn: usersApi.delete,
    onSuccess: () => {
      message.success('Xóa người dùng thành công!');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: () => {
      message.error('Xóa người dùng thất bại!');
    },
  });

  // Update status mutation
  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => usersApi.updateStatus(id, status),
    onSuccess: () => {
      message.success('Cập nhật trạng thái thành công!');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: () => {
      message.error('Cập nhật trạng thái thất bại!');
    },
  });

  const handleCreate = () => {
    setEditingUser(null);
    setIsModalVisible(true);
    form.resetFields();
  };

  const handleEdit = (user: User) => {
    setEditingUser(user);
    setIsModalVisible(true);
    form.setFieldsValue({
      full_name: user.full_name,
      email: user.email,
      phone: user.phone,
      address: user.address,
      status: user.status,
    });
  };

  const handleDelete = (id: number) => {
    deleteUserMutation.mutate(id);
  };

  const handleStatusChange = (id: number, status: string) => {
    updateStatusMutation.mutate({ id, status });
  };

  const handleSubmit = async (values: any) => {
    if (editingUser) {
      updateUserMutation.mutate({ id: editingUser.user_id, data: values });
    } else {
      createUserMutation.mutate(values);
    }
  };

  const userColumns = [
    {
      title: 'Avatar',
      dataIndex: 'avatar_url',
      key: 'avatar',
      width: 80,
      render: () => (
        <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
          <UserOutlined className="text-gray-500" />
        </div>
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
      title: 'Vai trò',
      key: 'roles',
      render: (record: User) => (
        <Space>
          {record.user_roles?.map((userRole, index) => (
            <Tag key={index} color="blue">
              {userRole.roles.display_name}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status: string, record: User) => (
        <Select
          value={status}
          onChange={(value) => handleStatusChange(record.user_id, value)}
          style={{ width: 120 }}
        >
          <Select.Option value="active">Hoạt động</Select.Option>
          <Select.Option value="inactive">Không hoạt động</Select.Option>
          <Select.Option value="banned">Bị khóa</Select.Option>
        </Select>
      ),
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date: string) => formatVietnamDateOnly(date),
    },
    {
      title: 'Hành động',
      key: 'actions',
      width: 150,
      render: (record: User) => (
        <Space>
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
            title="Chỉnh sửa"
          />
          <Button
            type="text"
            icon={<KeyOutlined />}
            onClick={() => message.info('Chức năng reset mật khẩu đang phát triển')}
            title="Reset mật khẩu"
          />
          <Popconfirm
            title="Bạn có chắc chắn muốn xóa người dùng này?"
            onConfirm={() => handleDelete(record.user_id)}
            okText="Xóa"
            cancelText="Hủy"
          >
            <Button
              type="text"
              danger
              icon={<DeleteOutlined />}
              title="Xóa"
            />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const mockStats = {
    totalUsers: total,
    totalCourses: 45,
    totalStudents: users.filter((u: any) => u.user_roles?.some((ur: any) => ur.roles.role_name === 'student')).length,
    totalRevenue: 125000000,
    activeClasses: 12,
    completedLessons: 2340,
    pendingPayments: 5,
    systemHealth: (systemStats as any)?.health ?? 98,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Quản trị hệ thống</h1>
        <p className="text-gray-600">Quản lý toàn bộ nền tảng, phân quyền, cấu hình hệ thống</p>
      </div>

      {/* System Statistics */}
      <DashboardStats stats={mockStats} />

      {/* Main Content */}
      <Card>
        <Tabs defaultActiveKey="users">
          <TabPane tab="👥 Quản lý người dùng" key="users">
            <div className="mb-4">
              <Search
                placeholder="Tìm kiếm theo tên hoặc email..."
                allowClear
                enterButton={<SearchOutlined />}
                size="large"
                onSearch={setSearchText}
                onChange={(e) => !e.target.value && setSearchText('')}
              />
            </div>

            <div className="mb-4 flex justify-between">
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={handleCreate}
              >
                Thêm người dùng
              </Button>
              <Space>
                <Button icon={<SettingOutlined />}>
                  Quản lý vai trò
                </Button>
                <Button icon={<LockOutlined />}>
                  Phân quyền
                </Button>
              </Space>
            </div>

            <Table
              columns={userColumns}
              dataSource={users}
              loading={isLoading}
              rowKey="user_id"
              pagination={{
                current: currentPage,
                pageSize: pageSize,
                total: total,
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total, range) =>
                  `${range[0]}-${range[1]} của ${total} người dùng`,
                onChange: (page, size) => {
                  setCurrentPage(page);
                  setPageSize(size || 10);
                },
              }}
            />
          </TabPane>

          <TabPane tab="⚙️ Cài đặt hệ thống" key="settings">
            <Row gutter={[16, 16]}>
              <Col span={12}>
                <Card title="Cấu hình chung">
                  <Form layout="vertical">
                    <Form.Item label="Tên hệ thống">
                      <Input defaultValue="LMS Dashboard" />
                    </Form.Item>
                    <Form.Item label="Logo URL">
                      <Input placeholder="https://example.com/logo.png" />
                    </Form.Item>
                    <Form.Item label="Thời gian timeout (phút)">
                      <Input type="number" defaultValue={30} />
                    </Form.Item>
                    <Button type="primary">Lưu cài đặt</Button>
                  </Form>
                </Card>
              </Col>
              <Col span={12}>
                <Card title="Bảo mật">
                  <Form layout="vertical">
                    <Form.Item label="Độ dài mật khẩu tối thiểu">
                      <Input type="number" defaultValue={8} />
                    </Form.Item>
                    <Form.Item label="Số lần đăng nhập sai tối đa">
                      <Input type="number" defaultValue={5} />
                    </Form.Item>
                    <Form.Item label="Thời gian khóa tài khoản (phút)">
                      <Input type="number" defaultValue={15} />
                    </Form.Item>
                    <Button type="primary">Cập nhật bảo mật</Button>
                  </Form>
                </Card>
              </Col>
            </Row>
          </TabPane>

          <TabPane tab="📊 Nhật ký hoạt động" key="logs">
            <Card>
              <div className="space-y-4">
                <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <div>
                    <p className="text-sm font-medium">admin@lms.com đã tạo người dùng mới</p>
                    <p className="text-xs text-gray-500">2 phút trước</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded">
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  <div>
                    <p className="text-sm font-medium">manager@lms.com đã cập nhật khóa học IELTS Foundation</p>
                    <p className="text-xs text-gray-500">15 phút trước</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded">
                  <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
                  <div>
                    <p className="text-sm font-medium">sales@lms.com đã ghi nhận thanh toán</p>
                    <p className="text-xs text-gray-500">1 giờ trước</p>
                  </div>
                </div>
              </div>
            </Card>
          </TabPane>

          <TabPane tab="💾 Sao lưu & Khôi phục" key="backup">
            <Row gutter={[16, 16]}>
              <Col span={12}>
                <Card title="Sao lưu dữ liệu">
                  <div className="space-y-4">
                    <Button type="primary" block>
                      Xuất dữ liệu người dùng
                    </Button>
                    <Button type="primary" block>
                      Xuất dữ liệu khóa học
                    </Button>
                    <Button type="primary" block>
                      Xuất toàn bộ dữ liệu
                    </Button>
                  </div>
                </Card>
              </Col>
              <Col span={12}>
                <Card title="Khôi phục dữ liệu">
                  <div className="space-y-4">
                    <Button block>
                      Chọn file khôi phục
                    </Button>
                    <Button block>
                      Khôi phục từ backup tự động
                    </Button>
                    <Button danger block>
                      Reset toàn bộ hệ thống
                    </Button>
                  </div>
                </Card>
              </Col>
            </Row>
          </TabPane>
        </Tabs>
      </Card>

      {/* Create/Edit User Modal */}
      <Modal
        title={editingUser ? 'Chỉnh sửa người dùng' : 'Thêm người dùng mới'}
        open={isModalVisible}
        onCancel={() => {
          setIsModalVisible(false);
          form.resetFields();
          setEditingUser(null);
        }}
        footer={null}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          <Form.Item
            name="full_name"
            label="Họ và tên"
            rules={[{ required: true, message: 'Vui lòng nhập họ tên!' }]}
          >
            <Input />
          </Form.Item>

          <Form.Item
            name="email"
            label="Email"
            rules={[
              { required: true, message: 'Vui lòng nhập email!' },
              { type: 'email', message: 'Email không hợp lệ!' },
            ]}
          >
            <Input disabled={!!editingUser} />
          </Form.Item>

          <Form.Item
            name="phone"
            label="Số điện thoại"
          >
            <Input />
          </Form.Item>

          <Form.Item
            name="address"
            label="Địa chỉ"
          >
            <Input.TextArea rows={3} />
          </Form.Item>

          <Form.Item
            name="status"
            label="Trạng thái"
            rules={[{ required: true, message: 'Vui lòng chọn trạng thái!' }]}
          >
            <Select>
              <Select.Option value="active">Hoạt động</Select.Option>
              <Select.Option value="inactive">Không hoạt động</Select.Option>
              <Select.Option value="banned">Bị khóa</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item className="mb-0">
            <Space>
              <Button
                type="primary"
                htmlType="submit"
                loading={createUserMutation.isPending || updateUserMutation.isPending}
              >
                {editingUser ? 'Cập nhật' : 'Tạo mới'}
              </Button>
              <Button onClick={() => setIsModalVisible(false)}>
                Hủy
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default SystemAdminPage;
