import React from 'react';
import { Card, Typography } from 'antd';

const { Title, Paragraph } = Typography;

const LessonDetailPage: React.FC = () => {
  return (
    <Card>
      <Title level={2}>Chi tiết bài học</Title>
      <Paragraph>Trang chi tiết bài học đang được phát triển...</Paragraph>
    </Card>
  );
};

export default LessonDetailPage;
