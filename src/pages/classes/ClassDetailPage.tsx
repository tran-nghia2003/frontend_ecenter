import React from 'react';
import { Card, Typography } from 'antd';

const { Title, Paragraph } = Typography;

const ClassDetailPage: React.FC = () => {
  return (
    <Card>
      <Title level={2}>Chi tiết lớp học</Title>
      <Paragraph>Trang chi tiết lớp học đang được phát triển...</Paragraph>
    </Card>
  );
};

export default ClassDetailPage;
