import React, { useState } from 'react';
import { Card, Table, Input, Button, Select, Space, Tag, Typography, message, Popconfirm, Progress, Tooltip, Image } from 'antd';
import { SearchOutlined, TrophyOutlined, EyeOutlined, ReloadOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { certificatesApi, coursesApi, classGroupsApi } from '../../services/api';
import { useAuth, usePermissions } from '../../stores/authStore';
import { formatVietnamDateOnly } from '../../utils/timestamp.util';

const { Title } = Typography;
const { Option } = Select;

type CertificateManagementItem = {
  user_id: number;
  class_group_id: number;
  course_id: number;
  student_name: string;
  student_email: string;
  course_title: string;
  class_group_name: string;
  total_sessions: number;
  attended_sessions: number;
  absent_sessions: number;
  avg_score: number | null;
  score_result: 'Đạt' | 'Không đạt' | null;
  progress_percent: number;
  certificate: {
    cert_id: number;
    cert_url?: string | null;
    issue_date?: string | null;
  } | null;
  attendance_ok: boolean;
  score_ok: boolean;
  progress_ok: boolean;
  status: 'issued' | 'eligible' | 'not_eligible';
};

const PAGE_SIZE = 10;

const CertificatesPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const permissions = usePermissions();
  const canManage = isAdmin || permissions.canManageCertificates;
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState<number | undefined>(undefined);
  const [selectedClassGroupId, setSelectedClassGroupId] = useState<number | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState<'all' | 'issued' | 'eligible' | 'not_eligible'>('all');

  if (!canManage) {
    return (
      <Card>
        <Title level={4}>Không có quyền truy cập!</Title>
      </Card>
    );
  }

  const { data, isLoading } = useQuery({
    queryKey: ['certificates-management', page, search, selectedCourseId, selectedClassGroupId, statusFilter],
    queryFn: () =>
      certificatesApi.getManagementList({
        page,
        limit: PAGE_SIZE,
        search: search || undefined,
        courseId: selectedCourseId,
        classGroupId: selectedClassGroupId,
        status: statusFilter,
      }),
    enabled: canManage,
  });

  const { data: coursesData } = useQuery({
    queryKey: ['courses', 'for-certificates-filter'],
    queryFn: () => coursesApi.getAll({ page: 1, limit: 1000 }),
  });

  const { data: classGroupsData } = useQuery({
    queryKey: ['class-groups', 'for-certificates-filter', selectedCourseId],
    queryFn: () =>
      classGroupsApi.getAll({
        page: 1,
        limit: 1000,
        courseId: selectedCourseId,
      }),
    enabled: !!selectedCourseId,
  });

  const generateMutation = useMutation({
    mutationFn: ({ userId, courseId }: { userId: number; courseId: number }) =>
      certificatesApi.generate(userId, courseId),
    onSuccess: () => {
      message.success('Cấp chứng chỉ thành công');
      queryClient.invalidateQueries({ queryKey: ['certificates-management'] });
    },
    onError: (error: any) => {
      message.error(error?.response?.data?.message || 'Cấp chứng chỉ thất bại');
    },
  });

  const managementData = (data as any)?.data || [];
  const total = (data as any)?.total || 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const onSearch = () => {
    setSearch(searchInput.trim());
    setPage(1);
  };

  const handleGenerateCertificate = (userId: number, courseId: number) => {
    generateMutation.mutate({ userId, courseId });
  };

  const columns = [
    {
      title: 'Học viên',
      key: 'student',
      width: 250,
      render: (_: any, record: CertificateManagementItem) => (
        <div>
          <div style={{ fontWeight: 600 }}>{record.student_name}</div>
          <div style={{ color: '#888', fontSize: '12px' }}>{record.student_email}</div>
        </div>
      ),
    },
    {
      title: 'Khóa học',
      key: 'course',
      width: 250,
      render: (_: any, record: CertificateManagementItem) => (
        <div>
          <div style={{ fontWeight: 600 }}>{record.course_title}</div>
        </div>
      ),
    },
    {
      title: 'Lớp học',
      key: 'class_group',
      width: 260,
      render: (_: any, record: CertificateManagementItem) => (
        <div>{record.class_group_name}</div>
      ),
    },
    {
      title: 'Điểm danh',
      key: 'attendance',
      width: 140,
      render: (_: any, record: CertificateManagementItem) => {
        const { attended_sessions, total_sessions, absent_sessions } = record;
        const text = `${attended_sessions}/${total_sessions}`;
        return (
          <Tooltip title={`Có mặt: ${attended_sessions} buổi, Vắng: ${absent_sessions} buổi`}>
            <span>{text}</span>
          </Tooltip>
        );
      },
    },
    {
      title: 'Điểm TB',
      key: 'avg_score',
      width: 150,
      render: (_: any, record: CertificateManagementItem) => {
        if (record.avg_score == null) return <span>-</span>;
        const label = `${record.avg_score.toFixed(2)} - ${record.score_result || ''}`;
        return <span>{label}</span>;
      },
    },
    {
      title: 'Tiến độ học',
      key: 'progress',
      width: 160,
      render: (_: any, record: CertificateManagementItem) => {
        const percent = Math.round(record.progress_percent || 0);
        return (
          <div style={{ minWidth: 140 }}>
            <div style={{ marginBottom: 4 }}>{percent}%</div>
            <Progress percent={percent} size="small" showInfo={false} />
          </div>
        );
      },
    },
    {
      title: 'Ảnh chứng chỉ',
      key: 'cert_url',
      width: 150,
      render: (_: any, record: CertificateManagementItem) => {
        if (!record.certificate?.cert_url) {
          return <span style={{ color: '#999' }}>Chưa cấp</span>;
        }
        return (
          <Image
            src={record.certificate.cert_url}
            width={60}
            height={80}
            style={{ objectFit: 'cover' }}
            alt="Certificate"
            preview={{ mask: <EyeOutlined /> }}
          />
        );
      },
    },
    {
      title: 'Ngày cấp',
      key: 'issue_date',
      width: 180,
      render: (_: any, record: CertificateManagementItem) =>
        record.certificate?.issue_date
          ? formatVietnamDateOnly(record.certificate.issue_date)
          : <span style={{ color: '#999' }}>Chưa cấp</span>,
    },
    {
      title: 'Trạng thái cấp',
      key: 'certificate_status',
      width: 180,
      render: (_: any, record: CertificateManagementItem) => {
        let color: 'green' | 'gold' | 'red' | 'default' = 'default';
        let text = '';

        if (record.certificate) {
          color = 'green';
          text = 'Đã cấp';
        } else if (record.status === 'eligible') {
          color = 'gold';
          text = 'Đủ điều kiện - Chưa cấp';
        } else {
          color = 'red';
          text = 'Không đủ điều kiện';
        }

        return <Tag color={color}>{text}</Tag>;
      },
    },
    {
      title: 'Hành động',
      key: 'actions',
      width: 150,
      render: (_: any, record: CertificateManagementItem) => (
        <Space>
          {!record.certificate && record.status === 'eligible' ? (
            <Popconfirm
              title="Xác nhận cấp chứng chỉ?"
              description={`Bạn có chắc muốn cấp chứng chỉ cho ${record.student_name} - ${record.course_title}?`}
              onConfirm={() =>
                handleGenerateCertificate(record.user_id, record.course_id)
              }
              okText="Xác nhận"
              cancelText="Hủy"
            >
              <Button
                type="primary"
                icon={<TrophyOutlined />}
                loading={generateMutation.isPending}
                size="small"
              >
                Cấp chứng chỉ
              </Button>
            </Popconfirm>
          ) : (
            <Button disabled size="small">
              {record.certificate ? 'Đã cấp' : 'Không đủ điều kiện'}
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <Title level={2}>Quản lý chứng chỉ</Title>
        <p className="text-gray-600">Quản lý và cấp chứng chỉ cho học viên đã hoàn thành khóa học</p>
      </div>

      <Card>
        <Space style={{ width: '100%', marginBottom: 16 }} align="start">
          <Input
            placeholder="Tìm theo tên hoặc email học viên"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              if (!e.target.value) {
                setSearch('');
                setPage(1);
              }
            }}
            onPressEnter={onSearch}
            allowClear
            style={{ width: 300 }}
          />
          <Button type="primary" icon={<SearchOutlined />} onClick={onSearch}>
            Tìm kiếm
          </Button>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              setSearchInput('');
              setSearch('');
              setSelectedCourseId(undefined);
              setSelectedClassGroupId(undefined);
              setStatusFilter('all');
              setPage(1);
            }}
          >
            Làm mới
          </Button>
          <Select
            allowClear
            placeholder="Lọc theo khóa học"
            style={{ minWidth: 280 }}
            value={selectedCourseId}
            onChange={(v) => {
              setSelectedCourseId(v);
              setSelectedClassGroupId(undefined);
              setPage(1);
            }}
            showSearch
            filterOption={(input, option) => {
              const label = option?.children;
              const text = typeof label === 'string' ? label : String(label ?? '');
              return text.toLowerCase().includes(input.toLowerCase());
            }}
          >
            {((coursesData as any)?.data || []).map((course: any) => (
              <Option key={course.course_id} value={course.course_id}>
                {course.title}
              </Option>
            ))}
          </Select>
          <Select
            allowClear
            placeholder="Lọc theo lớp học"
            style={{ minWidth: 280 }}
            value={selectedClassGroupId}
            onChange={(v) => {
              setSelectedClassGroupId(v);
              setPage(1);
            }}
            disabled={!selectedCourseId}
            showSearch
            filterOption={(input, option) => {
              const label = option?.children;
              const text = typeof label === 'string' ? label : String(label ?? '');
              return text.toLowerCase().includes(input.toLowerCase());
            }}
          >
            {((classGroupsData as any)?.data || []).map((cg: any) => (
              <Option key={cg.class_group_id} value={cg.class_group_id}>
                {cg.name}
              </Option>
            ))}
          </Select>
          <Select
            allowClear
            placeholder="Trạng thái cấp chứng chỉ"
            style={{ minWidth: 220 }}
            value={statusFilter === 'all' ? undefined : statusFilter}
            onChange={(v) => {
              setStatusFilter((v as any) || 'all');
              setPage(1);
            }}
          >
            <Option value="issued">Đã cấp</Option>
            <Option value="eligible">Đủ điều kiện - Chưa cấp</Option>
            <Option value="not_eligible">Không đủ điều kiện</Option>
          </Select>
        </Space>

        <Table
          rowKey={(record: CertificateManagementItem) =>
            `${record.user_id}-${record.course_id}-${record.class_group_id}`
          }
          loading={isLoading}
          dataSource={managementData}
          columns={columns}
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total,
            showTotal: () => `Trang ${page}/${totalPages || 1} - Tổng: ${total} học viên`,
            onChange: (p) => setPage(p),
          }}
          scroll={{ x: 'max-content' }}
        />
      </Card>
    </div>
  );
};

export default CertificatesPage;
