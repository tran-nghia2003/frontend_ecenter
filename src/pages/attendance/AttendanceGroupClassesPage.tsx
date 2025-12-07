import React, { useEffect, useMemo, useState } from 'react';
import { Button, Card, Col, Empty, Input, Result, Row, Select, Space, Table, Tabs, Tag, Typography } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { classGroupsApi, classesApi } from '../../services/api';
import { usePermissions } from '../../stores/authStore';
import { formatVietnamDateOnly, formatVietnamTimestamp, formatVietnamTimeOnly } from '../../utils/timestamp.util';

const { Title, Text } = Typography;
const CLASS_TYPE_LABEL: Record<string, string> = {
  online: 'Online',
  offline: 'Offline',
};

const AttendanceGroupClassesPage: React.FC = () => {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const permissions = usePermissions();

  const canManageAttendance =
    permissions.canManageAttendance || permissions.canManageClasses || permissions.canManageCourses;
  const canTeachAttendance = permissions.canManageAttendanceTeacher || permissions.canManageClassesTeacher;
  const hasAccess = canManageAttendance || canTeachAttendance;

  const [sessionSearch, setSessionSearch] = useState('');
  const [sessionTypeFilter, setSessionTypeFilter] = useState<string | undefined>();
  const [activeTab, setActiveTab] = useState<'sessions' | 'attendanceStats' | 'scoreStats'>('sessions');

  // State cho tab Thống kê điểm danh
  const [statsSearch, setStatsSearch] = useState('');
  const [statsStatusFilter, setStatsStatusFilter] = useState<string | undefined>();
  const [statsSessionTypeFilter, setStatsSessionTypeFilter] = useState<string | undefined>();
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState<any>(null);
  const [attendanceStats, setAttendanceStats] = useState<{
    sessions: any[];
    students: { user_id: number; user: any }[];
    matrix: Record<number, Record<number, string>>; // user_id -> class_id -> status
  } | null>(null);

  // State cho tab Thống kê điểm
  const [scoreStatsLoading, setScoreStatsLoading] = useState(false);
  const [scoreStatsError, setScoreStatsError] = useState<any>(null);
  const [scoreSearch, setScoreSearch] = useState('');
  const [scoreRiskFilter, setScoreRiskFilter] = useState<string | undefined>();
  const [scoreStats, setScoreStats] = useState<{
    exams: any[];
    students: { user_id: number; user: any }[];
    matrix: Record<
      number,
      Record<
        number,
        {
          listening_score?: number;
          speaking_score?: number;
          reading_score?: number;
          writing_score?: number;
          total_score?: number;
        }
      >
    >;
  } | null>(null);

  const {
    data: groupData,
    isLoading: loadingGroup,
    error: groupError,
  } = useQuery({
    queryKey: ['attendance-group-detail', groupId],
    queryFn: () => classGroupsApi.getById(Number(groupId)),
    enabled: hasAccess && !!groupId,
  });

  const {
    data: groupClassesData,
    isLoading: loadingSessions,
    error: sessionsError,
  } = useQuery({
    queryKey: ['attendance-group-classes-page', groupId],
    queryFn: () => classGroupsApi.getClasses(Number(groupId)),
    enabled: hasAccess && !!groupId,
  });

  const group = (groupData as any)?.data || groupData;
  const rawSessions: any[] =
    (groupClassesData as any)?.data || (Array.isArray(groupClassesData) ? (groupClassesData as any) : []) || [];

  // Danh sách thành viên lớp (để biết joined_at khi tính % điểm danh công bằng hơn cho người chuyển lớp)
  const { data: groupMembersData } = useQuery({
    queryKey: ['attendance-group-members', groupId],
    queryFn: () => classGroupsApi.getMembers(Number(groupId), { search: undefined }),
    enabled: hasAccess && !!groupId,
  });

  const groupMembers: any[] = (groupMembersData as any)?.data || groupMembersData || [];

  const filteredSessions = useMemo(
    () =>
      rawSessions.filter((session: any) => {
        const matchSearch = sessionSearch
          ? session.title?.toLowerCase().includes(sessionSearch.toLowerCase())
          : true;
        const matchType = sessionTypeFilter ? session.class_type === sessionTypeFilter : true;
        return matchSearch && matchType;
      }),
    [rawSessions, sessionSearch, sessionTypeFilter],
  );

  // ======== Tải dữ liệu thống kê điểm danh (dựa trên roster từng buổi) ========
  // Tải dữ liệu thống kê điểm danh (dựa trên roster từng buổi)
  useEffect(() => {
    if (activeTab !== 'attendanceStats') return;
    if (!hasAccess || !groupId) return;
    if (!rawSessions || rawSessions.length === 0) return;
    // Nếu đã có dữ liệu thì không cần load lại
    if (attendanceStats) return;

    const fetchStats = async () => {
      try {
        setStatsLoading(true);
        setStatsError(null);

        const rosterResponses = await Promise.all(
          rawSessions.map((session: any) => classesApi.getRoster(session.class_id)),
        );

        const studentsMap = new Map<number, any>();
        const matrix: Record<number, Record<number, string>> = {};

        rosterResponses.forEach((res: any, index: number) => {
          const rosterData = res?.data || res;
          const members: any[] = rosterData?.data?.members || rosterData?.members || [];
          const session = rawSessions[index];

          members.forEach((member: any) => {
            const userId = member.user_id;
            const userInfo = member.user || member.users || {
              user_id: member.user_id,
              full_name: member.full_name,
              email: member.email,
            };
            if (!studentsMap.has(userId)) {
              studentsMap.set(userId, userInfo);
            }
            if (!matrix[userId]) {
              matrix[userId] = {};
            }
            matrix[userId][session.class_id] = member.attendance?.attendance_status || 'joined';
          });
        });

        const students = Array.from(studentsMap.entries()).map(([user_id, user]) => ({ user_id, user }));

        setAttendanceStats({
          sessions: rawSessions,
          students,
          matrix,
        });
      } catch (error) {
        console.error('Error loading attendance stats:', error);
        setStatsError(error);
      } finally {
        setStatsLoading(false);
      }
    };

    fetchStats();
  }, [activeTab, hasAccess, groupId, rawSessions, attendanceStats]);

  // ======== Tải dữ liệu thống kê điểm (dựa trên exam_scores) ========
  useEffect(() => {
    if (activeTab !== 'scoreStats') return;
    if (!hasAccess || !groupId) return;
    if (!rawSessions || rawSessions.length === 0) return;
    if (scoreStats) return;

    const fetchScores = async () => {
      try {
        setScoreStatsLoading(true);
        setScoreStatsError(null);

        const examSessions = rawSessions.filter((s: any) => s.class_type === 'offline');
        if (examSessions.length === 0) {
          setScoreStats({
            exams: [],
            students: [],
            matrix: {},
          });
          return;
        }

        const responses = await Promise.all(
          examSessions.map((session: any) => classesApi.getExamScores(session.class_id)),
        );

        const studentsMap = new Map<number, any>();
        const matrix: Record<
          number,
          Record<
            number,
            {
              listening_score?: number;
              speaking_score?: number;
              reading_score?: number;
              writing_score?: number;
              total_score?: number;
            }
          >
        > = {};

        responses.forEach((res: any, index: number) => {
          const data = res?.data || res;
          const items: any[] = data?.data || data || [];
          const exam = examSessions[index];

          items.forEach((scoreItem: any) => {
            const user = scoreItem.users || scoreItem.user;
            if (!user) return;
            const userId = user.user_id;
            if (!studentsMap.has(userId)) {
              studentsMap.set(userId, user);
            }
            if (!matrix[userId]) matrix[userId] = {};
            matrix[userId][exam.class_id] = {
              listening_score: scoreItem.listening_score,
              speaking_score: scoreItem.speaking_score,
              reading_score: scoreItem.reading_score,
              writing_score: scoreItem.writing_score,
              total_score: scoreItem.total_score,
            };
          });
        });

        const students = Array.from(studentsMap.entries()).map(([user_id, user]) => ({ user_id, user }));

        setScoreStats({
          exams: examSessions,
          students,
          matrix,
        });
      } catch (error) {
        console.error('Error loading score stats:', error);
        setScoreStatsError(error);
      } finally {
        setScoreStatsLoading(false);
      }
    };

    fetchScores();
  }, [activeTab, groupId, hasAccess, rawSessions, scoreStats]);

  if (!hasAccess) {
    return (
      <Result
        status="403"
        title="Không có quyền truy cập"
        extra={
          <Button type="primary" onClick={() => navigate('/attendance')}>
            Quay lại điểm danh
          </Button>
        }
      />
    );
  }

  if (groupError || sessionsError) {
    return (
      <Result
        status="500"
        title="Không tải được dữ liệu"
        extra={
          <Button type="primary" onClick={() => navigate('/attendance')}>
            Quay lại điểm danh
          </Button>
        }
      />
    );
  }

  // Helper render trạng thái điểm danh
  const renderAttendanceStatus = (status?: string) => {
    const value = status || 'joined';
    switch (value) {
      case 'present':
        return <Tag color="green">Có mặt</Tag>;
      case 'absent':
        return <Tag color="red">Vắng</Tag>;
      case 'late':
        return <Tag color="orange">Trễ</Tag>;
      case 'left':
        return <Tag color="gold">Rời sớm</Tag>;
      default:
        return <Tag>Chưa điểm danh</Tag>;
    }
  };

  const sessionColumns = [
    {
      title: 'Buổi học',
      dataIndex: 'title',
      key: 'title',
      render: (value: string, record: any) => (
        <div>
          <Text strong>{value}</Text>
          <div className="text-xs text-gray-500">{record.description || '—'}</div>
        </div>
      ),
    },
    {
      title: 'Loại',
      dataIndex: 'class_type',
      key: 'class_type',
      render: (type: string) => (
        <Tag color={type === 'online' ? 'blue' : 'geekblue'}>{CLASS_TYPE_LABEL[type] || type}</Tag>
      ),
    },
    {
      title: 'Thời gian',
      key: 'time',
      render: (_: any, record: any) => (
        <div>
          <div>{formatVietnamTimestamp(record.start_time)}</div>
          <div className="text-xs text-gray-500">{formatVietnamTimestamp(record.end_time)}</div>
          <div className="text-xs text-green-600">
            Điểm danh:{' '}
            {record.attendance_start_time && record.attendance_end_time ? (
              <>
                {formatVietnamTimeOnly(record.attendance_start_time)} {formatVietnamDateOnly(record.attendance_start_time)} →{' '}
                {formatVietnamTimeOnly(record.attendance_end_time)} {formatVietnamDateOnly(record.attendance_end_time)}
              </>
            ) : (
              <span className="text-gray-500">Chưa có</span>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Giáo viên phụ trách',
      key: 'teacher',
      render: (_: any, record: any) => record.teacher?.full_name || group?.teacher?.full_name || '—',
    },
    {
      title: 'Thao tác',
      key: 'actions',
      render: (_: any, record: any) => (
        <Space>
          <Button onClick={() => navigate(`/attendance/${record.class_id}/roster`)}>Điểm danh</Button>
          {record.class_type === 'offline' && (
            <Button type="primary" onClick={() => navigate(`/attendance/${record.class_id}/grading`)}>
              Chấm điểm
            </Button>
          )}
        </Space>
      ),
    },
  ];

  // Chuẩn bị dữ liệu cho bảng thống kê điểm danh
  const statsRows = useMemo(() => {
    if (!attendanceStats) return [];

    const { students, matrix } = attendanceStats;
    const visibleSessions =
      attendanceStats.sessions?.filter((s: any) => {
        // Bỏ qua các buổi đã hủy khi thống kê
        if (s.status === 'cancelled') return false;
        if (!statsSessionTypeFilter || statsSessionTypeFilter === 'all') return true;
        return s.class_type === statsSessionTypeFilter;
      }) || [];

    return students
      .map((student) => {
        const memberInfo = groupMembers.find((m: any) => m.user_id === student.user_id);
        const joinedAt =
          memberInfo?.joined_at && typeof memberInfo.joined_at === 'string'
            ? new Date(memberInfo.joined_at)
            : null;

        const attByClass = matrix[student.user_id] || {};
        let present = 0;
        let absent = 0;
        let late = 0;
        let hasNotMarked = false;
        let countedSessions = 0;

        visibleSessions.forEach((session) => {
          const sessionTime =
            session.start_time && typeof session.start_time === 'string'
              ? new Date(session.start_time)
              : null;

          // Nếu có joined_at thì chỉ tính các buổi từ sau khi học viên chính thức vào lớp
          if (joinedAt && sessionTime && sessionTime < joinedAt) {
            return;
          }

          countedSessions += 1;
          const st = attByClass[session.class_id];
          if (st === 'present') present += 1;
          else if (st === 'absent') absent += 1;
          else if (st === 'late') late += 1;
          else hasNotMarked = true;
        });

        const totalSessions = countedSessions || visibleSessions.length || 1;
        const rate = Math.round((present / totalSessions) * 100);

        let risk: 'good' | 'warning' | 'danger';
        if (rate >= 80) risk = 'good';
        else if (rate >= 60) risk = 'warning';
        else risk = 'danger';

        return {
          key: student.user_id,
          user_id: student.user_id,
          user: student.user,
          attendanceByClassId: attByClass,
          present,
          absent,
          late,
          hasNotMarked,
          rate,
          risk,
        };
      })
      .filter((row) => {
        // Lọc theo tên/email
        if (statsSearch) {
          const searchLower = statsSearch.toLowerCase();
          const name = row.user?.full_name?.toLowerCase() || '';
          const email = row.user?.email?.toLowerCase() || '';
          if (!name.includes(searchLower) && !email.includes(searchLower)) {
            return false;
          }
        }

        if (!statsStatusFilter || statsStatusFilter === 'all') return true;

        // Lọc theo trạng thái điểm danh: xem học viên có ít nhất 1 lần mang trạng thái đó không
        if (statsStatusFilter === 'present') return row.present > 0;
        if (statsStatusFilter === 'absent') return row.absent > 0;
        if (statsStatusFilter === 'late') return row.late > 0;
        if (statsStatusFilter === 'not_marked') return row.hasNotMarked;
        if (statsStatusFilter === 'risk_danger') return row.risk === 'danger';
        if (statsStatusFilter === 'risk_warning') return row.risk === 'warning';
        if (statsStatusFilter === 'risk_good') return row.risk === 'good';

        return true;
      });
  }, [attendanceStats, statsSearch, statsStatusFilter, statsSessionTypeFilter]);

  const statsSessionColumns =
    attendanceStats?.sessions
      .filter((session: any) => {
        if (session.status === 'cancelled') return false;
        if (!statsSessionTypeFilter || statsSessionTypeFilter === 'all') return true;
        return session.class_type === statsSessionTypeFilter;
      })
      .map((session, index) => ({
      title: (
        <div>
          <div>{session.title || `Buổi ${index + 1}`}</div>
          <div className="text-xs text-gray-500">{formatVietnamDateOnly(session.start_time)}</div>
        </div>
      ),
      key: `session_${session.class_id}`,
      render: (_: any, record: any) =>
        renderAttendanceStatus(record.attendanceByClassId?.[session.class_id]),
      fixed: false,
      width: 140,
    })) || [];

  const statsColumns: any[] = [
    {
      title: 'Học viên',
      dataIndex: ['user', 'full_name'],
      key: 'user',
      fixed: 'left',
      width: 220,
      render: (_: any, record: any) => (
        <div>
          <Text strong>{record.user?.full_name || '—'}</Text>
          <div className="text-xs text-gray-500">{record.user?.email}</div>
        </div>
      ),
    },
    ...statsSessionColumns,
    {
      title: 'Có mặt',
      dataIndex: 'present',
      key: 'present',
      width: 80,
    },
    {
      title: 'Vắng',
      dataIndex: 'absent',
      key: 'absent',
      width: 80,
    },
    {
      title: 'Trễ',
      dataIndex: 'late',
      key: 'late',
      width: 80,
    },
    {
      title: 'Tỉ lệ tham gia',
      dataIndex: 'rate',
      key: 'rate',
      width: 120,
      render: (value: number) => `${value}%`,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'risk',
      key: 'risk',
      width: 140,
      render: (risk: 'good' | 'warning' | 'danger') => {
        if (risk === 'good') return <Tag color="green">Tốt</Tag>;
        if (risk === 'warning') return <Tag color="gold">Cần lưu ý</Tag>;
        return <Tag color="red">Nguy cơ nghỉ học</Tag>;
      },
    },
  ];

  // ======== Chuẩn bị dữ liệu cho tab Thống kê điểm ========
  const scoreRows = useMemo(() => {
    if (!scoreStats) return [];
    const { exams, students, matrix } = scoreStats;

    const midtermExam = exams.find((e: any) => e.exam_type === 'midterm') || exams[0];
    const finalExam =
      exams.find((e: any) => e.exam_type === 'final') || (exams.length > 1 ? exams[1] : exams[0]);

    const toNumber = (value: any): number | null => {
      if (value === null || value === undefined || value === '') return null;
      const num = Number(value);
      return Number.isNaN(num) ? null : num;
    };

    return students
      .map((student) => {
        const scoresByExam = matrix[student.user_id] || {};
        const mid = midtermExam ? scoresByExam[midtermExam.class_id] : undefined;
        const fin = finalExam ? scoresByExam[finalExam.class_id] : undefined;

        const midListening = toNumber(mid?.listening_score);
        const midReading = toNumber(mid?.reading_score);
        const midWriting = toNumber(mid?.writing_score);
        const midSpeaking = toNumber(mid?.speaking_score);

        const finListening = toNumber(fin?.listening_score);
        const finReading = toNumber(fin?.reading_score);
        const finWriting = toNumber(fin?.writing_score);
        const finSpeaking = toNumber(fin?.speaking_score);

        const aggListening = ((midListening ?? 0) + (finListening ?? 0)) / 2;
        const aggReading = ((midReading ?? 0) + (finReading ?? 0)) / 2;
        const aggWriting = ((midWriting ?? 0) + (finWriting ?? 0)) / 2;
        const aggSpeaking = ((midSpeaking ?? 0) + (finSpeaking ?? 0)) / 2;

        const average = +(
          (aggListening + aggReading + aggWriting + aggSpeaking) / 4
        ).toFixed(2);

        const pass =
          average >= 5 &&
          aggListening >= 2.5 &&
          aggReading >= 2.5 &&
          aggWriting >= 2.5 &&
          aggSpeaking >= 2.5;

        return {
          key: student.user_id,
          user_id: student.user_id,
          user: student.user,
          mid: mid,
          fin: fin,
          aggListening,
          aggReading,
          aggWriting,
          aggSpeaking,
          average,
          result: pass ? 'Đạt' : 'Không đạt',
        };
      })
      .filter((row) => {
        if (scoreSearch) {
          const s = scoreSearch.toLowerCase();
          const name = row.user?.full_name?.toLowerCase() || '';
          const email = row.user?.email?.toLowerCase() || '';
          if (!name.includes(s) && !email.includes(s)) return false;
        }

        if (!scoreRiskFilter || scoreRiskFilter === 'all') return true;
        if (scoreRiskFilter === 'pass') return row.result === 'Đạt';
        if (scoreRiskFilter === 'fail') return row.result === 'Không đạt';

        return true;
      });
  }, [scoreStats, scoreSearch, scoreRiskFilter]);

  const scoreColumns: any[] = [
    {
      title: 'Học viên',
      dataIndex: ['user', 'full_name'],
      key: 'user',
      fixed: 'left',
      width: 200,
      render: (_: any, record: any) => (
        <div>
          <Text strong>{record.user?.full_name || '—'}</Text>
          <div className="text-xs text-gray-500">{record.user?.email}</div>
        </div>
      ),
    },
    {
      title: 'Email',
      dataIndex: ['user', 'email'],
      key: 'email',
      width: 220,
      render: (value: string) => value || '—',
    },
    {
      title: 'Điểm giữa kỳ',
      children: [
        {
          title: 'Nghe',
          key: 'mid_listening',
          width: 90,
          render: (_: any, record: any) =>
            record.mid?.listening_score !== undefined ? record.mid.listening_score : '—',
        },
        {
          title: 'Đọc',
          key: 'mid_reading',
          width: 90,
          render: (_: any, record: any) =>
            record.mid?.reading_score !== undefined ? record.mid.reading_score : '—',
        },
        {
          title: 'Viết',
          key: 'mid_writing',
          width: 90,
          render: (_: any, record: any) =>
            record.mid?.writing_score !== undefined ? record.mid.writing_score : '—',
        },
        {
          title: 'Nói',
          key: 'mid_speaking',
          width: 90,
          render: (_: any, record: any) =>
            record.mid?.speaking_score !== undefined ? record.mid.speaking_score : '—',
        },
      ],
    },
    {
      title: 'Điểm cuối kỳ',
      children: [
        {
          title: 'Nghe',
          key: 'fin_listening',
          width: 90,
          render: (_: any, record: any) =>
            record.fin?.listening_score !== undefined ? record.fin.listening_score : '—',
        },
        {
          title: 'Đọc',
          key: 'fin_reading',
          width: 90,
          render: (_: any, record: any) =>
            record.fin?.reading_score !== undefined ? record.fin.reading_score : '—',
        },
        {
          title: 'Viết',
          key: 'fin_writing',
          width: 90,
          render: (_: any, record: any) =>
            record.fin?.writing_score !== undefined ? record.fin.writing_score : '—',
        },
        {
          title: 'Nói',
          key: 'fin_speaking',
          width: 90,
          render: (_: any, record: any) =>
            record.fin?.speaking_score !== undefined ? record.fin.speaking_score : '—',
        },
      ],
    },
    {
      title: 'Điểm tổng hợp',
      children: [
        {
          title: 'Nghe',
          key: 'agg_listening',
          width: 90,
          render: (_: any, record: any) =>
            record.aggListening !== undefined ? record.aggListening.toFixed(1) : '—',
        },
        {
          title: 'Đọc',
          key: 'agg_reading',
          width: 90,
          render: (_: any, record: any) =>
            record.aggReading !== undefined ? record.aggReading.toFixed(1) : '—',
        },
        {
          title: 'Viết',
          key: 'agg_writing',
          width: 90,
          render: (_: any, record: any) =>
            record.aggWriting !== undefined ? record.aggWriting.toFixed(1) : '—',
        },
        {
          title: 'Nói',
          key: 'agg_speaking',
          width: 90,
          render: (_: any, record: any) =>
            record.aggSpeaking !== undefined ? record.aggSpeaking.toFixed(1) : '—',
        },
      ],
    },
    {
      title: 'Điểm TB',
      dataIndex: 'average',
      key: 'average',
      width: 100,
    },
    {
      title: 'Kết quả',
      dataIndex: 'result',
      key: 'result',
      width: 120,
      render: (value: string) =>
        value === 'Đạt' ? <Tag color="green">Đạt</Tag> : <Tag color="red">Không đạt</Tag>,
    },
  ];

  // ======== Export helpers cho tab Thống kê điểm ========
  const handleExportScoreExcel = () => {
    if (!scoreStats || scoreRows.length === 0) return;

    const title = `Thống kê điểm - ${group?.name || ''}`;

    // Header 2 dòng giống trên web
    const headerRow1 = [
      '<tr>',
      '<th rowspan="2" style="text-align:center;">Học viên</th>',
      '<th rowspan="2" style="text-align:center;">Email</th>',
      '<th colspan="4" style="text-align:center;">Điểm giữa kỳ</th>',
      '<th colspan="4" style="text-align:center;">Điểm cuối kỳ</th>',
      '<th colspan="4" style="text-align:center;">Điểm tổng hợp</th>',
      '<th rowspan="2" style="text-align:center;">Điểm TB</th>',
      '<th rowspan="2" style="text-align:center;">Kết quả</th>',
      '</tr>',
    ].join('');

    const headerRow2 = [
      '<tr>',
      '<th style="text-align:center;">Nghe</th>',
      '<th style="text-align:center;">Đọc</th>',
      '<th style="text-align:center;">Viết</th>',
      '<th style="text-align:center;">Nói</th>',
      '<th style="text-align:center;">Nghe</th>',
      '<th style="text-align:center;">Đọc</th>',
      '<th style="text-align:center;">Viết</th>',
      '<th style="text-align:center;">Nói</th>',
      '<th style="text-align:center;">Nghe</th>',
      '<th style="text-align:center;">Đọc</th>',
      '<th style="text-align:center;">Viết</th>',
      '<th style="text-align:center;">Nói</th>',
      '</tr>',
    ].join('');

    const rows = scoreRows.map((row: any) => [
      row.user?.full_name || '',
      row.user?.email || '',
      row.mid?.listening_score ?? '',
      row.mid?.reading_score ?? '',
      row.mid?.writing_score ?? '',
      row.mid?.speaking_score ?? '',
      row.fin?.listening_score ?? '',
      row.fin?.reading_score ?? '',
      row.fin?.writing_score ?? '',
      row.fin?.speaking_score ?? '',
      row.aggListening !== undefined ? row.aggListening.toFixed(1) : '',
      row.aggReading !== undefined ? row.aggReading.toFixed(1) : '',
      row.aggWriting !== undefined ? row.aggWriting.toFixed(1) : '',
      row.aggSpeaking !== undefined ? row.aggSpeaking.toFixed(1) : '',
      row.average ?? '',
      row.result ?? '',
    ]);

    const scoringInfo = `
      <h2 style="font-size:12pt;margin:8px 0 4px;">Cách tính điểm</h2>
      <table style="border-collapse:collapse;width:100%;font-size:10pt;margin-bottom:4px;">
        <tr>
          <th style="border:1px solid #000;padding:2px 4px;text-align:center;">STT</th>
          <th style="border:1px solid #000;padding:2px 4px;text-align:center;">Điểm</th>
          <th style="border:1px solid #000;padding:2px 4px;text-align:center;">Trọng số</th>
          <th style="border:1px solid #000;padding:2px 4px;text-align:center;">Nghe</th>
          <th style="border:1px solid #000;padding:2px 4px;text-align:center;">Đọc</th>
          <th style="border:1px solid #000;padding:2px 4px;text-align:center;">Viết</th>
          <th style="border:1px solid #000;padding:2px 4px;text-align:center;">Nói</th>
          <th style="border:1px solid #000;padding:2px 4px;text-align:center;">Điểm TB</th>
        </tr>
        <tr>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">1</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">Giữa kỳ</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">50%</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">="(1)"</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">="(2)"</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">="(3)"</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">="(4)"</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;"></td>
        </tr>
        <tr>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">2</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">Cuối kỳ</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">50%</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">="(5)"</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">="(6)"</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">="(7)"</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">="(8)"</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;"></td>
        </tr>
        <tr>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">3</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">Tổng hợp</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">100%</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">(9) = (1)*0.5 + (5)*0.5</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">(10) = (2)*0.5 + (6)*0.5</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">(11) = (3)*0.5 + (7)*0.5</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">(12) = (4)*0.5 + (8)*0.5</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;">(13) = ((9)+(10)+(11)+(12))/4</td>
        </tr>
      </table>
      <p style="font-size:10pt;margin:0 0 2px;">
        <b>Đạt</b>: Điểm trung bình (13) &ge; 5 và không có kỹ năng nào (9), (10), (11), (12) &lt; 2.5
      </p>
      <p style="font-size:10pt;margin:0 0 6px;">
        <b>Không đạt</b>: Điểm trung bình (13) &lt; 5 hoặc có ít nhất một kỹ năng (9), (10), (11), (12) &lt; 2.5
      </p>
    `;

    const tableHtml = [
      '<table border="1" style="font-size:13pt;">',
      headerRow1,
      headerRow2,
      ...rows.map((r) => `<tr>${r.map((c) => `<td style="text-align:center;">${c}</td>`).join('')}</tr>`),
      '</table>',
    ].join('');

    const titleHtml = [
      `<h1 style="font-size:16pt;margin:4px 0;">${title}</h1>`,
      `<p style="font-size:11pt;margin:0 0 6px;">Khóa học: ${group?.course?.title || '—'} • Giáo viên: ${group?.teacher?.full_name || '—'}</p>`,
    ].join('');

    const fullHtml = titleHtml + scoringInfo + tableHtml;

    const blob = new Blob(['\ufeff', fullHtml], {
      type: 'application/vnd.ms-excel;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `thong_ke_diem_lop_${group?.name || ''}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportScorePdf = () => {
    if (!scoreStats || scoreRows.length === 0) return;

    const title = `Thống kê điểm - ${group?.name || ''}`;

    const scoringInfo = `
      <h2 style="font-size:14px;margin:16px 0 4px;">Cách tính điểm</h2>
      <table style="border-collapse:collapse;width:100%;font-size:10px;margin-bottom:8px;">
        <tr>
          <th style="border:1px solid #000;padding:2px 4px;">STT</th>
          <th style="border:1px solid #000;padding:2px 4px;">Điểm</th>
          <th style="border:1px solid #000;padding:2px 4px;">Trọng số</th>
          <th style="border:1px solid #000;padding:2px 4px;">Nghe</th>
          <th style="border:1px solid #000;padding:2px 4px;">Đọc</th>
          <th style="border:1px solid #000;padding:2px 4px;">Viết</th>
          <th style="border:1px solid #000;padding:2px 4px;">Nói</th>
          <th style="border:1px solid #000;padding:2px 4px;">Điểm TB</th>
        </tr>
        <tr>
          <td style="border:1px solid #000;padding:2px 4px;">1</td>
          <td style="border:1px solid #000;padding:2px 4px;">Giữa kỳ</td>
          <td style="border:1px solid #000;padding:2px 4px;">50%</td>
          <td style="border:1px solid #000;padding:2px 4px;">(1)</td>
          <td style="border:1px solid #000;padding:2px 4px;">(2)</td>
          <td style="border:1px solid #000;padding:2px 4px;">(3)</td>
          <td style="border:1px solid #000;padding:2px 4px;">(4)</td>
          <td style="border:1px solid #000;padding:2px 4px;"></td>
        </tr>
        <tr>
          <td style="border:1px solid #000;padding:2px 4px;">2</td>
          <td style="border:1px solid #000;padding:2px 4px;">Cuối kỳ</td>
          <td style="border:1px solid #000;padding:2px 4px;">50%</td>
          <td style="border:1px solid #000;padding:2px 4px;">(5)</td>
          <td style="border:1px solid #000;padding:2px 4px;">(6)</td>
          <td style="border:1px solid #000;padding:2px 4px;">(7)</td>
          <td style="border:1px solid #000;padding:2px 4px;">(8)</td>
          <td style="border:1px solid #000;padding:2px 4px;"></td>
        </tr>
        <tr>
          <td style="border:1px solid #000;padding:2px 4px;">3</td>
          <td style="border:1px solid #000;padding:2px 4px;">Tổng hợp</td>
          <td style="border:1px solid #000;padding:2px 4px;">100%</td>
          <td style="border:1px solid #000;padding:2px 4px;">(9) = (1)*0.5 + (5)*0.5</td>
          <td style="border:1px solid #000;padding:2px 4px;">(10) = (2)*0.5 + (6)*0.5</td>
          <td style="border:1px solid #000;padding:2px 4px;">(11) = (3)*0.5 + (7)*0.5</td>
          <td style="border:1px solid #000;padding:2px 4px;">(12) = (4)*0.5 + (8)*0.5</td>
          <td style="border:1px solid #000;padding:2px 4px;">(13) = ((9)+(10)+(11)+(12))/4</td>
        </tr>
      </table>
      <p style="font-size:10px;margin:0 0 2px;">
        <strong>Đạt</strong>: Điểm trung bình (13) &ge; 5 và không có kỹ năng nào (9), (10), (11), (12) &lt; 2.5
      </p>
      <p style="font-size:10px;margin:0 0 8px;">
        <strong>Không đạt</strong>: Điểm trung bình (13) &lt; 5 hoặc có ít nhất một kỹ năng (9), (10), (11), (12) &lt; 2.5
      </p>
    `;

    const headerRow1 = `
      <tr>
        <th rowspan="2">Học viên</th>
        <th rowspan="2">Email</th>
        <th colspan="4">Điểm giữa kỳ</th>
        <th colspan="4">Điểm cuối kỳ</th>
        <th colspan="4">Điểm tổng hợp</th>
        <th rowspan="2">Điểm TB</th>
        <th rowspan="2">Kết quả</th>
      </tr>
    `;

    const headerRow2 = `
      <tr>
        <th>Nghe</th>
        <th>Đọc</th>
        <th>Viết</th>
        <th>Nói</th>
        <th>Nghe</th>
        <th>Đọc</th>
        <th>Viết</th>
        <th>Nói</th>
        <th>Nghe</th>
        <th>Đọc</th>
        <th>Viết</th>
        <th>Nói</th>
      </tr>
    `;

    const rowHtml = scoreRows
      .map((row: any) => {
        return `<tr>
          <td>${row.user?.full_name || ''}</td>
          <td>${row.user?.email || ''}</td>
          <td>${row.mid?.listening_score ?? ''}</td>
          <td>${row.mid?.reading_score ?? ''}</td>
          <td>${row.mid?.writing_score ?? ''}</td>
          <td>${row.mid?.speaking_score ?? ''}</td>
          <td>${row.fin?.listening_score ?? ''}</td>
          <td>${row.fin?.reading_score ?? ''}</td>
          <td>${row.fin?.writing_score ?? ''}</td>
          <td>${row.fin?.speaking_score ?? ''}</td>
          <td>${row.aggListening !== undefined ? row.aggListening.toFixed(1) : ''}</td>
          <td>${row.aggReading !== undefined ? row.aggReading.toFixed(1) : ''}</td>
          <td>${row.aggWriting !== undefined ? row.aggWriting.toFixed(1) : ''}</td>
          <td>${row.aggSpeaking !== undefined ? row.aggSpeaking.toFixed(1) : ''}</td>
          <td>${row.average ?? ''}</td>
          <td>${row.result ?? ''}</td>
        </tr>`;
      })
      .join('');

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    @page {
      size: A4 landscape;
      margin: 10mm;
    }
    body { font-family: Arial, sans-serif; font-size: 11px; }
    h1 { font-size: 18px; margin-bottom: 8px; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #000; padding: 4px 6px; text-align: center; word-wrap: break-word; }
    th { background-color: #f0f0f0; }
  </style>
</head>
<body>
  <h1>${title}</h1>
  <p>Khóa học: ${group?.course?.title || '—'} • Giáo viên: ${group?.teacher?.full_name || '—'}</p>
  ${scoringInfo}
  <table>
    <thead>${headerRow1}${headerRow2}</thead>
    <tbody>${rowHtml}</tbody>
  </table>
  <script>
    window.onload = function() {
      window.print();
    };
  </script>
</body>
</html>
`;

    const win = window.open('', '_blank');
    if (!win) return;
    win.document.open();
    win.document.write(html);
    win.document.close();
  };
  // ======== Export helpers cho tab Thống kê điểm danh ========
  const handleExportAttendanceExcel = () => {
    if (!attendanceStats || statsRows.length === 0) return;
    const sessions =
      attendanceStats.sessions?.filter((s: any) =>
        !statsSessionTypeFilter || statsSessionTypeFilter === 'all'
          ? true
          : s.class_type === statsSessionTypeFilter,
      ) || [];

    const header = [
      'Học viên',
      'Email',
      ...sessions.map((s, index) => (s.title ? `${s.title}` : `Buổi ${index + 1}`)),
      'Có mặt',
      'Vắng',
      'Trễ',
      'Tỉ lệ tham gia (%)',
      'Trạng thái',
    ];

    const rows = statsRows.map((row) => {
      const statusTexts = sessions.map((session) => {
        const st = row.attendanceByClassId?.[session.class_id];
        if (st === 'present') return 'Có mặt';
        if (st === 'absent') return 'Vắng';
        if (st === 'late') return 'Trễ';
        if (st === 'left') return 'Rời sớm';
        return 'Chưa điểm danh';
      });

      let riskText = 'Nguy cơ nghỉ học';
      if (row.risk === 'good') riskText = 'Tốt';
      else if (row.risk === 'warning') riskText = 'Cần lưu ý';

      return [
        row.user?.full_name || '',
        row.user?.email || '',
        ...statusTexts,
        String(row.present),
        String(row.absent),
        String(row.late),
        String(row.rate),
        riskText,
      ];
    });

    const tableHtml = [
      '<table border="1" style="font-size:13pt;">',
      `<tr>${header.map((h) => `<th>${h}</th>`).join('')}</tr>`,
      ...rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`),
      '</table>',
    ].join('');

    const blob = new Blob(['\ufeff', tableHtml], {
      type: 'application/vnd.ms-excel;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `thong_ke_diem_danh_lop_${group?.name || ''}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportAttendancePdf = () => {
    if (!attendanceStats || statsRows.length === 0) return;
    const sessions =
      attendanceStats.sessions?.filter((s: any) =>
        !statsSessionTypeFilter || statsSessionTypeFilter === 'all'
          ? true
          : s.class_type === statsSessionTypeFilter,
      ) || [];

    const title = `Thống kê điểm danh - ${group?.name || ''}`;

    const headerCells = [
      '<th>Học viên</th>',
      '<th>Email</th>',
      ...sessions.map(
        (s, index) =>
          `<th>${s.title ? s.title : `Buổi ${index + 1}`}<br/><span style="font-size:10px;">${formatVietnamDateOnly(
            s.start_time,
          )}</span></th>`,
      ),
      '<th>Có mặt</th>',
      '<th>Vắng</th>',
      '<th>Trễ</th>',
      '<th>Tỉ lệ (%)</th>',
      '<th>Trạng thái</th>',
    ].join('');

    const rowHtml = statsRows
      .map((row) => {
        const statusTexts = sessions.map((session) => {
          const st = row.attendanceByClassId?.[session.class_id];
          if (st === 'present') return 'Có mặt';
          if (st === 'absent') return 'Vắng';
          if (st === 'late') return 'Trễ';
          if (st === 'left') return 'Rời sớm';
          return 'Chưa điểm danh';
        });

        let riskText = 'Nguy cơ nghỉ học';
        if (row.risk === 'good') riskText = 'Tốt';
        else if (row.risk === 'warning') riskText = 'Cần lưu ý';

        return `<tr>
          <td>${row.user?.full_name || ''}</td>
          <td>${row.user?.email || ''}</td>
          ${statusTexts.map((t) => `<td>${t}</td>`).join('')}
          <td>${row.present}</td>
          <td>${row.absent}</td>
          <td>${row.late}</td>
          <td>${row.rate}</td>
          <td>${riskText}</td>
        </tr>`;
      })
      .join('');

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    @page {
      size: A4 landscape;
      margin: 10mm;
    }
    body { font-family: Arial, sans-serif; font-size: 10px; }
    h1 { font-size: 16px; margin-bottom: 6px; }
    table { border-collapse: collapse; width: 100%; table-layout: fixed; }
    th, td { border: 1px solid #000; padding: 3px; text-align: center; word-wrap: break-word; }
    th { background-color: #f0f0f0; }
  </style>
</head>
<body>
  <h1>${title}</h1>
  <p>Khóa học: ${group?.course?.title || '—'} • Giáo viên: ${group?.teacher?.full_name || '—'}</p>
  <table>
    <thead><tr>${headerCells}</tr></thead>
    <tbody>${rowHtml}</tbody>
  </table>
  <script>
    window.onload = function() {
      window.print();
    };
  </script>
</body>
</html>
`;

    const win = window.open('', '_blank');
    if (!win) return;
    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  return (
    <div className="space-y-4">
      <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/attendance')}>
        Quay lại điểm danh &amp; chấm điểm
      </Button>

      <Card loading={loadingGroup}>
        <Space direction="vertical" size={4}>
          <Title level={3} style={{ marginBottom: 0 }}>
            {group?.name || 'Lịch học'}
          </Title>
          <Text type="secondary">
            Khóa học: {group?.course?.title || '—'} • Giáo viên: {group?.teacher?.full_name || '—'}
          </Text>
          <Text type="secondary">
            Thời gian: {group?.start_date ? formatVietnamDateOnly(group.start_date) : '—'} -{' '}
            {group?.end_date ? formatVietnamDateOnly(group.end_date) : '—'}
          </Text>
        </Space>
      </Card>

      <Tabs
        activeKey={activeTab}
        onChange={(key) => setActiveTab(key as 'sessions' | 'attendanceStats' | 'scoreStats')}
        items={[
          {
            key: 'sessions',
            label: 'Danh sách buổi học',
            children: (
              <Card>
                <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 16 }}>
                  <Col xs={24} md={12}>
                    <Input
                      placeholder="Tìm theo tên buổi học"
                      allowClear
                      value={sessionSearch}
                      onChange={(e) => setSessionSearch(e.target.value)}
                    />
                  </Col>
                  <Col xs={24} md={8}>
                    <Select
                      placeholder="Lọc theo loại buổi học"
                      allowClear
                      style={{ width: '100%' }}
                      value={sessionTypeFilter}
                      onChange={(value) => setSessionTypeFilter(value)}
                      options={[
                        { value: 'online', label: 'Online' },
                        { value: 'offline', label: 'Offline' },
                      ]}
                    />
                  </Col>
                </Row>

                <Table
                  rowKey="class_id"
                  columns={sessionColumns}
                  loading={loadingSessions}
                  dataSource={filteredSessions}
                  pagination={false}
                  locale={{
                    emptyText: loadingSessions ? 'Đang tải...' : <Empty description="Chưa có buổi học nào" />,
                  }}
                />
              </Card>
            ),
          },
          {
            key: 'attendanceStats',
            label: 'Thống kê điểm danh',
            children: (
              <Card>
                <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 16 }}>
                  <Col xs={24} md={6}>
                    <Input
                      placeholder="Tìm theo tên hoặc email học viên"
                      allowClear
                      value={statsSearch}
                      onChange={(e) => setStatsSearch(e.target.value)}
                    />
                  </Col>
                  <Col xs={24} md={6}>
                    <Select
                      placeholder="Lọc theo trạng thái điểm danh"
                      allowClear
                      style={{ width: '100%' }}
                      value={statsStatusFilter}
                      onChange={(value) => setStatsStatusFilter(value)}
                      options={[
                        { value: 'all', label: 'Tất cả' },
                        { value: 'present', label: 'Có mặt (ít nhất 1 buổi)' },
                        { value: 'absent', label: 'Vắng (ít nhất 1 buổi)' },
                        { value: 'late', label: 'Đi trễ (ít nhất 1 buổi)' },
                        { value: 'not_marked', label: 'Chưa điểm danh (ít nhất 1 buổi)' },
                        { value: 'risk_good', label: 'Tốt (>= 80%)' },
                        { value: 'risk_warning', label: 'Cần lưu ý (60–79%)' },
                        { value: 'risk_danger', label: 'Nguy cơ nghỉ học (< 60%)' },
                      ]}
                    />
                  </Col>
                  <Col xs={24} md={6}>
                    <Select
                      placeholder="Lọc theo loại buổi (Online/Offline)"
                      allowClear
                      style={{ width: '100%' }}
                      value={statsSessionTypeFilter}
                      onChange={(value) => setStatsSessionTypeFilter(value)}
                      options={[
                        { value: 'all', label: 'Tất cả buổi' },
                        { value: 'online', label: 'Online' },
                        { value: 'offline', label: 'Offline' },
                      ]}
                    />
                  </Col>
                  <Col xs={24} md={6} style={{ textAlign: 'right' }}>
                    <Space>
                      <Button onClick={handleExportAttendanceExcel}>
                        Xuất Excel
                      </Button>
                      <Button onClick={handleExportAttendancePdf}>
                        Xuất PDF
                      </Button>
                    </Space>
                  </Col>
                </Row>

                {statsError ? (
                  <Result
                    status="500"
                    title="Không tải được dữ liệu thống kê điểm danh"
                    subTitle="Vui lòng thử lại sau."
                  />
                ) : (
                  <Table
                    rowKey="user_id"
                    columns={statsColumns}
                    loading={statsLoading && !attendanceStats}
                    dataSource={statsRows}
                    scroll={{ x: 'max-content' }}
                    pagination={false}
                    locale={{
                      emptyText: statsLoading
                        ? 'Đang tải thống kê...'
                        : <Empty description="Chưa có dữ liệu điểm danh" />,
                    }}
                  />
                )}
              </Card>
            ),
          },
          {
            key: 'scoreStats',
            label: 'Thống kê điểm',
            children: (
              <Card>
                <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 16 }}>
                  <Col xs={24} md={8}>
                    <Input
                      placeholder="Tìm theo tên hoặc email học viên"
                      allowClear
                      value={scoreSearch}
                      onChange={(e) => setScoreSearch(e.target.value)}
                    />
                  </Col>
                  <Col xs={24} md={8}>
                    <Select
                      placeholder="Lọc theo kết quả"
                      allowClear
                      style={{ width: '100%' }}
                      value={scoreRiskFilter}
                      onChange={(value) => setScoreRiskFilter(value)}
                      options={[
                        { value: 'all', label: 'Tất cả' },
                        { value: 'pass', label: 'Đạt' },
                        { value: 'fail', label: 'Không đạt' },
                      ]}
                    />
                  </Col>
                  <Col xs={24} md={8} style={{ textAlign: 'right' }}>
                    <Space>
                      <Button onClick={handleExportScoreExcel}>
                        Xuất Excel
                      </Button>
                      <Button onClick={handleExportScorePdf}>
                        Xuất PDF
                      </Button>
                    </Space>
                  </Col>
                </Row>

                {scoreStatsError ? (
                  <Result
                    status="500"
                    title="Không tải được dữ liệu thống kê điểm"
                    subTitle="Vui lòng thử lại sau."
                  />
                ) : (
                  <Table
                    rowKey="user_id"
                    columns={scoreColumns}
                    loading={scoreStatsLoading && !scoreStats}
                    dataSource={scoreRows}
                    scroll={{ x: 'max-content' }}
                    pagination={false}
                    locale={{
                      emptyText: scoreStatsLoading
                        ? 'Đang tải thống kê điểm...'
                        : <Empty description="Chưa có dữ liệu điểm" />,
                    }}
                  />
                )}
              </Card>
            ),
          },
        ]}
      />
    </div>
  );
};

export default AttendanceGroupClassesPage;


