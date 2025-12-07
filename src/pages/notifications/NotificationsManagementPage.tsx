import React, { useState, useMemo } from 'react';
import {
  Card,
  Table,
  Button,
  Input,
  Select,
  Space,
  Tag,
  Typography,
  message,
  Popconfirm,
  Modal,
  Form,
  Checkbox,
  Row,
  Col,
  Divider,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationsApi, coursesApi, classGroupsApi } from '../../services/api';
import { useAuth, usePermissions } from '../../stores/authStore';
import { formatVietnamTimestamp } from '../../utils/timestamp.util';

const { Title, Text } = Typography;
const { TextArea } = Input;

const PAGE_SIZE = 10;
const USER_SELECTION_PAGE_SIZE = 100;

type Notification = {
  notification_id: number;
  sender_id?: number;
  title: string;
  message: string;
  course_id?: number;
  target_audience: 'all' | 'course' | 'user';
  created_at: string;
  updated_at: string;
  sender?: {
    user_id: number;
    full_name: string;
    email: string;
  };
  courses?: {
    course_id: number;
    title: string;
  };
  _count?: {
    notification_recipients: number;
  };
};

type UserForSelection = {
  user_id: number;
  full_name: string;
  email: string;
  phone?: string;
  avatar_url?: string;
};

const NotificationsManagementPage: React.FC = () => {
  const { isAdmin, user } = useAuth();
  const permissions = usePermissions();
  const queryClient = useQueryClient();

  const canManage = useMemo(
    () => isAdmin || permissions.canManageNotifications || permissions.canManageNotificationsTeacher,
    [isAdmin, permissions]
  );
  const isTeacherOnly = useMemo(
    () => !isAdmin && !permissions.canManageNotifications && permissions.canManageNotificationsTeacher,
    [isAdmin, permissions]
  );

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState<number | undefined>(undefined);
  const [targetAudience, setTargetAudience] = useState<string | undefined>(undefined);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isUserSelectionModalOpen, setIsUserSelectionModalOpen] = useState(false);
  const [editing, setEditing] = useState<Notification | null>(null);
  const [form] = Form.useForm();
  // Removed unused userSelectionForm

  // User selection state
  const [userSearchInput, setUserSearchInput] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [selectedCourseForUsers, setSelectedCourseForUsers] = useState<number | undefined>(undefined);
  const [selectedClassGroupId, setSelectedClassGroupId] = useState<number | undefined>(undefined);
  const [selectedUserIds, setSelectedUserIds] = useState<number[]>([]);
  const [userPage, setUserPage] = useState(1);
  const [sendToAll, setSendToAll] = useState(false);

  // Fetch notifications
  const { data, isLoading } = useQuery({
    queryKey: ['notifications-management', page, search, selectedCourseId, targetAudience],
    queryFn: () =>
      notificationsApi.getAllForManagement({
        page,
        limit: PAGE_SIZE,
        search: search || undefined,
        courseId: selectedCourseId,
        targetAudience: targetAudience as any,
      }),
    enabled: canManage,
  });

  // Fetch courses for filter
  const { data: coursesData } = useQuery({
    queryKey: ['courses', 'for-notifications-filter', isTeacherOnly],
    queryFn: () =>
      isTeacherOnly
        ? notificationsApi.getTeacherCourses()
        : coursesApi.getAll({ page: 1, limit: 1000 }),
    enabled: canManage,
  });

  // Fetch courses for user selection
  const { data: coursesForUserSelectionData } = useQuery({
    queryKey: ['courses', 'for-user-selection', isTeacherOnly],
    queryFn: () =>
      isTeacherOnly
        ? notificationsApi.getTeacherCourses()
        : coursesApi.getAll({ page: 1, limit: 1000 }),
    enabled: isUserSelectionModalOpen,
  });

  // Fetch class groups for user selection
  const { data: classGroupsData } = useQuery({
    queryKey: ['class-groups', 'for-user-selection', selectedCourseForUsers, isTeacherOnly],
    queryFn: () => {
      if (isTeacherOnly) {
        return notificationsApi.getTeacherClassGroups({
          courseId: selectedCourseForUsers,
        });
      } else {
        // For admin/manager, use classGroupsApi
        // Show all class groups (no status filter) - can filter by course if selected
        return classGroupsApi.getAll({
          page: 1,
          limit: 1000,
          courseId: selectedCourseForUsers,
          // No status filter - show all class groups
        });
      }
    },
    enabled: isUserSelectionModalOpen,
  });

  // Fetch users for selection
  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ['users-for-selection', userPage, userSearch, selectedCourseForUsers, selectedClassGroupId],
    queryFn: () =>
      notificationsApi.getUsersForSelection({
        page: userPage,
        limit: USER_SELECTION_PAGE_SIZE,
        search: userSearch || undefined,
        courseId: selectedCourseForUsers,
        classGroupId: selectedClassGroupId,
      }),
    enabled: isUserSelectionModalOpen && !sendToAll,
  });

  const createMutation = useMutation({
    mutationFn: notificationsApi.create,
    onSuccess: () => {
      message.success('Tạo thông báo thành công');
      queryClient.invalidateQueries({ queryKey: ['notifications-management'] });
      setIsModalOpen(false);
      form.resetFields();
      setSendToAll(false);
      setSelectedUserIds([]);
    },
    onError: (error: any) => {
      message.error(error?.response?.data?.message || 'Tạo thông báo thất bại');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => notificationsApi.update(id, data),
    onSuccess: () => {
      message.success('Cập nhật thông báo thành công');
      queryClient.invalidateQueries({ queryKey: ['notifications-management'] });
      setIsModalOpen(false);
      setEditing(null);
      form.resetFields();
    },
    onError: (error: any) => {
      message.error(error?.response?.data?.message || 'Cập nhật thông báo thất bại');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: notificationsApi.delete,
    onSuccess: () => {
      message.success('Xóa thông báo thành công');
      queryClient.invalidateQueries({ queryKey: ['notifications-management'] });
    },
    onError: (error: any) => {
      message.error(error?.response?.data?.message || 'Xóa thông báo thất bại');
    },
  });

  const notifications = (data as any)?.data || [];
  const total = (data as any)?.total || 0;

  const coursesOptions = useMemo(() => {
    if (isTeacherOnly) {
      return (coursesData as any) || [];
    }
    return (coursesData as any)?.data || [];
  }, [coursesData, isTeacherOnly]);

  const coursesForUserSelectionOptions = useMemo(() => {
    if (isTeacherOnly) {
      return (coursesForUserSelectionData as any) || [];
    }
    return (coursesForUserSelectionData as any)?.data || [];
  }, [coursesForUserSelectionData, isTeacherOnly]);

  const classGroupsOptions = useMemo(() => {
    if (!classGroupsData) return [];
    if (isTeacherOnly) {
      // Teacher API returns array directly
      return (classGroupsData as any) || [];
    }
    // Admin/Manager API returns { data, total, ... }
    return (classGroupsData as any)?.data || [];
  }, [classGroupsData, isTeacherOnly]);

  const users = (usersData as any)?.data || [];
  const usersTotal = (usersData as any)?.total || 0;

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setSendToAll(false);
    setSelectedUserIds([]);
    setIsModalOpen(true);
  };

  const openEdit = (notification: Notification) => {
    setEditing(notification);
    form.setFieldsValue({
      title: notification.title,
      message: notification.message,
      course_id: notification.course_id,
      target_audience: notification.target_audience,
    });
    setIsModalOpen(true);
  };

  const openUserSelection = () => {
    setIsUserSelectionModalOpen(true);
    setUserSearchInput('');
    setUserSearch('');
    setSelectedCourseForUsers(undefined);
    setSelectedClassGroupId(undefined);
    setUserPage(1);
  };

  const handleSubmit = async (values: any) => {
    try {
      const payload: any = {
        title: values.title,
        message: values.message,
        target_audience: sendToAll ? 'all' : 'user',
      };

      // Removed course_id from form - no longer needed

      if (!sendToAll) {
        if (selectedUserIds.length === 0) {
          message.warning('Vui lòng chọn ít nhất một người nhận');
          return;
        }
        payload.user_ids = selectedUserIds;
      }

      if (editing) {
        updateMutation.mutate({ id: editing.notification_id, data: payload });
      } else {
        createMutation.mutate(payload);
      }
    } catch (error) {
      console.error('Submit error:', error);
    }
  };

  const handleDelete = (id: number) => {
    deleteMutation.mutate(id);
  };

  const handleUserSelect = (userId: number, checked: boolean) => {
    if (checked) {
      setSelectedUserIds([...selectedUserIds, userId]);
    } else {
      setSelectedUserIds(selectedUserIds.filter(id => id !== userId));
    }
  };

  const handleSelectAllUsers = () => {
    const allUserIds = users.map((u: UserForSelection) => u.user_id);
    setSelectedUserIds([...new Set([...selectedUserIds, ...allUserIds])]);
  };

  const handleUserSearch = () => {
    setUserSearch(userSearchInput.trim());
    setUserPage(1);
  };

  const handleUserSelectionConfirm = () => {
    if (sendToAll) {
      setIsUserSelectionModalOpen(false);
      return;
    }
    if (selectedUserIds.length === 0) {
      message.warning('Vui lòng chọn ít nhất một người nhận');
      return;
    }
    setIsUserSelectionModalOpen(false);
  };

  const columns = [
    {
      title: 'ID',
      dataIndex: 'notification_id',
      width: 80,
    },
    {
      title: 'Tiêu đề',
      dataIndex: 'title',
      width: 200,
    },
    {
      title: 'Người gửi',
      render: (record: Notification) =>
        record.sender ? (
          <div>
            <div style={{ fontWeight: 600 }}>{record.sender.full_name}</div>
            <div style={{ color: '#888', fontSize: '12px' }}>{record.sender.email}</div>
          </div>
        ) : (
          '-'
        ),
    },
    {
      title: 'Khóa học',
      render: (record: Notification) => (record.courses ? record.courses.title : '-'),
    },
    {
      title: 'Đối tượng',
      dataIndex: 'target_audience',
      render: (value: string) => {
        const labels: Record<string, string> = {
          all: 'Tất cả',
          course: 'Khóa học',
          user: 'Người dùng',
        };
        const colors: Record<string, string> = {
          all: 'blue',
          course: 'green',
          user: 'orange',
        };
        return <Tag color={colors[value]}>{labels[value] || value}</Tag>;
      },
    },
    {
      title: 'Số người nhận',
      render: (record: Notification) => record._count?.notification_recipients || 0,
      width: 120,
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'created_at',
      render: (value: string) => formatVietnamTimestamp(value),
      width: 160,
    },
    {
      title: 'Hành động',
      width: 150,
      render: (record: Notification) => (
        <Space>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => openEdit(record)}
            disabled={isTeacherOnly && record.sender_id !== user?.user_id}
          >
            Sửa
          </Button>
          <Popconfirm
            title="Xác nhận xóa thông báo?"
            onConfirm={() => handleDelete(record.notification_id)}
            okText="Xóa"
            cancelText="Hủy"
          >
            <Button
              type="link"
              danger
              icon={<DeleteOutlined />}
              disabled={isTeacherOnly && record.sender_id !== user?.user_id}
            >
              Xóa
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  if (!canManage) {
    return (
      <Card>
        <Title level={4}>Không có quyền truy cập!</Title>
      </Card>
    );
  }

  return (
    <Card>
      <Space direction="vertical" style={{ width: '100%' }} size="large">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Title level={2}>Quản lý thông báo</Title>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Tạo thông báo
          </Button>
        </div>

        <Space size="middle">
          <Input.Search
            placeholder="Tìm kiếm theo tiêu đề hoặc nội dung"
            allowClear
            enterButton={<SearchOutlined />}
            size="large"
            value={searchInput}
            onChange={e => {
              setSearchInput(e.target.value);
              if (!e.target.value) {
                setSearch('');
                setPage(1);
              }
            }}
            onSearch={() => {
              setSearch(searchInput.trim());
              setPage(1);
            }}
            style={{ maxWidth: 400 }}
          />
          <Select
            allowClear
            placeholder="Lọc theo khóa học"
            style={{ minWidth: 200 }}
            value={selectedCourseId}
            onChange={v => {
              setSelectedCourseId(v);
              setPage(1);
            }}
            showSearch
            filterOption={(input, option) =>
              (option?.label as string).toLowerCase().includes(input.toLowerCase())
            }
            options={coursesOptions.map((c: any) => ({
              value: c.course_id,
              label: c.title,
            }))}
          />
          <Select
            allowClear
            placeholder="Lọc theo đối tượng"
            style={{ minWidth: 150 }}
            value={targetAudience}
            onChange={v => {
              setTargetAudience(v);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'Tất cả' },
              { value: 'course', label: 'Khóa học' },
              { value: 'user', label: 'Người dùng' },
            ]}
          />
        </Space>

        <Table
          loading={isLoading}
          columns={columns}
          dataSource={notifications}
          rowKey="notification_id"
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total,
            onChange: p => setPage(p),
          }}
        />
      </Space>

      {/* Create/Edit Modal */}
      <Modal
        title={editing ? 'Cập nhật thông báo' : 'Tạo thông báo'}
        open={isModalOpen}
        onCancel={() => {
          setIsModalOpen(false);
          setEditing(null);
          form.resetFields();
          setSendToAll(false);
          setSelectedUserIds([]);
        }}
        footer={null}
        width={800}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item
            name="title"
            label="Tiêu đề"
            rules={[{ required: true, message: 'Vui lòng nhập tiêu đề' }]}
          >
            <Input placeholder="Nhập tiêu đề thông báo" />
          </Form.Item>

          <Form.Item
            name="message"
            label="Nội dung"
            rules={[{ required: true, message: 'Vui lòng nhập nội dung' }]}
          >
            <TextArea rows={4} placeholder="Nhập nội dung thông báo" />
          </Form.Item>

          <Divider />

          <Form.Item label="Gửi đến">
            <Checkbox
              checked={sendToAll}
              onChange={e => {
                setSendToAll(e.target.checked);
                if (e.target.checked) {
                  setSelectedUserIds([]);
                }
              }}
            >
              Gửi tất cả người dùng trong hệ thống
            </Checkbox>

            {!sendToAll && (
              <div style={{ marginTop: 16 }}>
                <Space direction="vertical" style={{ width: '100%' }} size="middle">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text strong>
                      Đã chọn: {selectedUserIds.length} người
                    </Text>
                    <Button type="link" onClick={openUserSelection}>
                      {selectedUserIds.length > 0 ? 'Thay đổi' : 'Chọn người nhận'}
                    </Button>
                  </div>
                  {selectedUserIds.length > 0 && (
                    <Button
                      type="link"
                      danger
                      onClick={() => setSelectedUserIds([])}
                    >
                      Xóa tất cả
                    </Button>
                  )}
                </Space>
              </div>
            )}
          </Form.Item>

          <Form.Item style={{ marginTop: 24, marginBottom: 0 }}>
            <Space>
              <Button type="primary" htmlType="submit" loading={createMutation.isPending || updateMutation.isPending}>
                {editing ? 'Cập nhật' : 'Tạo thông báo'}
              </Button>
              <Button
                onClick={() => {
                  setIsModalOpen(false);
                  setEditing(null);
                  form.resetFields();
                  setSendToAll(false);
                  setSelectedUserIds([]);
                }}
              >
                Hủy
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* User Selection Modal */}
      <Modal
        title="Chọn người nhận"
        open={isUserSelectionModalOpen}
        onOk={handleUserSelectionConfirm}
        onCancel={() => {
          setIsUserSelectionModalOpen(false);
          setUserSearchInput('');
          setUserSearch('');
          setSelectedCourseForUsers(undefined);
          setSelectedClassGroupId(undefined);
          setUserPage(1);
        }}
        width={900}
        okText="Xác nhận"
        cancelText="Hủy"
      >
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <Space size="middle">
            <Input.Search
              placeholder="Tìm kiếm theo tên hoặc email"
              allowClear
              enterButton={<SearchOutlined />}
              value={userSearchInput}
              onChange={e => {
                setUserSearchInput(e.target.value);
                if (!e.target.value) {
                  setUserSearch('');
                  setUserPage(1);
                }
              }}
              onSearch={handleUserSearch}
              style={{ width: 300 }}
            />
            <Select
              allowClear
              placeholder="Lọc theo khóa học"
              style={{ width: 250 }}
              value={selectedCourseForUsers}
              onChange={v => {
                setSelectedCourseForUsers(v);
                setSelectedClassGroupId(undefined); // Reset class group when course changes
                setUserPage(1);
              }}
              showSearch
              filterOption={(input, option) =>
                (option?.label as string).toLowerCase().includes(input.toLowerCase())
              }
              options={coursesForUserSelectionOptions.map((c: any) => ({
                value: c.course_id,
                label: c.title,
              }))}
            />
            <Select
              allowClear
              placeholder="Lọc theo lớp học"
              style={{ width: 250 }}
              value={selectedClassGroupId}
              onChange={v => {
                setSelectedClassGroupId(v);
                setUserPage(1);
              }}
              showSearch
              filterOption={(input, option) =>
                (option?.label as string).toLowerCase().includes(input.toLowerCase())
              }
              options={classGroupsOptions.map((cg: any) => {
                const label = isTeacherOnly 
                  ? `${cg.course_title || ''} - ${cg.name}`.trim()
                  : `${cg.course?.title || ''} - ${cg.name}`.trim();
                return {
                  value: cg.class_group_id,
                  label: label || cg.name || `Lớp ${cg.class_group_id}`,
                };
              })}
            />
          </Space>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text strong>Đã chọn: {selectedUserIds.length} người</Text>
            {users.length > 0 && (
              <Button type="link" size="small" onClick={handleSelectAllUsers}>
                Chọn tất cả trong danh sách này
              </Button>
            )}
          </div>

          <div style={{ maxHeight: 400, overflowY: 'auto', border: '1px solid #d9d9d9', borderRadius: 4, padding: 16 }}>
            {usersLoading ? (
              <div style={{ textAlign: 'center', padding: 20 }}>Đang tải...</div>
            ) : users.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 20, color: '#999' }}>
                Không tìm thấy người dùng
              </div>
            ) : (
              <Row gutter={[16, 16]}>
                {users.map((user: UserForSelection) => (
                  <Col span={12} key={user.user_id}>
                    <Checkbox
                      checked={selectedUserIds.includes(user.user_id)}
                      onChange={e => handleUserSelect(user.user_id, e.target.checked)}
                    >
                      <Space>
                        <UserOutlined />
                        <div>
                          <div style={{ fontWeight: 600 }}>{user.full_name}</div>
                          <div style={{ color: '#888', fontSize: '12px' }}>{user.email}</div>
                        </div>
                      </Space>
                    </Checkbox>
                  </Col>
                ))}
              </Row>
            )}
          </div>

          {usersTotal > USER_SELECTION_PAGE_SIZE && (
            <div style={{ textAlign: 'center' }}>
              <Button
                disabled={userPage <= 1}
                onClick={() => setUserPage(p => Math.max(1, p - 1))}
                style={{ marginRight: 8 }}
              >
                Trước
              </Button>
              <Text>
                Trang {userPage} / {Math.ceil(usersTotal / USER_SELECTION_PAGE_SIZE)}
              </Text>
              <Button
                disabled={userPage >= Math.ceil(usersTotal / USER_SELECTION_PAGE_SIZE)}
                onClick={() => setUserPage(p => p + 1)}
                style={{ marginLeft: 8 }}
              >
                Sau
              </Button>
            </div>
          )}
        </Space>
      </Modal>
    </Card>
  );
};

export default NotificationsManagementPage;

