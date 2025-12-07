import React from 'react';
import { Card, Table, Tag } from 'antd';

const ReviewsPage: React.FC = () => {
  const data: any[] = [];

  return (
    <Card title="Đánh giá khóa học">
      <Table
        rowKey="review_id"
        dataSource={data}
        columns={[
          { title: 'Khóa học', dataIndex: 'course', key: 'course' },
          { title: 'Người dùng', dataIndex: 'user', key: 'user' },
          { title: 'Điểm', dataIndex: 'rating', key: 'rating' },
          { title: 'Trạng thái', dataIndex: 'status', key: 'status', render: (s) => <Tag>{s || 'active'}</Tag> },
        ]}
      />
    </Card>
  );
};

export default ReviewsPage;


