import React, { useRef, useState } from 'react';
import { Card, Typography, Table, Space, Button, Input, Modal, Form, message } from 'antd';
import { SearchOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { systemApi } from '../../services/api';
import { useAuth, usePermissions } from '../../stores/authStore';
import { uploadFileToStorage } from '../../services/upload.service';
import { formatVietnamTimestamp } from '../../utils/timestamp.util';

const { Title, Paragraph, Text } = Typography;

type Setting = {
  setting_id: number;
  key: string;
  value?: string;
  created_by?: number;
  created_at?: string;
  updated_at?: string;
  creator?: { user_id: number; full_name: string; email?: string };
};

const PAGE_SIZE = 10;

const SystemSettingsPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const permissions = usePermissions();
  const canManage = isAdmin || permissions.canConfigureSystem;
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState<string | undefined>();

  const { data, isLoading } = useQuery({
    queryKey: ['system-settings', page, search],
    queryFn: () => systemApi.getSettingsList({ page, limit: PAGE_SIZE, search }),
    enabled: canManage,
  });

  const list: Setting[] = (data as any)?.data || [];
  const total = (data as any)?.total || 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const [form] = Form.useForm<{ key: string; value: string }>();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Setting | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);

  const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

  const resetFileState = () => {
    setSelectedFile(null);
    setUploadingFile(false);
    setUploadedUrl(null);
  };

  const isCloudinaryUrl = (value?: string | null) => !!value && value.includes('res.cloudinary.com/');

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    resetFileState();
    setModalOpen(true);
  };
  const openEdit = (record: Setting) => {
    setEditing(record);
    const currentValue = record.value || '';
    form.setFieldsValue({ key: record.key, value: currentValue });
    setUploadedUrl(isCloudinaryUrl(currentValue) ? currentValue : null);
    setSelectedFile(null);
    setUploadingFile(false);
    setModalOpen(true);
  };

  const createMutation = useMutation({
    mutationFn: (payload: { key: string; value: string }) => systemApi.createSetting(payload.key, payload.value),
    onSuccess: () => { message.success('Thêm cài đặt thành công'); queryClient.invalidateQueries({ queryKey: ['system-settings'] }); },
    onError: (e: any) => message.error(e?.response?.data?.message || 'Không thể thêm cài đặt'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) => systemApi.updateSetting(key, value),
    onSuccess: () => { message.success('Cập nhật thành công'); queryClient.invalidateQueries({ queryKey: ['system-settings'] }); },
  });

  const deleteMutation = useMutation({
    mutationFn: (key: string) => systemApi.deleteSetting(key),
    onSuccess: () => { message.success('Đã xóa'); queryClient.invalidateQueries({ queryKey: ['system-settings'] }); },
  });

  const submitForm = async () => {
    if (selectedFile) {
      message.warning('Bạn đã chọn file nhưng chưa upload lên Cloudinary.');
      return;
    }
    const values = await form.validateFields();
    if (editing) updateMutation.mutate({ key: editing.key, value: values.value }); else createMutation.mutate(values);
    setModalOpen(false);
    resetFileState();
  };

  const onSearch = () => { setSearch(searchInput.trim() || undefined); setPage(1); };

  const handleModalClose = () => {
    setModalOpen(false);
    resetFileState();
  };

  const handleChooseFile = () => {
    fileInputRef.current?.click();
  };

  const handleFileSelected = (file: File) => {
    if (file.size > MAX_FILE_SIZE) {
      message.error('Dung lượng file tối đa 10MB.');
      return;
    }
    setSelectedFile(file);
    message.success('Đã chọn file, nhấn Upload để tải lên.');
  };

  const handleUploadFile = async () => {
    if (!selectedFile) {
      message.warning('Vui lòng chọn file trước khi upload.');
      return;
    }
    setUploadingFile(true);
    try {
      const uploaded = await uploadFileToStorage(selectedFile, 'system_settings');
      form.setFieldsValue({ value: uploaded });
      setUploadedUrl(uploaded);
      setSelectedFile(null);
      message.success('Upload file lên Cloudinary thành công!');
    } catch (error: any) {
      message.error(error?.message || 'Upload file thất bại.');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleRemoveFileValue = () => {
    form.setFieldsValue({ value: '' });
    resetFileState();
    message.success('Đã xóa giá trị file khỏi form. Bạn có thể nhập value khác hoặc upload file mới.');
  };

  const handleValuesChange = (changed: any) => {
    if (Object.prototype.hasOwnProperty.call(changed, 'value')) {
      const newValue = changed.value;
      if (isCloudinaryUrl(newValue)) {
        setUploadedUrl(newValue);
      } else if (!selectedFile) {
        setUploadedUrl(null);
      }
    }
  };

  if (!canManage) {
    return (
      <Card>
        <Title level={2}>Cài đặt hệ thống</Title>
        <Paragraph>Bạn không có quyền truy cập.</Paragraph>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Title level={2}>Cài đặt hệ thống</Title>
          <Paragraph>Quản lý các khóa cài đặt (key/value) cho toàn hệ thống</Paragraph>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>Thêm cài đặt</Button>
      </div>

      <Card>
        <Space style={{ width: '100%', marginBottom: 16 }}>
          <Input placeholder="Tìm theo key, value hoặc người tạo" value={searchInput} onChange={(e)=> setSearchInput(e.target.value)} onPressEnter={onSearch} allowClear style={{ width: 360 }} />
          <Button type="primary" icon={<SearchOutlined />} onClick={onSearch}>Tìm kiếm</Button>
        </Space>

        <Table
          rowKey={(r: Setting) => r.setting_id}
          loading={isLoading}
          dataSource={list}
          columns={[
            { title: 'Key', dataIndex: 'key' },
            { title: 'Value', dataIndex: 'value', ellipsis: true, render: (v) => <Text code>{v || ''}</Text> },
            { title: 'Người tạo', render: (_:any, r:Setting) => r.creator?.full_name || '-' },
            { title: 'Ngày tạo', render: (_:any, r:Setting) => formatVietnamTimestamp(r.created_at) },
            { title: 'Cập nhật', render: (_:any, r:Setting) => formatVietnamTimestamp(r.updated_at) },
            { title: 'Hành động', render: (_:any, r:Setting) => (
              <Space>
                <Button size="small" onClick={()=> openEdit(r)}>Sửa</Button>
                <Button size="small" danger loading={deleteMutation.isPending} onClick={()=> deleteMutation.mutate(r.key)}>Xóa</Button>
              </Space>
            ) },
          ]}
          pagination={{ current: page, pageSize: PAGE_SIZE, total, onChange: (p)=> setPage(p), showTotal: ()=> `Trang ${page}/${totalPages || 1} - Tổng: ${total} cài đặt` }}
        />
      </Card>

      <Modal
        title={editing ? 'Cập nhật cài đặt' : 'Thêm cài đặt'}
        open={modalOpen}
        onCancel={handleModalClose}
        onOk={submitForm}
        confirmLoading={createMutation.isPending || updateMutation.isPending}
      >
        <Form layout="vertical" form={form} onValuesChange={handleValuesChange}>
          <Form.Item label="Key" name="key" rules={[{ required: true, message: 'Vui lòng nhập key' }]}>
            <Input disabled={!!editing} placeholder="Ví dụ: system.logo_url" />
          </Form.Item>
          <Form.Item label="Value" name="value" rules={[{ required: true, message: 'Vui lòng nhập value' }]}>
            <Input.TextArea rows={4} placeholder="Giá trị (text/JSON/URL)" />
          </Form.Item>

          <Form.Item label="Hoặc upload file">
            <Space direction="vertical" style={{ width: '100%' }}>
              <input
                ref={fileInputRef}
                type="file"
                style={{ display: 'none' }}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    handleFileSelected(file);
                  }
                  event.target.value = '';
                }}
              />
              <Space wrap>
                <Button onClick={handleChooseFile}>Chọn file</Button>
                <Button
                  type="primary"
                  icon={<UploadOutlined />}
                  onClick={handleUploadFile}
                  disabled={!selectedFile}
                  loading={uploadingFile}
                >
                  {uploadingFile ? 'Đang upload...' : 'Upload'}
                </Button>
                {(uploadedUrl || isCloudinaryUrl(form.getFieldValue('value'))) && (
                  <Button danger onClick={handleRemoveFileValue}>Xóa file</Button>
                )}
              </Space>
              {selectedFile && (
                <Text type="secondary">
                  File đã chọn: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                </Text>
              )}
              {isCloudinaryUrl(form.getFieldValue('value')) && (
                <Text type="secondary">
                  File hiện tại:{' '}
                  <a href={form.getFieldValue('value')} target="_blank" rel="noreferrer">
                    Mở file
                  </a>
                </Text>
              )}
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default SystemSettingsPage;
