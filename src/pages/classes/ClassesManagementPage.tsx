import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Card,
  Checkbox,
  Col,
  DatePicker,
  Form,
  Input,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  TimePicker,
  message,
} from 'antd';
import {
  CalendarOutlined,
  PlusOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { formatVietnamDateOnly } from '../../utils/timestamp.util';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  classGroupsApi,
  coursesApi,
  studyShiftsApi,
  usersApi,
} from '../../services/api';
import { useAuthStore, usePermissions } from '../../stores/authStore';

const CLASS_GROUP_STATUSES = [
  { value: 'planning', label: 'Đang lên kế hoạch' },
  { value: 'open', label: 'Mở ghi danh' },
  { value: 'ongoing', label: 'Đang học' },
  { value: 'finished', label: 'Đã kết thúc' },
  { value: 'cancelled', label: 'Đã hủy' },
];

// Removed MEMBER_STATUS_OPTIONS and CLASS_TYPE_OPTIONS - now handled in separate pages

const SHIFT_DAYS = [
  { label: 'Thứ 2', value: '2' },
  { label: 'Thứ 3', value: '3' },
  { label: 'Thứ 4', value: '4' },
  { label: 'Thứ 5', value: '5' },
  { label: 'Thứ 6', value: '6' },
  { label: 'Thứ 7', value: '7' },
  { label: 'Chủ nhật', value: 'cn' },
];

const SHIFT_DAY_LABEL: Record<string, string> = SHIFT_DAYS.reduce(
  (acc, item) => ({ ...acc, [item.value]: item.label }),
  {},
);

// Removed formatShiftDaysText - now handled in separate pages

const formatTimeOnly = (time?: string | null): string => {
  if (!time) return '--';
  
  // Nếu là TIME string thuần túy (HH:mm:ss), chỉ lấy HH:mm
  if (typeof time === 'string' && time.match(/^\d{2}:\d{2}(:\d{2})?$/)) {
    return time.substring(0, 5);
  }
  
  // Nếu là ISO timestamp (ví dụ: "1970-01-01T18:30:00.000Z"), extract phần time trực tiếp
  // để tránh timezone conversion (18:30 UTC không nên thành 01:30 UTC+7)
  if (typeof time === 'string') {
    // Tìm pattern "T18:30:00" hoặc "T18:30" trong ISO string
    const isoTimeMatch = time.match(/T(\d{2}):(\d{2})(?::\d{2})?(?:\.\d{3})?(?:Z)?/);
    if (isoTimeMatch) {
      // Lấy trực tiếp giờ và phút từ string, không parse qua dayjs để tránh timezone conversion
      return `${isoTimeMatch[1]}:${isoTimeMatch[2]}`;
    }
  }
  
  return '--';
};

const DATE_FORMAT = 'DD/MM/YYYY';

const pickArray = (payload: any): any[] => {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  return [];
};

const getTotal = (payload: any): number => {
  if (!payload) return 0;
  if (typeof payload.total === 'number') return payload.total;
  if (typeof payload?.data?.total === 'number') return payload.data.total;
  return payload?.meta?.total ?? 0;
};

const ClassesManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const permissions = usePermissions();
  const user = useAuthStore((state) => state.user);
  const canManageClasses = permissions.canManageClasses;
  const canManageClassesTeacher = permissions.canManageClassesTeacher;
  const isTeacherOnly = !canManageClasses && canManageClassesTeacher;

  if (!canManageClasses && !canManageClassesTeacher) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Quản lý lớp học</h1>
        <p className="text-gray-600">Bạn không có quyền truy cập chức năng này.</p>
      </div>
    );
  }

  const queryClient = useQueryClient();
  const [classGroupForm] = Form.useForm();
  const [shiftForm] = Form.useForm();

  const [activeTab, setActiveTab] = useState<'groups' | 'shifts'>('groups');
  const [groupSearchInput, setGroupSearchInput] = useState('');
  const [groupSearch, setGroupSearch] = useState('');
  const [groupCourseFilter, setGroupCourseFilter] = useState<number | undefined>();
  const [groupStatusFilter, setGroupStatusFilter] = useState<string | undefined>();
  const [groupPage, setGroupPage] = useState(1);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<any | null>(null);

  // Removed modal states - now handled in separate pages

  const [shiftSearchInput, setShiftSearchInput] = useState('');
  const [shiftSearch, setShiftSearch] = useState('');
  const [shiftStatusFilter, setShiftStatusFilter] = useState<'active' | 'inactive' | undefined>();
  const [shiftDayFilter, setShiftDayFilter] = useState<string | undefined>();
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<any | null>(null);

  useEffect(() => {
    if (isTeacherOnly) {
      setActiveTab('groups');
    }
  }, [isTeacherOnly]);

  const { data: coursesData } = useQuery({
    queryKey: ['courses', 'class-groups'],
    queryFn: () => coursesApi.getAll({ page: 1, limit: 200 }),
  });

  const { data: teachersData } = useQuery({
    queryKey: ['teachers', 'class-groups'],
    queryFn: () => usersApi.getTeachers({ page: 1, limit: 200 }),
    enabled: canManageClasses,
  });

  const { data: studyShiftOptions } = useQuery({
    queryKey: ['study-shifts', 'options'],
    queryFn: () => studyShiftsApi.getAll({ includeInactive: true }),
    enabled: canManageClasses,
  });

  const {
    data: classGroupsData,
    isLoading: loadingClassGroups,
  } = useQuery({
    queryKey: [
      'class-groups',
      groupPage,
      groupSearch,
      groupCourseFilter,
      groupStatusFilter,
      isTeacherOnly,
      user?.user_id,
    ],
    queryFn: () =>
      classGroupsApi.getAll({
        page: groupPage,
        limit: 10,
        search: groupSearch || undefined,
        courseId: groupCourseFilter,
        status: groupStatusFilter || undefined,
        teacherId: isTeacherOnly ? user?.user_id : undefined,
      }),
    enabled: !isTeacherOnly || !!user,
  });

  // Removed members and schedule queries - now handled in separate pages

  const { data: studyShiftsData, isLoading: loadingShifts } = useQuery({
    queryKey: ['study-shifts', shiftSearch, shiftStatusFilter, shiftDayFilter, activeTab],
    queryFn: () =>
      studyShiftsApi.getAll({
        includeInactive: true,
        search: shiftSearch || undefined,
        day: shiftDayFilter,
        active:
          shiftStatusFilter === undefined
            ? undefined
            : shiftStatusFilter === 'active'
            ? true
            : false,
      }),
    enabled: canManageClasses && activeTab === 'shifts',
  });

  const createGroupMutation = useMutation({
    mutationFn: classGroupsApi.create,
    onSuccess: () => {
      message.success('Tạo lớp học thành công');
      queryClient.invalidateQueries({ queryKey: ['class-groups'] });
      setGroupModalOpen(false);
      classGroupForm.resetFields();
      setEditingGroup(null);
    },
  });

  const updateGroupMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => classGroupsApi.update(id, data),
    onSuccess: () => {
      message.success('Cập nhật lớp học thành công');
      queryClient.invalidateQueries({ queryKey: ['class-groups'] });
      setGroupModalOpen(false);
      classGroupForm.resetFields();
      setEditingGroup(null);
    },
  });

  const deleteGroupMutation = useMutation({
    mutationFn: (id: number) => classGroupsApi.delete(id),
    onSuccess: () => {
      message.success('Đã xử lý lớp học');
      queryClient.invalidateQueries({ queryKey: ['class-groups'] });
    },
  });

  // Removed addMemberMutation, transferMemberMutation, createSessionMutation, updateSessionMutation - now handled in separate pages

  const createShiftMutation = useMutation({
    mutationFn: (payload: any) => studyShiftsApi.create(payload),
    onSuccess: () => {
      message.success('Thêm ca học thành công');
      queryClient.invalidateQueries({ queryKey: ['study-shifts'] });
      setShiftModalOpen(false);
      shiftForm.resetFields();
      setEditingShift(null);
    },
  });

  const updateShiftMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => studyShiftsApi.update(id, data),
    onSuccess: () => {
      message.success('Cập nhật ca học thành công');
      queryClient.invalidateQueries({ queryKey: ['study-shifts'] });
      setShiftModalOpen(false);
      shiftForm.resetFields();
      setEditingShift(null);
    },
  });

  const deleteShiftMutation = useMutation({
    mutationFn: (id: number) => studyShiftsApi.delete(id),
    onSuccess: () => {
      message.success('Đã xử lý ca học');
      queryClient.invalidateQueries({ queryKey: ['study-shifts'] });
    },
  });

  const classGroups = useMemo(() => pickArray(classGroupsData), [classGroupsData]);
  const classGroupsTotal = useMemo(() => getTotal(classGroupsData), [classGroupsData]);
  // Removed members - now handled in ClassMembersPage
  // Removed sessions - now handled in ClassSchedulePage
  const studyShifts = useMemo(() => pickArray(studyShiftsData), [studyShiftsData]);
  const courses = useMemo(() => pickArray(coursesData), [coursesData]);
  const teachers = useMemo(() => pickArray(teachersData), [teachersData]);
  const shiftOptions = useMemo(
    () =>
      pickArray(studyShiftOptions).map((shift: any) => ({
        label: `${shift.name} (${formatTimeOnly(shift.start_time)} - ${formatTimeOnly(shift.end_time)})`,
        value: shift.shift_id,
      })),
    [studyShiftOptions],
  );

  const visibleCourseOptions = useMemo(() => {
    const base = courses
      .filter((course: any) => course.status === 'active')
      .map((course: any) => ({
        label: course.title,
        value: course.course_id,
      }));
    if (!isTeacherOnly) return base;
    const teacherCourseIds = new Set(classGroups.map((group: any) => group.course_id));
    return base.filter((course) => teacherCourseIds.has(course.value));
  }, [courses, classGroups, isTeacherOnly]);

  const teacherOptions = useMemo(
    () =>
      teachers.map((teacher: any) => ({
        label: teacher.full_name,
        value: teacher.user_id,
      })),
    [teachers],
  );

  const statusTag = (status?: string) => {
    if (!status) return null;
    const colors: Record<string, string> = {
      planning: 'gold',
      open: 'green',
      ongoing: 'blue',
      finished: 'purple',
      cancelled: 'red',
      scheduled: 'blue',
      live: 'green',
      completed: 'purple',
      cancelled_class: 'red',
    };
    return <Tag color={colors[status] || 'default'}>{status}</Tag>;
  };

  const openGroupModal = (group?: any) => {
    if (group) {
      setEditingGroup(group);
      classGroupForm.setFieldsValue({
        course_id: group.course_id,
        shift_id: group.shift_id,
        name: group.name,
        teacher_id: group.teacher_id,
        start_date: group.start_date ? dayjs(group.start_date) : undefined,
        end_date: group.end_date ? dayjs(group.end_date) : undefined,
        max_students: group.max_students,
        zalo_link: group.zalo_link,
        status: group.status,
      });
    } else {
      classGroupForm.resetFields();
      setEditingGroup(null);
    }
    setGroupModalOpen(true);
  };

  const handleSubmitGroup = async () => {
    try {
      const values = await classGroupForm.validateFields();
      const payload = {
        ...values,
        max_students:
          values.max_students === undefined || values.max_students === null
            ? undefined
            : Number(values.max_students),
        // Format date as YYYY-MM-DD to avoid timezone issues
        start_date: values.start_date ? values.start_date.format('YYYY-MM-DD') : undefined,
        end_date: values.end_date ? values.end_date.format('YYYY-MM-DD') : undefined,
      };
      if (editingGroup) {
        updateGroupMutation.mutate({ id: editingGroup.class_group_id, data: payload });
      } else {
        createGroupMutation.mutate(payload);
      }
    } catch (error) {
      // handled by antd
    }
  };

  const handleDeleteGroup = (group: any) => {
    deleteGroupMutation.mutate(group.class_group_id);
  };

  const openMembersPage = (group: any) => {
    navigate(`/classes/${group.class_group_id}/members`);
  };



  // Removed handleAddMember, handleTransferMember, handleMemberStatusChange, handleRemoveMember - now handled in ClassMembersPage

  const openSchedulePage = (group: any) => {
    navigate(`/classes/${group.class_group_id}/schedule`);
  };


  // Removed openSessionModal, buildBatchSessionsFromShift, applyTimeToDate - now handled in ClassSchedulePage

  // Removed closeSessionModal and handleSubmitSession - now handled in ClassSchedulePage

  // Removed handleDeleteSession - now handled in ClassSchedulePage

  const openShiftModal = (shift?: any) => {
    if (shift) {
      setEditingShift(shift);
      shiftForm.setFieldsValue({
        name: shift.name,
        days_of_week: shift.days_of_week ? shift.days_of_week.split(',') : [],
        start_time: shift.start_time ? dayjs(shift.start_time, 'HH:mm') : undefined,
        end_time: shift.end_time ? dayjs(shift.end_time, 'HH:mm') : undefined,
        description: shift.description,
        is_active: shift.is_active,
      });
    } else {
      shiftForm.resetFields();
      shiftForm.setFieldsValue({ is_active: true });
      setEditingShift(null);
    }
    setShiftModalOpen(true);
  };

  const handleSubmitShift = async () => {
    try {
      const values = await shiftForm.validateFields();
      const payload = {
        ...values,
        days_of_week: (values.days_of_week || []).join(','),
        start_time: values.start_time ? values.start_time.format('HH:mm') : undefined,
        end_time: values.end_time ? values.end_time.format('HH:mm') : undefined,
      };
      if (editingShift) {
        updateShiftMutation.mutate({ id: editingShift.shift_id, data: payload });
      } else {
        createShiftMutation.mutate(payload);
      }
    } catch (error) {
      // handled
    }
  };

  const handleDeleteShift = (shift: any) => {
    deleteShiftMutation.mutate(shift.shift_id);
  };

  // Removed weekDays and sessionsInWeek - now handled in ClassSchedulePage

  const classGroupColumns = [
    {
      title: 'Tên lớp',
      dataIndex: 'name',
      key: 'name',
      render: (value: string, record: any) => (
        <div>
          <div className="font-semibold">{value}</div>
          <div className="text-xs text-gray-500">ID: {record.class_group_id}</div>
        </div>
      ),
    },
    {
      title: 'Khóa học',
      key: 'course',
      render: (_: any, record: any) => record.course?.title || '—',
    },
    {
      title: 'Ca học',
      key: 'shift',
      render: (_: any, record: any) => record.shift?.name || '—',
    },
    {
      title: 'Giáo viên chính',
      key: 'teacher',
      render: (_: any, record: any) => record.teacher?.full_name || '—',
    },
    {
      title: 'Ngày bắt đầu',
      dataIndex: 'start_date',
      render: (value: string) => formatVietnamDateOnly(value),
    },
    {
      title: 'Ngày kết thúc',
      dataIndex: 'end_date',
      render: (value: string) => formatVietnamDateOnly(value),
    },
    {
      title: 'Sĩ số',
      key: 'capacity',
      render: (_: any, record: any) => {
        const current =
          record._count?.members ?? record.members_count ?? record.current_students ?? record.members?.length ?? 0;
        return (
          <div>
            <div>
              {current}/{record.max_students}
            </div>
            <div className="text-xs text-gray-500">Hiện tại/Tối đa</div>
          </div>
        );
      },
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      render: statusTag,
    },
    {
      title: 'Thao tác',
      key: 'actions',
      render: (_: any, record: any) => (
        <Space>
          <Button size="small" icon={<TeamOutlined />} onClick={() => openMembersPage(record)}>
            Quản lý học viên
          </Button>
          <Button size="small" icon={<CalendarOutlined />} onClick={() => openSchedulePage(record)}>
            Quản lý lịch học
          </Button>
          {canManageClasses && (
            <>
              <Button size="small" onClick={() => openGroupModal(record)}>
                Sửa
              </Button>
              <Popconfirm
                title="Xác nhận xử lý lớp?"
                description="Nếu lớp đang có học viên, backend sẽ chuyển sang trạng thái hủy."
                onConfirm={() => handleDeleteGroup(record)}
              >
                <Button size="small" danger>
                  Xóa
                </Button>
              </Popconfirm>
            </>
          )}
        </Space>
      ),
    },
  ];

  // Removed memberColumns and sessionColumns - now handled in separate pages

  const shiftColumns = [
    {
      title: 'Tên ca',
      dataIndex: 'name',
    },
    {
      title: 'Ngày học',
      dataIndex: 'days_of_week',
      render: (value: string) =>
        value
          ? value
              .split(',')
              .map((day) => SHIFT_DAY_LABEL[day] || `Thứ ${day}`)
              .join(', ')
          : '—',
    },
    {
      title: 'Thời gian',
      render: (_: any, record: any) => `${formatTimeOnly(record.start_time)} - ${formatTimeOnly(record.end_time)}`,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'is_active',
      render: (value: boolean) => (
        <Tag color={value ? 'green' : 'red'}>{value ? 'Đang dùng' : 'Ngưng dùng'}</Tag>
      ),
    },
    {
      title: 'Số lớp đang dùng',
      render: (_: any, record: any) => record.total_class_groups ?? record._count?.class_groups ?? 0,
    },
    {
      title: 'Thao tác',
      render: (_: any, record: any) => (
        <Space>
          <Button size="small" onClick={() => openShiftModal(record)}>
            Sửa
          </Button>
          <Popconfirm
            title="Xóa ca học?"
            description="Chỉ nên xóa khi chưa có lớp nào sử dụng."
            onConfirm={() => handleDeleteShift(record)}
          >
            <Button size="small" danger>
              Xóa
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // Removed renderMembersDrawer and renderScheduleDrawer - now using separate pages

  const renderClassGroupsTab = () => (
    <div className="space-y-4">
      <Card>
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} md={8}>
            <Input.Search
              placeholder="Tìm theo tên lớp"
              enterButton="Tìm kiếm"
              value={groupSearchInput}
              onChange={(e) => setGroupSearchInput(e.target.value)}
              onSearch={(value) => {
                setGroupSearch(value.trim());
                setGroupPage(1);
              }}
            />
          </Col>
          <Col xs={24} md={6}>
            <Select
              allowClear
              placeholder="Lọc theo khóa học"
              style={{ width: '100%' }}
              options={visibleCourseOptions}
              value={groupCourseFilter}
              onChange={(value) => {
                setGroupCourseFilter(value);
                setGroupPage(1);
              }}
            />
          </Col>
          <Col xs={24} md={6}>
            <Select
              allowClear
              placeholder="Trạng thái lớp"
              style={{ width: '100%' }}
              options={CLASS_GROUP_STATUSES}
              value={groupStatusFilter}
              onChange={(value) => {
                setGroupStatusFilter(value);
                setGroupPage(1);
              }}
            />
          </Col>
          <Col xs={24} md={4} className="text-right">
            {canManageClasses && (
              <Button type="primary" icon={<PlusOutlined />} onClick={() => openGroupModal()}>
                Thêm lớp học
              </Button>
            )}
          </Col>
        </Row>
      </Card>

      <Card>
        <Table
          rowKey="class_group_id"
          loading={loadingClassGroups}
          dataSource={classGroups}
          columns={classGroupColumns}
          pagination={{
            current: groupPage,
            pageSize: 10,
            total: classGroupsTotal,
            onChange: (page) => setGroupPage(page),
            showTotal: (total) => `${total} lớp`,
          }}
        />
      </Card>
    </div>
  );

  const renderStudyShiftsTab = () => (
    <div className="space-y-4">
      <Card>
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} md={8}>
            <Input.Search
              placeholder="Tìm ca học"
              enterButton="Tìm kiếm"
              value={shiftSearchInput}
              onChange={(e) => setShiftSearchInput(e.target.value)}
              onSearch={(value) => setShiftSearch(value.trim())}
            />
          </Col>
          <Col xs={24} md={6}>
            <Select
              allowClear
              placeholder="Trạng thái"
              style={{ width: '100%' }}
              value={shiftStatusFilter}
              onChange={(value) => setShiftStatusFilter(value as any)}
              options={[
                { value: 'active', label: 'Đang dùng' },
                { value: 'inactive', label: 'Ngưng dùng' },
              ]}
            />
          </Col>
          <Col xs={24} md={6}>
            <Select
              allowClear
              placeholder="Ngày học"
              style={{ width: '100%' }}
              value={shiftDayFilter}
              onChange={(value) => setShiftDayFilter(value)}
              options={SHIFT_DAYS}
            />
          </Col>
          <Col xs={24} md={4} className="text-right">
            <Button type="primary" icon={<PlusOutlined />} onClick={() => openShiftModal()}>
              Thêm ca học
            </Button>
          </Col>
        </Row>
      </Card>

      <Card>
        <Table
          rowKey="shift_id"
          loading={loadingShifts}
          dataSource={studyShifts}
          columns={shiftColumns}
          pagination={false}
        />
      </Card>
    </div>
  );

  const tabs = [
    {
      key: 'groups',
      label: 'Quản lý lớp học',
      children: renderClassGroupsTab(),
    },
  ];

  if (canManageClasses) {
    tabs.push({
      key: 'shifts',
      label: 'Quản lý ca học',
      children: renderStudyShiftsTab(),
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Quản lý lớp học</h1>
          <p className="text-gray-500">
            {canManageClasses
              ? 'Quản trị toàn bộ lớp học, học viên, ca học và lịch học'
              : 'Theo dõi lớp học và học viên bạn phụ trách'}
          </p>
        </div>
      </div>

      <Tabs activeKey={activeTab} items={tabs} onChange={(key) => setActiveTab(key as any)} />

      <Modal
        title={editingGroup ? 'Cập nhật lớp học' : 'Thêm lớp học'}
        open={groupModalOpen}
        onCancel={() => {
          setGroupModalOpen(false);
          classGroupForm.resetFields();
          setEditingGroup(null);
        }}
        onOk={handleSubmitGroup}
        okText="Lưu"
        destroyOnClose
      >
        <Form layout="vertical" form={classGroupForm}>
          <Form.Item
            label="Khóa học"
            name="course_id"
            rules={[{ required: true, message: 'Vui lòng chọn khóa học' }]}
          >
            <Select options={visibleCourseOptions} showSearch optionFilterProp="label" />
          </Form.Item>
          <Form.Item
            label="Ca học"
            name="shift_id"
            rules={[{ required: true, message: 'Vui lòng chọn ca học' }]}
          >
            <Select options={shiftOptions} showSearch optionFilterProp="label" />
          </Form.Item>
          <Form.Item
            label="Tên lớp"
            name="name"
            rules={[{ required: true, message: 'Vui lòng nhập tên lớp' }]}
          >
            <Input />
          </Form.Item>
          <Form.Item label="Giáo viên chính" name="teacher_id">
            <Select
              allowClear
              options={teacherOptions}
              showSearch
              optionFilterProp="label"
            />
          </Form.Item>
          <Form.Item label="Ngày bắt đầu" name="start_date">
            <DatePicker style={{ width: '100%' }} format={DATE_FORMAT} />
          </Form.Item>
          <Form.Item label="Ngày kết thúc" name="end_date">
            <DatePicker style={{ width: '100%' }} format={DATE_FORMAT} />
          </Form.Item>
          <Form.Item label="Sĩ số tối đa" name="max_students">
            <Input type="number" min={1} />
          </Form.Item>
          <Form.Item label="Link Zalo" name="zalo_link">
            <Input />
          </Form.Item>
          <Form.Item label="Trạng thái" name="status">
            <Select options={CLASS_GROUP_STATUSES} />
          </Form.Item>
        </Form>
      </Modal>
      {/* Removed addMemberModal, transferModal, and sessionModal - now handled in separate pages */}

      <Modal
        title={editingShift ? 'Cập nhật ca học' : 'Thêm ca học'}
        open={shiftModalOpen}
        onCancel={() => {
          setShiftModalOpen(false);
          shiftForm.resetFields();
          setEditingShift(null);
        }}
        onOk={handleSubmitShift}
        okText="Lưu"
        destroyOnClose
      >
        <Form layout="vertical" form={shiftForm}>
          <Form.Item
            label="Tên ca học"
            name="name"
            rules={[{ required: true, message: 'Nhập tên ca học' }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            label="Ngày học trong tuần"
            name="days_of_week"
            rules={[{ required: true, message: 'Chọn ít nhất một ngày' }]}
          >
            <Checkbox.Group options={SHIFT_DAYS} />
          </Form.Item>
          <Form.Item
            label="Giờ bắt đầu"
            name="start_time"
            rules={[{ required: true, message: 'Nhập giờ bắt đầu' }]}
          >
            <TimePicker style={{ width: '100%' }} format="HH:mm" />
          </Form.Item>
          <Form.Item
            label="Giờ kết thúc"
            name="end_time"
            rules={[{ required: true, message: 'Nhập giờ kết thúc' }]}
          >
            <TimePicker style={{ width: '100%' }} format="HH:mm" />
          </Form.Item>
          <Form.Item label="Mô tả" name="description">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item label="Đang sử dụng" name="is_active" valuePropName="checked">
            <Checkbox>Mở sử dụng</Checkbox>
          </Form.Item>
        </Form>
      </Modal>

    </div>
  );
};

export default ClassesManagementPage;
