import React, { useMemo, useRef, useState } from 'react';
import { Card, Table, Space, Button, Input, Select, Switch, Modal, Form, message, Typography, Tag, Drawer } from 'antd';
import { SearchOutlined, PlusOutlined, EditOutlined, DeleteOutlined, SettingOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { systemApi } from '../../services/api';
import { uploadFileToStorage } from '../../services/upload.service';
import { useAuth, usePermissions } from '../../stores/authStore';
import { formatVietnamTimestamp } from '../../utils/timestamp.util';

const { Title, Text } = Typography;

type Utility = {
  utility_id: number;
  key: string;
  name: string;
  description?: string;
  icon_url?: string | null;
  route_path?: string;
  category?: string;
  display_order?: number | null;
  is_active?: boolean;
  updated_at?: string;
};

type UtilityUser = {
  user_id: number;
  full_name: string;
  email?: string;
  is_enabled: boolean;
  pinned: boolean;
  customized_label?: string;
};

const PAGE_SIZE = 10;
const USER_PAGE_SIZE = 20;

const UtilitiesPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const permissions = usePermissions();
  const canManage = useMemo(() => isAdmin || permissions.canManageUtilities, [isAdmin, permissions]);
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState<string | undefined>();
  const [category, setCategory] = useState<string | undefined>();
  const [status, setStatus] = useState<boolean | undefined>();

  const [form] = Form.useForm<Utility>();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Utility | null>(null);

  const [selectedIconFile, setSelectedIconFile] = useState<File | null>(null);
  const [iconPreview, setIconPreview] = useState<string | null>(null);
  const [uploadingIcon, setUploadingIcon] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedUtility, setSelectedUtility] = useState<Utility | null>(null);
  const [userPage, setUserPage] = useState(1);
  const [userSearchInput, setUserSearchInput] = useState('');
  const [userSearch, setUserSearch] = useState<string | undefined>();
  const [userEnabled, setUserEnabled] = useState<boolean | undefined>();
  const [userPinned, setUserPinned] = useState<boolean | undefined>();

  const { data, isLoading } = useQuery({
    queryKey: ['utilities', page, search, category, status],
    queryFn: async () => {
      const list = await systemApi.getUtilities() as any;
      // Simple client-side filtering to avoid depending on backend query params
      let items: Utility[] = Array.isArray(list) ? list : (list?.data || []);
      if (search) items = items.filter(i => (i.name + ' ' + i.key).toLowerCase().includes(search.toLowerCase()));
      if (category) items = items.filter(i => (i.category || '') === category);
      if (typeof status === 'boolean') items = items.filter(i => !!i.is_active === status);
      const start = (page - 1) * PAGE_SIZE; const end = start + PAGE_SIZE;
      return { data: items.slice(start, end), total: items.length };
    },
    enabled: canManage,
  });

  const list: Utility[] = (data as any)?.data || [];
  const total = (data as any)?.total || 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const createMutation = useMutation({
    mutationFn: (payload: Utility) => systemApi.createUtility(payload),
    onSuccess: () => {
      message.success('Thêm tiện ích thành công');
      queryClient.invalidateQueries({ queryKey: ['utilities'] });
      setModalOpen(false);
      setEditing(null);
      setSelectedIconFile(null);
      setIconPreview(null);
      form.resetFields();
    },
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<Utility> }) => systemApi.updateUtility(id, payload),
    onSuccess: () => {
      message.success('Cập nhật tiện ích thành công');
      queryClient.invalidateQueries({ queryKey: ['utilities'] });
      setModalOpen(false);
      setEditing(null);
      setSelectedIconFile(null);
      setIconPreview(null);
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: number) => systemApi.deleteUtility(id),
    onSuccess: () => { message.success('Đã xóa tiện ích'); queryClient.invalidateQueries({ queryKey: ['utilities'] }); },
  });

  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ['utility-users', selectedUtility?.utility_id, userPage, userSearch, userEnabled, userPinned],
    queryFn: () => systemApi.getUtilityUsers(selectedUtility!.utility_id, {
      page: userPage, limit: USER_PAGE_SIZE, search: userSearch,
      ...(typeof userEnabled === 'boolean' ? { enabled: userEnabled } : {}),
      ...(typeof userPinned === 'boolean' ? { pinned: userPinned } : {}),
    }),
    enabled: drawerOpen && !!selectedUtility,
  });

  const users: UtilityUser[] = (usersData as any)?.data || [];
  const usersTotal = (usersData as any)?.total || 0;

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setSelectedIconFile(null);
    setIconPreview(null);
    setModalOpen(true);
  };
  const openEdit = (u: Utility) => {
    setEditing(u);
    form.setFieldsValue(u as any);
    setSelectedIconFile(null);
    setIconPreview(u.icon_url || null);
    setModalOpen(true);
  };
  const submitForm = async () => {
    if (selectedIconFile && !form.getFieldValue('icon_url')) {
      message.warning('Vui lòng upload icon lên Cloudinary trước khi lưu!');
      return;
    }

    const values = await form.validateFields();

    const rawDisplayOrder = values.display_order as unknown as string | number | null | undefined;
    let normalizedDisplayOrder: number | null | undefined;

    if (rawDisplayOrder === '' || rawDisplayOrder === null || rawDisplayOrder === undefined) {
      normalizedDisplayOrder = null;
    } else {
      const parsed = Number(rawDisplayOrder);
      if (Number.isNaN(parsed)) {
        message.error('Thứ tự hiển thị phải là số!');
        return;
      }
      normalizedDisplayOrder = parsed;
    }

    const payload = {
      ...values,
      display_order: normalizedDisplayOrder,
    };

    if (editing) {
      updateMutation.mutate({ id: editing.utility_id, payload });
    } else {
      createMutation.mutate(payload as any);
    }
  };

  const toggleActive = (u: Utility, next: boolean) => {
    updateMutation.mutate({ id: u.utility_id, payload: { is_active: next } });
  };

  const changeOrder = (u: Utility, value?: number) => {
    const parsed = typeof value === 'number' ? value : Number(value ?? 0);
    if (Number.isNaN(parsed)) {
      message.error('Thứ tự phải là số!');
      return;
    }
    updateMutation.mutate({ id: u.utility_id, payload: { display_order: parsed } });
  };

  const manageUsers = (u: Utility) => {
    setSelectedUtility(u);
    setUserPage(1); setUserSearch(''); setUserSearchInput(''); setUserEnabled(undefined); setUserPinned(undefined);
    setDrawerOpen(true);
  };

  const handleModalCancel = () => {
    setModalOpen(false);
    setEditing(null);
    setSelectedIconFile(null);
    setIconPreview(null);
    form.resetFields();
  };

  const handleIconFileChange = (file: File) => {
    if (!file.type.startsWith('image/')) {
      message.error('Chỉ chấp nhận file ảnh!');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      message.error('File quá lớn! Kích thước tối đa là 5MB.');
      return;
    }

    setSelectedIconFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setIconPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleUploadIcon = async () => {
    if (!selectedIconFile) {
      message.warning('Vui lòng chọn file icon trước!');
      return;
    }

    setUploadingIcon(true);
    try {
      console.log('🔄 Uploading utility icon...', {
        fileName: selectedIconFile.name,
        fileSize: selectedIconFile.size,
        fileType: selectedIconFile.type,
      });

      const iconUrl = await uploadFileToStorage(selectedIconFile, 'app_utilities');
      form.setFieldsValue({ icon_url: iconUrl });
      setIconPreview(iconUrl);
      setSelectedIconFile(null);

      message.success('Upload icon lên Cloudinary thành công!');
    } catch (error: any) {
      console.error('❌ Upload icon error:', error);
      const errorMessage = error?.message || 'Lỗi không xác định';
      message.error(`Upload icon thất bại: ${errorMessage}`);
    } finally {
      setUploadingIcon(false);
    }
  };

  const handleRemoveIcon = () => {
    setSelectedIconFile(null);
    setIconPreview(null);
    form.setFieldsValue({ icon_url: null });
    message.info('Đã xóa icon hiện tại.');
  };

  if (!canManage) {
    return (
      <Card><Title level={4}>Không có quyền truy cập!</Title></Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Title level={2}>Quản lý Tiện ích</Title>
        <Text type="secondary">Quản lý các tiện ích hiển thị trong ứng dụng</Text>
      </div>

      <Card>
        <Space style={{ width: '100%', marginBottom: 16 }}>
          <Input placeholder="Tìm theo tên hoặc key" value={searchInput} onChange={(e)=> setSearchInput(e.target.value)} onPressEnter={()=> { setSearch(searchInput.trim() || undefined); setPage(1); }} allowClear style={{ width: 320 }} />
          <Button type="primary" icon={<SearchOutlined />} onClick={()=> { setSearch(searchInput.trim() || undefined); setPage(1); }}>Tìm kiếm</Button>
          <Select allowClear placeholder="Nhóm" style={{ width: 200 }} value={category} onChange={(v)=> { setCategory(v); setPage(1); }} options={[
            { value: 'learning', label: 'learning' }, { value: 'communication', label: 'communication' }, { value: 'fun', label: 'fun' }, { value: 'system', label: 'system' },
          ]} />
          <Select allowClear placeholder="Trạng thái" style={{ width: 160 }} value={typeof status === 'boolean' ? (status ? 'active' : 'inactive') : undefined} onChange={(v)=> { setStatus(v ? v === 'active' : undefined); setPage(1); }} options={[{ value: 'active', label: 'Bật' }, { value: 'inactive', label: 'Tắt' }]} />
          <Space style={{ marginLeft: 'auto' }}>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>Thêm tiện ích</Button>
          </Space>
        </Space>

        <Table
          rowKey={(r: Utility)=> r.utility_id}
          loading={isLoading}
          dataSource={list}
          columns={[
            { title: 'Icon', render: (_:any, r:Utility)=> r.icon_url ? <img src={r.icon_url} alt="icon" style={{ width: 28, height: 28 }} /> : <Tag>—</Tag>, width: 70 },
            { title: 'Tên', dataIndex: 'name' },
            { title: 'Key', dataIndex: 'key' },
            { title: 'Nhóm', dataIndex: 'category', width: 140 },
            { title: 'Trạng thái', dataIndex: 'is_active', width: 120, render: (_:any, r:Utility)=> <Switch checked={!!r.is_active} onChange={(v)=> toggleActive(r, v)} /> },
            { title: 'Thứ tự', dataIndex: 'display_order', width: 120, render: (_:any, r:Utility)=> <Input type="number" style={{ width: 90 }} defaultValue={r.display_order || 0} onBlur={(e)=> changeOrder(r, Number((e.target as HTMLInputElement).value))} /> },
            { title: 'Cập nhật', width: 170, render: (_:any, r:Utility)=> formatVietnamTimestamp(r.updated_at) },
            { title: 'Hành động', width: 220, render: (_:any, r:Utility)=> (
              <Space>
                <Button icon={<SettingOutlined />} onClick={()=> manageUsers(r)}>Người dùng</Button>
                <Button icon={<EditOutlined />} onClick={()=> openEdit(r)}>Sửa</Button>
                <Button danger icon={<DeleteOutlined />} onClick={()=> deleteMutation.mutate(r.utility_id)}>Xóa</Button>
              </Space>
            ) },
          ]}
          pagination={{ current: page, pageSize: PAGE_SIZE, total, onChange: (p)=> setPage(p), showTotal: ()=> `Trang ${page}/${totalPages || 1} - Tổng: ${total} tiện ích` }}
        />
      </Card>

      <Modal title={editing ? 'Cập nhật tiện ích' : 'Thêm tiện ích'} open={modalOpen} onCancel={handleModalCancel} onOk={submitForm} confirmLoading={createMutation.isPending || updateMutation.isPending}>
        <Form layout="vertical" form={form} initialValues={{ is_active: true, display_order: 0 }}>
          <Form.Item label="Tên tiện ích" name="name" rules={[{ required: true, message: 'Vui lòng nhập tên' }]}>
            <Input placeholder="Ví dụ: AI Chat" />
          </Form.Item>
          <Form.Item label="Mã định danh (key)" name="key" rules={[{ required: true, message: 'Vui lòng nhập key' }]} tooltip="Ví dụ: ai_chat, dictionary">
            <Input disabled={!!editing} />
          </Form.Item>
          <Form.Item label="Mô tả" name="description">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item label="Icon">
            <Space direction="vertical" style={{ width: '100%' }}>
              <div style={{
                display: 'flex',
                gap: 16,
                alignItems: 'center',
                flexWrap: 'wrap',
              }}>
                <div
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: 8,
                    border: '1px dashed #d9d9d9',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    background: '#fafafa',
                  }}
                >
                  {iconPreview || form.getFieldValue('icon_url') ? (
                    <img
                      src={iconPreview || form.getFieldValue('icon_url')}
                      alt="Icon preview"
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                  ) : (
                    <Text type="secondary">Chưa có icon</Text>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <input
                    type="file"
                    accept="image/*"
                    ref={fileInputRef}
                    style={{ display: 'none' }}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) {
                        handleIconFileChange(file);
                      }
                      event.target.value = '';
                    }}
                  />

                  <Space wrap>
                    <Button onClick={() => fileInputRef.current?.click()}>Chọn file</Button>
                    <Button
                      type="primary"
                      onClick={handleUploadIcon}
                      disabled={!selectedIconFile}
                      loading={uploadingIcon}
                    >
                      {uploadingIcon ? 'Đang upload...' : 'Upload'}
                    </Button>
                    {(iconPreview || form.getFieldValue('icon_url')) && (
                      <Button danger onClick={handleRemoveIcon}>Xóa icon</Button>
                    )}
                  </Space>

                  {selectedIconFile && (
                    <Text type="secondary">
                      File đã chọn: {selectedIconFile.name} ({(selectedIconFile.size / 1024).toFixed(1)} KB)
                    </Text>
                  )}
                </div>
              </div>
            </Space>
          </Form.Item>
          <Form.Item name="icon_url" hidden>
            <Input />
          </Form.Item>
          <Form.Item label="Route path" name="route_path"><Input placeholder="/ai-chat" /></Form.Item>
          <Form.Item label="Nhóm" name="category"><Select allowClear options={[{ value: 'learning', label: 'learning' }, { value: 'communication', label: 'communication' }, { value: 'fun', label: 'fun' }, { value: 'system', label: 'system' }]} /></Form.Item>
          <Form.Item label="Thứ tự hiển thị" name="display_order"><Input type="number" /></Form.Item>
          <Form.Item label="Trạng thái" name="is_active" valuePropName="checked"><Switch /></Form.Item>
        </Form>
      </Modal>

      <Drawer title={selectedUtility ? `Tiện ích: ${selectedUtility.name}` : 'Tiện ích'} open={drawerOpen} onClose={()=> setDrawerOpen(false)} width={720}>
        {selectedUtility && (
          <Space direction="vertical" style={{ width: '100%' }} size="middle">
            <Space>
              <Input placeholder="Tìm người dùng" value={userSearchInput} onChange={(e)=> setUserSearchInput(e.target.value)} onPressEnter={()=> { setUserSearch(userSearchInput.trim() || undefined); setUserPage(1); }} allowClear style={{ width: 260 }} />
              <Button icon={<SearchOutlined />} onClick={()=> { setUserSearch(userSearchInput.trim() || undefined); setUserPage(1); }}>Tìm</Button>
              <Select allowClear placeholder="Bật/Tắt" style={{ width: 150 }} value={typeof userEnabled === 'boolean' ? (userEnabled ? 'enabled' : 'disabled') : undefined} onChange={(v)=> { setUserEnabled(v ? v === 'enabled' : undefined); setUserPage(1); }} options={[{ value: 'enabled', label: 'Đang bật' }, { value: 'disabled', label: 'Đang tắt' }]} />
              <Select allowClear placeholder="Ghim" style={{ width: 150 }} value={typeof userPinned === 'boolean' ? (userPinned ? 'pinned' : 'not_pinned') : undefined} onChange={(v)=> { setUserPinned(v ? v === 'pinned' : undefined); setUserPage(1); }} options={[{ value: 'pinned', label: 'Đã ghim' }, { value: 'not_pinned', label: 'Chưa ghim' }]} />
            </Space>
            <Table
              rowKey={(r: UtilityUser)=> r.user_id}
              loading={usersLoading}
              dataSource={users}
              columns={[
                { title: 'Học viên', render: (_:any, r:UtilityUser)=> (<div><div style={{ fontWeight: 600 }}>{r.full_name}</div><div style={{ color: '#888', fontSize: 12 }}>{r.email}</div></div>) },
                { title: 'Bật', width: 100, render: (_:any, r:UtilityUser)=> <Switch checked={r.is_enabled} onChange={(v)=> systemApi.updateUserUtilityByAdmin(selectedUtility.utility_id, r.user_id, { is_enabled: v }).then(()=> queryClient.invalidateQueries({ queryKey: ['utility-users', selectedUtility.utility_id] }))} /> },
                { title: 'Ghim', width: 100, render: (_:any, r:UtilityUser)=> <Switch checked={r.pinned} onChange={(v)=> systemApi.updateUserUtilityByAdmin(selectedUtility.utility_id, r.user_id, { pinned: v }).then(()=> queryClient.invalidateQueries({ queryKey: ['utility-users', selectedUtility.utility_id] }))} /> },
                { title: 'Nhãn tùy chỉnh', dataIndex: 'customized_label', render: (v:string, r:UtilityUser)=> <Input defaultValue={v} onBlur={(e)=> systemApi.updateUserUtilityByAdmin(selectedUtility.utility_id, r.user_id, { customized_label: (e.target as HTMLInputElement).value }).then(()=> message.success('Đã lưu'))} /> },
              ]}
              pagination={{ current: userPage, pageSize: USER_PAGE_SIZE, total: usersTotal, onChange: (p)=> setUserPage(p) }}
            />
          </Space>
        )}
      </Drawer>
    </div>
  );
};

export default UtilitiesPage;


