import React, { useState } from 'react';
import { Form, Input, Button, Card, Typography, message } from 'antd';
import { UserOutlined, LockOutlined } from '@ant-design/icons';
import { useNavigate, useLocation } from 'react-router-dom';
import { authApi } from '../../services/api';
import { useAuth } from '../../stores/authStore';
import type { LoginRequest } from '../../types';

const { Title, Text } = Typography;

const LoginPage: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const from = location.state?.from?.pathname || '/dashboard';

  const handleLogin = async (values: LoginRequest) => {
    setLoading(true);
    try {
      const response = await authApi.login(values) as any;
      console.log('Login response:', response);
      login(response.user, response.access_token);
      message.success('Đăng nhập thành công!');
      
      // Điều hướng về trang trước hoặc dashboard
      navigate(from, { replace: true });
    } catch (error) {
      console.error('Login error:', error);
      message.error('Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="shadow-lg">
      <div className="text-center mb-6">
        <Title level={2} className="mb-2">
          Đăng nhập hệ thống
        </Title>
        <Text type="secondary">
          Quản lý học tập trực tuyến
        </Text>
      </div>

      <Form
        name="login"
        onFinish={handleLogin}
        autoComplete="off"
        size="large"
      >
        <Form.Item
          name="email"
          rules={[
            { required: true, message: 'Vui lòng nhập email!' },
            { type: 'email', message: 'Email không hợp lệ!' },
          ]}
        >
          <Input
            prefix={<UserOutlined />}
            placeholder="Email"
          />
        </Form.Item>

        <Form.Item
          name="password"
          rules={[
            { required: true, message: 'Vui lòng nhập mật khẩu!' },
            { min: 6, message: 'Mật khẩu phải có ít nhất 6 ký tự!' },
          ]}
        >
          <Input.Password
            prefix={<LockOutlined />}
            placeholder="Mật khẩu"
          />
        </Form.Item>

        <Form.Item>
          <Button
            type="primary"
            htmlType="submit"
            className="w-full"
            loading={loading}
          >
            Đăng nhập
          </Button>
        </Form.Item>
      </Form>

      <div className="text-center mt-4">
        <Text type="secondary">
          Quên mật khẩu? Liên hệ quản trị viên để được hỗ trợ.
        </Text>
      </div>
    </Card>
  );
};

export default LoginPage;
