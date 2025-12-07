import React from 'react';
import {
  Card,
  Table,
  Button,
  Input,
  Select,
  Space,
  Modal,
  Form,
  message,
  Popconfirm,
  Tag,
  Avatar,
} from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { registrationsApi, coursesApi, usersApi } from '../../services/api';
import { useAuth, usePermissions } from '../../stores/authStore';
import { formatVietnamTimestamp } from '../../utils/timestamp.util';

const { Search } = Input;
const { Option } = Select;

const statusColors: Record<string, string> = {
  pending: 'orange',
  paid: 'blue',
  active: 'green',
  cancelled: 'red',
  completed: 'purple',
};

const statusLabels: Record<string, string> = {
  pending: 'Chờ xác nhận',
  paid: 'Đã thanh toán',
  active: 'Đang học',
  cancelled: 'Đã hủy',
  completed: 'Hoàn thành',
};

const RegistrationsPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const permissions = usePermissions();
  const canManage = permissions.canManageRegistrations;
  
  if (!(isAdmin || canManage)) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Ghi danh học viên</h1>
        <p className="text-gray-600">Bạn không có quyền truy cập!</p>
      </div>
    );
  }

  const [search, setSearch] = React.useState('');
  const [searchInput, setSearchInput] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [limit] = React.useState(10);
  const [selectedCourseId, setSelectedCourseId] = React.useState<number | undefined>(undefined);
  const [selectedStatus, setSelectedStatus] = React.useState<string | undefined>(undefined);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<any | null>(null);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();

  // Fetch registrations
  const { data, isLoading } = useQuery({
    queryKey: ['registrations', page, limit, search, selectedCourseId, selectedStatus],
    queryFn: () => registrationsApi.getAll({
      page,
      limit,
      search: search || undefined,
      courseId: selectedCourseId,
      registrationStatus: selectedStatus,
    }),
  });

  // Fetch courses for filter and form
  const { data: coursesData } = useQuery({
    queryKey: ['courses', 'for-registrations'],
    queryFn: () => coursesApi.getAll({ page: 1, limit: 200 }),
  });

  // Fetch users for form
  const { data: usersData } = useQuery({
    queryKey: ['users', 'for-registrations'],
    queryFn: () => usersApi.getAll({ page: 1, limit: 200 }),
  });

  const registrations = ((data as any)?.data || []) as any[];
  const total = ((data as any)?.total || 0) as number;

  const allCourses = ((coursesData as any)?.data || []) as any[];
  const allUsers = ((usersData as any)?.data || []) as any[];

  // Mutations
  const createMutation = useMutation({
    mutationFn: registrationsApi.create,
    onSuccess: () => {
      message.success('Ghi danh thành công!');
      queryClient.invalidateQueries({ queryKey: ['registrations'] });
      setIsModalOpen(false);
      form.resetFields();
      setEditing(null);
    },
    onError: (error: any) => {
      message.error(error?.response?.data?.message || 'Ghi danh thất bại!');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => registrationsApi.update(id, data),
    onSuccess: () => {
      message.success('Cập nhật ghi danh thành công!');
      queryClient.invalidateQueries({ queryKey: ['registrations'] });
      setIsModalOpen(false);
      setEditing(null);
      form.resetFields();
    },
    onError: (error: any) => {
      message.error(error?.response?.data?.message || 'Cập nhật thất bại!');
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => registrationsApi.updateStatus(id, status),
    onSuccess: () => {
      message.success('Cập nhật trạng thái thành công!');
      queryClient.invalidateQueries({ queryKey: ['registrations'] });
    },
    onError: (error: any) => {
      message.error(error?.response?.data?.message || 'Cập nhật trạng thái thất bại!');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: registrationsApi.delete,
    onSuccess: () => {
      message.success('Xóa ghi danh thành công!');
      queryClient.invalidateQueries({ queryKey: ['registrations'] });
    },
    onError: (error: any) => {
      message.error(error?.response?.data?.message || 'Xóa thất bại!');
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const openEdit = (reg: any) => {
    setEditing(reg);
    setIsModalOpen(true);
    form.setFieldsValue({
      user_id: reg.user_id,
      course_id: reg.course_id,
      payment_id: reg.payment_id,
      registration_status: reg.registration_status,
    });
  };

  const handleSubmit = (values: any) => {
    const payload = {
      user_id: values.user_id,
      course_id: values.course_id,
      payment_id: values.payment_id || undefined,
      registration_status: values.registration_status || 'pending',
    };
    
    if (editing) {
      updateMutation.mutate({ id: editing.reg_id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleStatusChange = (regId: number, status: string) => {
    updateStatusMutation.mutate({ id: regId, status });
  };

  const columns = [
    {
      title: 'Học viên',
      key: 'user',
      render: (_: any, record: any) => (
        <Space>
          <Avatar icon={<UserOutlined />} size="small" />
          <div>
            <div className="font-medium">{record.users?.full_name || '—'}</div>
            <div className="text-xs text-gray-500">{record.users?.email || '—'}</div>
          </div>
        </Space>
      ),
    },
    {
      title: 'Khóa học',
      key: 'course',
      render: (_: any, record: any) => (
        <div>
          <div className="font-medium">{record.courses?.title || '—'}</div>
          <div className="text-xs text-gray-500">
            {record.courses?.level && (
              <Tag color="blue">{record.courses.level}</Tag>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'registration_status',
      key: 'status',
      render: (status: string) => (
        <Tag color={statusColors[status] || 'default'}>
          {statusLabels[status] || status}
        </Tag>
      ),
      filters: [
        { text: 'Chờ xác nhận', value: 'pending' },
        { text: 'Đã thanh toán', value: 'paid' },
        { text: 'Đang học', value: 'active' },
        { text: 'Đã hủy', value: 'cancelled' },
        { text: 'Hoàn thành', value: 'completed' },
      ],
    },
    {
      title: 'Thanh toán',
      key: 'payment',
      render: (_: any, record: any) => {
        if (record.payments) {
          return (
            <div>
              <div className="font-medium">
                {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(record.payments.amount || 0))}
              </div>
              <div className="text-xs text-gray-500">
                <Tag color={record.payments.payment_status === 'completed' ? 'green' : 'orange'}>
                  {record.payments.payment_status === 'completed' ? 'Đã thanh toán' : 'Chờ thanh toán'}
                </Tag>
              </div>
            </div>
          );
        }
        return <span className="text-gray-400">—</span>;
      },
    },
    {
      title: 'Ngày ghi danh',
      dataIndex: 'registered_at',
      key: 'registered_at',
      render: (date: string) => formatVietnamTimestamp(date),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      render: (_: any, record: any) => (
        <Space>
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => openEdit(record)}
          >
            Sửa
          </Button>
          <Select
            size="small"
            style={{ width: 140 }}
            value={record.registration_status}
            onChange={(value) => handleStatusChange(record.reg_id, value)}
          >
            <Option value="pending">Chờ xác nhận</Option>
            <Option value="paid">Đã thanh toán</Option>
            <Option value="active">Đang học</Option>
            <Option value="cancelled">Đã hủy</Option>
            <Option value="completed">Hoàn thành</Option>
          </Select>
          <Popconfirm
            title="Bạn có chắc muốn xóa ghi danh này?"
            onConfirm={() => deleteMutation.mutate(record.reg_id)}
            okText="Xóa"
            cancelText="Hủy"
          >
            <Button
              type="link"
              size="small"
              danger
              icon={<DeleteOutlined />}
            >
              Xóa
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Ghi danh học viên</h1>
        <p className="text-gray-600">Quản lý đăng ký khóa học của học viên</p>
      </div>

      <Card>
        <div className="flex flex-col md:flex-row gap-4 mb-4">
          <Search
            placeholder="Tìm kiếm theo tên hoặc email học viên"
            allowClear
            enterButton={<SearchOutlined />}
            size="large"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onSearch={(value) => {
              setSearch(value);
              setPage(1);
            }}
            className="flex-1"
          />
          <Select
            placeholder="Lọc theo khóa học"
            allowClear
            style={{ width: 200 }}
            size="large"
            value={selectedCourseId}
            onChange={(value) => {
              setSelectedCourseId(value);
              setPage(1);
            }}
          >
            {allCourses.map((course) => (
              <Option key={course.course_id} value={course.course_id}>
                {course.title}
              </Option>
            ))}
          </Select>
          <Select
            placeholder="Lọc theo trạng thái"
            allowClear
            style={{ width: 200 }}
            size="large"
            value={selectedStatus}
            onChange={(value) => {
              setSelectedStatus(value);
              setPage(1);
            }}
          >
            <Option value="pending">Chờ xác nhận</Option>
            <Option value="paid">Đã thanh toán</Option>
            <Option value="active">Đang học</Option>
            <Option value="cancelled">Đã hủy</Option>
            <Option value="completed">Hoàn thành</Option>
          </Select>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            size="large"
            onClick={openCreate}
          >
            Ghi danh mới
          </Button>
        </div>

        <Table
          columns={columns}
          dataSource={registrations}
          rowKey="reg_id"
          loading={isLoading}
          pagination={{
            current: page,
            pageSize: limit,
            total: total,
            showSizeChanger: false,
            showTotal: (total) => `Tổng ${total} ghi danh`,
            onChange: (newPage) => setPage(newPage),
          }}
        />
      </Card>

      <Modal
        title={editing ? 'Sửa ghi danh' : 'Ghi danh mới'}
        open={isModalOpen}
        onCancel={() => {
          setIsModalOpen(false);
          setEditing(null);
          form.resetFields();
        }}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          <Form.Item
            name="user_id"
            label="Học viên"
            rules={[{ required: true, message: 'Vui lòng chọn học viên' }]}
          >
            <Select
              placeholder="Chọn học viên"
              showSearch
              filterOption={(input, option) =>
                (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
              }
              options={allUsers.map((user) => ({
                value: user.user_id,
                label: `${user.full_name} (${user.email})`,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="course_id"
            label="Khóa học"
            rules={[{ required: true, message: 'Vui lòng chọn khóa học' }]}
          >
            <Select
              placeholder="Chọn khóa học"
              showSearch
              filterOption={(input, option) =>
                (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
              }
              options={allCourses.map((course) => ({
                value: course.course_id,
                label: course.title,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="payment_id"
            label="Mã thanh toán (tùy chọn)"
          >
            <Input placeholder="Nhập mã thanh toán (nếu có)" type="number" />
          </Form.Item>

          <Form.Item
            name="registration_status"
            label="Trạng thái đăng ký"
            initialValue="pending"
          >
            <Select>
              <Option value="pending">Chờ xác nhận</Option>
              <Option value="paid">Đã thanh toán</Option>
              <Option value="active">Đang học</Option>
              <Option value="cancelled">Đã hủy</Option>
              <Option value="completed">Hoàn thành</Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default RegistrationsPage;
