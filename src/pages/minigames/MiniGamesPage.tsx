import React, { useMemo, useState } from 'react';
import { Card, Table, Space, Button, Modal, Form, Input, Typography, Drawer, DatePicker, Select, message } from 'antd';
import { SearchOutlined, TrophyOutlined, PlusOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { minigamesApi } from '../../services/api';
import { useAuth, usePermissions } from '../../stores/authStore';
import { formatVietnamDateOnly, formatVietnamTimestamp } from '../../utils/timestamp.util';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

type MiniGame = { game_id: number; name: string; description?: string; created_by?: number; created_at?: string; updated_at?: string };
type Score = { score_id: number; user_id: number; score: number; achieved_at: string; users?: { full_name: string; email?: string } };

const PAGE_SIZE = 10;

const MiniGamesPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const permissions = usePermissions();
  const canManage = isAdmin || permissions.canManageMinigames;
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState<string | undefined>();
  const [createdBy] = useState<number | undefined>();

  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [selectedGame, setSelectedGame] = useState<MiniGame | null>(null);
  const [lbPage, setLbPage] = useState(1);
  const [lbSearch, setLbSearch] = useState<string | undefined>();
  const [lbSort, setLbSort] = useState<'score' | 'time'>('score');
  const [lbDate, setLbDate] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);

  const fromDate = useMemo(() => (lbDate ? lbDate[0].startOf('day').toISOString() : undefined), [lbDate]);
  const toDate = useMemo(() => (lbDate ? lbDate[1].endOf('day').toISOString() : undefined), [lbDate]);

  const { data, isLoading } = useQuery({
    queryKey: ['minigames-manage', page, search, createdBy],
    queryFn: () => minigamesApi.getAllManage({ page, limit: PAGE_SIZE, search, createdBy }),
    enabled: canManage,
  });

  const list: MiniGame[] = (data as any)?.data || [];
  const total = (data as any)?.total || 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const { data: leaderboardData, isLoading: lbLoading } = useQuery({
    queryKey: ['leaderboard-manage', selectedGame?.game_id, lbPage, lbSearch, lbSort, fromDate, toDate],
    queryFn: () =>
      minigamesApi.getLeaderboardManage(selectedGame?.game_id || 0, {
        page: lbPage,
        limit: PAGE_SIZE,
        search: lbSearch,
        sort: lbSort,
        fromDate,
        toDate,
      }),
    enabled: !!selectedGame && canManage,
  });

  const scores: Score[] = (leaderboardData as any)?.data || [];
  const lbTotal = (leaderboardData as any)?.total || 0;
  const lbTotalPages = Math.ceil(lbTotal / PAGE_SIZE);

  const createMutation = useMutation({
    mutationFn: (payload: { name: string; description?: string }) => minigamesApi.create(payload),
    onSuccess: () => { message.success('Tạo minigame thành công'); queryClient.invalidateQueries({ queryKey: ['minigames-manage'] }); },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: { name?: string; description?: string } }) => minigamesApi.update(id, data),
    onSuccess: () => { message.success('Cập nhật minigame thành công'); queryClient.invalidateQueries({ queryKey: ['minigames-manage'] }); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => minigamesApi.delete(id),
    onSuccess: () => { message.success('Đã xóa'); queryClient.invalidateQueries({ queryKey: ['minigames-manage'] }); },
  });

  const [form] = Form.useForm<MiniGame>();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MiniGame | null>(null);

  const openCreate = () => { setEditing(null); form.resetFields(); setModalOpen(true); };
  const openEdit = (record: MiniGame) => { setEditing(record); form.setFieldsValue(record as any); setModalOpen(true); };
  const submitForm = async () => {
    const values = await form.validateFields();
    if (editing) updateMutation.mutate({ id: editing.game_id, data: values }); else createMutation.mutate(values);
    setModalOpen(false);
  };

  const openLeaderboard = (game: MiniGame) => { setSelectedGame(game); setLeaderboardOpen(true); setLbPage(1); };

  const columns = [
    { title: 'Tên trò chơi', dataIndex: 'name' },
    { title: 'Mô tả', dataIndex: 'description', ellipsis: true },
    { title: 'Ngày tạo', render: (_:any, r:MiniGame) => formatVietnamDateOnly(r.created_at) },
    { title: 'Ngày cập nhật', render: (_:any, r:MiniGame) => formatVietnamDateOnly(r.updated_at) },
    {
      title: 'Hành động',
      render: (_: any, r: MiniGame) => (
        <Space>
          <Button size="small" icon={<TrophyOutlined />} onClick={() => openLeaderboard(r)}>Bảng xếp hạng</Button>
          <Button size="small" onClick={() => openEdit(r)}>Sửa</Button>
          <Button size="small" danger loading={deleteMutation.isPending} onClick={() => deleteMutation.mutate(r.game_id)}>Xóa</Button>
        </Space>
      ),
    },
  ];

  const onSearch = () => { setSearch(searchInput.trim() || undefined); setPage(1); };

  if (!canManage) {
    return (
      <Card>
        <Title level={4}>Không có quyền truy cập!</Title>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Title level={2}>Quản lý Mini Game</Title>
          <p className="text-gray-600">Tạo và quản lý mini game, xem bảng xếp hạng</p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>Thêm mini game</Button>
      </div>

      <Card>
        <Space style={{ width: '100%', marginBottom: 16 }}>
          <Input placeholder="Tìm theo tên hoặc người tạo" value={searchInput} onChange={(e)=> setSearchInput(e.target.value)} onPressEnter={onSearch} allowClear style={{ width: 320 }} />
          <Button type="primary" icon={<SearchOutlined />} onClick={onSearch}>Tìm kiếm</Button>
          {/* createdBy filter entry if needed */}
        </Space>

        <Table
          rowKey={(r: MiniGame) => r.game_id}
          loading={isLoading}
          dataSource={list}
          columns={columns}
          pagination={{ current: page, pageSize: PAGE_SIZE, total, onChange: (p)=> setPage(p), showTotal: ()=> `Trang ${page}/${totalPages || 1} - Tổng: ${total} mini game` }}
        />
      </Card>

      <Modal title={editing ? 'Cập nhật Mini Game' : 'Thêm Mini Game'} open={modalOpen} onCancel={()=> setModalOpen(false)} onOk={submitForm} confirmLoading={createMutation.isPending || updateMutation.isPending}>
        <Form form={form} layout="vertical">
          <Form.Item label="Tên trò chơi" name="name" rules={[{ required: true, message: 'Vui lòng nhập tên' }]}>
            <Input maxLength={100} />
          </Form.Item>
          <Form.Item label="Mô tả" name="description">
            <Input.TextArea rows={4} />
          </Form.Item>
        </Form>
      </Modal>

      <Drawer width={720} title={`Bảng xếp hạng — ${selectedGame?.name || ''}`} open={leaderboardOpen} onClose={()=> setLeaderboardOpen(false)}>
        <Space style={{ width: '100%', marginBottom: 16 }} wrap>
          <Input placeholder="Tìm theo tên học viên" allowClear value={lbSearch} onChange={(e)=> setLbSearch(e.target.value)} onPressEnter={()=> setLbPage(1)} style={{ width: 260 }} />
          <Select value={lbSort} onChange={(v)=>{ setLbSort(v); setLbPage(1); }} style={{ width: 160 }}>
            <Select.Option value="score">Sắp theo điểm</Select.Option>
            <Select.Option value="time">Sắp theo thời gian</Select.Option>
          </Select>
          <RangePicker onChange={(v)=> { setLbDate(v as any); setLbPage(1); }} format="DD/MM/YYYY" />
        </Space>
        <Table
          rowKey={(r: Score) => r.score_id}
          loading={lbLoading}
          dataSource={scores}
          columns={[
            { title: 'Học viên', render: (_:any, r:Score) => (<div><div style={{ fontWeight: 600 }}>{r.users?.full_name}</div><Text type="secondary" style={{ fontSize: 12 }}>{r.users?.email}</Text></div>) },
            { title: 'Điểm', dataIndex: 'score' },
            { title: 'Thời gian', render: (_:any, r:Score) => formatVietnamTimestamp(r.achieved_at) },
          ]}
          pagination={{ current: lbPage, pageSize: PAGE_SIZE, total: lbTotal, onChange: (p)=> setLbPage(p), showTotal: ()=> `Trang ${lbPage}/${lbTotalPages || 1} - Tổng: ${lbTotal} bản ghi` }}
        />
      </Drawer>
    </div>
  );
};

export default MiniGamesPage;


