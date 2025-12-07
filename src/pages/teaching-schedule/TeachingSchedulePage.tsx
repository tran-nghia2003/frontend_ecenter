import React, { useState } from 'react';
import { Card, Button, Empty, Tag, Typography, Space, Tooltip } from 'antd';
import { LeftOutlined, RightOutlined, CalendarOutlined, VideoCameraOutlined, HomeOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { classesApi } from '../../services/api';
import { formatVietnamTimeOnly } from '../../utils/timestamp.util';

const { Title, Text } = Typography;

interface ClassItem {
  class_id: number;
  title: string;
  description?: string;
  class_type: 'online' | 'offline';
  start_time: string;
  end_time?: string;
  status: string;
  meeting_link?: string;
  location?: string;
  exam_type?: string;
  class_group: {
    class_group_id: number;
    name: string;
    course: {
      course_id: number;
      title: string;
    };
    shift: {
      shift_id: number;
      name: string;
      start_time: string;
      end_time: string;
    };
  };
}

interface DaySchedule {
  morning: ClassItem[];
  afternoon: ClassItem[];
  evening: ClassItem[];
}

interface TeachingScheduleResponse {
  weekStart: string;
  weekEnd: string;
  schedule: Record<string, DaySchedule>;
  nearestWeekWithSchedule?: string | null;
  hasSchedule?: boolean;
}

const TeachingSchedulePage: React.FC = () => {
  const navigate = useNavigate();
  const [currentWeekStart, setCurrentWeekStart] = useState<string>(() => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const monday = new Date(today);
    monday.setDate(today.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
    return monday.toISOString().split('T')[0];
  });

  const { data: scheduleData, isLoading, error } = useQuery<TeachingScheduleResponse>({
    queryKey: ['teaching-schedule', currentWeekStart],
    queryFn: async () => {
      console.log('🔍 [Frontend] Fetching teaching schedule for week:', currentWeekStart);
      const result = await classesApi.getTeachingSchedule(currentWeekStart);
      return result as TeachingScheduleResponse;
    },
    retry: false,
  });

  // Log errors
  React.useEffect(() => {
    if (error) {
      const axiosError = error as any;
      console.error('❌ [Frontend] Error fetching teaching schedule:', error);
      console.error('❌ [Frontend] Error details:', {
        message: axiosError?.message,
        status: axiosError?.response?.status,
        statusText: axiosError?.response?.statusText,
        data: axiosError?.response?.data,
        url: axiosError?.config?.url,
        method: axiosError?.config?.method,
      });
      // Log full error object
      console.error('❌ [Frontend] Full error object:', axiosError);
      if (axiosError?.response?.data) {
        console.error('❌ [Frontend] Error response data:', JSON.stringify(axiosError.response.data, null, 2));
      }
    }
  }, [error]);

  // Log schedule data when it changes
  React.useEffect(() => {
    if (scheduleData) {
      const data = scheduleData as TeachingScheduleResponse;
      console.log('📊 [Frontend] Schedule data received:', {
        weekStart: data.weekStart,
        weekEnd: data.weekEnd,
        hasSchedule: data.hasSchedule,
        nearestWeekWithSchedule: data.nearestWeekWithSchedule,
        scheduleDays: Object.keys(data.schedule || {}).length,
        schedule: data.schedule,
      });
    }
  }, [scheduleData]);

  // Tự động chuyển đến tuần có lịch học nếu không có lịch trong tuần hiện tại
  const [hasAutoNavigated, setHasAutoNavigated] = React.useState(false);
  React.useEffect(() => {
    if (!scheduleData) return;
    const data = scheduleData as TeachingScheduleResponse;
    if (
      data &&
      !data.hasSchedule &&
      data.nearestWeekWithSchedule &&
      !hasAutoNavigated
    ) {
      // Chỉ tự động chuyển một lần khi load trang
      if (data.nearestWeekWithSchedule !== currentWeekStart) {
        setCurrentWeekStart(data.nearestWeekWithSchedule);
        setHasAutoNavigated(true);
      }
    }
  }, [scheduleData, currentWeekStart, hasAutoNavigated]);

  const goToPreviousWeek = () => {
    const date = new Date(currentWeekStart);
    date.setDate(date.getDate() - 7);
    setCurrentWeekStart(date.toISOString().split('T')[0]);
  };

  const goToNextWeek = () => {
    const date = new Date(currentWeekStart);
    date.setDate(date.getDate() + 7);
    setCurrentWeekStart(date.toISOString().split('T')[0]);
  };

  const goToCurrentWeek = () => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const monday = new Date(today);
    monday.setDate(today.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
    setCurrentWeekStart(monday.toISOString().split('T')[0]);
  };

  const getWeekDays = () => {
    const days: string[] = [];
    const startDate = new Date(currentWeekStart);
    for (let i = 0; i < 7; i++) {
      const date = new Date(startDate);
      date.setDate(startDate.getDate() + i);
      days.push(date.toISOString().split('T')[0]);
    }
    return days;
  };

  const getDayName = (dateStr: string) => {
    const date = new Date(dateStr);
    const dayNames = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
    return dayNames[date.getDay()];
  };

  const formatTime = (timeStr: string) => {
    // Sử dụng hàm tiện ích để xử lý đúng timezone UTC+7 từ PostgreSQL
    return formatVietnamTimeOnly(timeStr);
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    return `${day}/${month}`;
  };

  const getTimeSlotLabel = (slot: 'morning' | 'afternoon' | 'evening') => {
    const labels = {
      morning: 'Sáng (6h - 12h)',
      afternoon: 'Chiều (12h - 18h)',
      evening: 'Tối (18h - 24h)',
    };
    return labels[slot];
  };

  const getTimeSlotColor = (slot: 'morning' | 'afternoon' | 'evening') => {
    const colors = {
      morning: 'orange',
      afternoon: 'blue',
      evening: 'purple',
    };
    return colors[slot];
  };

  const data = scheduleData as TeachingScheduleResponse | undefined;
  const hasAnySchedule = data?.schedule && Object.values(data.schedule).some(
    (day) => day.morning.length > 0 || day.afternoon.length > 0 || day.evening.length > 0
  );

  if (isLoading) {
    return (
      <div className="p-6">
        <Card loading={true}>
          <div style={{ height: '600px' }} />
        </Card>
      </div>
    );
  }

  if (!hasAnySchedule) {
    const goToNearestWeek = () => {
      if (data?.nearestWeekWithSchedule) {
        setCurrentWeekStart(data.nearestWeekWithSchedule);
      }
    };

    return (
      <div className="p-6">
        <Card>
          <Empty
            description={
              <div>
                <div className="mb-4">Bạn chưa có lịch giảng dạy trong tuần này</div>
                {data?.nearestWeekWithSchedule && (
                  <Button type="primary" onClick={goToNearestWeek}>
                    Chuyển đến tuần có lịch học gần nhất
                  </Button>
                )}
              </div>
            }
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
        </Card>
      </div>
    );
  }

  const weekDays = getWeekDays();
  const weekStartDate = new Date(currentWeekStart);
  const weekEndDate = new Date(weekStartDate);
  weekEndDate.setDate(weekEndDate.getDate() + 6);
  
  const formatDateDisplay = (date: Date) => {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  return (
    <div className="p-6">
      <Card>
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <Title level={3} className="mb-0">
              <CalendarOutlined className="mr-2" />
              Lịch giảng dạy
            </Title>
            <Space>
              <Button onClick={goToPreviousWeek} icon={<LeftOutlined />}>
                Tuần trước
              </Button>
              <Button onClick={goToCurrentWeek}>
                Tuần này
              </Button>
              <Button onClick={goToNextWeek} icon={<RightOutlined />}>
                Tuần sau
              </Button>
            </Space>
          </div>
          <Text className="text-gray-600">
            Tuần từ {formatDateDisplay(weekStartDate)} đến {formatDateDisplay(weekEndDate)}
          </Text>
        </div>

        {/* Schedule Grid */}
        <div className="overflow-x-auto">
          <div className="min-w-[1200px]">
            {/* Days Header */}
            <div className="grid grid-cols-7 gap-4 mb-4">
              {weekDays.map((dateStr) => {
                const today = new Date();
                const todayStr = today.toISOString().split('T')[0];
                const isToday = dateStr === todayStr;
                return (
                  <div
                    key={dateStr}
                    className={`text-center p-3 rounded-lg ${
                      isToday ? 'bg-blue-50 border-2 border-blue-500' : 'bg-gray-50'
                    }`}
                  >
                    <div className="font-semibold text-gray-700">{getDayName(dateStr)}</div>
                    <div className={`text-sm ${isToday ? 'text-blue-600 font-bold' : 'text-gray-500'}`}>
                      {formatDate(dateStr)}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Time Slots */}
            {(['morning', 'afternoon', 'evening'] as const).map((timeSlot) => (
              <div key={timeSlot} className="mb-4">
                <div className="mb-2">
                  <Tag color={getTimeSlotColor(timeSlot)} className="text-sm font-semibold px-3 py-1">
                    {getTimeSlotLabel(timeSlot)}
                  </Tag>
                </div>
                <div className="grid grid-cols-7 gap-4">
                  {weekDays.map((dateStr) => {
                    const daySchedule = (data?.schedule[dateStr]?.[timeSlot] || []) as ClassItem[];
                    return (
                      <div
                        key={`${dateStr}-${timeSlot}`}
                        className="min-h-[120px] border border-gray-200 rounded-lg p-2 bg-white"
                      >
                        {daySchedule.length === 0 ? (
                          <div className="text-gray-400 text-xs text-center py-4">Không có lịch</div>
                        ) : (
                          <div className="space-y-2">
                            {daySchedule.map((classItem: ClassItem) => (
                              <Tooltip
                                key={classItem.class_id}
                                title={
                                  <div>
                                    <div className="font-semibold mb-1">{classItem.title}</div>
                                    <div className="text-xs">
                                      <div>{classItem.class_group.course.title}</div>
                                      <div>{classItem.class_group.name}</div>
                                      <div>
                                        {formatTime(classItem.start_time)}
                                        {classItem.end_time && ` - ${formatTime(classItem.end_time)}`}
                                      </div>
                                      {classItem.description && <div className="mt-1">{classItem.description}</div>}
                                    </div>
                                  </div>
                                }
                              >
                                <Card
                                  size="small"
                                  className={`cursor-pointer hover:shadow-md transition-shadow ${
                                    classItem.class_type === 'online'
                                      ? 'border-blue-300 bg-blue-50'
                                      : 'border-orange-300 bg-orange-50'
                                  }`}
                                  onClick={() => {
                                    navigate(`/classes/${classItem.class_id}`);
                                  }}
                                >
                                  <div className="space-y-1">
                                    <div className="flex items-start justify-between">
                                      <Text strong className="text-xs line-clamp-2">
                                        {classItem.title}
                                      </Text>
                                      {classItem.class_type === 'online' ? (
                                        <VideoCameraOutlined className="text-blue-500 ml-1 flex-shrink-0" />
                                      ) : (
                                        <HomeOutlined className="text-orange-500 ml-1 flex-shrink-0" />
                                      )}
                                    </div>
                                    <div className="text-xs text-gray-600 line-clamp-1">
                                      {classItem.class_group.course.title}
                                    </div>
                                    <div className="text-xs text-gray-500">
                                      {formatTime(classItem.start_time)}
                                    </div>
                                    <div className="flex items-center gap-1 mt-1">
                                      <Tag
                                        color={classItem.status === 'live' ? 'green' : classItem.status === 'completed' ? 'default' : 'blue'}
                                      >
                                        {classItem.status === 'live' ? 'Đang diễn ra' : 
                                         classItem.status === 'completed' ? 'Đã hoàn thành' : 
                                         classItem.status === 'scheduled' ? 'Đã lên lịch' : classItem.status}
                                      </Tag>
                                    </div>
                                  </div>
                                </Card>
                              </Tooltip>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
};

export default TeachingSchedulePage;

