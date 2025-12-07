import React, { useState } from 'react';
import { Card, Table, Button, Input, Space, Tag, Modal, Form, Select, message, Tabs, Row, Col, Statistic, InputNumber } from 'antd';
import { PlusOutlined, SearchOutlined, EditOutlined, UserOutlined, DollarOutlined, FileTextOutlined, BellOutlined, PhoneOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { usersApi, paymentsApi, coursesApi } from '../../services/api';
import type { User, Payment, Course } from '../../types';
 
import DashboardStats from '../../components/common/DashboardStats';

const { Search } = Input;
const { TabPane } = Tabs;
const { TextArea } = Input;

const SalesStaffPage: React.FC = () => {
  const [searchText, setSearchText] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();

  // Fetch students
  const { data: studentsData, isLoading: studentsLoading } = useQuery({
    queryKey: ['students', currentPage, pageSize, searchText],
    queryFn: () => usersApi.getStudents({
      page: currentPage,
      limit: pageSize,
      search: searchText || undefined,
    }),
  });

  // Fetch payments
  const { data: paymentsData, isLoading: paymentsLoading } = useQuery({
    queryKey: ['payments', currentPage, pageSize],
    queryFn: () => paymentsApi.getAll({
      page: currentPage,
      limit: pageSize,
    }),
  });

  // Fetch courses
  const { data: coursesData } = useQuery({
    queryKey: ['courses'],
    queryFn: () => coursesApi.getAll(),
  });

  const students = (studentsData as any)?.data || [];
  const studentsTotal = (studentsData as any)?.total || 0;
  const payments = (paymentsData as any)?.data || [];
  const paymentsTotal = (paymentsData as any)?.total || 0;
  const courses = (coursesData as any)?.data || [];

  // Create payment mutation
  const createPaymentMutation = useMutation({
    mutationFn: paymentsApi.create,
    onSuccess: () => {
      message.success('Ghi nhận thanh toán thành công!');
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      setIsModalVisible(false);
      form.resetFields();
    },
    onError: () => {
      message.error('Ghi nhận thanh toán thất bại!');
    },
  });

  // Update payment mutation
  const updatePaymentMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => paymentsApi.update(id, data),
    onSuccess: () => {
      message.success('Cập nhật thanh toán thành công!');
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      setIsModalVisible(false);
      form.resetFields();
      setEditingPayment(null);
    },
    onError: () => {
      message.error('Cập nhật thanh toán thất bại!');
    },
  });

  // Update payment status mutation
  const updatePaymentStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => paymentsApi.updateStatus(id, status),
    onSuccess: () => {
      message.success('Cập nhật trạng thái thanh toán thành công!');
      queryClient.invalidateQueries({ queryKey: ['payments'] });
    },
    onError: () => {
      message.error('Cập nhật trạng thái thanh toán thất bại!');
    },
  });

  const handleCreatePayment = () => {
    setEditingPayment(null);
    setIsModalVisible(true);
    form.resetFields();
  };

  const handleEditPayment = (payment: Payment) => {
    setEditingPayment(payment);
    setIsModalVisible(true);
    form.setFieldsValue({
      user_id: payment.user_id,
      course_id: payment.course_id,
      amount: payment.amount,
      payment_method: payment.payment_method,
      payment_status: payment.payment_status,
      payment_note: payment.payment_note,
    });
  };

  const handleStatusChange = (id: number, status: string) => {
    updatePaymentStatusMutation.mutate({ id, status });
  };

  const handleSubmit = async (values: any) => {
    if (editingPayment) {
      updatePaymentMutation.mutate({ id: editingPayment.payment_id, data: values });
    } else {
      createPaymentMutation.mutate(values);
    }
  };

  const studentColumns = [
    {
      title: 'Avatar',
      dataIndex: 'avatar_url',
      key: 'avatar',
      width: 80,
      render: () => (
        <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
          <UserOutlined className="text-gray-500" />
        </div>
      ),
    },
    {
      title: 'Họ tên',
      dataIndex: 'full_name',
      key: 'full_name',
      sorter: true,
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
      sorter: true,
    },
    {
      title: 'Số điện thoại',
      dataIndex: 'phone',
      key: 'phone',
    },
    {
      title: 'Khóa học đã đăng ký',
      key: 'registrations',
      render: (record: any) => (
        <Space>
          {record.registrations?.map((reg: any, index: number) => (
            <Tag key={index} color="blue">
              {reg.courses?.title}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Tag color={status === 'active' ? 'green' : status === 'inactive' ? 'orange' : 'red'}>
          {status === 'active' ? 'Hoạt động' : status === 'inactive' ? 'Không hoạt động' : 'Bị khóa'}
        </Tag>
      ),
    },
    {
      title: 'Hành động',
      key: 'actions',
      width: 120,
      render: () => (
        <Space>
          <Button
            type="text"
            icon={<PhoneOutlined />}
            onClick={() => message.info('Chức năng gọi điện đang phát triển')}
            title="Gọi điện"
          />
          <Button
            type="text"
            icon={<BellOutlined />}
            onClick={() => message.info('Chức năng gửi thông báo đang phát triển')}
            title="Gửi thông báo"
          />
        </Space>
      ),
    },
  ];

  const paymentColumns = [
    {
      title: 'Mã giao dịch',
      dataIndex: 'payment_id',
      key: 'payment_id',
    },
    {
      title: 'Học viên',
      dataIndex: 'user_id',
      key: 'user',
      render: (userId: number) => {
        const student = students.find((s: User) => s.user_id === userId);
        return student ? student.full_name : 'N/A';
      },
    },
    {
      title: 'Khóa học',
      dataIndex: 'course_id',
      key: 'course',
      render: (courseId: number) => {
        const course = courses.find((c: Course) => c.course_id === courseId);
        return course ? course.title : 'N/A';
      },
    },
    {
      title: 'Số tiền',
      dataIndex: 'amount',
      key: 'amount',
      render: (amount: number) => `${amount.toLocaleString()} VNĐ`,
    },
    {
      title: 'Phương thức',
      dataIndex: 'payment_method',
      key: 'payment_method',
      render: (method: string) => (
        <Tag color="blue">{method}</Tag>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'payment_status',
      key: 'payment_status',
      render: (status: string, record: Payment) => (
        <Select
          value={status}
          onChange={(value) => handleStatusChange(record.payment_id, value)}
          style={{ width: 120 }}
        >
          <Select.Option value="pending">Chờ xử lý</Select.Option>
          <Select.Option value="completed">Hoàn thành</Select.Option>
          <Select.Option value="failed">Thất bại</Select.Option>
          <Select.Option value="refunded">Hoàn tiền</Select.Option>
        </Select>
      ),
    },
    {
      title: 'Ngày thanh toán',
      dataIndex: 'paid_at',
      key: 'paid_at',
      render: (date: string) => date ? new Date(date).toLocaleDateString('vi-VN') : 'N/A',
    },
    {
      title: 'Hành động',
      key: 'actions',
      width: 100,
      render: (record: Payment) => (
        <Space>
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => handleEditPayment(record)}
            title="Chỉnh sửa"
          />
        </Space>
      ),
    },
  ];

  const mockStats = {
    totalStudents: studentsTotal,
    totalRevenue: payments.reduce((sum: number, p: Payment) => sum + p.amount, 0),
    pendingPayments: payments.filter((p: Payment) => p.payment_status === 'pending').length,
    completedPayments: payments.filter((p: Payment) => p.payment_status === 'completed').length,
    activeStudents: students.filter((s: any) => s.status === 'active').length,
    totalRegistrations: students.reduce((sum: number, s: any) => sum + (s.registrations?.length || 0), 0),
    monthlyRevenue: 25000000,
    conversionRate: 78,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Quản lý học viên & Thanh toán</h1>
        <p className="text-gray-600">Quản lý học viên, đăng ký, thanh toán và hỗ trợ hành chính</p>
      </div>

      {/* Sales Statistics */}
      <DashboardStats stats={mockStats} />

      {/* Main Content */}
      <Card>
        <Tabs defaultActiveKey="students">
          <TabPane tab="👥 Quản lý học viên" key="students">
            <div className="mb-4">
              <Search
                placeholder="Tìm kiếm học viên theo tên hoặc email..."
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
                onClick={() => message.info('Chức năng thêm học viên đang phát triển')}
              >
                Thêm học viên mới
              </Button>
              <Space>
                <Button icon={<FileTextOutlined />}>
                  Ghi danh khóa học
                </Button>
                <Button icon={<BellOutlined />}>
                  Gửi thông báo hàng loạt
                </Button>
              </Space>
            </div>

            <Table
              columns={studentColumns}
              dataSource={students}
              loading={studentsLoading}
              rowKey="user_id"
              pagination={{
                current: currentPage,
                pageSize: pageSize,
                total: studentsTotal,
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total, range) =>
                  `${range[0]}-${range[1]} của ${total} học viên`,
                onChange: (page, size) => {
                  setCurrentPage(page);
                  setPageSize(size || 10);
                },
              }}
            />
          </TabPane>

          <TabPane tab="💰 Quản lý thanh toán" key="payments">
            <div className="mb-4">
              <Search
                placeholder="Tìm kiếm thanh toán..."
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
                onClick={handleCreatePayment}
              >
                Ghi nhận thanh toán
              </Button>
              <Space>
                <Button icon={<DollarOutlined />}>
                  Báo cáo doanh thu
                </Button>
                <Button icon={<FileTextOutlined />}>
                  Xuất hóa đơn
                </Button>
              </Space>
            </div>

            <Table
              columns={paymentColumns}
              dataSource={payments}
              loading={paymentsLoading}
              rowKey="payment_id"
              pagination={{
                current: currentPage,
                pageSize: pageSize,
                total: paymentsTotal,
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total, range) =>
                  `${range[0]}-${range[1]} của ${total} giao dịch`,
                onChange: (page, size) => {
                  setCurrentPage(page);
                  setPageSize(size || 10);
                },
              }}
            />
          </TabPane>

          <TabPane tab="📝 Ghi danh khóa học" key="registrations">
            <div className="space-y-4">
              <div className="flex justify-between">
                <h3 className="text-lg font-semibold">Ghi danh học viên vào khóa học</h3>
                <Button type="primary" icon={<PlusOutlined />}>
                  Ghi danh mới
                </Button>
              </div>
              
              <Card>
                <Form layout="inline" className="mb-4">
                  <Form.Item label="Học viên">
                    <Select placeholder="Chọn học viên" style={{ width: 200 }}>
                      {students.map((student: User) => (
                        <Select.Option key={student.user_id} value={student.user_id}>
                          {student.full_name}
                        </Select.Option>
                      ))}
                    </Select>
                  </Form.Item>
                  <Form.Item label="Khóa học">
                    <Select placeholder="Chọn khóa học" style={{ width: 200 }}>
                      {courses.map((course: Course) => (
                        <Select.Option key={course.course_id} value={course.course_id}>
                          {course.title}
                        </Select.Option>
                      ))}
                    </Select>
                  </Form.Item>
                  <Form.Item>
                    <Button type="primary">Ghi danh</Button>
                  </Form.Item>
                </Form>
                
                <Table
                  columns={[
                    { title: 'Học viên', dataIndex: 'student', key: 'student' },
                    { title: 'Khóa học', dataIndex: 'course', key: 'course' },
                    { title: 'Ngày ghi danh', dataIndex: 'date', key: 'date' },
                    { title: 'Trạng thái', dataIndex: 'status', key: 'status' },
                    {
                      title: 'Hành động',
                      key: 'actions',
                      render: () => (
                        <Space>
                          <Button size="small">Xem</Button>
                          <Button size="small" type="primary">Cập nhật</Button>
                        </Space>
                      ),
                    },
                  ]}
                  dataSource={[
                    {
                      key: '1',
                      student: 'Nguyễn Văn A',
                      course: 'IELTS Foundation',
                      date: '2024-01-15',
                      status: 'Đã ghi danh',
                    },
                    {
                      key: '2',
                      student: 'Trần Thị B',
                      course: 'TOEIC Advanced',
                      date: '2024-01-16',
                      status: 'Chờ xác nhận',
                    },
                  ]}
                />
              </Card>
            </div>
          </TabPane>

          <TabPane tab="📞 Hỗ trợ học viên" key="support">
            <Row gutter={[16, 16]}>
              <Col span={12}>
                <Card title="Chat hỗ trợ">
                  <div className="space-y-4">
                    <div className="p-3 bg-blue-50 rounded">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium">Nguyễn Văn A</p>
                          <p className="text-sm text-gray-600">Tôi không thể truy cập bài học...</p>
                          <p className="text-xs text-gray-500">2 phút trước</p>
                        </div>
                        <Tag color="blue">Mới</Tag>
                      </div>
                    </div>
                    <div className="p-3 bg-gray-50 rounded">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium">Trần Thị B</p>
                          <p className="text-sm text-gray-600">Khi nào có lớp học tiếp theo?</p>
                          <p className="text-xs text-gray-500">15 phút trước</p>
                        </div>
                        <Tag color="green">Đã trả lời</Tag>
                      </div>
                    </div>
                  </div>
                </Card>
              </Col>
              <Col span={12}>
                <Card title="Thông báo">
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
                          <p className="font-medium">Khóa học mới: TOEIC Advanced</p>
                          <p className="text-sm text-gray-600">Đăng ký ngay để nhận ưu đãi</p>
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

          <TabPane tab="📈 Báo cáo" key="reports">
            <Row gutter={[16, 16]}>
              <Col span={8}>
                <Card title="Doanh thu theo tháng">
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span>Tháng 1/2024</span>
                      <span className="font-medium">25,000,000 VNĐ</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Tháng 12/2023</span>
                      <span className="font-medium">22,500,000 VNĐ</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Tháng 11/2023</span>
                      <span className="font-medium">20,000,000 VNĐ</span>
                    </div>
                  </div>
                </Card>
              </Col>
              <Col span={8}>
                <Card title="Tỷ lệ chuyển đổi">
                  <div className="text-center">
                    <Statistic title="Tỷ lệ đăng ký" value={78} suffix="%" />
                    <Statistic title="Tỷ lệ hoàn thành" value={85} suffix="%" />
                    <Statistic title="Tỷ lệ hài lòng" value={92} suffix="%" />
                  </div>
                </Card>
              </Col>
              <Col span={8}>
                <Card title="Học viên mới">
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span>Tuần này</span>
                      <span className="font-medium text-green-600">+12</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Tháng này</span>
                      <span className="font-medium text-green-600">+45</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Tổng học viên</span>
                      <span className="font-medium">{studentsTotal}</span>
                    </div>
                  </div>
                </Card>
              </Col>
            </Row>
          </TabPane>
        </Tabs>
      </Card>

      {/* Create/Edit Payment Modal */}
      <Modal
        title={editingPayment ? 'Chỉnh sửa thanh toán' : 'Ghi nhận thanh toán mới'}
        open={isModalVisible}
        onCancel={() => {
          setIsModalVisible(false);
          form.resetFields();
          setEditingPayment(null);
        }}
        footer={null}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          <Form.Item
            name="user_id"
            label="Học viên"
            rules={[{ required: true, message: 'Vui lòng chọn học viên!' }]}
          >
            <Select placeholder="Chọn học viên">
              {students.map((student: User) => (
                <Select.Option key={student.user_id} value={student.user_id}>
                  {student.full_name} - {student.email}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="course_id"
            label="Khóa học"
            rules={[{ required: true, message: 'Vui lòng chọn khóa học!' }]}
          >
            <Select placeholder="Chọn khóa học">
              {courses.map((course: Course) => (
                <Select.Option key={course.course_id} value={course.course_id}>
                  {course.title} - {course.price.toLocaleString()} VNĐ
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="amount"
            label="Số tiền (VNĐ)"
            rules={[{ required: true, message: 'Vui lòng nhập số tiền!' }]}
          >
            <InputNumber
              style={{ width: '100%' }}
              formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={value => value!.replace(/\$\s?|(,*)/g, '')}
            />
          </Form.Item>

          <Form.Item
            name="payment_method"
            label="Phương thức thanh toán"
            rules={[{ required: true, message: 'Vui lòng chọn phương thức thanh toán!' }]}
          >
            <Select>
              <Select.Option value="credit_card">Thẻ tín dụng</Select.Option>
              <Select.Option value="momo">MoMo</Select.Option>
              <Select.Option value="zalopay">ZaloPay</Select.Option>
              <Select.Option value="bank_transfer">Chuyển khoản</Select.Option>
              <Select.Option value="cash">Tiền mặt</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="payment_status"
            label="Trạng thái thanh toán"
            rules={[{ required: true, message: 'Vui lòng chọn trạng thái!' }]}
          >
            <Select>
              <Select.Option value="pending">Chờ xử lý</Select.Option>
              <Select.Option value="completed">Hoàn thành</Select.Option>
              <Select.Option value="failed">Thất bại</Select.Option>
              <Select.Option value="refunded">Hoàn tiền</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="transaction_id"
            label="Mã giao dịch"
          >
            <Input placeholder="Nhập mã giao dịch từ cổng thanh toán" />
          </Form.Item>

          <Form.Item
            name="payment_note"
            label="Ghi chú"
          >
            <TextArea rows={3} placeholder="Ghi chú nội bộ..." />
          </Form.Item>

          <Form.Item className="mb-0">
            <Space>
              <Button
                type="primary"
                htmlType="submit"
                loading={createPaymentMutation.isPending || updatePaymentMutation.isPending}
              >
                {editingPayment ? 'Cập nhật' : 'Ghi nhận'}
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

export default SalesStaffPage;
