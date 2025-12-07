import React, { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Button,
  Card,
  Space,
  Table,
  Tag,
  Popconfirm,
  Row,
  Col,
  Empty,
  Divider,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  DatePicker,
  Radio,
  Alert,
  Tabs,
  message,
} from 'antd';
import { ArrowLeftOutlined, PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { classGroupsApi, classesApi, usersApi } from '../../services/api';
import { usePermissions } from '../../stores/authStore';
import dayjs, { Dayjs } from 'dayjs';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import { formatVietnamTimestamp, formatVietnamTimeOnly } from '../../utils/timestamp.util';

dayjs.extend(isSameOrAfter);

const DATE_FORMAT = 'DD/MM/YYYY';
const DATE_TIME_FORMAT = 'DD/MM/YYYY HH:mm';

const CLASS_TYPE_OPTIONS = [
  { value: 'online', label: 'Online' },
  { value: 'offline', label: 'Offline' },
];

const CLASS_STATUS_OPTIONS = [
  { value: 'scheduled', label: 'Đã xếp lịch' },
  { value: 'live', label: 'Đang diễn ra' },
  { value: 'completed', label: 'Hoàn thành' },
  { value: 'cancelled', label: 'Hủy' },
];

const CLASS_STATUS_COLOR: Record<string, string> = {
  scheduled: 'blue',
  live: 'green',
  completed: 'default',
  cancelled: 'red',
};

const statusTag = (status?: string) => {
  if (!status) return <Tag>—</Tag>;
  return (
    <Tag color={CLASS_STATUS_COLOR[status] || 'default'}>
      {CLASS_STATUS_OPTIONS.find((item) => item.value === status)?.label || status}
    </Tag>
  );
};

const formatShiftDaysText = (daysOfWeek?: string | null): string => {
  if (!daysOfWeek) return '—';
  const SHIFT_DAY_LABEL: Record<string, string> = {
    '2': 'Thứ 2',
    '3': 'Thứ 3',
    '4': 'Thứ 4',
    '5': 'Thứ 5',
    '6': 'Thứ 6',
    '7': 'Thứ 7',
    'cn': 'Chủ nhật',
  };
  return daysOfWeek
    .split(',')
    .map((day) => day.trim())
    .map((day) => SHIFT_DAY_LABEL[day.trim()] || day.trim())
    .join(', ');
};

const formatTimeOnly = (time?: string | null): string => {
  if (!time) return '--';
  if (typeof time === 'string' && time.match(/^\d{2}:\d{2}(:\d{2})?$/)) {
    return time.substring(0, 5);
  }
  if (typeof time === 'string') {
    const isoTimeMatch = time.match(/T(\d{2}):(\d{2})(?::\d{2})?(?:\.\d{3})?(?:Z)?/);
    if (isoTimeMatch) {
      return `${isoTimeMatch[1]}:${isoTimeMatch[2]}`;
    }
  }
  return '--';
};

const SHIFT_DAY_TO_DAYJS_INDEX: Record<string, number> = {
  'cn': 0,
  '2': 1,
  '3': 2,
  '4': 3,
  '5': 4,
  '6': 5,
  '7': 6,
};

const applyTimeToDate = (date: Dayjs, time?: string | null) => {
  if (!time) {
    return date.hour(0).minute(0).second(0).millisecond(0);
  }
  
  let hour = 0;
  let minute = 0;
  let second = 0;
  
  if (typeof time === 'string' && time.match(/^\d{2}:\d{2}(:\d{2})?$/)) {
    const parts = time.split(':');
    hour = Number(parts[0]) || 0;
    minute = Number(parts[1]) || 0;
    second = parts[2] ? Number(parts[2]) : 0;
  }
  else if (typeof time === 'string') {
    const isoTimeMatch = time.match(/T(\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d{3})?(?:Z)?/);
    if (isoTimeMatch) {
      hour = Number(isoTimeMatch[1]) || 0;
      minute = Number(isoTimeMatch[2]) || 0;
      second = isoTimeMatch[3] ? Number(isoTimeMatch[3]) : 0;
    } else {
      const parts = time.split(':');
      hour = Number(parts[0]) || 0;
      minute = Number(parts[1]) || 0;
      second = parts[2] ? Number(parts[2]) : 0;
    }
  }
  
  return date.hour(hour).minute(minute).second(second).millisecond(0);
};

const ClassSchedulePage: React.FC = () => {
  const { groupId } = useParams<{ groupId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const permissions = usePermissions();
  const canManageClasses = permissions.canManageClasses;

  const [weekStart, setWeekStart] = useState(dayjs().startOf('week'));
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<any | null>(null);
  const [sessionModalSubmitting, setSessionModalSubmitting] = useState(false);
  const [sessionForm] = Form.useForm();
  // Bộ lọc loại buổi: tất cả / lịch học / lịch thi
  const [sessionFilter, setSessionFilter] = useState<'all' | 'study' | 'exam'>('all');

  const sessionMode = Form.useWatch('mode', sessionForm) || 'single';
  const sessionClassType = Form.useWatch('class_type', sessionForm) || 'online';

  const { data: groupData, isLoading: loadingGroup } = useQuery({
    queryKey: ['class-group', groupId],
    queryFn: () => classGroupsApi.getById(Number(groupId)),
    enabled: !!groupId,
  });

  const group = (groupData as any)?.data || groupData;

  const { data: scheduleData, isFetching: loadingSchedule } = useQuery({
    queryKey: ['class-group-classes', groupId],
    queryFn: () => classGroupsApi.getClasses(Number(groupId!)),
    enabled: !!groupId,
  });

  const sessions = (scheduleData as any)?.data || scheduleData || [];

  // Áp dụng bộ lọc theo loại buổi
  const filteredSessions = useMemo(() => {
    if (!Array.isArray(sessions)) return [];
    if (sessionFilter === 'exam') {
      // Lịch thi: buổi có exam_type (thi giữa kỳ, cuối kỳ,...)
      return sessions.filter((s: any) => !!s.exam_type);
    }
    if (sessionFilter === 'study') {
      // Lịch học: buổi không có exam_type
      return sessions.filter((s: any) => !s.exam_type);
    }
    return sessions;
  }, [sessions, sessionFilter]);

  const { data: teachersData } = useQuery({
    queryKey: ['teachers'],
    queryFn: () => usersApi.getTeachers({ limit: 200 }),
  });

  const teachers = (teachersData as any)?.data?.data || (teachersData as any)?.data || [];
  const teacherOptions = teachers.map((teacher: any) => ({
    value: teacher.user_id,
    label: `${teacher.full_name} (${teacher.email})`,
  }));

  const weekDays = useMemo(() => {
    const start = weekStart.startOf('week');
    return Array.from({ length: 7 }, (_, i) => start.add(i, 'day'));
  }, [weekStart]);

  const sessionsInWeek = useMemo(() => {
    const weekStartDate = weekStart.startOf('week');
    const weekEndDate = weekStart.endOf('week');
    return filteredSessions.filter((session: any) => {
      const sessionDate = dayjs(session.start_time);
      return sessionDate.isAfter(weekStartDate.subtract(1, 'day')) && sessionDate.isBefore(weekEndDate.add(1, 'day'));
    });
  }, [filteredSessions, weekStart]);

  const createSessionMutation = useMutation({
    mutationFn: (payload: any) => classesApi.create(payload),
    onError: (error: any) => {
      console.error('Create session error:', error);
      const errorMessage = error?.response?.data?.message || error?.message || 'Không thể tạo lịch học';
      message.error(errorMessage);
    },
  });

  const updateSessionMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => classesApi.update(id, data),
    onSuccess: () => {
      message.success('Cập nhật lịch học thành công');
      queryClient.invalidateQueries({ queryKey: ['class-group-classes', groupId] });
    },
    onError: () => {
      message.error('Không thể cập nhật lịch học');
    },
  });

  const deleteSessionMutation = useMutation({
    mutationFn: (id: number) => classesApi.delete(id),
    onSuccess: () => {
      message.success('Đã xóa buổi học');
      queryClient.invalidateQueries({ queryKey: ['class-group-classes', groupId] });
    },
    onError: () => {
      message.error('Không thể xóa buổi học');
    },
  });

  const openSessionModal = (session?: any) => {
    if (session) {
      setEditingSession(session);
      sessionForm.setFieldsValue({
        ...session,
        start_time: session.start_time ? dayjs(session.start_time) : undefined,
        end_time: session.end_time ? dayjs(session.end_time) : undefined,
        attendance_start_time: session.attendance_start_time ? dayjs(session.attendance_start_time) : undefined,
        attendance_end_time: session.attendance_end_time ? dayjs(session.attendance_end_time) : undefined,
        mode: 'single',
      });
    } else {
      sessionForm.resetFields();
      sessionForm.setFieldsValue({
        mode: 'single',
        class_type: 'online',
        status: 'scheduled',
        batch_weeks: 4,
        batch_start_session_number: 1,
        batch_start_date: group?.start_date ? dayjs(group.start_date) : dayjs(),
        attendance_open_offset: 0,
        attendance_close_offset: 0,
      });
      setEditingSession(null);
    }
    setSessionModalOpen(true);
  };

  const closeSessionModal = () => {
    setSessionModalOpen(false);
    setEditingSession(null);
    sessionForm.resetFields();
    setSessionModalSubmitting(false);
  };

  const handleSubmitSession = async () => {
    if (!group) {
      message.error('Không tìm thấy thông tin lớp học');
      return;
    }
    try {
      const values = await sessionForm.validateFields();
      setSessionModalSubmitting(true);
      const mode = editingSession ? 'single' : values.mode || 'single';
      const commonPayload = {
        class_group_id: group.class_group_id,
        title: values.title,
        description: values.description,
        class_type: values.class_type,
        teacher_id: values.teacher_id,
        status: values.status,
        ...(values.class_type === 'online'
          ? {
              meeting_link: values.meeting_link || null,
              recording_url: values.recording_url || null,
              location: null,
              exam_type: null,
              max_score: null,
            }
          : {
              meeting_link: null,
              recording_url: null,
              location: values.location || null,
              exam_type: values.exam_type || null,
              max_score:
                values.max_score === undefined || values.max_score === null
                  ? null
                  : Number(values.max_score),
            }),
      };
      // Xử lý riêng cửa sổ điểm danh:
      // - Nếu người dùng không đụng vào field -> không gửi lên (giữ nguyên DB)
      // - Nếu người dùng xóa giá trị -> gửi null để xóa trên DB
      // - Nếu người dùng chọn thời gian -> gửi ISO string
      const singleAttendanceWindow =
        mode === 'single'
          ? (() => {
              const result: any = {};
              if ('attendance_start_time' in values) {
                result.attendance_start_time = values.attendance_start_time
                  ? values.attendance_start_time.toISOString()
                  : null;
              }
              if ('attendance_end_time' in values) {
                result.attendance_end_time = values.attendance_end_time
                  ? values.attendance_end_time.toISOString()
                  : null;
              }
              return result;
            })()
          : {};

      if (editingSession) {
        const payload = {
          ...commonPayload,
          ...singleAttendanceWindow,
          start_time: values.start_time ? values.start_time.toISOString() : undefined,
          end_time: values.end_time ? values.end_time.toISOString() : undefined,
        };
        await updateSessionMutation.mutateAsync({ id: editingSession.class_id, data: payload });
        await queryClient.invalidateQueries({ queryKey: ['class-group-classes', groupId] });
        message.success('Cập nhật lịch học thành công');
        closeSessionModal();
        return;
      }

      if (mode === 'batch') {
        if (!group.shift) {
          message.error('Lớp chưa được gán ca học nên không thể tạo lịch hàng loạt.');
          setSessionModalSubmitting(false);
          return;
        }
        if (!values.batch_start_date) {
          message.error('Vui lòng chọn tuần bắt đầu.');
          setSessionModalSubmitting(false);
          return;
        }
        const weeks = Number(values.batch_weeks) || 1;
        const startSessionNumber = Number(values.batch_start_session_number) || 1;
        const titlePrefix = values.title && values.title.trim() ? values.title.trim() : '';
        const attendanceOpenOffset = Number(values.attendance_open_offset ?? 0);
        const attendanceCloseOffset = Number(values.attendance_close_offset ?? 0);

        const buildBatchSessionsFromShift = (
          shift: any,
          startDate: Dayjs,
          weeks: number,
          baseTitle: string,
          commonFields: Record<string, any>,
          startSessionNumber: number = 1,
          attendanceOpenMinutes: number = 0,
          attendanceCloseMinutes: number = 0,
        ) => {
          if (!shift) return [];
          const dayTokens = (shift.days_of_week || '')
            .split(',')
            .map((day: string) => day.trim())
            .filter(Boolean)
            .map((token: string) => {
              if (SHIFT_DAY_TO_DAYJS_INDEX[token] !== undefined) {
                return SHIFT_DAY_TO_DAYJS_INDEX[token];
              }
              const parsed = Number(token);
              return Number.isNaN(parsed) ? 0 : Math.max(0, Math.min(6, parsed - 1));
            })
            .sort((a: number, b: number) => a - b);
          if (!dayTokens.length) return [];

          const normalizedWeeks = Math.max(1, weeks);
          const firstDayStart = startDate.startOf('day');
          const payloads: any[] = [];
          let sessionNumber = Math.max(1, startSessionNumber);

          // Tìm ngày học đầu tiên phù hợp với ca học từ ngày bắt đầu
          // Logic: Tìm ngày đầu tiên trong ca học mà >= ngày bắt đầu
          const findFirstValidDate = (startDate: Dayjs, dayTokens: number[]): { date: Dayjs; tokenIndex: number } => {
            const currentDayOfWeek = startDate.day(); // 0 = Chủ nhật, 1 = Thứ 2, ..., 6 = Thứ 7
            
            // Tìm ngày học đầu tiên trong ca học mà >= ngày bắt đầu
            for (let i = 0; i < dayTokens.length; i++) {
              const dayIndex = dayTokens[i];
              let candidateDate: Dayjs;
              
              if (dayIndex > currentDayOfWeek) {
                // Ngày học trong tuần hiện tại (chưa đến)
                const daysToAdd = dayIndex - currentDayOfWeek;
                candidateDate = startDate.add(daysToAdd, 'day').startOf('day');
              } else if (dayIndex === currentDayOfWeek) {
                // Ngày học chính là ngày bắt đầu
                candidateDate = startDate.startOf('day');
              } else {
                // Ngày học đã qua trong tuần này, lấy tuần sau
                const daysToAdd = 7 - currentDayOfWeek + dayIndex;
                candidateDate = startDate.add(daysToAdd, 'day').startOf('day');
              }
              
              // So sánh với ngày bắt đầu
              if (candidateDate.isSameOrAfter(firstDayStart, 'day')) {
                return { date: candidateDate, tokenIndex: i };
              }
            }
            
            // Fallback: lấy ngày đầu tiên của tuần tiếp theo
            const daysUntilNextWeek = 7 - currentDayOfWeek;
            const nextWeekStart = startDate.add(daysUntilNextWeek, 'day').startOf('week');
            return { date: nextWeekStart.add(dayTokens[0], 'day'), tokenIndex: 0 };
          };

          const firstValid = findFirstValidDate(startDate, dayTokens);
          const firstValidDate = firstValid.date;
          const startTokenIndex = firstValid.tokenIndex;

          // Tạo lịch học: bắt đầu từ ngày học đầu tiên hợp lệ, sau đó tiếp tục theo thứ tự ca học
          let currentDate = firstValidDate;
          let currentTokenIndex = startTokenIndex;
          let totalSessionsCreated = 0;
          const maxSessions = normalizedWeeks * dayTokens.length; // Số buổi tối đa

          while (totalSessionsCreated < maxSessions) {
            // Lấy ngày học hiện tại từ dayTokens
            const targetDayOfWeek = dayTokens[currentTokenIndex];
            const currentDayOfWeek = currentDate.day();
            
            // Tính số ngày cần thêm để đến đúng ngày trong ca học
            let daysToAdd = 0;
            if (targetDayOfWeek > currentDayOfWeek) {
              // Ngày học trong tuần hiện tại
              daysToAdd = targetDayOfWeek - currentDayOfWeek;
            } else if (targetDayOfWeek === currentDayOfWeek) {
              // Đã đúng ngày
              daysToAdd = 0;
            } else {
              // Ngày học đã qua trong tuần này, chuyển sang tuần sau
              daysToAdd = 7 - currentDayOfWeek + targetDayOfWeek;
            }
            
            const sessionDate = currentDate.add(daysToAdd, 'day').startOf('day');
            
            // Đảm bảo ngày không nhỏ hơn ngày bắt đầu
            if (sessionDate.isSameOrAfter(firstDayStart, 'day')) {
              const startDateTime = applyTimeToDate(sessionDate, shift.start_time);
              const endDateTime = shift.end_time ? applyTimeToDate(sessionDate, shift.end_time) : undefined;
              
              const title = baseTitle
                ? `Buổi ${sessionNumber} - ${baseTitle} - ${sessionDate.format('DD/MM/YYYY')}`
                : `Buổi ${sessionNumber} - ${sessionDate.format('DD/MM/YYYY')}`;
              
              const formatDateTimeForBackend = (dt: Dayjs) => {
                return dt.toISOString();
              };
              
              const attendanceFields: any = {};
              if (attendanceOpenMinutes !== 0) {
                const attendanceStartDateTime = startDateTime.add(attendanceOpenMinutes, 'minute');
                attendanceFields.attendance_start_time = formatDateTimeForBackend(attendanceStartDateTime);
              }
              if (attendanceCloseMinutes !== 0) {
                const attendanceEndBase = endDateTime ?? startDateTime;
                const attendanceEndDateTime = attendanceEndBase.add(attendanceCloseMinutes, 'minute');
                attendanceFields.attendance_end_time = formatDateTimeForBackend(attendanceEndDateTime);
              }
              
              payloads.push({
                ...commonFields,
                title,
                start_time: formatDateTimeForBackend(startDateTime),
                end_time: endDateTime ? formatDateTimeForBackend(endDateTime) : undefined,
                ...attendanceFields,
              });
              
              sessionNumber += 1;
              totalSessionsCreated += 1;
              
              // Cập nhật currentDate để tính ngày học tiếp theo
              // Chuyển sang ngày sau ngày học vừa tạo
              currentDate = sessionDate.add(1, 'day');
            }
            
            // Chuyển sang ngày học tiếp theo trong ca học
            currentTokenIndex = (currentTokenIndex + 1) % dayTokens.length;
            
            // Nếu đã quay lại ngày đầu tiên trong ca học, nghĩa là đã hết một tuần
            // Cập nhật currentDate để đảm bảo ở tuần tiếp theo
            if (currentTokenIndex === 0 && totalSessionsCreated < maxSessions) {
              // Tính số ngày cần thêm để đến ngày đầu tiên của ca học trong tuần tiếp theo
              const nextWeekFirstDay = dayTokens[0];
              const currentDayOfWeek = currentDate.day();
              // Tính số ngày từ ngày hiện tại đến ngày đầu tiên của ca học trong tuần tiếp theo
              const daysUntilNextWeekFirstDay = 7 - currentDayOfWeek + nextWeekFirstDay;
              currentDate = currentDate.add(daysUntilNextWeekFirstDay, 'day').startOf('day');
            }
            
            // Safety check: tránh vòng lặp vô hạn
            if (totalSessionsCreated >= maxSessions * 2) {
              break;
            }
          }

          return payloads;
        };

        const batchPayloads = buildBatchSessionsFromShift(
          group.shift,
          values.batch_start_date,
          weeks,
          titlePrefix,
          commonPayload,
          startSessionNumber,
          attendanceOpenOffset,
          attendanceCloseOffset,
        );

        if (!batchPayloads.length) {
          message.warning('Không có buổi học nào phù hợp để tạo từ ca học.');
          setSessionModalSubmitting(false);
          return;
        }

        try {
          for (const payload of batchPayloads) {
            await createSessionMutation.mutateAsync(payload);
          }
          await queryClient.invalidateQueries({ queryKey: ['class-group-classes', groupId] });
          message.success(`Đã tạo ${batchPayloads.length} buổi học theo ca`);
          closeSessionModal();
        } catch (error: any) {
          console.error('Error creating batch sessions:', error);
          message.error(error?.response?.data?.message || 'Không thể tạo lịch học, vui lòng thử lại');
          throw error;
        }
        return;
      }

      const payload = {
        ...commonPayload,
        ...singleAttendanceWindow,
        start_time: values.start_time ? values.start_time.toISOString() : undefined,
        end_time: values.end_time ? values.end_time.toISOString() : undefined,
      };
      
      try {
        await createSessionMutation.mutateAsync(payload);
        await queryClient.invalidateQueries({ queryKey: ['class-group-classes', groupId] });
        message.success('Tạo lịch học thành công');
        closeSessionModal();
      } catch (error: any) {
        console.error('Error creating session:', error);
        message.error(error?.response?.data?.message || 'Không thể tạo lịch học, vui lòng thử lại');
        throw error;
      }
    } catch (error: any) {
      console.error('Submit session error:', error);
      // Ant Design Form validation errors have errorFields
      if (error?.errorFields) {
        // Validation errors are shown on the form fields automatically
        // Just scroll to first error field
        const firstErrorField = error.errorFields?.[0];
        if (firstErrorField?.name) {
          sessionForm.scrollToField(firstErrorField.name);
        }
      } else {
        // Other errors (API errors, etc.)
        const errorMessage = error?.response?.data?.message || error?.message || 'Không thể lưu lịch học, vui lòng thử lại';
        message.error(errorMessage);
      }
    } finally {
      setSessionModalSubmitting(false);
    }
  };

  const handleDeleteSession = (session: any) => {
    deleteSessionMutation.mutate(session.class_id);
  };

  const sessionColumns = [
    {
      title: 'Tiêu đề',
      dataIndex: 'title',
      render: (value: string, record: any) => (
        <div>
          <div className="font-semibold">{value}</div>
          <div className="text-xs text-gray-500">{record.class_type?.toUpperCase()}</div>
        </div>
      ),
    },
    {
      title: 'Thời gian',
      key: 'time',
      render: (_: any, record: any) => (
        <div>
          <div>{formatVietnamTimestamp(record.start_time)}</div>
          <div className="text-xs text-gray-500">
            {formatVietnamTimestamp(record.end_time)}
          </div>
          <div className="text-xs text-green-600">
            Điểm danh:{' '}
            {record.attendance_start_time && record.attendance_end_time ? (
              <>
                {formatVietnamTimestamp(record.attendance_start_time)}{' '}
                →{' '}
                {formatVietnamTimestamp(record.attendance_end_time)}
              </>
            ) : (
              <span className="text-gray-500">Chưa có</span>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Giáo viên',
      render: (_: any, record: any) => record.teacher?.full_name || '—',
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      render: statusTag,
    },
    {
      title: 'Thao tác',
      render: (_: any, record: any) =>
        canManageClasses ? (
          <Space>
            <Button size="small" onClick={() => openSessionModal(record)}>
              Sửa
            </Button>
            <Popconfirm title="Xóa buổi học?" onConfirm={() => handleDeleteSession(record)}>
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
            Lịch học - {group?.name || '—'}
          </h1>
          <div className="text-gray-600">
            Khóa học: {group?.course?.title || '—'} • Giáo viên: {group?.teacher?.full_name || 'Chưa gán'}
          </div>
        </Space>
      </Card>

      <Tabs
        defaultActiveKey="list"
        items={[
          {
            key: 'list',
            label: 'Danh sách lịch học',
            children: (
              <Card>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Space>
                      <Select
                        style={{ minWidth: 160 }}
                        value={sessionFilter}
                        onChange={(value) => setSessionFilter(value)}
                        options={[
                          { value: 'all', label: 'Tất cả buổi' },
                          { value: 'study', label: 'Chỉ lịch học' },
                          { value: 'exam', label: 'Chỉ lịch thi' },
                        ]}
                      />
                    </Space>
                    {canManageClasses && (
                      <Button type="primary" icon={<PlusOutlined />} onClick={() => openSessionModal()}>
                        Thêm lịch học
                      </Button>
                    )}
                  </div>

                  <Table
                    rowKey="class_id"
                    loading={loadingSchedule}
                    dataSource={filteredSessions}
                    columns={sessionColumns}
                    pagination={false}
                  />
                </div>
              </Card>
            ),
          },
          {
            key: 'week',
            label: 'Lịch học theo tuần',
            children: (
              <Card>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Space>
                      <Button onClick={() => setWeekStart((prev) => prev.subtract(1, 'week'))}>Tuần trước</Button>
                      <Button onClick={() => setWeekStart(dayjs().startOf('week'))}>Tuần này</Button>
                      <Button onClick={() => setWeekStart((prev) => prev.add(1, 'week'))}>Tuần sau</Button>
                      <div className="font-semibold">
                        {weekStart.startOf('week').format('DD/MM')} - {weekStart.endOf('week').format('DD/MM/YYYY')}
                      </div>
                      <Select
                        style={{ minWidth: 160 }}
                        value={sessionFilter}
                        onChange={(value) => setSessionFilter(value)}
                        options={[
                          { value: 'all', label: 'Tất cả buổi' },
                          { value: 'study', label: 'Chỉ lịch học' },
                          { value: 'exam', label: 'Chỉ lịch thi' },
                        ]}
                      />
                    </Space>
                  </div>

                  <Row gutter={[16, 16]}>
                    {weekDays.map((date) => {
                      const daySessions = sessionsInWeek.filter((session: any) =>
                        dayjs(session.start_time).isSame(date, 'day'),
                      );
                      return (
                        <Col span={24} md={12} lg={8} key={date.format('YYYY-MM-DD')}>
                          <Card title={`${date.format('DD/MM')} (${date.format('dddd')})`}>
                            {daySessions.length === 0 ? (
                              <Empty description="Không có buổi học" />
                            ) : (
                              <Space direction="vertical" style={{ width: '100%' }}>
                                {daySessions.map((session: any) => (
                                  <Card key={session.class_id} size="small" className="bg-gray-50">
                                    <div className="font-semibold">{session.title}</div>
                                    <div>
                                      {formatVietnamTimeOnly(session.start_time)} -{' '}
                                      {formatVietnamTimeOnly(session.end_time)}
                                    </div>
                                    <div className="text-xs text-green-600">
                                      Điểm danh:{' '}
                                      {session.attendance_start_time && session.attendance_end_time ? (
                                        <>
                                          {formatVietnamTimeOnly(session.attendance_start_time)}{' '}
                                          →{' '}
                                          {formatVietnamTimeOnly(session.attendance_end_time)}
                                        </>
                                      ) : (
                                        <span className="text-gray-500">Chưa có</span>
                                      )}
                                    </div>
                                    <div className="text-xs text-gray-500">
                                      {session.class_type === 'online'
                                        ? session.meeting_link || 'Online'
                                        : session.location || 'Offline'}
                                    </div>
                                  </Card>
                                ))}
                              </Space>
                            )}
                          </Card>
                        </Col>
                      );
                    })}
                  </Row>
                </div>
              </Card>
            ),
          },
        ]}
      />

      <Modal
        title={editingSession ? 'Cập nhật lịch học' : 'Thêm lịch học'}
        open={sessionModalOpen}
        onCancel={closeSessionModal}
        onOk={handleSubmitSession}
        okText="Lưu"
        confirmLoading={sessionModalSubmitting}
        destroyOnHidden
        width={800}
      >
        <Form layout="vertical" form={sessionForm}>
          <Form.Item label="Cách tạo" name="mode" initialValue="single">
            <Radio.Group disabled={!!editingSession}>
              <Radio.Button value="single">Từng buổi</Radio.Button>
              <Radio.Button value="batch">Theo ca (n tuần)</Radio.Button>
            </Radio.Group>
          </Form.Item>

          {sessionMode === 'batch' && (
            <>
              <Alert
                type="info"
                showIcon
                style={{ marginBottom: 16 }}
                message={
                  group?.shift
                    ? `Ca học: ${group.shift.name}`
                    : 'Lớp chưa có ca học'
                }
                description={
                  group?.shift
                    ? `Ngày học: ${formatShiftDaysText(
                        group.shift.days_of_week,
                      )} • Giờ: ${formatTimeOnly(group.shift.start_time)} - ${formatTimeOnly(
                        group.shift.end_time,
                      )}`
                    : 'Hãy gán ca học cho lớp trước khi tạo lịch theo ca.'
                }
              />
              <Form.Item
                label="Tuần bắt đầu"
                name="batch_start_date"
                rules={[{ required: true, message: 'Vui lòng chọn tuần bắt đầu' }]}
              >
                <DatePicker style={{ width: '100%' }} format={DATE_FORMAT} />
              </Form.Item>
              <Form.Item
                label="Số tuần cần tạo"
                name="batch_weeks"
                rules={[{ required: true, message: 'Vui lòng nhập số tuần' }]}
              >
                <InputNumber min={1} max={52} style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item
                label="Số buổi bắt đầu"
                name="batch_start_session_number"
                initialValue={1}
                rules={[{ required: true, message: 'Vui lòng nhập số buổi bắt đầu' }]}
              >
                <InputNumber min={1} max={1000} style={{ width: '100%' }} placeholder="Ví dụ: 1" />
              </Form.Item>
              <Form.Item
                label="Điểm danh mở trước (phút, có thể âm)"
                name="attendance_open_offset"
                initialValue={0}
              >
                <InputNumber min={-720} max={720} style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item
                label="Điểm danh đóng sau (phút so với giờ kết thúc)"
                name="attendance_close_offset"
                initialValue={0}
              >
                <InputNumber min={-720} max={720} style={{ width: '100%' }} />
              </Form.Item>
            </>
          )}

          {sessionMode === 'single' && (
            <>
              <Form.Item
                label="Bắt đầu"
                name="start_time"
                rules={[{ required: true, message: 'Vui lòng chọn thời gian' }]}
              >
                <DatePicker showTime style={{ width: '100%' }} format={DATE_TIME_FORMAT} />
              </Form.Item>
              <Form.Item label="Kết thúc" name="end_time">
                <DatePicker showTime style={{ width: '100%' }} format={DATE_TIME_FORMAT} />
              </Form.Item>
              <Form.Item label="Mở điểm danh từ" name="attendance_start_time">
                <DatePicker showTime style={{ width: '100%' }} format={DATE_TIME_FORMAT} />
              </Form.Item>
              <Form.Item label="Đóng điểm danh lúc" name="attendance_end_time">
                <DatePicker showTime style={{ width: '100%' }} format={DATE_TIME_FORMAT} />
              </Form.Item>
            </>
          )}

          <Form.Item
            label={sessionMode === 'batch' ? 'Tiêu đề / tiền tố' : 'Tiêu đề'}
            name="title"
            rules={[
              {
                required: sessionMode !== 'batch',
                message: 'Vui lòng nhập tiêu đề',
              },
            ]}
          >
            <Input
              placeholder={
                sessionMode === 'batch'
                  ? 'Ví dụ: Giao tiếp tiếng anh 1 (sẽ tạo: Buổi 1 - Giao tiếp tiếng anh 1 - 24/11/2025)'
                  : undefined
              }
            />
          </Form.Item>
          <Form.Item label="Mô tả" name="description">
            <Input.TextArea rows={3} />
          </Form.Item>

          <Form.Item label="Loại buổi học" name="class_type" initialValue="online">
            <Select options={CLASS_TYPE_OPTIONS} />
          </Form.Item>
          <Form.Item label="Giáo viên đứng lớp" name="teacher_id">
            <Select allowClear options={teacherOptions} showSearch optionFilterProp="label" />
          </Form.Item>

          {sessionClassType === 'online' && (
            <>
              <Form.Item
                label="Link học online"
                name="meeting_link"
                rules={[{ required: true, message: 'Vui lòng nhập link học online' }]}
              >
                <Input placeholder="Google Meet / Zoom / Teams" />
              </Form.Item>
              <Form.Item label="Link ghi hình (nếu có)" name="recording_url">
                <Input placeholder="URL bản ghi sau buổi học" />
              </Form.Item>
            </>
          )}

          {sessionClassType === 'offline' && (
            <>
              <Form.Item
                label="Địa điểm / phòng học"
                name="location"
                rules={[{ required: true, message: 'Vui lòng nhập địa điểm thi' }]}
              >
                <Input placeholder="Phòng thi / trung tâm" />
              </Form.Item>
              <Form.Item
                label="Loại kỳ thi"
                name="exam_type"
                rules={[{ required: true, message: 'Vui lòng chọn loại kỳ thi' }]}
              >
                <Select
                  allowClear
                  options={[
                    { value: 'midterm', label: 'Giữa kỳ' },
                    { value: 'final', label: 'Cuối kỳ' },
                    { value: 'makeup', label: 'Thi lại' },
                    { value: 'other', label: 'Khác' },
                  ]}
                />
              </Form.Item>
              <Form.Item label="Điểm tối đa" name="max_score" initialValue={100}>
                <InputNumber min={0} max={1000} style={{ width: '100%' }} />
              </Form.Item>
            </>
          )}

          <Form.Item label="Trạng thái" name="status" initialValue="scheduled">
            <Select
              options={[
                { value: 'scheduled', label: 'Đã xếp lịch' },
                { value: 'live', label: 'Đang diễn ra' },
                { value: 'completed', label: 'Hoàn thành' },
                { value: 'cancelled', label: 'Hủy' },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ClassSchedulePage;

