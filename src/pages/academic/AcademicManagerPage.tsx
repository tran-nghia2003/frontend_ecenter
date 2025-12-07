import React, { useState } from 'react';
import { Card, Table, Button, Input, Space, Tag, Modal, Form, Select, message, Popconfirm, Tabs, Row, Col, Statistic, Upload, InputNumber } from 'antd';
import { PlusOutlined, SearchOutlined, EditOutlined, DeleteOutlined, BookOutlined, TeamOutlined, TrophyOutlined, UploadOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { coursesApi, usersApi } from '../../services/api';
import type { Course, User } from '../../types';
import DashboardStats from '../../components/common/DashboardStats';

const { Search } = Input;
const { TabPane } = Tabs;
const { TextArea } = Input;

const AcademicManagerPage: React.FC = () => {
  const [searchText, setSearchText] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();

  // Fetch courses
  const { data: coursesData, isLoading } = useQuery({
    queryKey: ['courses', currentPage, pageSize, searchText],
    queryFn: () => coursesApi.getAll({
      page: currentPage,
      limit: pageSize,
      search: searchText || undefined,
    }),
  });

  // Fetch teachers
  const { data: teachersData } = useQuery({
    queryKey: ['teachers'],
    queryFn: () => usersApi.getAll({ role: 'teacher' }),
  });

  const courses = (coursesData as any)?.data || [];
  const total = (coursesData as any)?.total || 0;
  const teachers = (teachersData as any)?.data || [];

  // Create course mutation
  const createCourseMutation = useMutation({
    mutationFn: coursesApi.create,
    onSuccess: () => {
      message.success('Tạo khóa học thành công!');
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      setIsModalVisible(false);
      form.resetFields();
    },
    onError: () => {
      message.error('Tạo khóa học thất bại!');
    },
  });

  // Update course mutation
  const updateCourseMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => coursesApi.update(id, data),
    onSuccess: () => {
      message.success('Cập nhật khóa học thành công!');
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      setIsModalVisible(false);
      form.resetFields();
      setEditingCourse(null);
    },
    onError: () => {
      message.error('Cập nhật khóa học thất bại!');
    },
  });

  // Delete course mutation
  const deleteCourseMutation = useMutation({
    mutationFn: coursesApi.delete,
    onSuccess: () => {
      message.success('Xóa khóa học thành công!');
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
    onError: () => {
      message.error('Xóa khóa học thất bại!');
    },
  });

  const handleCreate = () => {
    setEditingCourse(null);
    setIsModalVisible(true);
    form.resetFields();
  };

  const handleEdit = (course: Course) => {
    setEditingCourse(course);
    setIsModalVisible(true);
    form.setFieldsValue({
      title: course.title,
      description: course.description,
      price: course.price,
      level: course.level,
      duration_weeks: course.duration_weeks,
      language: course.language,
      zalo_link: course.zalo_link,
      status: course.status,
      teacher_id: course.teacher_id,
    });
  };

  const handleDelete = (id: number) => {
    deleteCourseMutation.mutate(id);
  };

  const handleSubmit = async (values: any) => {
    if (editingCourse) {
      updateCourseMutation.mutate({ id: editingCourse.course_id, data: values });
    } else {
      createCourseMutation.mutate(values);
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
      title: 'Giá (VNĐ)',
      dataIndex: 'price',
      key: 'price',
      render: (price: number) => price.toLocaleString(),
    },
    {
      title: 'Thời lượng (tuần)',
      dataIndex: 'duration_weeks',
      key: 'duration_weeks',
    },
    {
      title: 'Giáo viên',
      dataIndex: 'teacher_id',
      key: 'teacher',
      render: (teacherId: number) => {
        const teacher = teachers.find((t: User) => t.user_id === teacherId);
        return teacher ? teacher.full_name : 'Chưa phân công';
      },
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
      render: (record: Course) => (
        <Space>
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
            title="Chỉnh sửa"
          />
          <Button
            type="text"
            icon={<TeamOutlined />}
            onClick={() => message.info('Chức năng phân công giáo viên đang phát triển')}
            title="Phân công giáo viên"
          />
          <Popconfirm
            title="Bạn có chắc chắn muốn xóa khóa học này?"
            onConfirm={() => handleDelete(record.course_id)}
            okText="Xóa"
            cancelText="Hủy"
          >
            <Button
              type="text"
              danger
              icon={<DeleteOutlined />}
              title="Xóa"
            />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const mockStats = {
    totalCourses: total,
    totalStudents: 980,
    totalTeachers: teachers.length,
    totalRevenue: 125000000,
    activeClasses: 12,
    completedLessons: 2340,
    pendingReviews: 5,
    certificatesIssued: 156,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Quản lý học thuật</h1>
        <p className="text-gray-600">Quản lý khóa học, lớp học, giáo viên và nội dung giảng dạy</p>
      </div>

      {/* Academic Statistics */}
      <DashboardStats stats={mockStats} />

      {/* Main Content */}
      <Card>
        <Tabs defaultActiveKey="courses">
          <TabPane tab="📚 Quản lý khóa học" key="courses">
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
                onClick={handleCreate}
              >
                Tạo khóa học mới
              </Button>
              <Space>
                <Button icon={<TeamOutlined />}>
                  Phân công giáo viên
                </Button>
                <Button icon={<TrophyOutlined />}>
                  Duyệt chứng chỉ
                </Button>
              </Space>
            </div>

            <Table
              columns={courseColumns}
              dataSource={courses}
              loading={isLoading}
              rowKey="course_id"
              pagination={{
                current: currentPage,
                pageSize: pageSize,
                total: total,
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

          <TabPane tab="📘 Quản lý bài học" key="lessons">
            <div className="space-y-4">
              <div className="flex justify-between">
                <h3 className="text-lg font-semibold">Danh sách bài học</h3>
                <Button type="primary" icon={<PlusOutlined />}>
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
                        <p className="text-sm text-gray-500">Khóa học: IELTS Foundation • Trạng thái: Đã duyệt</p>
                      </div>
                    </div>
                    <Space>
                      <Button size="small">Xem</Button>
                      <Button size="small" type="primary">Chỉnh sửa</Button>
                    </Space>
                  </div>
                  
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
                    <div className="flex items-center space-x-3">
                      <BookOutlined className="text-orange-500" />
                      <div>
                        <p className="font-medium">TOEIC Advanced - Lesson 5: Business Communication</p>
                        <p className="text-sm text-gray-500">Khóa học: TOEIC Advanced • Trạng thái: Chờ duyệt</p>
                      </div>
                    </div>
                    <Space>
                      <Button size="small">Xem</Button>
                      <Button size="small" type="primary">Duyệt</Button>
                    </Space>
                  </div>
                </div>
              </Card>
            </div>
          </TabPane>

          <TabPane tab="🏫 Quản lý lớp học" key="classes">
            <div className="space-y-4">
              <div className="flex justify-between">
                <h3 className="text-lg font-semibold">Lịch lớp học</h3>
                <Button type="primary" icon={<PlusOutlined />}>
                  Tạo lớp học mới
                </Button>
              </div>
              
              <Row gutter={[16, 16]}>
                <Col span={8}>
                  <Card title="Lớp học Online" className="h-full">
                    <div className="space-y-3">
                      <div className="p-3 bg-blue-50 rounded">
                        <p className="font-medium">IELTS Speaking Practice</p>
                        <p className="text-sm text-gray-600">Thứ 2, 19:00 - 21:00</p>
                        <p className="text-sm text-gray-600">Giáo viên: Nguyễn Văn A</p>
                        <Tag color="green">Đang diễn ra</Tag>
                      </div>
                      <div className="p-3 bg-gray-50 rounded">
                        <p className="font-medium">TOEIC Listening</p>
                        <p className="text-sm text-gray-600">Thứ 4, 19:00 - 21:00</p>
                        <p className="text-sm text-gray-600">Giáo viên: Trần Thị B</p>
                        <Tag color="blue">Sắp diễn ra</Tag>
                      </div>
                    </div>
                  </Card>
                </Col>
                <Col span={8}>
                  <Card title="Lớp thi Offline" className="h-full">
                    <div className="space-y-3">
                      <div className="p-3 bg-green-50 rounded">
                        <p className="font-medium">IELTS Mock Test</p>
                        <p className="text-sm text-gray-600">Thứ 7, 08:00 - 12:00</p>
                        <p className="text-sm text-gray-600">Địa điểm: Phòng A101</p>
                        <Tag color="orange">Đã hoàn thành</Tag>
                      </div>
                      <div className="p-3 bg-gray-50 rounded">
                        <p className="font-medium">TOEIC Final Exam</p>
                        <p className="text-sm text-gray-600">Chủ nhật, 08:00 - 12:00</p>
                        <p className="text-sm text-gray-600">Địa điểm: Phòng B202</p>
                        <Tag color="blue">Sắp diễn ra</Tag>
                      </div>
                    </div>
                  </Card>
                </Col>
                <Col span={8}>
                  <Card title="Thống kê" className="h-full">
                    <div className="space-y-4">
                      <Statistic title="Lớp học tuần này" value={8} />
                      <Statistic title="Học viên tham gia" value={156} />
                      <Statistic title="Tỷ lệ điểm danh" value={92} suffix="%" />
                    </div>
                  </Card>
                </Col>
              </Row>
            </div>
          </TabPane>

          <TabPane tab="🎓 Duyệt chứng chỉ" key="certificates">
            <div className="space-y-4">
              <div className="flex justify-between">
                <h3 className="text-lg font-semibold">Danh sách chứng chỉ chờ duyệt</h3>
                <Button type="primary" icon={<TrophyOutlined />}>
                  Cấp chứng chỉ hàng loạt
                </Button>
              </div>
              
              <Card>
                <Table
                  columns={[
                    { title: 'Học viên', dataIndex: 'student', key: 'student' },
                    { title: 'Khóa học', dataIndex: 'course', key: 'course' },
                    { title: 'Điểm số', dataIndex: 'score', key: 'score' },
                    { title: 'Ngày hoàn thành', dataIndex: 'completed', key: 'completed' },
                    { title: 'Trạng thái', dataIndex: 'status', key: 'status' },
                    {
                      title: 'Hành động',
                      key: 'actions',
                      render: () => (
                        <Space>
                          <Button size="small" type="primary">Duyệt</Button>
                          <Button size="small">Từ chối</Button>
                        </Space>
                      ),
                    },
                  ]}
                  dataSource={[
                    {
                      key: '1',
                      student: 'Nguyễn Văn A',
                      course: 'IELTS Foundation',
                      score: 85,
                      completed: '2024-01-15',
                      status: 'Chờ duyệt',
                    },
                    {
                      key: '2',
                      student: 'Trần Thị B',
                      course: 'TOEIC Advanced',
                      score: 92,
                      completed: '2024-01-16',
                      status: 'Chờ duyệt',
                    },
                  ]}
                />
              </Card>
            </div>
          </TabPane>

          <TabPane tab="📊 Báo cáo & Thống kê" key="reports">
            <Row gutter={[16, 16]}>
              <Col span={12}>
                <Card title="Tiến độ học tập">
                  <div className="space-y-4">
                    <div>
                      <div className="flex justify-between mb-2">
                        <span>IELTS Foundation</span>
                        <span>78%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div className="bg-blue-500 h-2 rounded-full" style={{ width: '78%' }}></div>
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between mb-2">
                        <span>TOEIC Advanced</span>
                        <span>65%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div className="bg-green-500 h-2 rounded-full" style={{ width: '65%' }}></div>
                      </div>
                    </div>
                  </div>
                </Card>
              </Col>
              <Col span={12}>
                <Card title="Kết quả thi">
                  <div className="space-y-4">
                    <Statistic title="Điểm trung bình IELTS" value={7.2} suffix="/9" />
                    <Statistic title="Điểm trung bình TOEIC" value={785} suffix="/990" />
                    <Statistic title="Tỷ lệ đạt chuẩn" value={87} suffix="%" />
                  </div>
                </Card>
              </Col>
            </Row>
          </TabPane>
        </Tabs>
      </Card>

      {/* Create/Edit Course Modal */}
      <Modal
        title={editingCourse ? 'Chỉnh sửa khóa học' : 'Tạo khóa học mới'}
        open={isModalVisible}
        onCancel={() => {
          setIsModalVisible(false);
          form.resetFields();
          setEditingCourse(null);
        }}
        footer={null}
        width={800}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="title"
                label="Tên khóa học"
                rules={[{ required: true, message: 'Vui lòng nhập tên khóa học!' }]}
              >
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="level"
                label="Mức độ"
                rules={[{ required: true, message: 'Vui lòng chọn mức độ!' }]}
              >
                <Select>
                  <Select.Option value="beginner">Cơ bản</Select.Option>
                  <Select.Option value="intermediate">Trung bình</Select.Option>
                  <Select.Option value="advanced">Nâng cao</Select.Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="description"
            label="Mô tả"
          >
            <TextArea rows={4} />
          </Form.Item>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="price"
                label="Giá (VNĐ)"
                rules={[{ required: true, message: 'Vui lòng nhập giá!' }]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                  parser={value => value!.replace(/\$\s?|(,*)/g, '')}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="duration_weeks"
                label="Thời lượng (tuần)"
                rules={[{ required: true, message: 'Vui lòng nhập thời lượng!' }]}
              >
                <InputNumber min={1} max={52} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="language"
                label="Ngôn ngữ"
                rules={[{ required: true, message: 'Vui lòng chọn ngôn ngữ!' }]}
              >
                <Select>
                  <Select.Option value="en">Tiếng Anh</Select.Option>
                  <Select.Option value="vi">Tiếng Việt</Select.Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="zalo_link"
            label="Link Zalo"
            rules={[{ required: true, message: 'Vui lòng nhập link Zalo!' }]}
          >
            <Input placeholder="https://zalo.me/..." />
          </Form.Item>

          <Form.Item
            name="teacher_id"
            label="Giáo viên phụ trách"
          >
            <Select placeholder="Chọn giáo viên">
              {teachers.map((teacher: User) => (
                <Select.Option key={teacher.user_id} value={teacher.user_id}>
                  {teacher.full_name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="status"
            label="Trạng thái"
            rules={[{ required: true, message: 'Vui lòng chọn trạng thái!' }]}
          >
            <Select>
              <Select.Option value="active">Hoạt động</Select.Option>
              <Select.Option value="inactive">Không hoạt động</Select.Option>
              <Select.Option value="draft">Bản nháp</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item label="Hình ảnh khóa học">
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
                loading={createCourseMutation.isPending || updateCourseMutation.isPending}
              >
                {editingCourse ? 'Cập nhật' : 'Tạo mới'}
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

export default AcademicManagerPage;
