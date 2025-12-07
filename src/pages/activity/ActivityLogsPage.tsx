import React, { useMemo, useState } from 'react';
import { Card, Table, Space, Input, Button, Select, DatePicker, Modal, Typography, Tag } from 'antd';
import { SearchOutlined, DownloadOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { activityApi } from '../../services/api';
import { useAuth, usePermissions } from '../../stores/authStore';
import { formatVietnamTimestamp } from '../../utils/timestamp.util';

const { RangePicker } = DatePicker;
const { Text } = Typography;

type ActivityLog = {
  log_id: number;
  user_id: number;
  action: string;
  details?: any;
  created_at: string;
  users?: { full_name: string; email?: string };
  roles?: string[];
};

const PAGE_SIZE = 10;

const ActivityLogsPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const permissions = usePermissions();
  const canManage = useMemo(() => isAdmin || permissions.canManageActivityLogs, [isAdmin, permissions]);

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState<string | undefined>();
  const [action, setAction] = useState<string | undefined>();
  const [role, setRole] = useState<string | undefined>();
  const [dateRange, setDateRange] = useState<[string | undefined, string | undefined]>([undefined, undefined]);
  const [selectedLog, setSelectedLog] = useState<ActivityLog | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['activity-logs', page, search, action, role, dateRange[0], dateRange[1]],
    queryFn: () => activityApi.getLogs({
      page,
      limit: PAGE_SIZE,
      search,
      action,
      role,
      fromDate: dateRange[0],
      toDate: dateRange[1],
    }) as any,
    enabled: canManage,
  });

  const logs: ActivityLog[] = (data as any)?.data || [];
  const total = (data as any)?.total || 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const exportCsv = () => {
    // Fallback CSV export from current data
    const rows = [
      ['User', 'Email', 'Action', 'Created At'],
      ...logs.map(l => [l.users?.full_name || '', l.users?.email || '', l.action, l.created_at]),
    ];
    const csv = rows.map(r => r.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'activity_logs.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  if (!canManage) {
    return (
      <Card><Text strong>Không có quyền truy cập!</Text></Card>
    );
  }

  return (
    <Card title="Nhật ký hoạt động">
      <Space direction="vertical" style={{ width: '100%' }} size="large">
        <Space>
          <Input placeholder="Tìm theo tên/email/ID" value={searchInput} onChange={(e)=> setSearchInput(e.target.value)} onPressEnter={()=> { setSearch(searchInput.trim() || undefined); setPage(1); }} allowClear style={{ width: 260 }} />
          <Select allowClear placeholder="Hành động" value={action} onChange={(v)=> { setAction(v); setPage(1); }} style={{ width: 180 }} options={[
            { value: 'course.create', label: 'Tạo khóa học' }, { value: 'course.update', label: 'Cập nhật khóa học' }, { value: 'course.delete', label: 'Xóa khóa học' },
            { value: 'create', label: 'Tạo (chung)' }, { value: 'update', label: 'Cập nhật (chung)' }, { value: 'delete', label: 'Xóa (chung)' },
            { value: 'login', label: 'Đăng nhập' }, { value: 'payment', label: 'Thanh toán' }, { value: 'lesson.approve', label: 'Duyệt bài học' },
          ]} />
          <Select allowClear placeholder="Vai trò" value={role} onChange={(v)=> { setRole(v); setPage(1); }} style={{ width: 180 }} options={[
            { value: 'system_admin', label: 'system_admin' }, { value: 'academic_manager', label: 'academic_manager' }, { value: 'sales_staff', label: 'sales_staff' }, { value: 'teacher', label: 'teacher' }, { value: 'student', label: 'student' },
          ]} />
          <RangePicker onChange={(vals)=> { setDateRange([vals?.[0]?.startOf('day').toISOString(), vals?.[1]?.endOf('day').toISOString()]); setPage(1); }} />
          <Button type="primary" icon={<SearchOutlined />} onClick={()=> { setSearch(searchInput.trim() || undefined); setPage(1); }}>Tìm kiếm</Button>
          <Button icon={<DownloadOutlined />} onClick={exportCsv}>Xuất CSV</Button>
        </Space>

        <Table
          rowKey={(r: ActivityLog)=> r.log_id}
          loading={isLoading}
          dataSource={logs}
          columns={[
            {
              title: 'Người thực hiện',
              width: 320,
              render: (_:any, r:ActivityLog)=> (
                <div>
                  <div style={{ fontWeight: 600 }}>{r.users?.full_name || '-'}</div>
                  <div style={{ color: '#999', fontSize: 12 }}>{r.users?.email || '-'}</div>
                </div>
              ),
            },
            { title: 'Hành động', dataIndex: 'action', render: (v:string)=> <Tag>{v}</Tag>, width: 180 },
            { title: 'Chi tiết', width: 120, render: (_:any, r:ActivityLog)=> <Button size="small" onClick={()=> setSelectedLog(r)}>Xem</Button> },
            { title: 'Thời gian', dataIndex: 'created_at', render: (v:string)=> formatVietnamTimestamp(v), width: 200 },
          ]}
          pagination={{ current: page, pageSize: PAGE_SIZE, total, onChange: (p)=> setPage(p), showTotal: ()=> `Trang ${page}/${totalPages || 1} - Tổng: ${total} log` }}
        />
      </Space>

      <Modal open={!!selectedLog} title={`Chi tiết hành động: ${selectedLog?.action || ''}`} footer={null} onCancel={()=> setSelectedLog(null)} width={800}>
        {selectedLog && (
          <div>
            <p><Text strong>Người thực hiện:</Text> {selectedLog.users?.full_name} ({selectedLog.users?.email})</p>
            <p><Text strong>Thời gian:</Text> {formatVietnamTimestamp(selectedLog.created_at)}</p>
            <Text strong>Details</Text>
            <pre style={{ background: '#f5f5f5', padding: 12, borderRadius: 4, maxHeight: 400, overflow: 'auto' }}>{JSON.stringify(selectedLog.details ?? {}, null, 2)}</pre>
          </div>
        )}
      </Modal>
    </Card>
  );
};

export default ActivityLogsPage;


