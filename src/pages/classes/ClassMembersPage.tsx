import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Button,
  Card,
  Input,
  Space,
  Table,
  Tag,
  Popconfirm,
  Select,
  Modal,
  Form,
  Tooltip,
  message,
} from 'antd';
import { ArrowLeftOutlined, PlusOutlined, UserSwitchOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { classGroupsApi, usersApi } from '../../services/api';
import { usePermissions } from '../../stores/authStore';
import { formatVietnamDateOnly } from '../../utils/timestamp.util';

const MEMBER_STATUS_OPTIONS = [
  { value: 'enrolled', label: 'Đang học' },
  { value: 'dropped', label: 'Đã nghỉ' },
  { value: 'completed', label: 'Hoàn thành' },
];

const MEMBER_STATUS_COLOR: Record<string, string> = {
  enrolled: 'green',
  dropped: 'red',
  completed: 'blue',
};

const ClassMembersPage: React.FC = () => {
  const { groupId } = useParams<{ groupId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const permissions = usePermissions();
  const canManageClasses = permissions.canManageClasses;

  const [membersSearchInput, setMembersSearchInput] = useState('');
  const [membersSearch, setMembersSearch] = useState('');
  const [addMemberModalOpen, setAddMemberModalOpen] = useState(false);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferringMember, setTransferringMember] = useState<any | null>(null);
  const [studentSearch, setStudentSearch] = useState('');

  const [memberForm] = Form.useForm();
  const [transferForm] = Form.useForm();

  const { data: groupData, isLoading: loadingGroup } = useQuery({
    queryKey: ['class-group', groupId],
    queryFn: () => classGroupsApi.getById(Number(groupId)),
    enabled: !!groupId,
  });

  const group = (groupData as any)?.data || groupData;

  const { data: membersData, isLoading: loadingMembers } = useQuery({
    queryKey: ['class-group-members', groupId, membersSearch],
    queryFn: () => classGroupsApi.getMembers(Number(groupId), { search: membersSearch || undefined }),
    enabled: !!groupId,
  });

  const members = (membersData as any)?.data || membersData || [];

  const { data: studentsData } = useQuery({
    queryKey: ['students', studentSearch, addMemberModalOpen],
    queryFn: () => usersApi.getStudents({ search: studentSearch || undefined, limit: 100 }),
    enabled: addMemberModalOpen,
  });

  const students = (studentsData as any)?.data?.data || (studentsData as any)?.data || [];

  const { data: transferTargetsData } = useQuery({
    queryKey: ['class-groups-transfer', group?.course_id],
    queryFn: () =>
      classGroupsApi.getAll({
        courseId: group?.course_id,
        status: 'open',
        limit: 100,
      }),
    enabled: transferModalOpen && !!group?.course_id,
  });

  const transferTargets = (transferTargetsData as any)?.data?.data || (transferTargetsData as any)?.data || [];

  const addMemberMutation = useMutation({
    mutationFn: (userId: number) => classGroupsApi.addMember(Number(groupId), { user_id: userId }),
    onSuccess: () => {
      message.success('Đã thêm học viên vào lớp');
      queryClient.invalidateQueries({ queryKey: ['class-group-members', groupId] });
      queryClient.invalidateQueries({ queryKey: ['class-group', groupId] });
      setAddMemberModalOpen(false);
      memberForm.resetFields();
      setStudentSearch('');
    },
    onError: () => {
      message.error('Không thể thêm học viên');
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: (memberId: number) => classGroupsApi.removeMember(memberId),
    onSuccess: () => {
      message.success('Đã xóa học viên khỏi lớp');
      queryClient.invalidateQueries({ queryKey: ['class-group-members', groupId] });
      queryClient.invalidateQueries({ queryKey: ['class-group', groupId] });
    },
    onError: () => {
      message.error('Không thể xóa học viên');
    },
  });

  const updateMemberStatusMutation = useMutation({
    mutationFn: ({ memberId, status }: { memberId: number; status: string }) =>
      classGroupsApi.updateMember(memberId, { status }),
    onSuccess: () => {
      message.success('Đã cập nhật trạng thái');
      queryClient.invalidateQueries({ queryKey: ['class-group-members', groupId] });
    },
    onError: () => {
      message.error('Không thể cập nhật trạng thái');
    },
  });

  const transferMemberMutation = useMutation({
    mutationFn: ({ userId, targetGroupId }: { userId: number; targetGroupId: number }) =>
      classGroupsApi.transferMember(Number(groupId), {
        user_id: userId,
        target_class_group_id: targetGroupId,
      }),
    onSuccess: () => {
      message.success('Đã chuyển học viên sang lớp khác');
      queryClient.invalidateQueries({ queryKey: ['class-group-members', groupId] });
      queryClient.invalidateQueries({ queryKey: ['class-group', groupId] });
      setTransferModalOpen(false);
      setTransferringMember(null);
      transferForm.resetFields();
    },
    onError: () => {
      message.error('Không thể chuyển học viên');
    },
  });

  const handleAddMember = async () => {
    try {
      const values = await memberForm.validateFields();
      addMemberMutation.mutate(values.user_id);
    } catch (error) {
      // handled by antd
    }
  };

  const handleRemoveMember = (memberId: number) => {
    removeMemberMutation.mutate(memberId);
  };

  const handleMemberStatusChange = (memberId: number, status: string) => {
    updateMemberStatusMutation.mutate({ memberId, status });
  };

  const handleTransferMember = async () => {
    try {
      const values = await transferForm.validateFields();
      transferMemberMutation.mutate({
        userId: transferringMember?.user_id,
        targetGroupId: values.target_class_group_id,
      });
    } catch (error) {
      // handled by antd
    }
  };

  const openTransferModal = async (member: any) => {
    setTransferringMember(member);
    setTransferModalOpen(true);
  };

  const memberColumns = [
    {
      title: 'Học viên',
      key: 'user',
      render: (_: any, record: any) => (
        <div>
          <div className="font-semibold">{record.user?.full_name || '—'}</div>
          <div className="text-xs text-gray-500">{record.user?.email || '—'}</div>
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      render: (value: string, record: any) =>
        canManageClasses ? (
          <Select
            value={value}
            style={{ width: 150 }}
            options={MEMBER_STATUS_OPTIONS}
            onChange={(status) => handleMemberStatusChange(record.member_id, status)}
          />
        ) : (
          <Tag color={MEMBER_STATUS_COLOR[value] || 'default'}>
            {MEMBER_STATUS_OPTIONS.find((item) => item.value === value)?.label || value}
          </Tag>
        ),
    },
    {
      title: 'Ngày tham gia',
      dataIndex: 'joined_at',
      render: (value: string) => formatVietnamDateOnly(value),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      render: (_: any, record: any) =>
        canManageClasses ? (
          <Space>
            <Tooltip title="Chuyển lớp">
              <Button size="small" icon={<UserSwitchOutlined />} onClick={() => openTransferModal(record)} />
            </Tooltip>
            <Popconfirm
              title="Loại khỏi lớp?"
              description="Nên đổi trạng thái sang 'Đã nghỉ' để giữ lịch sử."
              onConfirm={() => handleRemoveMember(record.member_id)}
            >
              <Button size="small" danger>
                Xóa
              </Button>
            </Popconfirm>
          </Space>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/classes')}>
        Quay lại danh sách lớp học
      </Button>

      <Card loading={loadingGroup}>
        <Space direction="vertical" size={4} style={{ width: '100%' }}>
          <h1 className="text-2xl font-bold" style={{ marginBottom: 0 }}>
            Học viên - {group?.name || '—'}
          </h1>
          <div className="text-gray-600">
            Khóa học: {group?.course?.title || '—'} • Giáo viên: {group?.teacher?.full_name || 'Chưa gán'}
          </div>
        </Space>
      </Card>

      <Card>
        <Space style={{ width: '100%', marginBottom: 16 }} direction="vertical">
          <Input.Search
            placeholder="Tìm học viên theo tên hoặc email"
            enterButton="Tìm kiếm"
            value={membersSearchInput}
            onChange={(e) => setMembersSearchInput(e.target.value)}
            onSearch={(value) => setMembersSearch(value.trim())}
          />
          {canManageClasses && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setAddMemberModalOpen(true)}>
              Thêm học viên
            </Button>
          )}
        </Space>
        <Table
          rowKey="member_id"
          loading={loadingMembers}
          dataSource={members}
          columns={memberColumns}
          pagination={false}
        />
      </Card>

      <Modal
        title="Thêm học viên"
        open={addMemberModalOpen}
        onOk={handleAddMember}
        onCancel={() => {
          setAddMemberModalOpen(false);
          memberForm.resetFields();
          setStudentSearch('');
        }}
        confirmLoading={addMemberMutation.isPending}
      >
        <Form layout="vertical" form={memberForm}>
          <Form.Item
            label="Tìm học viên"
            name="search"
            rules={[{ required: false }]}
          >
            <Input.Search
              placeholder="Tìm theo tên hoặc email"
              onSearch={(value) => setStudentSearch(value)}
              allowClear
            />
          </Form.Item>
          <Form.Item
            label="Chọn học viên"
            name="user_id"
            rules={[{ required: true, message: 'Vui lòng chọn học viên' }]}
          >
            <Select
              showSearch
              placeholder="Chọn học viên"
              optionFilterProp="label"
              options={students
                .filter((student: any) => !members.some((m: any) => m.user_id === student.user_id))
                .map((student: any) => ({
                  value: student.user_id,
                  label: `${student.full_name} (${student.email})`,
                }))}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Chuyển lớp"
        open={transferModalOpen}
        onOk={handleTransferMember}
        onCancel={() => {
          setTransferModalOpen(false);
          setTransferringMember(null);
          transferForm.resetFields();
        }}
        confirmLoading={transferMemberMutation.isPending}
      >
        <Form layout="vertical" form={transferForm}>
          <Form.Item
            label="Lớp tới"
            name="target_class_group_id"
            rules={[{ required: true, message: 'Chọn lớp đích' }]}
          >
            <Select
              placeholder="Chọn lớp cùng khóa"
              options={transferTargets
                .filter((target: any) => target.class_group_id !== Number(groupId))
                .map((target: any) => ({
                  label: `${target.name} (${target.status})`,
                  value: target.class_group_id,
                }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ClassMembersPage;

