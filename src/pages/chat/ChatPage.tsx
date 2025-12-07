import React from 'react';
import { Card, List, Input, Button } from 'antd';

const ChatPage: React.FC = () => {
  const [message, setMessage] = React.useState('');
  const messages: any[] = [];

  return (
    <Card title="Chat">
      <List
        dataSource={messages}
        rowKey={(item) => item.id}
        renderItem={(item) => <List.Item>{item.message}</List.Item>}
        style={{ height: 300, overflow: 'auto' }}
      />
      <div className="flex mt-3 space-x-2">
        <Input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Nhập tin nhắn..." />
        <Button type="primary">Gửi</Button>
      </div>
    </Card>
  );
};

export default ChatPage;


