import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Typography, Table, Space, Tag, Button, Spin, Alert, Drawer, Descriptions, Divider, Modal, message, Row, Col, Statistic, Form, Input } from 'antd';
import { ArrowLeftOutlined, HistoryOutlined, EyeOutlined } from '@ant-design/icons';
import { progressApi, coursesApi } from '../../services/api';
import { useAuth, usePermissions } from '../../stores/authStore';
import { formatVietnamTimestamp } from '../../utils/timestamp.util';

const { Title, Text } = Typography;

const ProgressDetailPage: React.FC = () => {
  const { userId, courseId } = useParams<{ userId: string; courseId: string }>();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const permissions = usePermissions();

  const [loading, setLoading] = useState(false);
  const [detailLessons, setDetailLessons] = useState<any[]>([]);
  const [studentInfo, setStudentInfo] = useState<{ userName: string; courseTitle: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // History states
  const [quizHistoryDrawerOpen, setQuizHistoryDrawerOpen] = useState(false);
  const [listeningHistoryDrawerOpen, setListeningHistoryDrawerOpen] = useState(false);
  const [writingHistoryDrawerOpen, setWritingHistoryDrawerOpen] = useState(false);
  const [quizHistoryLoading, setQuizHistoryLoading] = useState(false);
  const [listeningHistoryLoading, setListeningHistoryLoading] = useState(false);
  const [writingHistoryLoading, setWritingHistoryLoading] = useState(false);
  const [quizHistory, setQuizHistory] = useState<any[]>([]);
  const [listeningHistory, setListeningHistory] = useState<any[]>([]);
  const [writingHistory, setWritingHistory] = useState<any[]>([]);
  const [selectedQuizAttempt, setSelectedQuizAttempt] = useState<any | null>(null);
  const [selectedListeningAttempt, setSelectedListeningAttempt] = useState<any | null>(null);
  const [selectedWritingSubmission, setSelectedWritingSubmission] = useState<any | null>(null);
  const [gradeModalOpen, setGradeModalOpen] = useState(false);
  const [gradingItem, setGradingItem] = useState<any | null>(null);
  const [gradeForm] = Form.useForm();
  const [progressDetailDrawerOpen, setProgressDetailDrawerOpen] = useState(false);
  const [selectedLessonDetail, setSelectedLessonDetail] = useState<any | null>(null);
  const [progressStatistics, setProgressStatistics] = useState<any | null>(null);
  const [statisticsLoading, setStatisticsLoading] = useState(false);

  const canAccess = 
    isAdmin ||
    permissions.canViewProgress ||
    permissions.canViewProgressSalesStaff ||
    permissions.canViewProgressTeacher;

  useEffect(() => {
    if (!canAccess) {
      setError('Không có quyền truy cập!');
      return;
    }

    if (!userId || !courseId) {
      setError('Thiếu thông tin học viên hoặc khóa học!');
      return;
    }

    const fetchDetail = async () => {
      setLoading(true);
      setError(null);
      try {
        // Fetch progress lessons (includes user and course info)
        const progressRes: any = await progressApi.getStudentCourseLessons(Number(userId), Number(courseId));

        const lessons = progressRes?.data || [];
        setDetailLessons(lessons);

        // Set student and course info from progress API response
        const user = progressRes?.user;
        const course = progressRes?.course;
        
        setStudentInfo({
          userName: user?.full_name || 'N/A',
          courseTitle: course?.title || 'N/A',
        });
      } catch (err: any) {
        setError(err?.response?.data?.message || 'Không thể tải dữ liệu tiến độ!');
      } finally {
        setLoading(false);
      }
    };

    fetchDetail();
  }, [userId, courseId, canAccess]);

  if (!canAccess) {
    return (
      <Card>
        <Alert message="Không có quyền truy cập!" type="error" />
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <Alert message={error} type="error" />
        <Button 
          type="primary" 
          icon={<ArrowLeftOutlined />} 
          onClick={() => navigate('/progress')}
          style={{ marginTop: 16 }}
        >
          Quay lại
        </Button>
      </Card>
    );
  }

  const columns = [
    {
      title: 'Bài học',
      key: 'title',
      render: (_: any, record: any) => (
        <div>
          <div style={{ fontWeight: 600 }}>{record.title || 'N/A'}</div>
          <div style={{ color: '#888', fontSize: '12px' }}>Thứ tự: {record.order_index || 'N/A'}</div>
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'status',
      render: (_: any, record: any) => {
        const status = record.status || 'not_started';
        const colorMap: Record<string, string> = {
          completed: 'green',
          in_progress: 'gold',
          not_started: 'default',
        };
        const labelMap: Record<string, string> = {
          completed: 'Hoàn thành',
          in_progress: 'Đang học',
          not_started: 'Chưa bắt đầu',
        };
        return <Tag color={colorMap[status]}>{labelMap[status] || status}</Tag>;
      },
    },
    {
      title: 'Tiến độ',
      key: 'progress_percent',
      render: (_: any, record: any) => (
        <Tag color="blue">{record.progress_percent || 0}%</Tag>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      render: (_: any, record: any) => (
        <Space>
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => handleViewProgressDetail(record)}
          >
            Xem chi tiết tiến độ
          </Button>
          <Button
            size="small"
            icon={<HistoryOutlined />}
            onClick={() => handleViewQuizHistory(record.lesson_id)}
          >
            Lịch sử Quiz
          </Button>
          <Button
            size="small"
            icon={<HistoryOutlined />}
            onClick={() => handleViewListeningHistory(record.lesson_id)}
          >
            Lịch sử Nghe
          </Button>
          <Button
            size="small"
            icon={<HistoryOutlined />}
            onClick={() => handleViewWritingHistory(record.lesson_id)}
          >
            Lịch sử Viết
          </Button>
        </Space>
      ),
    },
  ];

  const handleViewQuizHistory = async (lessonId: number) => {
    if (!userId) return;
    setQuizHistoryDrawerOpen(true);
    setQuizHistoryLoading(true);
    try {
      const res: any = await progressApi.getQuizAttemptHistory(Number(userId), lessonId);
      setQuizHistory(res?.data || []);
    } catch (err: any) {
      console.error('Error fetching quiz history:', err);
    } finally {
      setQuizHistoryLoading(false);
    }
  };

  const handleViewListeningHistory = async (lessonId: number) => {
    if (!userId) return;
    // Tìm exercise_id từ lesson details
    const lesson = detailLessons.find((l) => l.lesson_id === lessonId);
    const listeningDetail = lesson?.details?.find((d: any) => d.content_type === 'listening');
    if (!listeningDetail?.content_id) {
      message.warning('Không tìm thấy bài nghe trong bài học này');
      return;
    }
    setListeningHistoryDrawerOpen(true);
    setListeningHistoryLoading(true);
    try {
      const res: any = await progressApi.getListeningAttemptHistory(Number(userId), listeningDetail.content_id);
      setListeningHistory(res?.data || []);
    } catch (err: any) {
      console.error('Error fetching listening history:', err);
    } finally {
      setListeningHistoryLoading(false);
    }
  };

  const handleViewWritingHistory = async (lessonId: number) => {
    if (!userId) return;
    setWritingHistoryDrawerOpen(true);
    setWritingHistoryLoading(true);
    try {
      const res: any = await progressApi.getWritingSubmissionHistory(Number(userId), lessonId);
      setWritingHistory(res?.data || []);
    } catch (err: any) {
      console.error('Error fetching writing history:', err);
    } finally {
      setWritingHistoryLoading(false);
    }
  };

  const handleViewProgressDetail = async (record: any) => {
    if (!userId) return;
    setSelectedLessonDetail(record);
    setProgressDetailDrawerOpen(true);
    setStatisticsLoading(true);
    try {
      const res: any = await progressApi.getLessonProgressStatistics(Number(userId), record.lesson_id);
      setProgressStatistics(res?.data || null);
    } catch (err: any) {
      console.error('Error fetching progress statistics:', err);
      setProgressStatistics(null);
    } finally {
      setStatisticsLoading(false);
    }
  };

  const renderProgressDetailContent = () => {
    if (!selectedLessonDetail) return null;

    const details = selectedLessonDetail.details || [];
    if (details.length === 0) {
      return (
        <div style={{ padding: '16px', color: '#999', textAlign: 'center' }}>
          Chưa có chi tiết tiến độ
        </div>
      );
    }

    const contentTypeMap: Record<string, string> = {
      vocabulary: 'Từ vựng',
      listening: 'Nghe',
      quiz: 'Quiz',
      video: 'Video',
      pdf: 'PDF',
      writing: 'Viết',
    };

    const statusMap: Record<string, string> = {
      completed: 'Hoàn thành',
      in_progress: 'Đang học',
      not_started: 'Chưa bắt đầu',
    };

    return (
      <div>
        <Descriptions column={1} bordered style={{ marginBottom: 16 }}>
          <Descriptions.Item label="Bài học">
            {selectedLessonDetail.title || 'N/A'}
          </Descriptions.Item>
          <Descriptions.Item label="Thứ tự">
            {selectedLessonDetail.order_index || 'N/A'}
          </Descriptions.Item>
          <Descriptions.Item label="Trạng thái">
            <Tag color={selectedLessonDetail.status === 'completed' ? 'green' : selectedLessonDetail.status === 'in_progress' ? 'gold' : 'default'}>
              {statusMap[selectedLessonDetail.status] || selectedLessonDetail.status || 'Chưa bắt đầu'}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Tiến độ">
            <Tag color="blue">{selectedLessonDetail.progress_percent || 0}%</Tag>
          </Descriptions.Item>
        </Descriptions>

        {/* Statistics Section */}
        {progressStatistics && (
          <>
            <Divider orientation="left">Thống kê tiến độ theo loại nội dung</Divider>
            <Spin spinning={statisticsLoading}>
              <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
                <Col xs={24} sm={12} md={8} lg={8}>
                  <Card size="small">
                    <Statistic
                      title="Từ vựng"
                      value={progressStatistics.vocabulary?.total || 0}
                      suffix={`/ ${progressStatistics.vocabulary?.completed || 0} hoàn thành`}
                    />
                    <div style={{ marginTop: 8 }}>
                      <Tag color="green">{progressStatistics.vocabulary?.completed || 0} Hoàn thành</Tag>
                      <Tag color="gold">{progressStatistics.vocabulary?.in_progress || 0} Đang học</Tag>
                      <Tag color="default">{progressStatistics.vocabulary?.not_started || 0} Chưa bắt đầu</Tag>
                    </div>
                  </Card>
                </Col>
                <Col xs={24} sm={12} md={8} lg={8}>
                  <Card size="small">
                    <Statistic
                      title="Nghe"
                      value={progressStatistics.listening?.total || 0}
                      suffix={`/ ${progressStatistics.listening?.completed || 0} hoàn thành`}
                    />
                    <div style={{ marginTop: 8 }}>
                      <Tag color="green">{progressStatistics.listening?.completed || 0} Hoàn thành</Tag>
                      <Tag color="gold">{progressStatistics.listening?.in_progress || 0} Đang học</Tag>
                      <Tag color="default">{progressStatistics.listening?.not_started || 0} Chưa bắt đầu</Tag>
                    </div>
                  </Card>
                </Col>
                <Col xs={24} sm={12} md={8} lg={8}>
                  <Card size="small">
                    <Statistic
                      title="Quiz"
                      value={progressStatistics.quiz?.total || 0}
                      suffix={`/ ${progressStatistics.quiz?.completed || 0} hoàn thành`}
                    />
                    <div style={{ marginTop: 8 }}>
                      <Tag color="green">{progressStatistics.quiz?.completed || 0} Hoàn thành</Tag>
                      <Tag color="gold">{progressStatistics.quiz?.in_progress || 0} Đang học</Tag>
                      <Tag color="default">{progressStatistics.quiz?.not_started || 0} Chưa bắt đầu</Tag>
                    </div>
                  </Card>
                </Col>
                <Col xs={24} sm={12} md={8} lg={8}>
                  <Card size="small">
                    <Statistic
                      title="Video"
                      value={progressStatistics.video?.total || 0}
                      suffix={`/ ${progressStatistics.video?.completed || 0} hoàn thành`}
                    />
                    <div style={{ marginTop: 8 }}>
                      <Tag color="green">{progressStatistics.video?.completed || 0} Hoàn thành</Tag>
                      <Tag color="gold">{progressStatistics.video?.in_progress || 0} Đang học</Tag>
                      <Tag color="default">{progressStatistics.video?.not_started || 0} Chưa bắt đầu</Tag>
                    </div>
                  </Card>
                </Col>
                <Col xs={24} sm={12} md={8} lg={8}>
                  <Card size="small">
                    <Statistic
                      title="PDF"
                      value={progressStatistics.pdf?.total || 0}
                      suffix={`/ ${progressStatistics.pdf?.completed || 0} hoàn thành`}
                    />
                    <div style={{ marginTop: 8 }}>
                      <Tag color="green">{progressStatistics.pdf?.completed || 0} Hoàn thành</Tag>
                      <Tag color="gold">{progressStatistics.pdf?.in_progress || 0} Đang học</Tag>
                      <Tag color="default">{progressStatistics.pdf?.not_started || 0} Chưa bắt đầu</Tag>
                    </div>
                  </Card>
                </Col>
                <Col xs={24} sm={12} md={8} lg={8}>
                  <Card size="small">
                    <Statistic
                      title="Viết"
                      value={progressStatistics.writing?.total || 0}
                      suffix={`/ ${progressStatistics.writing?.completed || 0} hoàn thành`}
                    />
                    <div style={{ marginTop: 8 }}>
                      <Tag color="green">{progressStatistics.writing?.completed || 0} Hoàn thành</Tag>
                      <Tag color="gold">{progressStatistics.writing?.in_progress || 0} Đang học</Tag>
                      <Tag color="default">{progressStatistics.writing?.not_started || 0} Chưa bắt đầu</Tag>
                    </div>
                  </Card>
                </Col>
              </Row>
            </Spin>
          </>
        )}

        <Divider orientation="left">Chi tiết tiến độ</Divider>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {details.map((d: any, idx: number) => (
            <Card key={idx} size="small">
              <Space direction="vertical" size="small" style={{ width: '100%' }}>
                <Space>
                  <span style={{ fontWeight: 500 }}>
                    {contentTypeMap[d.content_type] || d.content_type || 'N/A'}
                  </span>
                  {d.content_id && (
                    <span style={{ color: '#888', fontSize: '12px' }}>#{d.content_id}</span>
                  )}
                </Space>
                <Space>
                  {typeof d.progress_percent === 'number' && (
                    <Tag color="blue">{d.progress_percent}%</Tag>
                  )}
                  {d.status && (
                    <Tag color={d.status === 'completed' ? 'green' : d.status === 'in_progress' ? 'gold' : 'default'}>
                      {statusMap[d.status] || d.status}
                    </Tag>
                  )}
                  {d.updated_at && (
                    <span style={{ color: '#888', fontSize: '12px' }}>
                      Cập nhật: {formatVietnamTimestamp(d.updated_at)}
                    </span>
                  )}
                </Space>
              </Space>
            </Card>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Button 
            icon={<ArrowLeftOutlined />} 
            onClick={() => navigate('/progress')}
            style={{ marginBottom: 16 }}
          >
            Quay lại
          </Button>
          <Title level={2}>Chi tiết tiến độ học tập</Title>
          {studentInfo && (
            <Text type="secondary">
              Học viên: <strong>{studentInfo.userName}</strong> - Khóa học: <strong>{studentInfo.courseTitle}</strong>
            </Text>
          )}
        </div>
      </div>

      <Card>
        <Spin spinning={loading}>
          {detailLessons.length === 0 && !loading ? (
            <Alert message="Không có dữ liệu tiến độ" type="info" />
          ) : (
            <Table
              rowKey="lesson_id"
              dataSource={detailLessons}
              columns={columns}
              pagination={false}
            />
          )}
        </Spin>
      </Card>

      {/* Progress Detail Drawer */}
      <Drawer
        title={`Chi tiết tiến độ: ${selectedLessonDetail?.title || ''}`}
        width={900}
        open={progressDetailDrawerOpen}
        onClose={() => {
          setProgressDetailDrawerOpen(false);
          setSelectedLessonDetail(null);
          setProgressStatistics(null);
        }}
      >
        {renderProgressDetailContent()}
      </Drawer>

      {/* Quiz History Drawer */}
      <Drawer
        title="Lịch sử làm bài Quiz"
        width={800}
        open={quizHistoryDrawerOpen}
        onClose={() => {
          setQuizHistoryDrawerOpen(false);
          setSelectedQuizAttempt(null);
        }}
      >
        <Spin spinning={quizHistoryLoading}>
          {quizHistory.length === 0 ? (
            <Alert message="Chưa có lịch sử làm bài quiz" type="info" />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {quizHistory.map((attemptSet: any, index: number) => (
                <Card key={attemptSet.attempt_set_id} size="small">
                  <Descriptions column={1} size="small" bordered>
                    <Descriptions.Item label="Lần làm bài">
                      Lần {quizHistory.length - index}
                    </Descriptions.Item>
                    <Descriptions.Item label="Thời gian">
                      {formatVietnamTimestamp(attemptSet.created_at)}
                    </Descriptions.Item>
                    <Descriptions.Item label="Tổng số câu">
                      {attemptSet.total_questions || 0}
                    </Descriptions.Item>
                    <Descriptions.Item label="Số câu đúng">
                      {attemptSet.correct_count || 0}
                    </Descriptions.Item>
                    <Descriptions.Item label="Điểm trung bình">
                      <Tag color={attemptSet.average_score >= 80 ? 'green' : attemptSet.average_score >= 60 ? 'gold' : 'red'}>
                        {attemptSet.average_score?.toFixed(2) || 0}%
                      </Tag>
                    </Descriptions.Item>
                  </Descriptions>
                  
                  <Button
                    type="link"
                    icon={<EyeOutlined />}
                    onClick={() => setSelectedQuizAttempt(attemptSet)}
                    style={{ marginTop: 12 }}
                  >
                    Xem chi tiết
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </Spin>
      </Drawer>

      {/* Listening History Drawer */}
      <Drawer
        title="Lịch sử làm bài Nghe"
        width={800}
        open={listeningHistoryDrawerOpen}
        onClose={() => {
          setListeningHistoryDrawerOpen(false);
          setSelectedListeningAttempt(null);
        }}
      >
        <Spin spinning={listeningHistoryLoading}>
          {listeningHistory.length === 0 ? (
            <Alert message="Chưa có lịch sử làm bài nghe" type="info" />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {listeningHistory.map((attemptSet: any, index: number) => (
                <Card key={attemptSet.attempt_set_id} size="small">
                  <Descriptions column={1} size="small" bordered>
                    <Descriptions.Item label="Lần làm bài">
                      Lần {listeningHistory.length - index}
                    </Descriptions.Item>
                    <Descriptions.Item label="Thời gian">
                      {formatVietnamTimestamp(attemptSet.created_at)}
                    </Descriptions.Item>
                    <Descriptions.Item label="Tổng số câu">
                      {attemptSet.total_questions || 0}
                    </Descriptions.Item>
                    <Descriptions.Item label="Số câu đúng">
                      {attemptSet.correct_count || 0}
                    </Descriptions.Item>
                    <Descriptions.Item label="Độ chính xác">
                      <Tag color={attemptSet.accuracy_percent >= 80 ? 'green' : attemptSet.accuracy_percent >= 60 ? 'gold' : 'red'}>
                        {attemptSet.accuracy_percent?.toFixed(2) || 0}%
                      </Tag>
                    </Descriptions.Item>
                  </Descriptions>
                  
                  <Button
                    type="link"
                    icon={<EyeOutlined />}
                    onClick={() => setSelectedListeningAttempt(attemptSet)}
                    style={{ marginTop: 12 }}
                  >
                    Xem chi tiết
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </Spin>
      </Drawer>

      {/* Writing History Drawer */}
      <Drawer
        title="Lịch sử làm bài Viết"
        width={800}
        open={writingHistoryDrawerOpen}
        onClose={() => {
          setWritingHistoryDrawerOpen(false);
          setSelectedWritingSubmission(null);
        }}
      >
        <Spin spinning={writingHistoryLoading}>
          {writingHistory.length === 0 ? (
            <Alert message="Chưa có lịch sử làm bài viết" type="info" />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {writingHistory.map((submission: any) => (
                <Card key={submission.submission_id} size="small">
                  <Descriptions column={1} size="small" bordered>
                    <Descriptions.Item label="Bài tập">
                      {submission.writing_exercises?.title || 'N/A'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Thời gian nộp">
                      {formatVietnamTimestamp(submission.submitted_at)}
                    </Descriptions.Item>
                    <Descriptions.Item label="Số từ">
                      {submission.word_count || 0}
                    </Descriptions.Item>
                    <Descriptions.Item label="Trạng thái">
                      <Tag color={submission.status === 'reviewed' ? 'green' : submission.status === 'submitted' ? 'blue' : 'default'}>
                        {submission.status === 'reviewed' ? 'Đã chấm' : submission.status === 'submitted' ? 'Đã nộp' : submission.status}
                      </Tag>
                    </Descriptions.Item>
                    {submission.grade !== null && (
                      <Descriptions.Item label="Điểm">
                        <Tag color={submission.grade >= 80 ? 'green' : submission.grade >= 60 ? 'gold' : 'red'}>
                          {submission.grade?.toFixed(2) || 0}
                        </Tag>
                      </Descriptions.Item>
                    )}
                  </Descriptions>
                  
                  <Button
                    type="link"
                    icon={<EyeOutlined />}
                    onClick={() => setSelectedWritingSubmission(submission)}
                    style={{ marginTop: 12 }}
                  >
                    Xem chi tiết
                  </Button>
                  {permissions.canViewProgressTeacher && (
                    <Button
                      style={{ marginTop: 8 }}
                      onClick={() => {
                        setGradingItem(submission);
                        gradeForm.setFieldsValue({
                          grade: submission.grade ?? undefined,
                          feedback: submission.feedback ?? '',
                        });
                        setGradeModalOpen(true);
                      }}
                    >
                      {submission.status === 'reviewed' ? 'Sửa điểm' : 'Chấm bài'}
                    </Button>
                  )}
                </Card>
              ))}
            </div>
          )}
        </Spin>
      </Drawer>

      {/* Quiz Attempt Detail Modal */}
      <Modal
        title="Chi tiết lần làm bài Quiz"
        open={selectedQuizAttempt !== null}
        onCancel={() => setSelectedQuizAttempt(null)}
        footer={[
          <Button key="close" onClick={() => setSelectedQuizAttempt(null)}>
            Đóng
          </Button>,
        ]}
        width={900}
      >
        {selectedQuizAttempt && (
          <div>
            <Descriptions column={1} bordered style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Thời gian">
                {formatVietnamTimestamp(selectedQuizAttempt.created_at)}
              </Descriptions.Item>
              <Descriptions.Item label="Tổng số câu">
                {selectedQuizAttempt.total_questions || 0}
              </Descriptions.Item>
              <Descriptions.Item label="Số câu đúng">
                {selectedQuizAttempt.correct_count || 0}
              </Descriptions.Item>
              <Descriptions.Item label="Điểm trung bình">
                <Tag color={selectedQuizAttempt.average_score >= 80 ? 'green' : selectedQuizAttempt.average_score >= 60 ? 'gold' : 'red'}>
                  {selectedQuizAttempt.average_score?.toFixed(2) || 0}%
                </Tag>
              </Descriptions.Item>
            </Descriptions>

            <Divider orientation="left">Chi tiết từng câu</Divider>
            <Table
              size="small"
              dataSource={selectedQuizAttempt.quiz_attempts || []}
              rowKey="attempt_id"
              pagination={false}
              columns={[
                {
                  title: 'Câu hỏi',
                  key: 'question',
                  render: (_: any, record: any) => (
                    <div>
                      <div style={{ fontWeight: 500 }}>
                        {record.quizzes?.question || 'N/A'}
                      </div>
                      <div style={{ color: '#888', fontSize: '12px' }}>
                        Thứ tự: {record.quizzes?.order_index || 'N/A'}
                      </div>
                    </div>
                  ),
                },
                {
                  title: 'Câu trả lời',
                  key: 'user_answer',
                  render: (_: any, record: any) => (
                    <div>
                      {record.user_answer ? (
                        Array.isArray(record.user_answer) ? (
                          record.user_answer.join(', ')
                        ) : (
                          String(record.user_answer)
                        )
                      ) : (
                        '-'
                      )}
                    </div>
                  ),
                },
                {
                  title: 'Kết quả',
                  key: 'is_correct',
                  render: (_: any, record: any) => (
                    <Tag color={record.is_correct ? 'green' : 'red'}>
                      {record.is_correct ? 'Đúng' : 'Sai'}
                    </Tag>
                  ),
                },
                {
                  title: 'Điểm',
                  key: 'score_percent',
                  render: (_: any, record: any) => (
                    <Tag color="blue">
                      {record.score_percent?.toFixed(2) || 0}%
                    </Tag>
                  ),
                },
              ]}
            />
          </div>
        )}
      </Modal>

      {/* Listening Attempt Detail Modal */}
      <Modal
        title="Chi tiết lần làm bài Nghe"
        open={selectedListeningAttempt !== null}
        onCancel={() => setSelectedListeningAttempt(null)}
        footer={[
          <Button key="close" onClick={() => setSelectedListeningAttempt(null)}>
            Đóng
          </Button>,
        ]}
        width={900}
      >
        {selectedListeningAttempt && (
          <div>
            <Descriptions column={1} bordered style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Thời gian">
                {formatVietnamTimestamp(selectedListeningAttempt.created_at)}
              </Descriptions.Item>
              <Descriptions.Item label="Tổng số câu">
                {selectedListeningAttempt.total_questions || 0}
              </Descriptions.Item>
              <Descriptions.Item label="Số câu đúng">
                {selectedListeningAttempt.correct_count || 0}
              </Descriptions.Item>
              <Descriptions.Item label="Độ chính xác">
                <Tag color={selectedListeningAttempt.accuracy_percent >= 80 ? 'green' : selectedListeningAttempt.accuracy_percent >= 60 ? 'gold' : 'red'}>
                  {selectedListeningAttempt.accuracy_percent?.toFixed(2) || 0}%
                </Tag>
              </Descriptions.Item>
            </Descriptions>

            <Divider orientation="left">Chi tiết từng câu</Divider>
            <Table
              size="small"
              dataSource={selectedListeningAttempt.listening_answers || []}
              rowKey="answer_id"
              pagination={false}
              columns={[
                {
                  title: 'Câu hỏi',
                  key: 'question',
                  render: (_: any, record: any) => (
                    <div>
                      <div style={{ fontWeight: 500 }}>
                        {record.listening_questions?.question || 'N/A'}
                      </div>
                      <div style={{ color: '#888', fontSize: '12px' }}>
                        Thứ tự: {record.listening_questions?.order_index || 'N/A'}
                      </div>
                    </div>
                  ),
                },
                {
                  title: 'Câu trả lời',
                  key: 'user_answer',
                  render: (_: any, record: any) => (
                    <div>
                      {record.user_answer ? (
                        Array.isArray(record.user_answer) ? (
                          record.user_answer.join(', ')
                        ) : (
                          String(record.user_answer)
                        )
                      ) : (
                        '-'
                      )}
                    </div>
                  ),
                },
                {
                  title: 'Kết quả',
                  key: 'is_correct',
                  render: (_: any, record: any) => (
                    <Tag color={record.is_correct ? 'green' : 'red'}>
                      {record.is_correct ? 'Đúng' : 'Sai'}
                    </Tag>
                  ),
                },
              ]}
            />
          </div>
        )}
      </Modal>

      {/* Writing Submission Detail Modal */}
      <Modal
        title="Chi tiết bài viết"
        open={selectedWritingSubmission !== null}
        onCancel={() => setSelectedWritingSubmission(null)}
        footer={[
          <Button key="close" onClick={() => setSelectedWritingSubmission(null)}>
            Đóng
          </Button>,
        ]}
        width={900}
      >
        {selectedWritingSubmission && (
          <div>
            <Descriptions column={1} bordered style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Bài tập">
                {selectedWritingSubmission.writing_exercises?.title || 'N/A'}
              </Descriptions.Item>
              <Descriptions.Item label="Đề bài">
                {selectedWritingSubmission.writing_exercises?.prompt || 'N/A'}
              </Descriptions.Item>
              <Descriptions.Item label="Thời gian nộp">
                {formatVietnamTimestamp(selectedWritingSubmission.submitted_at)}
              </Descriptions.Item>
              <Descriptions.Item label="Số từ">
                {selectedWritingSubmission.word_count || 0}
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <Tag color={selectedWritingSubmission.status === 'reviewed' ? 'green' : selectedWritingSubmission.status === 'submitted' ? 'blue' : 'default'}>
                  {selectedWritingSubmission.status === 'reviewed' ? 'Đã chấm' : selectedWritingSubmission.status === 'submitted' ? 'Đã nộp' : selectedWritingSubmission.status}
                </Tag>
              </Descriptions.Item>
              {selectedWritingSubmission.grade !== null && (
                <Descriptions.Item label="Điểm">
                  <Tag color={selectedWritingSubmission.grade >= 80 ? 'green' : selectedWritingSubmission.grade >= 60 ? 'gold' : 'red'}>
                    {selectedWritingSubmission.grade?.toFixed(2) || 0}
                  </Tag>
                </Descriptions.Item>
              )}
              {selectedWritingSubmission.feedback && (
                <Descriptions.Item label="Nhận xét">
                  {selectedWritingSubmission.feedback}
                </Descriptions.Item>
              )}
            </Descriptions>

            <Divider orientation="left">Nội dung bài viết</Divider>
            <div style={{ padding: '16px', background: '#f5f5f5', borderRadius: '4px', whiteSpace: 'pre-wrap' }}>
              {selectedWritingSubmission.content || 'N/A'}
            </div>

            {selectedWritingSubmission.file_url && (
              <>
                <Divider orientation="left">File đính kèm</Divider>
                <a href={selectedWritingSubmission.file_url} target="_blank" rel="noreferrer">
                  Xem file
                </a>
              </>
            )}
          </div>
        )}
      </Modal>

      {/* Writing Grade Modal (teacher) */}
      <Modal
        title="Chấm bài viết"
        open={gradeModalOpen}
        onCancel={() => {
          setGradeModalOpen(false);
          setGradingItem(null);
        }}
        onOk={() => gradeForm.submit()}
        okText="Lưu điểm"
      >
        <Form
          form={gradeForm}
          layout="vertical"
          onFinish={async (values) => {
            if (!gradingItem) return;
            try {
              await (progressApi as any); // keep types happy if needed
              await (require('../../services/api') as any).lessonsApi.gradeWritingSubmission(
                gradingItem.submission_id,
                {
                  grade: Number(values.grade || 0),
                  feedback: values.feedback || '',
                },
              );
              message.success('Đã chấm bài');
              // Cập nhật lại history sau khi chấm
              if (userId && selectedLessonDetail) {
                const res: any = await progressApi.getWritingSubmissionHistory(
                  Number(userId),
                  selectedLessonDetail.lesson_id,
                );
                setWritingHistory(res?.data || []);
              }
              setGradeModalOpen(false);
              setGradingItem(null);
            } catch (err: any) {
              message.error(
                err?.response?.data?.message || 'Không thể lưu điểm, vui lòng thử lại',
              );
            }
          }}
        >
          <Form.Item
            name="grade"
            label="Điểm"
            rules={[{ required: true, message: 'Vui lòng nhập điểm' }]}
          >
            <Input type="number" min={0} max={100} />
          </Form.Item>
          <Form.Item name="feedback" label="Nhận xét">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ProgressDetailPage;

