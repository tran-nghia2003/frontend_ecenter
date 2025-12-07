import React from 'react';
import { Card, Typography } from 'antd';

const { Title, Paragraph } = Typography;

const UserDetailPage: React.FC = () => {
  return (
    <Card>
      <Title level={2}>Chi tiết người dùng</Title>
      <Paragraph>Trang chi tiết người dùng đang được phát triển...</Paragraph>
    </Card>
  );
};

export default UserDetailPage;
