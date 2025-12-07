import React, { useState } from 'react';
import { Card, Table, Input, Button, Select, Space, Tag, Typography } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { paymentsApi, coursesApi } from '../../services/api';
import { useAuth, usePermissions } from '../../stores/authStore';
import { formatVietnamTimestamp } from '../../utils/timestamp.util';

const { Title } = Typography;
const { Option } = Select;

type Payment = {
  payment_id: number;
  user_id: number;
  course_id?: number;
  amount: number;
  currency: string;
  payment_method: string;
  payment_status: string;
  transaction_id?: string;
  gateway_transaction_code?: string;
  order_code?: string;
  bank_code?: string;
  card_type?: string;
  payment_url?: string;
  payment_note?: string;
  created_at: string;
  paid_at?: string;
  refund_at?: string;
  users?: {
    user_id: number;
    full_name: string;
    email: string;
  };
  courses?: {
    course_id: number;
    title: string;
    price: number;
  };
};

const PAGE_SIZE = 10;

const statusColors: Record<string, string> = {
  pending: 'orange',
  processing: 'blue',
  completed: 'green',
  failed: 'red',
  refunded: 'purple',
};

const statusLabels: Record<string, string> = {
  pending: 'Chờ xử lý',
  processing: 'Đang xử lý',
  completed: 'Hoàn thành',
  failed: 'Thất bại',
  refunded: 'Đã hoàn tiền',
};

const methodLabels: Record<string, string> = {
  credit_card: 'Thẻ tín dụng',
  momo: 'MoMo',
  zalopay: 'ZaloPay',
  bank_transfer: 'Chuyển khoản',
  vnpay: 'VNPay',
  cash: 'Tiền mặt',
};

const PaymentsPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const permissions = usePermissions();
  const canAccess = isAdmin || permissions.canManagePaymentsSalesStaff || permissions.canViewPayments;

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState<number | undefined>(undefined);

  const { data, isLoading } = useQuery({
    queryKey: ['payments', page, search, selectedCourseId],
    queryFn: () =>
      paymentsApi.getAll({
        page,
        limit: PAGE_SIZE,
        search: search || undefined,
        courseId: selectedCourseId,
      }),
    enabled: canAccess,
  });

  const { data: coursesData } = useQuery({
    queryKey: ['courses', 'for-payments-filter'],
    queryFn: () => coursesApi.getAll({ page: 1, limit: 1000 }),
  });

  const payments = (data as any)?.data || [];
  const total = (data as any)?.total || 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const onSearch = () => {
    setSearch(searchInput.trim());
    setPage(1);
  };

  const formatCurrency = (amount: number, currency: string = 'VND') => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: currency,
    }).format(Number(amount));
  };

  if (!canAccess) {
    return (
      <Card>
        <Title level={4}>Không có quyền truy cập!</Title>
      </Card>
    );
  }

  const columns = [
    {
      title: 'Mã thanh toán',
      dataIndex: 'payment_id',
      key: 'payment_id',
      width: 100,
    },
    {
      title: 'Học viên',
      key: 'user',
      width: 200,
      render: (_: any, record: Payment) => (
        <div>
          <div style={{ fontWeight: 600 }}>{record.users?.full_name || '-'}</div>
          <div style={{ color: '#888', fontSize: '12px' }}>{record.users?.email || '-'}</div>
        </div>
      ),
    },
    {
      title: 'Khóa học',
      key: 'course',
      width: 200,
      render: (_: any, record: Payment) => record.courses?.title || '-',
    },
    {
      title: 'Số tiền',
      dataIndex: 'amount',
      key: 'amount',
      width: 150,
      align: 'right' as const,
      render: (amount: number, record: Payment) => (
        <div style={{ fontWeight: 600, color: '#1890ff' }}>
          {formatCurrency(amount, record.currency)}
        </div>
      ),
    },
    {
      title: 'Phương thức',
      dataIndex: 'payment_method',
      key: 'payment_method',
      width: 120,
      render: (method: string) => methodLabels[method] || method,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'payment_status',
      key: 'payment_status',
      width: 130,
      render: (status: string) => (
        <Tag color={statusColors[status] || 'default'}>
          {statusLabels[status] || status}
        </Tag>
      ),
    },
    {
      title: 'Mã giao dịch',
      dataIndex: 'transaction_id',
      key: 'transaction_id',
      width: 150,
      render: (id: string) => id || '-',
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 180,
      render: (date: string) => formatVietnamTimestamp(date),
    },
    {
      title: 'Ngày thanh toán',
      dataIndex: 'paid_at',
      key: 'paid_at',
      width: 180,
      render: (date: string) => formatVietnamTimestamp(date),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <Title level={2}>Quản lý thanh toán</Title>
        <p className="text-gray-600">Quản lý và theo dõi các giao dịch thanh toán</p>
      </div>

      <Card>
        <Space style={{ width: '100%', marginBottom: 16 }} align="start">
          <Input
            placeholder="Tìm theo tên hoặc email học viên"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              if (!e.target.value) {
                setSearch('');
                setPage(1);
              }
            }}
            onPressEnter={onSearch}
            allowClear
            style={{ width: 300 }}
          />
          <Button type="primary" icon={<SearchOutlined />} onClick={onSearch}>
            Tìm kiếm
          </Button>
          <Select
            allowClear
            placeholder="Lọc theo khóa học"
            style={{ minWidth: 280 }}
            value={selectedCourseId}
            onChange={(v) => {
              setSelectedCourseId(v);
              setPage(1);
            }}
            showSearch
            filterOption={(input, option) => {
              const label = option?.children;
              const text = typeof label === 'string' ? label : String(label ?? '');
              return text.toLowerCase().includes(input.toLowerCase());
            }}
          >
            {((coursesData as any)?.data || []).map((course: any) => (
              <Option key={course.course_id} value={course.course_id}>
                {course.title}
              </Option>
            ))}
          </Select>
        </Space>

        <Table
          rowKey="payment_id"
          loading={isLoading}
          dataSource={payments}
          columns={columns}
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total,
            showTotal: () => `Trang ${page}/${totalPages || 1} - Tổng: ${total} giao dịch`,
            onChange: (p) => setPage(p),
          }}
          scroll={{ x: 'max-content' }}
        />
      </Card>
    </div>
  );
};

export default PaymentsPage;
