import React from 'react';
import { Button, Input, Space, Modal, Form, message, Popconfirm, Card, Table } from 'antd';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { permissionsApi } from '../../services/api';
import { PlusOutlined, SearchOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { formatVietnamTimestamp } from '../../utils/timestamp.util';

const { Search } = Input;

const PermissionsManagementPage: React.FC = () => {
  const [search, setSearch] = React.useState('');
  const [searchInput, setSearchInput] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [limit] = React.useState(10);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<any | null>(null);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['permissions', page, limit, search],
    queryFn: () => permissionsApi.getAll({ page, limit, search: search || undefined }),
  });

  const createMutation = useMutation({
    mutationFn: permissionsApi.create,
    onSuccess: () => {
      message.success('Tạo quyền thành công');
      queryClient.invalidateQueries({ queryKey: ['permissions'] });
      setIsModalOpen(false);
      form.resetFields();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => permissionsApi.update(id, data),
    onSuccess: () => {
      message.success('Cập nhật quyền thành công');
      queryClient.invalidateQueries({ queryKey: ['permissions'] });
      setIsModalOpen(false);
      setEditing(null);
      form.resetFields();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: permissionsApi.delete,
    onSuccess: () => {
      message.success('Xóa quyền thành công');
      queryClient.invalidateQueries({ queryKey: ['permissions'] });
    },
  });

  const openCreate = () => { setEditing(null); form.resetFields(); setIsModalOpen(true); };
  const openEdit = (perm: any) => {
    setEditing(perm);
    setIsModalOpen(true);
    form.setFieldsValue({ perm_key: perm.perm_key, module: perm.module, description: perm.description });
  };

  const onSubmit = (values: any) => {
    if (editing) updateMutation.mutate({ id: editing.perm_id, data: { module: values.module, description: values.description } });
    else createMutation.mutate(values);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Quản lý quyền</h1>
        <p className="text-gray-600">Danh sách các quyền có trong hệ thống</p>
      </div>

      <Card>
        <div className="mb-4 flex justify-between items-center">
          <Search
            placeholder="Tìm kiếm quyền..."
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
            Thêm quyền
          </Button>
        </div>

        <Table
          loading={isLoading}
          rowKey={(r: any) => r.perm_id}
          dataSource={(data as any)?.data || []}
          columns={[
            { title: 'Permission', dataIndex: 'perm_key', key: 'perm_key' },
            { title: 'Module', dataIndex: 'module', key: 'module' },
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
                  <Popconfirm title="Xóa quyền này?" onConfirm={() => deleteMutation.mutate(record.perm_id)}>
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
        title={editing ? 'Cập nhật quyền' : 'Thêm quyền'}
        open={isModalOpen}
        onCancel={() => { setIsModalOpen(false); setEditing(null); }}
        onOk={() => form.submit()}
        okText={editing ? 'Cập nhật' : 'Tạo mới'}
      >
        <Form form={form} layout="vertical" onFinish={onSubmit}>
          {!editing && (
            <Form.Item name="perm_key" label="Permission key" rules={[{ required: true, message: 'Nhập permission key' }]}>
              <Input placeholder="vd: user.manage" />
            </Form.Item>
          )}
          <Form.Item name="module" label="Module">
            <Input placeholder="vd: users" />
          </Form.Item>
          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default PermissionsManagementPage;


