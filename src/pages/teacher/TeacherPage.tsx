import React, { useState } from 'react';
import { Card, Table, Button, Input, Space, Tag, Modal, Form, Select, message, Tabs, Row, Col, Statistic, Progress, Upload } from 'antd';
import { PlusOutlined, SearchOutlined, EditOutlined, BookOutlined, TrophyOutlined, UploadOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { coursesApi, usersApi, classesApi } from '../../services/api';
import type { Course } from '../../types';
 
import DashboardStats from '../../components/common/DashboardStats';

const { Search } = Input;
const { TabPane } = Tabs;
const { TextArea } = Input;

const TeacherPage: React.FC = () => {
  const [searchText, setSearchText] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingLesson, setEditingLesson] = useState<any>(null);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();

  // Fetch teacher's courses
  const { data: coursesData, isLoading: coursesLoading } = useQuery({
    queryKey: ['teacher-courses', currentPage, pageSize, searchText],
    queryFn: () => coursesApi.getAll({
      page: currentPage,
      limit: pageSize,
      search: searchText || undefined,
    }),
  });

  // Fetch teacher's classes
  const { data: classesData } = useQuery({
    queryKey: ['teacher-classes'],
    queryFn: () => classesApi.getAll(),
  });

  // Fetch students in teacher's classes
  const { data: studentsData } = useQuery({
    queryKey: ['teacher-students'],
    queryFn: () => usersApi.getAll({ role: 'student' }),
  });

  const courses = (coursesData as any)?.data || [];
  const coursesTotal = (coursesData as any)?.total || 0;
  const classes = (classesData as any)?.data || [];
  const students = (studentsData as any)?.data || [];

  // Create lesson mutation
  const createLessonMutation = useMutation({
    mutationFn: () => {
      // Mock API call - replace with actual API
      return Promise.resolve({ success: true });
    },
    onSuccess: () => {
      message.success('Tạo bài học thành công!');
      queryClient.invalidateQueries({ queryKey: ['teacher-courses'] });
      setIsModalVisible(false);
      form.resetFields();
    },
    onError: () => {
      message.error('Tạo bài học thất bại!');
    },
  });

  const handleCreateLesson = () => {
    setEditingLesson(null);
    setIsModalVisible(true);
    form.resetFields();
  };

  // Removed unused handleEditLesson

  const handleSubmit = async (values: any) => {
    if (editingLesson) {
      message.info('Chức năng cập nhật bài học đang phát triển');
    } else {
      createLessonMutation.mutate(values);
    }
  };

  const courseColumns = [
    {
      title: 'Hình ảnh',
      dataIndex: 'image_url',
      key: 'image',
      width: 100,
      render: () => (
        <div className="w-16 h-12 bg-gray-200 rounded flex items-center justify-center">
          <BookOutlined className="text-gray-500" />
        </div>
      ),
    },
    {
      title: 'Tên khóa học',
      dataIndex: 'title',
      key: 'title',
      sorter: true,
    },
    {
      title: 'Mức độ',
      dataIndex: 'level',
      key: 'level',
      render: (level: string) => (
        <Tag color={level === 'beginner' ? 'green' : level === 'intermediate' ? 'orange' : 'red'}>
          {level === 'beginner' ? 'Cơ bản' : level === 'intermediate' ? 'Trung bình' : 'Nâng cao'}
        </Tag>
      ),
    },
    {
      title: 'Số bài học',
      key: 'lessons_count',
      render: () => Math.floor(Math.random() * 20) + 5,
    },
    {
      title: 'Học viên',
      key: 'students_count',
      render: () => Math.floor(Math.random() * 50) + 10,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Tag color={status === 'active' ? 'green' : status === 'inactive' ? 'orange' : 'gray'}>
          {status === 'active' ? 'Hoạt động' : status === 'inactive' ? 'Không hoạt động' : 'Bản nháp'}
        </Tag>
      ),
    },
    {
      title: 'Hành động',
      key: 'actions',
      width: 150,
      render: () => (
        <Space>
          <Button
            type="text"
            icon={<BookOutlined />}
            onClick={() => message.info('Chức năng xem bài học đang phát triển')}
            title="Xem bài học"
          />
          <Button
            type="text"
            icon={<PlusOutlined />}
            onClick={() => message.info('Chức năng thêm bài học đang phát triển')}
            title="Thêm bài học"
          />
        </Space>
      ),
    },
  ];

  const mockStats = {
    totalCourses: coursesTotal,
    totalStudents: students.length,
    totalClasses: classes.length,
    completedLessons: 45,
    pendingGrading: 8,
    averageRating: 4.8,
    monthlyHours: 120,
    studentSatisfaction: 92,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Giảng dạy & Quản lý lớp học</h1>
        <p className="text-gray-600">Soạn bài, giảng dạy, theo dõi học viên và chấm bài</p>
      </div>

      {/* Teacher Statistics */}
      <DashboardStats stats={mockStats} />

      {/* Main Content */}
      <Card>
        <Tabs defaultActiveKey="courses">
          <TabPane tab="📚 Khóa học của tôi" key="courses">
            <div className="mb-4">
              <Search
                placeholder="Tìm kiếm khóa học..."
                allowClear
                enterButton={<SearchOutlined />}
                size="large"
                onSearch={setSearchText}
                onChange={(e) => !e.target.value && setSearchText('')}
              />
            </div>

            <div className="mb-4 flex justify-between">
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => message.info('Chức năng tạo khóa học đang phát triển')}
              >
                Tạo khóa học mới
              </Button>
              <Space>
                <Button icon={<BookOutlined />}>
                  Quản lý bài học
                </Button>
                <Button icon={<TrophyOutlined />}>
                  Chấm bài
                </Button>
              </Space>
            </div>

            <Table
              columns={courseColumns}
              dataSource={courses}
              loading={coursesLoading}
              rowKey="course_id"
              pagination={{
                current: currentPage,
                pageSize: pageSize,
                total: coursesTotal,
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total, range) =>
                  `${range[0]}-${range[1]} của ${total} khóa học`,
                onChange: (page, size) => {
                  setCurrentPage(page);
                  setPageSize(size || 10);
                },
              }}
            />
          </TabPane>

          <TabPane tab="📘 Soạn bài học" key="lessons">
            <div className="space-y-4">
              <div className="flex justify-between">
                <h3 className="text-lg font-semibold">Bài học của tôi</h3>
                <Button type="primary" icon={<PlusOutlined />} onClick={handleCreateLesson}>
                  Tạo bài học mới
                </Button>
              </div>
              
              <Card>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
                    <div className="flex items-center space-x-3">
                      <BookOutlined className="text-blue-500" />
                      <div>
                        <p className="font-medium">IELTS Foundation - Lesson 1: Introduction</p>
                        <p className="text-sm text-gray-500">Khóa học: IELTS Foundation • Trạng thái: Đã hoàn thành</p>
                        <div className="flex items-center space-x-4 mt-2">
                          <span className="text-xs text-gray-500">📚 5 từ vựng</span>
                          <span className="text-xs text-gray-500">🎧 2 bài nghe</span>
                          <span className="text-xs text-gray-500">✍️ 1 bài viết</span>
                        </div>
                      </div>
                    </div>
                    <Space>
                      <Button size="small" icon={<PlayCircleOutlined />}>Xem</Button>
                      <Button size="small" type="primary" icon={<EditOutlined />}>Chỉnh sửa</Button>
                    </Space>
                  </div>
                  
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
                    <div className="flex items-center space-x-3">
                      <BookOutlined className="text-orange-500" />
                      <div>
                        <p className="font-medium">TOEIC Advanced - Lesson 5: Business Communication</p>
                        <p className="text-sm text-gray-500">Khóa học: TOEIC Advanced • Trạng thái: Đang soạn</p>
                        <div className="flex items-center space-x-4 mt-2">
                          <span className="text-xs text-gray-500">📚 3 từ vựng</span>
                          <span className="text-xs text-gray-500">🎧 1 bài nghe</span>
                          <span className="text-xs text-gray-500">❓ 0 câu hỏi</span>
                        </div>
                      </div>
                    </div>
                    <Space>
                      <Button size="small" icon={<PlayCircleOutlined />}>Xem</Button>
                      <Button size="small" type="primary" icon={<EditOutlined />}>Tiếp tục</Button>
                    </Space>
                  </div>
                </div>
              </Card>
            </div>
          </TabPane>

          <TabPane tab="🏫 Lớp học của tôi" key="classes">
            <div className="space-y-4">
              <div className="flex justify-between">
                <h3 className="text-lg font-semibold">Lịch giảng dạy</h3>
                <Button type="primary" icon={<PlusOutlined />}>
                  Tạo lớp học mới
                </Button>
              </div>
              
              <Row gutter={[16, 16]}>
                <Col span={12}>
                  <Card title="Lớp học Online" className="h-full">
                    <div className="space-y-3">
                      <div className="p-3 bg-blue-50 rounded">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium">IELTS Speaking Practice</p>
                            <p className="text-sm text-gray-600">Thứ 2, 19:00 - 21:00</p>
                            <p className="text-sm text-gray-600">Học viên: 15/20</p>
                          </div>
                          <Tag color="green">Đang diễn ra</Tag>
                        </div>
                        <div className="mt-2">
                          <Button size="small" type="primary">Tham gia</Button>
                          <Button size="small" className="ml-2">Điểm danh</Button>
                        </div>
                      </div>
                      <div className="p-3 bg-gray-50 rounded">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium">TOEIC Listening</p>
                            <p className="text-sm text-gray-600">Thứ 4, 19:00 - 21:00</p>
                            <p className="text-sm text-gray-600">Học viên: 18/20</p>
                          </div>
                          <Tag color="blue">Sắp diễn ra</Tag>
                        </div>
                        <div className="mt-2">
                          <Button size="small" type="primary">Chuẩn bị</Button>
                          <Button size="small" className="ml-2">Xem danh sách</Button>
                        </div>
                      </div>
                    </div>
                  </Card>
                </Col>
                <Col span={12}>
                  <Card title="Lớp thi Offline" className="h-full">
                    <div className="space-y-3">
                      <div className="p-3 bg-green-50 rounded">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium">IELTS Mock Test</p>
                            <p className="text-sm text-gray-600">Thứ 7, 08:00 - 12:00</p>
                            <p className="text-sm text-gray-600">Địa điểm: Phòng A101</p>
                            <p className="text-sm text-gray-600">Thí sinh: 25/30</p>
                          </div>
                          <Tag color="orange">Đã hoàn thành</Tag>
                        </div>
                        <div className="mt-2">
                          <Button size="small" type="primary">Chấm bài</Button>
                          <Button size="small" className="ml-2">Xem kết quả</Button>
                        </div>
                      </div>
                      <div className="p-3 bg-gray-50 rounded">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium">TOEIC Final Exam</p>
                            <p className="text-sm text-gray-600">Chủ nhật, 08:00 - 12:00</p>
                            <p className="text-sm text-gray-600">Địa điểm: Phòng B202</p>
                            <p className="text-sm text-gray-600">Thí sinh: 20/25</p>
                          </div>
                          <Tag color="blue">Sắp diễn ra</Tag>
                        </div>
                        <div className="mt-2">
                          <Button size="small" type="primary">Chuẩn bị</Button>
                          <Button size="small" className="ml-2">Danh sách thí sinh</Button>
                        </div>
                      </div>
                    </div>
                  </Card>
                </Col>
              </Row>
            </div>
          </TabPane>

          <TabPane tab="✍️ Chấm bài" key="grading">
            <div className="space-y-4">
              <div className="flex justify-between">
                <h3 className="text-lg font-semibold">Bài tập chờ chấm</h3>
                <Button type="primary" icon={<TrophyOutlined />}>
                  Chấm hàng loạt
                </Button>
              </div>
              
              <Card>
                <Table
                  columns={[
                    { title: 'Học viên', dataIndex: 'student', key: 'student' },
                    { title: 'Bài tập', dataIndex: 'exercise', key: 'exercise' },
                    { title: 'Ngày nộp', dataIndex: 'submitted', key: 'submitted' },
                    { title: 'Số từ', dataIndex: 'words', key: 'words' },
                    { title: 'Trạng thái', dataIndex: 'status', key: 'status' },
                    {
                      title: 'Hành động',
                      key: 'actions',
                      render: () => (
                        <Space>
                          <Button size="small" type="primary">Chấm bài</Button>
                          <Button size="small">Xem</Button>
                        </Space>
                      ),
                    },
                  ]}
                  dataSource={[
                    {
                      key: '1',
                      student: 'Nguyễn Văn A',
                      exercise: 'IELTS Writing Task 1',
                      submitted: '2024-01-15',
                      words: 180,
                      status: 'Chờ chấm',
                    },
                    {
                      key: '2',
                      student: 'Trần Thị B',
                      exercise: 'TOEIC Writing Practice',
                      submitted: '2024-01-16',
                      words: 220,
                      status: 'Chờ chấm',
                    },
                    {
                      key: '3',
                      student: 'Lê Văn C',
                      exercise: 'IELTS Writing Task 2',
                      submitted: '2024-01-14',
                      words: 195,
                      status: 'Đã chấm',
                    },
                  ]}
                />
              </Card>
            </div>
          </TabPane>

          <TabPane tab="📈 Tiến độ học viên" key="progress">
            <Row gutter={[16, 16]}>
              <Col span={12}>
                <Card title="Tiến độ theo khóa học">
                  <div className="space-y-4">
                    <div>
                      <div className="flex justify-between mb-2">
                        <span>IELTS Foundation</span>
                        <span>78%</span>
                      </div>
                      <Progress percent={78} strokeColor="#52c41a" />
                    </div>
                    <div>
                      <div className="flex justify-between mb-2">
                        <span>TOEIC Advanced</span>
                        <span>65%</span>
                      </div>
                      <Progress percent={65} strokeColor="#1890ff" />
                    </div>
                    <div>
                      <div className="flex justify-between mb-2">
                        <span>Business English</span>
                        <span>92%</span>
                      </div>
                      <Progress percent={92} strokeColor="#722ed1" />
                    </div>
                  </div>
                </Card>
              </Col>
              <Col span={12}>
                <Card title="Thống kê học viên">
                  <div className="space-y-4">
                    <Statistic title="Tổng học viên" value={156} />
                    <Statistic title="Học viên tích cực" value={142} />
                    <Statistic title="Tỷ lệ hoàn thành" value={85} suffix="%" />
                    <Statistic title="Điểm trung bình" value={8.2} suffix="/10" />
                  </div>
                </Card>
              </Col>
            </Row>
          </TabPane>

          <TabPane tab="💬 Giao tiếp" key="communication">
            <Row gutter={[16, 16]}>
              <Col span={12}>
                <Card title="Chat với học viên">
                  <div className="space-y-4">
                    <div className="p-3 bg-blue-50 rounded">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium">Nguyễn Văn A</p>
                          <p className="text-sm text-gray-600">Thầy ơi, em không hiểu bài này...</p>
                          <p className="text-xs text-gray-500">2 phút trước</p>
                        </div>
                        <Tag color="blue">Mới</Tag>
                      </div>
                    </div>
                    <div className="p-3 bg-gray-50 rounded">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium">Trần Thị B</p>
                          <p className="text-sm text-gray-600">Cảm ơn thầy đã giải thích!</p>
                          <p className="text-xs text-gray-500">15 phút trước</p>
                        </div>
                        <Tag color="green">Đã trả lời</Tag>
                      </div>
                    </div>
                  </div>
                </Card>
              </Col>
              <Col span={12}>
                <Card title="Thông báo lớp học">
                  <div className="space-y-4">
                    <div className="p-3 bg-yellow-50 rounded">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium">Lịch thi IELTS Mock Test</p>
                          <p className="text-sm text-gray-600">Thứ 7, 08:00 - 12:00</p>
                          <p className="text-xs text-gray-500">1 giờ trước</p>
                        </div>
                        <Tag color="orange">Quan trọng</Tag>
                      </div>
                    </div>
                    <div className="p-3 bg-green-50 rounded">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium">Bài tập mới đã được giao</p>
                          <p className="text-sm text-gray-600">IELTS Writing Task 2</p>
                          <p className="text-xs text-gray-500">2 giờ trước</p>
                        </div>
                        <Tag color="green">Tin tức</Tag>
                      </div>
                    </div>
                  </div>
                </Card>
              </Col>
            </Row>
          </TabPane>
        </Tabs>
      </Card>

      {/* Create/Edit Lesson Modal */}
      <Modal
        title={editingLesson ? 'Chỉnh sửa bài học' : 'Tạo bài học mới'}
        open={isModalVisible}
        onCancel={() => {
          setIsModalVisible(false);
          form.resetFields();
          setEditingLesson(null);
        }}
        footer={null}
        width={800}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          <Form.Item
            name="course_id"
            label="Khóa học"
            rules={[{ required: true, message: 'Vui lòng chọn khóa học!' }]}
          >
            <Select placeholder="Chọn khóa học">
              {courses.map((course: Course) => (
                <Select.Option key={course.course_id} value={course.course_id}>
                  {course.title}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="title"
            label="Tiêu đề bài học"
            rules={[{ required: true, message: 'Vui lòng nhập tiêu đề!' }]}
          >
            <Input placeholder="Nhập tiêu đề bài học..." />
          </Form.Item>

          <Form.Item
            name="content"
            label="Nội dung bài học"
          >
            <TextArea rows={6} placeholder="Nhập nội dung bài học..." />
          </Form.Item>

          <Form.Item label="Tài liệu đính kèm">
            <Upload
              name="file"
              listType="picture-card"
              showUploadList={false}
            >
              <div>
                <UploadOutlined />
                <div style={{ marginTop: 8 }}>Upload</div>
              </div>
            </Upload>
          </Form.Item>

          <Form.Item className="mb-0">
            <Space>
              <Button
                type="primary"
                htmlType="submit"
                loading={createLessonMutation.isPending}
              >
                {editingLesson ? 'Cập nhật' : 'Tạo mới'}
              </Button>
              <Button onClick={() => setIsModalVisible(false)}>
                Hủy
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default TeacherPage;
