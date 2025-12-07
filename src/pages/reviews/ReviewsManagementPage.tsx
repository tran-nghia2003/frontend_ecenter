import React, { useMemo, useState } from 'react';
import { Card, Table, Tag, Space, Typography, Input, Button, Select, DatePicker, Modal, Avatar, Switch, Statistic, Row, Col } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { reviewsApi, coursesApi } from '../../services/api';
import { useAuth, usePermissions } from '../../stores/authStore';
import { formatVietnamTimestamp } from '../../utils/timestamp.util';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

type ReviewRecord = {
  review_id: number;
  user_id: number;
  course_id: number;
  rating: number;
  comment?: string;
  is_visible?: boolean;
  created_at: string;
  updated_at: string;
  users?: { user_id: number; full_name: string; email?: string; avatar_url?: string };
  courses?: { course_id: number; title: string };
};

const PAGE_SIZE = 10;

const ReviewsManagementPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const permissions = usePermissions();
  const canManage = isAdmin || permissions.canManageReviews;
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState<string | undefined>();
  const [courseId, setCourseId] = useState<number | undefined>();
  const [rating, setRating] = useState<number | undefined>();
  const [visible, setVisible] = useState<boolean | undefined>();
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);
  const [detail, setDetail] = useState<ReviewRecord | null>(null);

  const fromDate = useMemo(() => (dateRange ? dateRange[0].startOf('day').toISOString() : undefined), [dateRange]);
  const toDate = useMemo(() => (dateRange ? dateRange[1].endOf('day').toISOString() : undefined), [dateRange]);

  if (!canManage) {
    return (
      <Card>
        <Title level={4}>Không có quyền truy cập!</Title>
      </Card>
    );
  }

  const { data, isLoading } = useQuery({
    queryKey: ['reviews-manage', page, search, courseId, rating, visible, fromDate, toDate],
    queryFn: () =>
      reviewsApi.getAll({
        page,
        limit: PAGE_SIZE,
        search,
        courseId,
        rating,
        is_visible: visible,
        fromDate,
        toDate,
      }),
  });

  const { data: stats } = useQuery({
    queryKey: ['reviews-stats', courseId],
    queryFn: () => reviewsApi.getStats(courseId),
  });

  const { data: courses } = useQuery({
    queryKey: ['courses', 'for-reviews-filter'],
    queryFn: () => coursesApi.getAll({ page: 1, limit: 1000 }),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, is_visible }: { id: number; is_visible: boolean }) =>
      reviewsApi.toggleVisibility(id, is_visible),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviews-manage'] });
      queryClient.invalidateQueries({ queryKey: ['reviews-stats'] });
    },
  });

  const list = (data as any)?.data || [];
  const total = (data as any)?.total || 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const onSearch = () => {
    setSearch(searchInput.trim() || undefined);
    setPage(1);
  };

  const columns: any[] = [
    {
      title: 'Khóa học',
      dataIndex: ['courses', 'title'],
      render: (_: any, r: ReviewRecord) => r.courses?.title || '-',
    },
    {
      title: 'Học viên',
      render: (_: any, r: ReviewRecord) => (
        <div className="flex items-center space-x-2">
          <Avatar size="small" src={r.users?.avatar_url}>
            {r.users?.full_name?.[0]}
          </Avatar>
          <div>
            <div style={{ fontWeight: 600 }}>{r.users?.full_name}</div>
            <Text type="secondary" style={{ fontSize: 12 }}>{r.users?.email}</Text>
          </div>
        </div>
      ),
    },
    { title: 'Số sao', dataIndex: 'rating' },
    {
      title: 'Bình luận',
      dataIndex: 'comment',
      ellipsis: true,
      render: (v: string) => v || '-',
    },
    {
      title: 'Trạng thái',
      dataIndex: 'is_visible',
      render: (v: boolean) => (
        <Tag color={v ? 'green' : 'red'}>{v ? 'Hiển thị' : 'Ẩn'}</Tag>
      ),
    },
    {
      title: 'Ngày tạo / cập nhật',
      render: (_: any, r: ReviewRecord) => (
        <div>
          <div>{formatVietnamTimestamp(r.created_at)}</div>
          <Text type="secondary" style={{ fontSize: 12 }}>Cập nhật: {formatVietnamTimestamp(r.updated_at)}</Text>
        </div>
      ),
    },
    {
      title: 'Hành động',
      render: (_: any, r: ReviewRecord) => (
        <Space>
          <Switch
            checked={!!r.is_visible}
            loading={toggleMutation.isPending}
            onChange={(val) => toggleMutation.mutate({ id: r.review_id, is_visible: val })}
            checkedChildren="Hiện"
            unCheckedChildren="Ẩn"
          />
          <Button size="small" onClick={() => setDetail(r)}>Chi tiết</Button>
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <Title level={2}>Quản lý đánh giá</Title>
        <p className="text-gray-600">Quản lý các đánh giá khóa học của học viên</p>
      </div>

      <Row gutter={16}>
        <Col span={6}><Card><Statistic title="Điểm trung bình" value={(stats as any)?.averageRating || 0} precision={2} /></Card></Col>
        <Col span={6}><Card><Statistic title="Tổng số đánh giá" value={(stats as any)?.totalReviews || 0} /></Card></Col>
        <Col span={6}><Card><Statistic title="Đang bị ẩn" value={(stats as any)?.hiddenReviews || 0} /></Card></Col>
        <Col span={6}><Card><Statistic title="5⭐/4⭐/3⭐/2⭐/1⭐" value={(stats as any)?.ratingDistribution?.map((d:any)=>`${d.rating}:${d.count}`).join('  ') || '-'} /></Card></Col>
      </Row>

      <Card>
        <Space style={{ width: '100%', marginBottom: 16 }} align="start" wrap>
          <Input
            placeholder="Tìm theo tên học viên hoặc khóa học"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onPressEnter={onSearch}
            allowClear
            style={{ width: 300 }}
          />
          <Button type="primary" icon={<SearchOutlined />} onClick={onSearch}>Tìm kiếm</Button>
          <Select allowClear placeholder="Khóa học" style={{ minWidth: 220 }} value={courseId} onChange={(v)=>{setCourseId(v); setPage(1);}} showSearch filterOption={(i,opt)=>{
            const txt = typeof opt?.children === 'string' ? opt?.children : String(opt?.children ?? '');
            return txt.toLowerCase().includes((i||'').toLowerCase());
          }}>
            {((courses as any)?.data || []).map((c:any)=> (
              <Option key={c.course_id} value={c.course_id}>{c.title}</Option>
            ))}
          </Select>
          <Select allowClear placeholder="Số sao" style={{ width: 140 }} value={rating} onChange={(v)=>{setRating(v); setPage(1);}}>
            {[5,4,3,2,1].map((r)=> (<Option key={r} value={r}>{r} sao</Option>))}
          </Select>
          <Select allowClear placeholder="Trạng thái" style={{ width: 160 }} value={visible as any} onChange={(v)=>{setVisible(v); setPage(1);}}>
            <Option value={true as any}>Hiển thị</Option>
            <Option value={false as any}>Ẩn</Option>
          </Select>
          <RangePicker onChange={(vals)=>{ setDateRange(vals as any); setPage(1); }} format="DD/MM/YYYY" />
        </Space>

        <Table
          rowKey={(r: ReviewRecord) => r.review_id}
          loading={isLoading}
          dataSource={list}
          columns={columns}
          pagination={{ current: page, pageSize: PAGE_SIZE, total, onChange: (p)=> setPage(p), showTotal: () => `Trang ${page}/${totalPages || 1} - Tổng: ${total} đánh giá` }}
          onRow={(record) => ({ onClick: () => setDetail(record) })}
        />
      </Card>

      <Modal open={!!detail} onCancel={()=>setDetail(null)} footer={null} title="Chi tiết đánh giá">
        {detail && (
          <Space direction="vertical" style={{ width: '100%' }}>
            <div className="flex items-center space-x-2">
              <Avatar src={detail.users?.avatar_url}>{detail.users?.full_name?.[0]}</Avatar>
              <div>
                <div style={{ fontWeight: 600 }}>{detail.users?.full_name}</div>
                <Text type="secondary">{detail.users?.email}</Text>
              </div>
            </div>
            <div><b>Khóa học:</b> {detail.courses?.title}</div>
            <div><b>Điểm:</b> {detail.rating}</div>
            <div><b>Bình luận:</b> {detail.comment || '-'}</div>
            <div><b>Trạng thái:</b> {detail.is_visible ? 'Hiển thị' : 'Ẩn'} <Switch size="small" style={{ marginLeft: 8 }} checked={!!detail.is_visible} onChange={(v)=> toggleMutation.mutate({ id: detail.review_id, is_visible: v })} /></div>
            <div><b>Tạo:</b> {formatVietnamTimestamp(detail.created_at)}</div>
            <div><b>Cập nhật:</b> {formatVietnamTimestamp(detail.updated_at)}</div>
          </Space>
        )}
      </Modal>
    </div>
  );
};

export default ReviewsManagementPage;


