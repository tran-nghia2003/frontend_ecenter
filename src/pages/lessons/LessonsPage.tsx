import React from 'react';
import { Card, Table, Button, Input, Space, Modal, Form, message, Popconfirm, Select } from 'antd';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { lessonsApi, coursesApi, classGroupsApi } from '../../services/api';
import { PlusOutlined, SearchOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuth, usePermissions } from '../../stores/authStore';

const { Search } = Input;

const LessonsPage: React.FC = () => {
  const { isAdmin, user } = useAuth();
  const permissions = usePermissions();

  const canManageLessons = permissions.canManageLessons;
  const canManageLessonsTeacher = permissions.canManageLessonsTeacher;
  const isTeacherScope = canManageLessonsTeacher && !canManageLessons && !isAdmin;

  // Debug logging
  React.useEffect(() => {
    console.log('📚 [LessonsPage] Permission check:');
    console.log('  - User:', user);
    console.log('  - User permissions:', user?.permissions);
    console.log('  - isAdmin:', isAdmin);
    console.log('  - canManageLessons:', canManageLessons);
    console.log('  - canManageLessonsTeacher:', canManageLessonsTeacher);
    console.log('  - Has lesson.manage.teacher:', user?.permissions?.includes('lesson.manage.teacher'));
  }, [user, isAdmin, canManageLessons, canManageLessonsTeacher]);

  if (!(isAdmin || canManageLessons || canManageLessonsTeacher)) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Quản lý bài học</h1>
          <p className="text-gray-600">Bạn không có quyền truy cập!</p>
        </div>
      </div>
    );
  }

  const [search, setSearch] = React.useState('');
  const [searchInput, setSearchInput] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [limit] = React.useState(10);
  const [selectedCourseId, setSelectedCourseId] = React.useState<number | undefined>(undefined);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<any | null>(null);
  const [form] = Form.useForm();
  const [rejectModalOpen, setRejectModalOpen] = React.useState(false);
  const [rejectionReason, setRejectionReason] = React.useState('');
  const [pendingApprovalId, setPendingApprovalId] = React.useState<number | null>(null);

  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const formatCourseLabel = React.useCallback((course: any, fallbackTeacherName?: string) => {
    if (!course) return '';
    const teacherNames =
      Array.isArray(course?.course_teachers) && course.course_teachers.length
        ? course.course_teachers
            .map((ct: any) => ct?.users?.full_name)
            .filter((name: string | null | undefined) => Boolean(name))
        : [];
    const directTeacher =
      course?.teacher?.full_name ||
      course?.teachers?.full_name ||
      course?.primary_teacher?.full_name ||
      fallbackTeacherName;
    if (!teacherNames.length && directTeacher) {
      teacherNames.push(directTeacher);
    }
    const teacherLabel = teacherNames.length > 0 ? teacherNames.join(', ') : 'Chưa gán';
    return `${course.title} - ${teacherLabel}`;
  }, []);

  // Duyệt bài học
  const approveMutation = useMutation({
    mutationFn: (lessonId: number) => lessonsApi.update(lessonId, { approval_status: 'approved' }),
    onSuccess: () => {
      message.success('Đã duyệt bài học');
      queryClient.invalidateQueries({ queryKey: ['lessons'] });
    },
  });

  // Từ chối bài học
  const rejectMutation = useMutation({
    mutationFn: ({ lessonId, reason }: { lessonId: number, reason: string }) =>
      lessonsApi.update(lessonId, { approval_status: 'rejected', review_note: reason }),
    onSuccess: () => {
      message.success('Đã từ chối bài học');
      queryClient.invalidateQueries({ queryKey: ['lessons'] });
      setRejectModalOpen(false);
      setRejectionReason('');
      setPendingApprovalId(null);
    }
  });

  const { data, isLoading } = useQuery({
    queryKey: ['lessons', page, limit, search, selectedCourseId],
    queryFn: () => lessonsApi.getAll({ page, limit, search: search || undefined, courseId: selectedCourseId }),
  });

  const { data: coursesData } = useQuery({
    queryKey: ['courses', 'for-lesson-form', isTeacherScope, user?.user_id],
    queryFn: async () => {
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
        return { data: Array.from(coursesMap.values()) };
      } else {
        // For admin/manager: get all courses
        return coursesApi.getAll({ page: 1, limit: 100 });
      }
    },
    enabled: !isTeacherScope || !!user,
  });

  const createMutation = useMutation({
    mutationFn: lessonsApi.create,
    onSuccess: () => {
      message.success('Tạo bài học thành công');
      queryClient.invalidateQueries({ queryKey: ['lessons'] });
      setIsModalOpen(false);
      form.resetFields();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => lessonsApi.update(id, data),
    onSuccess: () => {
      message.success('Cập nhật bài học thành công');
      queryClient.invalidateQueries({ queryKey: ['lessons'] });
      setIsModalOpen(false);
      setEditing(null);
      form.resetFields();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: lessonsApi.delete,
    onSuccess: () => {
      message.success('Xóa bài học thành công');
      queryClient.invalidateQueries({ queryKey: ['lessons'] });
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const openEdit = (lesson: any) => {
    setEditing(lesson);
    setIsModalOpen(true);
    form.setFieldsValue({
      course_id: lesson.course_id,
      title: lesson.title,
      content: lesson.content,
      order_index: lesson.order_index,
    });
  };

  const onSubmit = (values: any) => {
    const payload = {
      ...values,
      order_index:
        values.order_index === undefined || values.order_index === null || values.order_index === ''
          ? undefined
          : Number(values.order_index),
    };

    if (editing) {
      updateMutation.mutate({ id: editing.lesson_id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Quản lý bài học</h1>
        <p className="text-gray-600">Danh sách bài học trong hệ thống</p>
      </div>

      <Card>
        <div className="mb-4 flex justify-between items-center">
          <Search
            placeholder="Tìm kiếm bài học..."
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
          <div className="flex items-center gap-3">
            <Select
              allowClear
              placeholder="Lọc theo khóa học"
              style={{ minWidth: 240 }}
              value={selectedCourseId}
              options={(() => {
                // Nếu là admin hoặc lesson.manage => lấy toàn bộ khóa học
                if (isAdmin || canManageLessons) {
                  return ((coursesData as any)?.data || []).map((c: any) => ({
                    value: c.course_id,
                    label: formatCourseLabel(c),
                  }));
                }
                // Nếu lesson.manage.teacher, chỉ lấy các khóa mình dạy từ danh sách bài học (data)
                const items = new Map<number, string>();
                (((data as any)?.data || []) as any[]).forEach((lsn: any) => {
                  if (lsn.course_id && lsn.courses?.title) {
                    items.set(
                      lsn.course_id,
                      formatCourseLabel(lsn.courses, user?.full_name || 'Tôi'),
                    );
                  }
                });
                return Array.from(items.entries()).map(([value, label]) => ({ value, label }));
              })()}
              onChange={(v) => { setSelectedCourseId(v); setPage(1); }}
              showSearch
              filterOption={(input, option) => (option?.label as string).toLowerCase().includes(input.toLowerCase())}
            />
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              Thêm bài học
            </Button>
          </div>
        </div>

        <Table
          loading={isLoading}
          rowKey={(r: any) => r.lesson_id}
          dataSource={(data as any)?.data || []}
          columns={[
            { title: 'Tiêu đề', dataIndex: 'title', key: 'title' },
            {
              title: 'Khóa học',
              key: 'course',
              render: (record: any) => record?.courses?.title || record?.course?.title || '-',
            },
            {
              title: 'Tên giáo viên',
              key: 'teacher',
              render: (record: any) => {
                const course = record?.courses || record?.course || {};
                // Ưu tiên lấy từ course_teachers (nhiều giáo viên)
                const teacherNames =
                  Array.isArray(course?.course_teachers) && course.course_teachers.length
                    ? course.course_teachers
                        .map((ct: any) => ct?.users?.full_name)
                        .filter((name: string | null | undefined) => Boolean(name))
                    : [];
                // Fallback: lấy từ teacher_id trong courses (giáo viên chính)
                if (!teacherNames.length && course?.teacher?.full_name) {
                  teacherNames.push(course.teacher.full_name);
                }
                return teacherNames.length > 0 ? teacherNames.join(', ') : 'Chưa gán';
              },
            },
            { title: 'Thứ tự', dataIndex: 'order_index', key: 'order_index', width: 90 },
            { title: 'Trạng thái duyệt', dataIndex: 'approval_status', key: 'approval_status', width: 140 },
            {
              title: 'Hành động',
              key: 'actions',
              width: 220,
              render: (record: any) => {
                const canApprove = record.approval_status === 'pending' && (isAdmin || permissions.canManageLessons);
                return (
                  <Space>
                    <Button type="text" icon={<EditOutlined />} onClick={() => openEdit(record)} />
                    <Popconfirm title="Xóa bài học này?" onConfirm={() => deleteMutation.mutate(record.lesson_id)}>
                      <Button type="text" danger icon={<DeleteOutlined />} />
                    </Popconfirm>
                    <Button type="link" onClick={() => navigate(`/lessons/${record.lesson_id}/content`)}>Quản lý nội dung</Button>
                    {canApprove && <Button type="text" onClick={() => approveMutation.mutate(record.lesson_id)}>Duyệt</Button>}
                    {canApprove && <Button type="text" danger onClick={() => { setPendingApprovalId(record.lesson_id); setRejectModalOpen(true); }}>Từ chối</Button>}
                  </Space>
                );
              },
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
        title={editing ? 'Cập nhật bài học' : 'Thêm bài học'}
        open={isModalOpen}
        onCancel={() => { setIsModalOpen(false); setEditing(null); }}
        onOk={() => form.submit()}
        okText={editing ? 'Cập nhật' : 'Tạo mới'}
      >
        <Form form={form} layout="vertical" onFinish={onSubmit}>
          <Form.Item name="course_id" label="Khóa học" rules={[{ required: true, message: 'Chọn khóa học' }]}>            
            <Select
              placeholder="Chọn khóa học"
              options={((coursesData as any)?.data || []).map((c: any) => ({
                value: c.course_id,
                label: formatCourseLabel(c),
              }))}
              showSearch
              filterOption={(input, option) => (option?.label as string).toLowerCase().includes(input.toLowerCase())}
            />
          </Form.Item>
          <Form.Item name="title" label="Tiêu đề" rules={[{ required: true, message: 'Nhập tiêu đề' }]}>
            <Input placeholder="vd: Bài học 1 - Giới thiệu" />
          </Form.Item>
          <Form.Item name="content" label="Nội dung">
            <Input.TextArea rows={4} placeholder="Mô tả/nội dung bài học" />
          </Form.Item>
          <Form.Item name="order_index" label="Thứ tự">
            <Input type="number" min={0} placeholder="Thứ tự hiển thị" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Lý do từ chối bài học"
        open={rejectModalOpen}
        onCancel={() => { setRejectModalOpen(false); setRejectionReason(''); setPendingApprovalId(null); }}
        onOk={() => {
          if (!rejectionReason.trim()) {
            message.error('Vui lòng nhập lý do từ chối.');
            return;
          }
          if (pendingApprovalId) {
            rejectMutation.mutate({ lessonId: pendingApprovalId, reason: rejectionReason });
          }
        }}
        okText="Từ chối"
        cancelText="Hủy"
      >
        <Input.TextArea
          rows={4}
          placeholder="Nhập lý do từ chối bài học..."
          value={rejectionReason}
          onChange={e => setRejectionReason(e.target.value)}
        />
      </Modal>
    </div>
  );
};

export default LessonsPage;
