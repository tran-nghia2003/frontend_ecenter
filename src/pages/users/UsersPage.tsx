import React, { useState } from 'react';
import {
  Card,
  Table,
  Button,
  Input,
  Space,
  Tag,
  Avatar,
  Modal,
  Form,
  Select,
  message,
  Popconfirm,
  Drawer,
  Descriptions,
  Upload,
} from 'antd';
import { DatePicker } from 'antd';
import dayjs from 'dayjs';
import {
  PlusOutlined,
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
  UserOutlined,
  UploadOutlined,
  PictureOutlined,
} from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { usersApi, rolesApi } from '../../services/api';
import type { User } from '../../types';
import { usePermissions } from '../../stores/authStore';
import { uploadFileToStorage } from '../../services/upload.service';
import { formatVietnamDateOnly, formatVietnamTimestamp } from '../../utils/timestamp.util';

const { Search } = Input;

const UsersPage: React.FC = () => {
  const [searchText, setSearchText] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();
  const permissions = usePermissions();
  const [roleOptions, setRoleOptions] = useState<{ value: number; label: string }[]>([]);
  const [detailUser, setDetailUser] = useState<User | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [selectedAvatarFile, setSelectedAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Load roles for assign role action
  React.useEffect(() => {
    rolesApi.getAll().then((res: any) => {
      const roles = res?.data || res; // compatible with both {data} and array
      setRoleOptions(
        roles.map((r: any) => ({ value: r.role_id, label: r.display_name || r.role_name }))
      );
    }).catch(() => {});
  }, []);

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
  const totalPages = (usersData as any)?.totalPages || Math.ceil(total / 10) || 1;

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
  });

  // Assign role mutation
  const assignRoleMutation = useMutation({
    mutationFn: ({ userId, roleId }: { userId: number; roleId: number }) => usersApi.assignRole(userId, roleId),
    onSuccess: () => {
      message.success('Gán vai trò thành công!');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  // Remove role mutation
  const removeRoleMutation = useMutation({
    mutationFn: ({ userId, roleId }: { userId: number; roleId: number }) => usersApi.removeRole(userId, roleId),
    onSuccess: () => {
      message.success('Bỏ vai trò thành công!');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const handleCreate = () => {
    setEditingUser(null);
    setIsModalVisible(true);
    setSelectedAvatarFile(null);
    setAvatarPreview(null);
    form.resetFields();
  };

  const handleEdit = (user: User) => {
    setEditingUser(user);
    setIsModalVisible(true);
    setSelectedAvatarFile(null);
    setAvatarPreview(user.avatar_url || null);
    form.setFieldsValue({
      full_name: user.full_name,
      email: user.email,
      phone: user.phone,
      address: user.address,
      status: user.status,
      language_pref: user.language_pref || 'vi',
      date_of_birth: user.date_of_birth ? dayjs(user.date_of_birth) : undefined,
      avatar_url: user.avatar_url,
    });
  };

  const handleView = (user: User) => {
    setDetailUser(user);
    setIsDetailOpen(true);
  };

  const handleDelete = (id: number) => {
    deleteUserMutation.mutate(id);
  };


  const handleAvatarFileSelect = (file: File) => {
    // Validate file type
    if (!file.type.startsWith('image/')) {
      message.error('Chỉ chấp nhận file ảnh!');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      message.error('File quá lớn! Kích thước tối đa là 5MB.');
      return;
    }

    setSelectedAvatarFile(file);
    // Create preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setAvatarPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleUploadAvatar = async () => {
    if (!selectedAvatarFile) {
      message.warning('Vui lòng chọn file ảnh trước!');
      return;
    }

    setUploadingAvatar(true);
    try {
      console.log('🔄 Starting avatar upload...', {
        fileName: selectedAvatarFile.name,
        fileSize: selectedAvatarFile.size,
        fileType: selectedAvatarFile.type,
      });

      // Upload trực tiếp lên Cloudinary vào folder users (ngang bậc với courses và lessons)
      const avatarUrl = await uploadFileToStorage(selectedAvatarFile, 'users');
      
      console.log('✅ Upload successful, avatar URL:', avatarUrl);
      
      // Lưu URL vào state và form
      setAvatarPreview(avatarUrl);
      form.setFieldsValue({ avatar_url: avatarUrl });
      setSelectedAvatarFile(null);
      
      message.success('Upload avatar lên Cloudinary thành công!');
    } catch (error: any) {
      console.error('❌ Upload avatar error:', error);
      console.error('Error details:', {
        message: error?.message,
        stack: error?.stack,
        name: error?.name,
      });
      
      // Hiển thị thông báo lỗi chi tiết hơn
      const errorMessage = error?.message || 'Lỗi không xác định';
      message.error(`Upload avatar thất bại: ${errorMessage}`);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSubmit = async (values: any) => {
    // Nếu đang tạo mới và có file đã chọn nhưng chưa upload, cần upload trước
    if (!editingUser && selectedAvatarFile && !values.avatar_url) {
      message.warning('Vui lòng bấm "Upload" để tải ảnh lên Cloudinary trước khi tạo user!');
      return;
    }

    const payload = {
      ...values,
      date_of_birth: values.date_of_birth
        ? values.date_of_birth.format('YYYY-MM-DD')
        : undefined,
      // avatar_url đã được lưu vào form sau khi upload, nên sẽ tự động có trong values
    };
    
    if (editingUser) {
      updateUserMutation.mutate({ id: editingUser.user_id, data: payload });
    } else {
      createUserMutation.mutate(payload);
    }
  };

  const columns = [
    {
      title: 'Avatar',
      dataIndex: 'avatar_url',
      key: 'avatar',
      width: 80,
      render: (avatar: string) => (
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
    // Chỉ hiển thị các thông tin cần thiết để không tràn
    {
      title: 'Số điện thoại',
      dataIndex: 'phone',
      key: 'phone',
    },
    // Ẩn địa chỉ ở bảng danh sách, xem trong Drawer chi tiết
    // Ẩn ngày sinh ở bảng danh sách, xem trong Drawer chi tiết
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
      render: (status: string) => (
        <Tag color={status === 'active' ? 'green' : status === 'inactive' ? 'orange' : 'red'}>
          {status === 'active' ? 'Hoạt động' : status === 'inactive' ? 'Không hoạt động' : 'Bị khóa'}
        </Tag>
      ),
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 120,
      render: (date: string) => formatVietnamDateOnly(date),
    },
    // Ẩn cập nhật gần nhất để gọn bảng
    {
      title: 'Hành động',
      key: 'actions',
      width: 340,
      render: (record: User) => (
        <Space>
          <Button
            type="text"
            onClick={() => handleView(record)}
          >
            Xem
          </Button>
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
            disabled={!permissions.canUpdateUsers}
          />
          {/* Update status quick actions */}
          <Select
            size="small"
            value={record.status}
            style={{ width: 120 }}
            onChange={(val) => updateStatusMutation.mutate({ id: record.user_id, status: val })}
            options={[
              { value: 'active', label: 'Hoạt động' },
              { value: 'inactive', label: 'Không hoạt động' },
              { value: 'banned', label: 'Bị khóa' },
            ]}
          />

          {/* Assign/Remove role */}
          <Select
            size="small"
            placeholder="Gán vai trò"
            style={{ width: 150 }}
            options={roleOptions}
            onChange={(roleId) => assignRoleMutation.mutate({ userId: record.user_id, roleId })}
          />
          <Select
            size="small"
            placeholder="Bỏ vai trò"
            style={{ width: 150 }}
            options={(record.user_roles || []).map((ur: any) => ({ value: ur.role_id, label: ur.roles.display_name }))}
            onChange={(roleId) => removeRoleMutation.mutate({ userId: record.user_id, roleId })}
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
              disabled={!permissions.canDeleteUsers}
            />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Quản lý người dùng</h1>
          <p className="text-gray-600">Quản lý tất cả người dùng trong hệ thống</p>
        </div>
      </div>

      <Card>
        <div className="mb-4 flex justify-between items-center">
          <Search
            placeholder="Tìm kiếm theo tên hoặc email..."
            allowClear
            enterButton={<SearchOutlined />}
            size="large"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              if (!e.target.value) {
                setSearchText('');
                setCurrentPage(1);
              }
            }}
            onSearch={() => { setSearchText(searchInput.trim()); setCurrentPage(1); }}
            style={{ maxWidth: 360 }}
          />
          {permissions.canCreateUsers && (
            <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
              Thêm người dùng
            </Button>
          )}
        </div>

        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: 1200 }}>
        <Table
          columns={columns}
          dataSource={users}
          loading={isLoading}
          rowKey="user_id"
          pagination={{
            current: currentPage,
            pageSize: 10,
            total: total,
            showSizeChanger: false,
            showQuickJumper: true,
            showTotal: () => `Trang ${currentPage}/${totalPages}`,
            onChange: (page) => {
              setCurrentPage(page);
            },
          }}
        />
          </div>
        </div>
      </Card>

      {/* Create/Edit User Modal */}
      <Modal
        title={editingUser ? 'Chỉnh sửa người dùng' : 'Thêm người dùng mới'}
        open={isModalVisible}
        onCancel={() => {
          setIsModalVisible(false);
          form.resetFields();
          setEditingUser(null);
          setSelectedAvatarFile(null);
          setAvatarPreview(null);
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
            name="avatar_url"
            label="Ảnh đại diện"
          >
            <div className="space-y-3">
              {avatarPreview && (
                <div className="mb-3">
                  <Avatar
                    src={avatarPreview}
                    icon={<UserOutlined />}
                    size={100}
                    className="border-2 border-gray-300"
                  />
                </div>
              )}
              <Space>
                <Upload
                  beforeUpload={(file) => {
                    console.log('📁 File selected:', file.name, file.size, file.type);
                    handleAvatarFileSelect(file);
                    return false; // Prevent auto upload
                  }}
                  showUploadList={false}
                  accept="image/*"
                  maxCount={1}
                >
                  <Button icon={<PictureOutlined />}>
                    Chọn ảnh
                  </Button>
                </Upload>
                {selectedAvatarFile && (
                  <Button
                    type="primary"
                    icon={<UploadOutlined />}
                    onClick={handleUploadAvatar}
                    loading={uploadingAvatar}
                    disabled={uploadingAvatar}
                  >
                    {uploadingAvatar ? 'Đang upload...' : 'Upload'}
                  </Button>
                )}
                {selectedAvatarFile && (
                  <span className="text-sm text-gray-500">
                    {selectedAvatarFile.name} ({(selectedAvatarFile.size / 1024).toFixed(2)} KB)
                  </span>
                )}
              </Space>
              {selectedAvatarFile && !form.getFieldValue('avatar_url') && (
                <div className="text-sm text-orange-500">
                  Lưu ý: Vui lòng bấm "Upload" để tải ảnh lên Cloudinary trước khi {editingUser ? 'cập nhật' : 'tạo'} user.
                </div>
              )}
            </div>
          </Form.Item>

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
            name="language_pref"
            label="Ngôn ngữ giao diện"
          >
            <Select
              options={[
                { value: 'vi', label: 'Tiếng Việt' },
                { value: 'en', label: 'English' },
              ]}
              placeholder="Chọn ngôn ngữ"
              allowClear
            />
          </Form.Item>

          <Form.Item
            name="date_of_birth"
            label="Ngày sinh"
          >
            <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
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

      {/* Detail Drawer */}
      <Drawer
        title="Chi tiết người dùng"
        open={isDetailOpen}
        width={520}
        onClose={() => setIsDetailOpen(false)}
      >
        {detailUser && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <Avatar src={detailUser.avatar_url} size={64} icon={<UserOutlined />} />
              <div>
                <div className="text-lg font-semibold">{detailUser.full_name}</div>
                <div className="text-gray-500">{detailUser.email}</div>
              </div>
            </div>
            <Descriptions column={1} bordered size="small">
              <Descriptions.Item label="Họ tên">{detailUser.full_name}</Descriptions.Item>
              <Descriptions.Item label="Email">{detailUser.email}</Descriptions.Item>
              <Descriptions.Item label="Số điện thoại">{detailUser.phone || '—'}</Descriptions.Item>
              <Descriptions.Item label="Địa chỉ">{detailUser.address || '—'}</Descriptions.Item>
              <Descriptions.Item label="Ngày sinh">{formatVietnamDateOnly(detailUser.date_of_birth)}</Descriptions.Item>
              <Descriptions.Item label="Ngôn ngữ">{detailUser.language_pref || '—'}</Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <Tag color={detailUser.status === 'active' ? 'green' : detailUser.status === 'inactive' ? 'orange' : 'red'}>
                  {detailUser.status === 'active' ? 'Hoạt động' : detailUser.status === 'inactive' ? 'Không hoạt động' : 'Bị khóa'}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Vai trò">
                <Space wrap>
                  {(detailUser.user_roles || []).map((ur: any, idx: number) => (
                    <Tag key={idx} color="blue">{ur.roles?.display_name || ur.roles?.role_name}</Tag>
                  ))}
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="Ngày tạo">{formatVietnamTimestamp(detailUser.created_at)}</Descriptions.Item>
              <Descriptions.Item label="Cập nhật">{formatVietnamTimestamp(detailUser.updated_at)}</Descriptions.Item>
            </Descriptions>
          </div>
        )}
      </Drawer>
    </div>
  );
};

export default UsersPage;