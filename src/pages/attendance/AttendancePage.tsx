import React, { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Col,
  Empty,
  Input,
  Result,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarOutlined, ReloadOutlined } from '@ant-design/icons';
import { classGroupsApi, coursesApi } from '../../services/api';
import { useAuth, usePermissions } from '../../stores/authStore';
import { formatVietnamDateOnly, formatVietnamTimestamp, formatVietnamTimeOnly } from '../../utils/timestamp.util';

const { Title, Text } = Typography;
const CLASS_TYPE_LABEL: Record<string, string> = {
  online: 'Online',
  offline: 'Offline',
};

const CLASS_STATUS_COLOR: Record<string, string> = {
  planning: 'default',
  open: 'processing',
  ongoing: 'success',
  finished: 'purple',
  cancelled: 'error',
};

const pickArray = (payload: any): any[] => {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
};

const getTotal = (payload: any) => payload?.data?.total ?? payload?.total ?? 0;

const AttendancePage: React.FC = () => {
  const { user } = useAuth();
  const permissions = usePermissions();
  const navigate = useNavigate();

  const canManageAttendance =
    permissions.canManageAttendance || permissions.canManageClasses || permissions.canManageCourses;
  const canTeachAttendance = permissions.canManageAttendanceTeacher || permissions.canManageClassesTeacher;
  const hasAccess = canManageAttendance || canTeachAttendance;
  const isTeacherOnly = !canManageAttendance && canTeachAttendance;

  const [groupSearch, setGroupSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState<number>();
  const [page, setPage] = useState(1);

  const {
    data: coursesData,
    isLoading: loadingCourses,
    refetch: refetchCourses,
  } = useQuery({
    queryKey: ['attendance-courses'],
    queryFn: () => coursesApi.getAll({ page: 1, limit: 200 }),
    enabled: hasAccess,
  });

  const {
    data: classGroupsData,
    isLoading: loadingGroups,
    refetch: refetchGroups,
  } = useQuery({
    queryKey: [
      'attendance-class-groups',
      page,
      groupSearch,
      courseFilter,
      isTeacherOnly,
      user?.user_id,
    ],
    queryFn: () =>
      classGroupsApi.getAll({
        page,
        limit: 10,
        search: groupSearch || undefined,
        courseId: courseFilter,
        teacherId: isTeacherOnly ? user?.user_id : undefined,
        status: undefined,
      }),
    enabled: hasAccess && (!isTeacherOnly || !!user),
  });

  const classGroups = useMemo(() => pickArray(classGroupsData), [classGroupsData]);
  const totalGroups = useMemo(() => getTotal(classGroupsData), [classGroupsData]);
  const courseOptions = useMemo(
    () =>
      pickArray(coursesData)
        .filter((course: any) => course.status === 'active')
        .map((course: any) => ({
          value: course.course_id,
          label: course.title,
        })),
    [coursesData],
  );

  const handleRefresh = () => {
    refetchGroups();
    refetchCourses();
  };

  if (!hasAccess) {
    return (
      <Result
        status="403"
        title="Không có quyền truy cập"
        subTitle="Bạn cần quyền điểm danh hoặc chấm điểm để sử dụng chức năng này."
      />
    );
  }

  const classColumns = [
    {
      title: 'Tên lớp',
      dataIndex: 'name',
      key: 'name',
      render: (_: any, record: any) => (
        <div>
          <Text strong>{record.name}</Text>
          <div className="text-xs text-gray-500">Mã: {record.class_group_id}</div>
        </div>
      ),
    },
    {
      title: 'Khóa học',
      dataIndex: ['course', 'title'],
      key: 'course',
    },
    {
      title: 'Giáo viên',
      dataIndex: ['teacher', 'full_name'],
      key: 'teacher',
      render: (value: string) => value || '—',
    },
    {
      title: 'Thời gian',
      key: 'time',
      render: (_: any, record: any) => (
        <div>
          <div>Bắt đầu: {formatVietnamDateOnly(record.start_date)}</div>
          <div>Kết thúc: {formatVietnamDateOnly(record.end_date)}</div>
        </div>
      ),
    },
    {
      title: 'Sĩ số',
      key: 'members',
      render: (_: any, record: any) => record._count?.members ?? 0,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Tag color={CLASS_STATUS_COLOR[status] || 'default'} style={{ textTransform: 'capitalize' }}>
          {status}
        </Tag>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      render: (_: any, record: any) => (
        <Button
          icon={<CalendarOutlined />}
          onClick={() => navigate(`/attendance/class-group/${record.class_group_id}`)}
        >
          Xem lịch học
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <Title level={2}>Điểm danh &amp; chấm điểm</Title>
          <Text type="secondary">
            Quản lý lịch học, điểm danh học viên và chấm điểm cho các buổi thi offline.
          </Text>
        </div>
        <Button icon={<ReloadOutlined />} onClick={handleRefresh}>
          Làm mới
        </Button>
      </div>

      <Card>
        <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 16 }}>
          <Col xs={24} md={12}>
            <Input.Search
              placeholder="Tìm theo tên lớp..."
              allowClear
              value={groupSearch}
              onChange={(e) => {
                setGroupSearch(e.target.value);
                setPage(1);
              }}
            />
          </Col>
          <Col xs={24} md={8}>
            <Select
              showSearch
              allowClear
              placeholder="Lọc theo khóa học"
              style={{ width: '100%' }}
              loading={loadingCourses}
              options={courseOptions}
              value={courseFilter}
              onChange={(value) => {
                setCourseFilter(value);
                setPage(1);
              }}
            />
          </Col>
        </Row>

        <Table
          rowKey="class_group_id"
          columns={classColumns}
          loading={loadingGroups}
          dataSource={classGroups}
          pagination={{
            current: page,
            pageSize: 10,
            total: totalGroups,
            onChange: (nextPage) => setPage(nextPage),
            showSizeChanger: false,
          }}
          locale={{
            emptyText: loadingGroups ? 'Đang tải...' : <Empty description="Chưa có lớp học nào" />,
          }}
        />
      </Card>
    </div>
  );
};

export default AttendancePage;

