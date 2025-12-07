import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Typography, Table, Input, Button, Select, Space, Tag } from 'antd';
import { SearchOutlined, EyeOutlined } from '@ant-design/icons';
import { progressApi, coursesApi, classGroupsApi } from '../../services/api';
import { useAuth, usePermissions } from '../../stores/authStore';

const { Title } = Typography;

type StudentRow = {
  user: { user_id: number; full_name: string; email: string };
  course: { course_id: number; title: string; level?: string };
  progressSummary: { completedLessons: number; totalLessons: number };
  registered_at?: string;
};

const PAGE_SIZE = 10;

const ProgressPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAdmin, user } = useAuth();
  const permissions = usePermissions();

  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<StudentRow[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [courseId, setCourseId] = useState<number | undefined>(undefined);
  const [classGroupId, setClassGroupId] = useState<number | undefined>(undefined);
  const [courses, setCourses] = useState<any[]>([]);
  const [classGroups, setClassGroups] = useState<any[]>([]);

  // Debug logging
  React.useEffect(() => {
    console.log('📊 [ProgressPage] Permission check:');
    console.log('  - User:', user);
    console.log('  - User permissions:', user?.permissions);
    console.log('  - isAdmin:', isAdmin);
    console.log('  - canViewProgress:', permissions.canViewProgress);
    console.log('  - canViewProgressTeacher:', permissions.canViewProgressTeacher);
    console.log('  - canViewProgressSalesStaff:', permissions.canViewProgressSalesStaff);
    console.log('  - Has progress.view.teacher:', user?.permissions?.includes('progress.view.teacher'));
  }, [user, isAdmin, permissions]);

  const canAccess = useMemo(
    () =>
      isAdmin ||
      permissions.canViewProgress ||
      permissions.canViewProgressSalesStaff ||
      permissions.canViewProgressTeacher,
    [isAdmin, permissions]
  );

  const isTeacherScope = useMemo(
    () => permissions.canViewProgressTeacher && !permissions.canViewProgress && !isAdmin,
    [permissions, isAdmin]
  );

  const totalPages = useMemo(() => Math.ceil(total / PAGE_SIZE), [total]);

  const fetchCourses = async () => {
    try {
      if (isTeacherScope) {
        // For teacher: get courses from class_groups that teacher is teaching
        const res: any = await classGroupsApi.getAll({
          page: 1,
          limit: 1000,
          status: 'ongoing,open',
          teacherId: user?.user_id,
        });
        // Extract unique courses from class_groups
        const coursesMap = new Map();
        (res?.data || []).forEach((cg: any) => {
          if (cg.course && !coursesMap.has(cg.course.course_id)) {
            coursesMap.set(cg.course.course_id, {
              course_id: cg.course.course_id,
              title: cg.course.title,
            });
          }
        });
        setCourses(Array.from(coursesMap.values()));
      } else {
        // For admin/manager/sales: get all courses
        const res: any = await coursesApi.getAll({ page: 1, limit: 1000 });
        setCourses(res?.data || []);
      }
    } catch (e) {
      setCourses([]);
    }
  };

  const fetchClassGroups = async () => {
    try {
      const params: any = {
        page: 1,
        limit: 1000,
        status: 'ongoing,open',
      };
      
      if (isTeacherScope) {
        // For teacher: get only class_groups that teacher is teaching
        params.teacherId = user?.user_id;
      }
      
      // If courseId is selected, filter by course
      if (courseId) {
        params.courseId = courseId;
      }
      
      console.log('📚 [ProgressPage] Fetching class_groups with params:', params);
      const res: any = await classGroupsApi.getAll(params);
      console.log('📚 [ProgressPage] Class groups received:', res?.data?.length || 0, res?.data);
      setClassGroups(res?.data || []);
    } catch (e) {
      console.error('❌ [ProgressPage] Error fetching class_groups:', e);
      setClassGroups([]);
    }
  };

  const fetchData = async () => {
    if (!canAccess) return;
    setLoading(true);
    try {
      const res: any = await progressApi.listStudents({ 
        page, 
        limit: PAGE_SIZE, 
        search: searchInput || undefined, 
        courseId,
        classGroupId,
      });
      setData(res?.data || []);
      setTotal(res?.total || 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (canAccess) {
      fetchCourses();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canAccess, isTeacherScope]);

  useEffect(() => {
    if (canAccess) {
      fetchClassGroups();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canAccess, isTeacherScope, courseId]);

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, courseId, classGroupId]);

  const onSearch = () => {
    setPage(1);
    fetchData();
  };

  const handleCourseChange = (value: number | undefined) => {
    setCourseId(value);
    setClassGroupId(undefined); // Reset class group when course changes
    setPage(1);
  };

  const handleClassGroupChange = (value: number | undefined) => {
    setClassGroupId(value);
    setPage(1);
  };

  const viewProgress = (row: StudentRow) => {
    navigate(`/progress/${row.user.user_id}/courses/${row.course.course_id}`);
  };

  if (!canAccess) {
    return (
      <Card>
        <Title level={4}>Không có quyền truy cập!</Title>
      </Card>
    );
  }

  return (
    <Card>
      <Space style={{ width: '100%', marginBottom: 16 }} align="start" wrap>
        <Input
          placeholder="Tìm theo tên hoặc email"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          onPressEnter={onSearch}
          allowClear
          style={{ width: 260 }}
        />
        <Button type="primary" icon={<SearchOutlined />} onClick={onSearch}>
          Tìm kiếm
        </Button>
        <Select
          allowClear
          placeholder="Lọc theo khóa học"
          value={courseId}
          onChange={handleCourseChange}
          style={{ minWidth: 280 }}
          options={(courses || []).map((c: any) => ({ value: c.course_id, label: `${c.title}` }))}
        />
        <Select
          allowClear
          placeholder="Lọc theo lớp học"
          value={classGroupId}
          onChange={handleClassGroupChange}
          style={{ minWidth: 280 }}
          options={(classGroups || []).map((cg: any) => ({
            value: cg.class_group_id,
            label: `${cg.name}${cg.course ? ` (${cg.course.title})` : ''}`,
          }))}
        />
      </Space>

      <Table
        rowKey={(r) => `${r.user.user_id}-${r.course.course_id}`}
        loading={loading}
        dataSource={data}
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total,
          showTotal: () => `Trang ${page}/${totalPages || 1}`,
          onChange: (p) => setPage(p),
        }}
        scroll={{ x: 'max-content' }}
        columns={[
          {
            title: 'Học viên',
            dataIndex: ['user', 'full_name'],
            key: 'full_name',
            render: (_: any, row: StudentRow) => (
              <div>
                <div style={{ fontWeight: 600 }}>{row.user.full_name}</div>
                <div style={{ color: '#888' }}>{row.user.email}</div>
              </div>
            ),
          },
          {
            title: 'Khóa học',
            dataIndex: ['course', 'title'],
            key: 'course_title',
          },
          {
            title: 'Tiến độ',
            key: 'progress',
            render: (_: any, row: StudentRow) => {
              const { completedLessons, totalLessons } = row.progressSummary || { completedLessons: 0, totalLessons: 0 };
              return (
                <Tag color="blue">{completedLessons}/{totalLessons}</Tag>
              );
            },
          },
          {
            title: 'Thao tác',
            key: 'actions',
            render: (_: any, row: StudentRow) => (
              <Button icon={<EyeOutlined />} onClick={() => viewProgress(row)}>
                Xem tiến độ
              </Button>
            ),
          },
        ]}
      />
    </Card>
  );
};

export default ProgressPage;
