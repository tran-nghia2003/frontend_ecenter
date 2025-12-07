import React from 'react';
import { Card, Typography } from 'antd';

const { Title, Paragraph } = Typography;

const ClassesPage: React.FC = () => {
  return (
    <Card>
      <Title level={2}>Quản lý lớp học</Title>
      <Paragraph>Trang quản lý lớp học đang được phát triển...</Paragraph>
    </Card>
  );
};

export default ClassesPage;
