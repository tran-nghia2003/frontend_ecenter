import React, { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  Modal,
  Result,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { classesApi } from '../../services/api';
import { usePermissions } from '../../stores/authStore';
import { formatVietnamTimestamp } from '../../utils/timestamp.util';

const { Title, Text } = Typography;

const ATTENDANCE_OPTIONS = [
  { value: 'joined', label: 'Chưa điểm danh' },
  { value: 'present', label: 'Có mặt' },
  { value: 'late', label: 'Đi trễ' },
  { value: 'absent', label: 'Vắng' },
  { value: 'left', label: 'Rời sớm' },
];

const AttendanceRosterPage: React.FC = () => {
  const { classId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const permissions = usePermissions();

  const canManageAttendance =
    permissions.canManageAttendance ||
    permissions.canManageClasses ||
    permissions.canManageCourses ||
    permissions.canManageAttendanceTeacher ||
    permissions.canManageClassesTeacher;

  const [search, setSearch] = useState('');
  const [feedbackDraft, setFeedbackDraft] = useState<Record<number, string>>({});
  const [attendanceModalOpen, setAttendanceModalOpen] = useState(false);
  const [attendanceForm] = Form.useForm();

  const {
    data,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['attendance-roster', classId],
    queryFn: () => classesApi.getRoster(Number(classId)),
    enabled: !!classId && canManageAttendance,
  });

  const attendanceWindowMutation = useMutation({
    mutationFn: (payload: { attendance_start_time?: string; attendance_end_time?: string }) =>
      classesApi.update(Number(classId), payload),
    onSuccess: () => {
      message.success('Đã cập nhật giờ điểm danh');
      setAttendanceModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['attendance-roster', classId] });
    },
    onError: () => {
      message.error('Không thể cập nhật giờ điểm danh');
    },
  });

  const rosterData: any = data ?? {};

  const rosterMembers = useMemo(() => {
    const members = rosterData?.data?.members || rosterData?.members || [];
    if (!search) return members;
    return members.filter((member: any) =>
      member.user?.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      member.user?.email?.toLowerCase().includes(search.toLowerCase()),
    );
  }, [data, search]);

  useEffect(() => {
    const members = rosterData?.data?.members || rosterData?.members;
    if (members) {
      const nextDraft: Record<number, string> = {};
      members.forEach((member: any) => {
        nextDraft[member.user_id] = member.attendance?.feedback || '';
      });
      setFeedbackDraft(nextDraft);
    }
  }, [rosterData]);

  const attendanceMutation = useMutation({
    mutationFn: ({
      userId,
      payload,
    }: {
      userId: number;
      payload: { attendance_status?: string; feedback?: string };
    }) => classesApi.setAttendance(Number(classId), userId, payload),
    onSuccess: () => {
      message.success('Đã cập nhật điểm danh');
      queryClient.invalidateQueries({ queryKey: ['attendance-roster', classId] });
    },
    onError: () => {
      message.error('Không thể cập nhật điểm danh');
    },
  });

  const handleStatusChange = (member: any, status: string) => {
    attendanceMutation.mutate({
      userId: member.user_id,
      payload: {
        attendance_status: status,
        feedback: feedbackDraft[member.user_id] || undefined,
      },
    });
  };

  const handleFeedbackBlur = (member: any) => {
    const currentValue = feedbackDraft[member.user_id] || '';
    const previousValue = member.attendance?.feedback || '';
    if (currentValue === previousValue) return;
    attendanceMutation.mutate({
      userId: member.user_id,
      payload: {
        attendance_status: member.attendance?.attendance_status,
        feedback: currentValue,
      },
    });
  };

  if (!canManageAttendance) {
    return (
      <Result
        status="403"
        title="Không có quyền truy cập"
        subTitle="Bạn cần quyền điểm danh hoặc chấm điểm để sử dụng chức năng này."
        extra={
          <Button type="primary" onClick={() => navigate('/attendance')}>
            Quay lại danh sách
          </Button>
        }
      />
    );
  }

  if (error) {
    return (
      <Result
        status="500"
        title="Không tải được dữ liệu"
        subTitle="Vui lòng thử lại sau."
        extra={
          <Button type="primary" onClick={() => navigate('/attendance')}>
            Quay lại danh sách
          </Button>
        }
      />
    );
  }

  const classInfo = rosterData?.data?.class || rosterData?.class;

  const openAttendanceModal = () => {
    if (!classInfo) return;
    attendanceForm.setFieldsValue({
      attendance_start_time: classInfo.attendance_start_time
        ? dayjs(classInfo.attendance_start_time)
        : classInfo.start_time
        ? dayjs(classInfo.start_time)
        : undefined,
      attendance_end_time: classInfo.attendance_end_time
        ? dayjs(classInfo.attendance_end_time)
        : classInfo.end_time
        ? dayjs(classInfo.end_time)
        : classInfo.start_time
        ? dayjs(classInfo.start_time)
        : undefined,
    });
    setAttendanceModalOpen(true);
  };

  const handleAttendanceTimeSave = async () => {
    try {
      const values = await attendanceForm.validateFields();
      if (
        values.attendance_start_time &&
        values.attendance_end_time &&
        values.attendance_end_time.isBefore(values.attendance_start_time)
      ) {
        message.error('Giờ đóng điểm danh phải sau giờ mở.');
        return;
      }
      attendanceWindowMutation.mutate({
        attendance_start_time: values.attendance_start_time?.toISOString(),
        attendance_end_time: values.attendance_end_time?.toISOString(),
      });
    } catch (err) {
      // validation error handled by antd
    }
  };

  const columns = [
    {
      title: 'Học viên',
      dataIndex: ['user', 'full_name'],
      key: 'user',
      render: (_: any, record: any) => (
        <div>
          <Text strong>{record.user?.full_name || '—'}</Text>
          <div className="text-xs text-gray-500">{record.user?.email}</div>
        </div>
      ),
    },
    {
      title: 'Điểm danh',
      dataIndex: ['attendance', 'attendance_status'],
      key: 'attendance_status',
      render: (_: any, record: any) => (
        <Select
          size="small"
          style={{ width: 160 }}
          value={record.attendance?.attendance_status || 'joined'}
          options={ATTENDANCE_OPTIONS}
          onChange={(value) => handleStatusChange(record, value)}
          loading={attendanceMutation.isPending}
        />
      ),
    },
    {
      title: 'Ghi chú',
      dataIndex: ['attendance', 'feedback'],
      key: 'feedback',
      render: (_: any, record: any) => (
        <Input.TextArea
          value={feedbackDraft[record.user_id] ?? ''}
          autoSize={{ minRows: 1, maxRows: 3 }}
          onChange={(e) =>
            setFeedbackDraft((prev) => ({
              ...prev,
              [record.user_id]: e.target.value,
            }))
          }
          onBlur={() => handleFeedbackBlur(record)}
          placeholder="Nhập ghi chú"
        />
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <Button
        icon={<ArrowLeftOutlined />}
        onClick={() => {
          const groupId = classInfo?.class_group?.class_group_id;
          if (groupId) {
            navigate(`/attendance/class-group/${groupId}`);
          } else {
            navigate('/attendance');
          }
        }}
      >
        Quay lại danh sách
      </Button>

      <Card loading={isLoading || !classInfo}>
        <Space direction="vertical" size={4} style={{ width: '100%' }}>
          <Title level={3} style={{ marginBottom: 0 }}>
            {classInfo?.title || 'Buổi học'}
          </Title>
          <Text type="secondary">
            Lớp: {classInfo?.class_group?.name} •{' '}
            {classInfo?.class_type === 'offline' ? 'Offline' : 'Online'}
          </Text>
          <Text>
            Thời gian:{' '}
            {formatVietnamTimestamp(classInfo?.start_time)} -{' '}
            {formatVietnamTimestamp(classInfo?.end_time)}
          </Text>
          <Space size="small">
            <Tag color="geekblue">{classInfo?.class_group?.course?.title}</Tag>
            <Tag color="purple">{classInfo?.class_group?.teacher?.full_name || 'Chưa gán giáo viên'}</Tag>
          </Space>
          <Text type="secondary">
            Giờ điểm danh:{' '}
            {classInfo?.attendance_start_time && classInfo?.attendance_end_time ? (
              <>
                {formatVietnamTimestamp(classInfo.attendance_start_time)}{' '}
                →{' '}
                {formatVietnamTimestamp(classInfo.attendance_end_time)}
              </>
            ) : (
              <span className="text-gray-500">Chưa có</span>
            )}
          </Text>
          <Button onClick={openAttendanceModal} style={{ alignSelf: 'flex-start' }}>
            Cài đặt giờ điểm danh
          </Button>
        </Space>
      </Card>

      <Card>
          <Space style={{ marginBottom: 16 }} direction="horizontal" wrap>
            <Input.Search
              placeholder="Tìm theo tên hoặc email học viên"
              allowClear
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: 320 }}
            />
          </Space>
        <Table
          rowKey="user_id"
          columns={columns}
          loading={isLoading}
          dataSource={rosterMembers}
          pagination={false}
        />
      </Card>

      <Modal
        title="Cài đặt giờ điểm danh"
        open={attendanceModalOpen}
        onCancel={() => setAttendanceModalOpen(false)}
        onOk={handleAttendanceTimeSave}
        confirmLoading={attendanceWindowMutation.isPending}
        destroyOnClose
      >
        <Form layout="vertical" form={attendanceForm}>
          <Form.Item
            label="Mở điểm danh từ"
            name="attendance_start_time"
            rules={[{ required: true, message: 'Vui lòng chọn thời gian mở điểm danh' }]}
          >
            <DatePicker showTime style={{ width: '100%' }} format="HH:mm DD/MM/YYYY" />
          </Form.Item>
          <Form.Item
            label="Đóng điểm danh lúc"
            name="attendance_end_time"
            rules={[{ required: true, message: 'Vui lòng chọn thời gian đóng điểm danh' }]}
          >
            <DatePicker showTime style={{ width: '100%' }} format="HH:mm DD/MM/YYYY" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default AttendanceRosterPage;

