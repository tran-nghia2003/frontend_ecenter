import React from 'react';
import { Card, Table, Button, Input, Space, Modal, Form, message, Popconfirm, Select, Spin, Tag } from 'antd';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { rolesApi, permissionsApi } from '../../services/api';
import { PlusOutlined, SearchOutlined, EditOutlined, DeleteOutlined, SettingOutlined } from '@ant-design/icons';
import { formatVietnamTimestamp } from '../../utils/timestamp.util';

const { Search } = Input;
const { Option } = Select;

const RolesManagementPage: React.FC = () => {
  const [search, setSearch] = React.useState('');
  const [searchInput, setSearchInput] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [limit] = React.useState(10);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<any | null>(null);
  const [form] = Form.useForm();
  const [permissionModalOpen, setPermissionModalOpen] = React.useState(false);
  const [permissionModalLoading, setPermissionModalLoading] = React.useState(false);
  const [selectedRole, setSelectedRole] = React.useState<any | null>(null);
  const [allPermissions, setAllPermissions] = React.useState<any[]>([]);
  const [selectedPermissionKeys, setSelectedPermissionKeys] = React.useState<string[]>([]);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['roles', page, limit, search],
    queryFn: () => rolesApi.getAll({ page, limit, search: search || undefined }),
  });

  const createMutation = useMutation({
    mutationFn: rolesApi.create,
    onSuccess: () => {
      message.success('Tạo vai trò thành công');
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      setIsModalOpen(false);
      form.resetFields();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => rolesApi.update(id, data),
    onSuccess: () => {
      message.success('Cập nhật vai trò thành công');
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      setIsModalOpen(false);
      setEditing(null);
      form.resetFields();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: rolesApi.delete,
    onSuccess: () => {
      message.success('Xóa vai trò thành công');
      queryClient.invalidateQueries({ queryKey: ['roles'] });
    },
  });

  const updatePermissionsMutation = useMutation({
    mutationFn: ({ roleId, permKeys }: { roleId: number; permKeys: string[] }) =>
      rolesApi.setPermissions(roleId, permKeys),
    onSuccess: () => {
      message.success('Cập nhật quyền cho vai trò thành công');
      setPermissionModalOpen(false);
      setSelectedRole(null);
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const openEdit = (role: any) => {
    setEditing(role);
    setIsModalOpen(true);
    form.setFieldsValue({
      role_name: role.role_name,
      display_name: role.display_name,
      description: role.description,
    });
  };

  const onSubmit = (values: any) => {
    if (editing) {
      updateMutation.mutate({ id: editing.role_id, data: { display_name: values.display_name, description: values.description } });
    } else {
      createMutation.mutate(values);
    }
  };

  const openPermissionModal = async (role: any) => {
    setSelectedRole(role);
    setPermissionModalOpen(true);
    setPermissionModalLoading(true);

    try {
      const [permissionsRes, assignedRes] = await Promise.all([
        permissionsApi.getAll({ page: 1, limit: 1000 }),
        rolesApi.getPermissions(role.role_id),
      ]);

      const permissionsList = Array.isArray((permissionsRes as any)?.data)
        ? (permissionsRes as any).data
        : Array.isArray(permissionsRes)
          ? permissionsRes
          : [];

      setAllPermissions(permissionsList);

      const assignedKeys =
        (assignedRes as any)?.permission_keys ||
        ((assignedRes as any)?.permissions || []).map((perm: any) => perm.perm_key);

      setSelectedPermissionKeys(assignedKeys || []);
    } catch (error: any) {
      console.error('Fetch role permissions error:', error);
      message.error(error?.message || 'Không thể tải danh sách quyền');
    } finally {
      setPermissionModalLoading(false);
    }
  };

  const handleSavePermissions = () => {
    if (!selectedRole) return;
    updatePermissionsMutation.mutate({
      roleId: selectedRole.role_id,
      permKeys: selectedPermissionKeys,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Quản lý vai trò</h1>
        <p className="text-gray-600">Danh sách vai trò trong hệ thống</p>
      </div>

      <Card>
        <div className="mb-4 flex justify-between items-center">
          <Search
            placeholder="Tìm kiếm vai trò..."
            allowClear
            enterButton={<SearchOutlined />}
            size="large"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              if (!e.target.value) { setSearch(''); setPage(1); }
            }}
            onSearch={() => { setSearch(searchInput.trim()); setPage(1); }}
            style={{ maxWidth: 360 }}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Thêm vai trò
          </Button>
        </div>

        <Table
          loading={isLoading}
          rowKey={(r: any) => r.role_id}
          dataSource={(data as any)?.data || []}
          columns={[
            { title: 'Mã vai trò', dataIndex: 'role_name', key: 'role_name' },
            { title: 'Tên hiển thị', dataIndex: 'display_name', key: 'display_name' },
            { title: 'Mô tả', dataIndex: 'description', key: 'description' },
            {
              title: 'Ngày tạo',
              dataIndex: 'created_at',
              key: 'created_at',
              width: 180,
              render: (date: string) => formatVietnamTimestamp(date),
            },
            {
              title: 'Hành động',
              key: 'actions',
              width: 160,
              render: (record: any) => (
                <Space>
                  <Button type="text" icon={<EditOutlined />} onClick={() => openEdit(record)} />
                  <Button type="text" icon={<SettingOutlined />} onClick={() => openPermissionModal(record)} />
                  <Popconfirm title="Xóa vai trò này?" onConfirm={() => deleteMutation.mutate(record.role_id)}>
                    <Button type="text" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
          pagination={{
            current: page,
            pageSize: 10,
            total: (data as any)?.total || 0,
            showSizeChanger: false,
            showTotal: () => `Trang ${page}/${(data as any)?.totalPages || Math.ceil(((data as any)?.total||0)/10) || 1}`,
            onChange: (p) => { setPage(p); },
          }}
        />
      </Card>

      <Modal
        title={editing ? 'Cập nhật vai trò' : 'Thêm vai trò'}
        open={isModalOpen}
        onCancel={() => { setIsModalOpen(false); setEditing(null); }}
        onOk={() => form.submit()}
        okText={editing ? 'Cập nhật' : 'Tạo mới'}
      >
        <Form form={form} layout="vertical" onFinish={onSubmit}>
          {!editing && (
            <Form.Item name="role_name" label="Mã vai trò" rules={[{ required: true, message: 'Nhập mã vai trò' }]}>
              <Input placeholder="vd: system_admin" />
            </Form.Item>
          )}
          <Form.Item name="display_name" label="Tên hiển thị">
            <Input placeholder="vd: Quản trị hệ thống" />
          </Form.Item>
          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={
          selectedRole
            ? `Gán quyền cho vai trò ${selectedRole.display_name || selectedRole.role_name}`
            : 'Gán quyền cho vai trò'
        }
        open={permissionModalOpen}
        onCancel={() => {
          setPermissionModalOpen(false);
          setSelectedRole(null);
          setSelectedPermissionKeys([]);
        }}
        onOk={handleSavePermissions}
        okButtonProps={{ loading: updatePermissionsMutation.isPending, disabled: permissionModalLoading }}
        width={520}
      >
        <Spin spinning={permissionModalLoading}>
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Chọn các quyền (perm_key) áp dụng cho vai trò. Đang chọn {selectedPermissionKeys.length} quyền.
            </p>
            <Select
              mode="multiple"
              allowClear
              showSearch
              optionFilterProp="children"
              placeholder="Chọn quyền..."
              value={selectedPermissionKeys}
              style={{ width: '100%' }}
              onChange={(values) => setSelectedPermissionKeys(values as string[])}
              maxTagCount="responsive"
            >
              {allPermissions.map((perm: any) => (
                <Option key={perm.perm_key} value={perm.perm_key}>
                  <div className="flex flex-col">
                    <span className="font-medium text-sm">{perm.perm_key}</span>
                    <span className="text-xs text-gray-500">
                      {perm.module ? `Module: ${perm.module}` : ''}
                      {perm.description ? ` · ${perm.description}` : ''}
                    </span>
                  </div>
                </Option>
              ))}
            </Select>
            {selectedPermissionKeys.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {selectedPermissionKeys.map((key) => (
                  <Tag key={key} color="blue">
                    {key}
                  </Tag>
                ))}
              </div>
            )}
          </div>
        </Spin>
      </Modal>
    </div>
  );
};

export default RolesManagementPage;


