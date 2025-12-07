import React from 'react';
import { Card, Typography } from 'antd';

const { Title, Paragraph } = Typography;

const CourseDetailPage: React.FC = () => {
  return (
    <Card>
      <Title level={2}>Chi tiết khóa học</Title>
      <Paragraph>Trang chi tiết khóa học đang được phát triển...</Paragraph>
    </Card>
  );
};

export default CourseDetailPage;
