import React, { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Result,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { ArrowLeftOutlined, EditOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { classesApi } from '../../services/api';
import { usePermissions } from '../../stores/authStore';
import { formatVietnamTimestamp } from '../../utils/timestamp.util';

const { Title, Text } = Typography;

const AttendanceGradingPage: React.FC = () => {
  const { classId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const permissions = usePermissions();
  const [gradingMember, setGradingMember] = useState<any | null>(null);
  const [form] = Form.useForm();

  const canGrade =
    permissions.canManageAttendance ||
    permissions.canManageClasses ||
    permissions.canManageAttendanceTeacher ||
    permissions.canManageClassesTeacher;

  const { data, isLoading, error } = useQuery({
    queryKey: ['attendance-roster', classId],
    queryFn: () => classesApi.getRoster(Number(classId)),
    enabled: !!classId && canGrade,
  });

  const rosterData: any = data ?? {};
  const classInfo = rosterData?.data?.class || rosterData?.class;
  const rosterMembers = useMemo(
    () => rosterData?.data?.members || rosterData?.members || [],
    [rosterData],
  );

  const gradeMutation = useMutation({
    mutationFn: (payload: any) => classesApi.gradeStudent(Number(classId), payload),
    onSuccess: () => {
      message.success('Đã lưu điểm');
      queryClient.invalidateQueries({ queryKey: ['attendance-roster', classId] });
      setGradingMember(null);
    },
    onError: () => {
      message.error('Không thể lưu điểm, vui lòng thử lại');
    },
  });

  const openGradingModal = (member: any) => {
    setGradingMember(member);
    form.setFieldsValue({
      user_id: member.user_id,
      listening_score: member.examScore?.listening_score ?? 0,
      speaking_score: member.examScore?.speaking_score ?? 0,
      reading_score: member.examScore?.reading_score ?? 0,
      writing_score: member.examScore?.writing_score ?? 0,
      feedback: member.examScore?.feedback,
    });
  };

  const submitGrading = async () => {
    try {
      const values = await form.validateFields();
      gradeMutation.mutate({
        user_id: gradingMember.user_id,
        listening_score: values.listening_score,
        speaking_score: values.speaking_score,
        reading_score: values.reading_score,
        writing_score: values.writing_score,
        feedback: values.feedback,
      });
    } catch (err) {
      // handled by form
    }
  };

  if (!canGrade) {
    return (
      <Result
        status="403"
        title="Không có quyền truy cập"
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
        extra={
          <Button type="primary" onClick={() => navigate('/attendance')}>
            Quay lại danh sách
          </Button>
        }
      />
    );
  }

  if (classInfo && classInfo.class_type !== 'offline') {
    return (
      <Result
        status="info"
        title="Buổi học này không phải là buổi thi offline"
        subTitle="Chức năng chấm điểm chỉ áp dụng cho các buổi thi offline."
        extra={
          <Button type="primary" onClick={() => navigate('/attendance')}>
            Quay lại danh sách
          </Button>
        }
      />
    );
  }

  const columns = [
    {
      title: 'Học viên',
      dataIndex: ['user', 'full_name'],
      key: 'user',
      render: (_: any, record: any) => (
        <div>
          <Text strong>{record.user?.full_name}</Text>
          <div className="text-xs text-gray-500">{record.user?.email}</div>
        </div>
      ),
    },
    {
      title: 'Listening',
      dataIndex: ['examScore', 'listening_score'],
      key: 'listening',
      render: (value: number) => value ?? '—',
    },
    {
      title: 'Speaking',
      dataIndex: ['examScore', 'speaking_score'],
      key: 'speaking',
      render: (value: number) => value ?? '—',
    },
    {
      title: 'Reading',
      dataIndex: ['examScore', 'reading_score'],
      key: 'reading',
      render: (value: number) => value ?? '—',
    },
    {
      title: 'Writing',
      dataIndex: ['examScore', 'writing_score'],
      key: 'writing',
      render: (value: number) => value ?? '—',
    },
    {
      title: 'Tổng điểm',
      dataIndex: ['examScore', 'total_score'],
      key: 'total',
      render: (value: number) => (value !== undefined ? value : '—'),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      render: (_: any, record: any) => (
        <Button icon={<EditOutlined />} onClick={() => openGradingModal(record)}>
          Chấm điểm
        </Button>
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
        <Space direction="vertical" size={4}>
          <Title level={3} style={{ marginBottom: 0 }}>
            {classInfo?.title || 'Buổi học'}
          </Title>
          <Text type="secondary">
            Lớp: {classInfo?.class_group?.name} • Thời gian:{' '}
            {formatVietnamTimestamp(classInfo?.start_time)} -{' '}
            {formatVietnamTimestamp(classInfo?.end_time)}
          </Text>
          <Space>
            <Tag color="purple">{classInfo?.class_group?.course?.title}</Tag>
            <Tag color="geekblue">{classInfo?.class_group?.teacher?.full_name || 'Chưa gán giáo viên'}</Tag>
          </Space>
        </Space>
      </Card>

      <Card>
        <Table
          rowKey="user_id"
          columns={columns}
          loading={isLoading}
          dataSource={rosterMembers}
          pagination={false}
        />
      </Card>

      <Modal
        title={`Chấm điểm - ${gradingMember?.user?.full_name || ''}`}
        open={!!gradingMember}
        onCancel={() => setGradingMember(null)}
        onOk={submitGrading}
        okText="Lưu điểm"
        confirmLoading={gradeMutation.isPending}
        destroyOnClose
      >
        <Form layout="vertical" form={form}>
          <Form.Item
            label="Listening"
            name="listening_score"
            rules={[{ required: true, message: 'Nhập điểm Listening' }]}
          >
            <InputNumber min={0} max={100} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            label="Speaking"
            name="speaking_score"
            rules={[{ required: true, message: 'Nhập điểm Speaking' }]}
          >
            <InputNumber min={0} max={100} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            label="Reading"
            name="reading_score"
            rules={[{ required: true, message: 'Nhập điểm Reading' }]}
          >
            <InputNumber min={0} max={100} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            label="Writing"
            name="writing_score"
            rules={[{ required: true, message: 'Nhập điểm Writing' }]}
          >
            <InputNumber min={0} max={100} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="Nhận xét" name="feedback">
            <Input.TextArea rows={3} placeholder="Nhập nhận xét (nếu có)" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default AttendanceGradingPage;

