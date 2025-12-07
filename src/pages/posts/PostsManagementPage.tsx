import React, { useMemo, useState } from 'react';
import { Card, Table, Space, Button, Input, Select, Tag, Drawer, Typography, message } from 'antd';
import { SearchOutlined, EyeOutlined, CommentOutlined, ReloadOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { postsApi } from '../../services/api';
import { useAuth, usePermissions } from '../../stores/authStore';
import { formatVietnamTimestamp } from '../../utils/timestamp.util';

const { Text } = Typography;
const { Option } = Select;

type Post = { post_id: number; title: string; content: string; media_type?: string; category?: string; created_at?: string; updated_at?: string; status?: 'active'|'hidden'|'deleted'; users?: { full_name: string; email?: string } };
type Reaction = { reaction_id: number; user_id: number; reaction_type: 'like'|'dislike'; created_at: string };
type Comment = { comment_id: number; content: string; status: 'active'|'hidden'|'deleted'; created_at: string; users?: { full_name: string; email?: string }; parent_id?: number };
type CommentNode = Comment & { children?: CommentNode[] };

const PAGE_SIZE = 10;

const PostsManagementPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const permissions = usePermissions();
  const canManage = isAdmin || permissions.canManagePosts;
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState<string | undefined>();
  const [userId] = useState<number | undefined>();
  const [category, setCategory] = useState<string | undefined>();
  const [status, setStatus] = useState<'active'|'hidden'|'deleted'|undefined>();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['posts-manage', page, search, userId, category, status],
    queryFn: () => postsApi.getAllManage({ page, limit: PAGE_SIZE, search, userId, category, status }),
    enabled: canManage,
  });

  const list: Post[] = (data as any)?.data || [];
  const total = (data as any)?.total || 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const setStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: 'active'|'hidden'|'deleted' }) => postsApi.setStatus(id, status),
    onSuccess: () => { message.success('Đã cập nhật trạng thái'); queryClient.invalidateQueries({ queryKey: ['posts-manage'] }); },
  });

  const onSearch = () => { setSearch(searchInput.trim() || undefined); setPage(1); };

  const [detail, setDetail] = useState<Post | null>(null);
  const [drawer, setDrawer] = useState<'reactions'|'comments'|null>(null);
  const [tab, setTab] = useState<'all'|'like'|'dislike'|'comments'>('all');
  const [lbPage, setLbPage] = useState(1);
  const [commentStatus, setCommentStatus] = useState<'active'|'hidden'|'deleted'|undefined>();

  const { data: reactionsData } = useQuery({
    queryKey: ['post-reactions', detail?.post_id, lbPage, tab],
    queryFn: () => postsApi.getReactionsManage(detail?.post_id || 0, { page: lbPage, limit: PAGE_SIZE, type: tab==='all'? undefined : (tab as any) }),
    enabled: !!detail && drawer === 'reactions' && canManage,
  });
  const reactions: Reaction[] = (reactionsData as any)?.data || [];
  const reactionsTotal = (reactionsData as any)?.total || 0;

  const { data: commentsData } = useQuery({
    queryKey: ['post-comments', detail?.post_id, lbPage, commentStatus],
    queryFn: () => postsApi.getCommentsManage(detail?.post_id || 0, { page: lbPage, limit: PAGE_SIZE, status: commentStatus }),
    enabled: !!detail && drawer === 'comments' && canManage,
  });
  const comments: Comment[] = (commentsData as any)?.data || [];
  const commentsTotal = (commentsData as any)?.total || 0;

  const setCommentStatusMutation = useMutation({
    mutationFn: ({ commentId, status }: { commentId: number; status: 'active'|'hidden'|'deleted' }) => postsApi.setCommentStatus(commentId, status),
    onSuccess: () => { message.success('Đã cập nhật bình luận'); queryClient.invalidateQueries({ queryKey: ['post-comments'] }); },
  });

  // Build nested tree from flat comments
  const buildCommentTree = (items: Comment[]): CommentNode[] => {
    const map = new Map<number, CommentNode>();
    const roots: CommentNode[] = [];
    items.forEach((c) => map.set(c.comment_id, { ...c, children: [] }));
    map.forEach((node) => {
      if (node.parent_id && map.has(node.parent_id)) {
        map.get(node.parent_id)!.children!.push(node);
      } else {
        roots.push(node);
      }
    });
    return roots;
  };

  const commentTree = useMemo(() => buildCommentTree(comments), [comments]);

  const renderCommentNode = (node: CommentNode, depth: number = 0) => (
    <div key={node.comment_id} style={{ marginLeft: depth * 16, padding: '8px 0', borderLeft: depth ? '1px solid #f0f0f0' : 'none' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <div style={{ fontWeight: 600 }}>{node.users?.full_name || '—'}</div>
          <div style={{ whiteSpace: 'pre-wrap' }}>{node.content}</div>
          <Text type="secondary" style={{ fontSize: 12 }}>{formatVietnamTimestamp(node.created_at)}</Text>
        </div>
        <Select size="small" value={node.status} onChange={(v)=> setCommentStatusMutation.mutate({ commentId: node.comment_id, status: v })} style={{ width: 120 }}>
          <Option value="active">Hiển thị</Option>
          <Option value="hidden">Ẩn</Option>
          <Option value="deleted">Xóa</Option>
        </Select>
      </div>
      {node.children && node.children.map((child) => renderCommentNode(child, depth + 1))}
    </div>
  );

  if (!canManage) {
    return <Card><Typography.Title level={4}>Không có quyền truy cập!</Typography.Title></Card>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Typography.Title level={2}>Quản lý bài viết</Typography.Title>
        <Button icon={<ReloadOutlined />} onClick={() => refetch()} loading={isLoading}>
          Làm mới
        </Button>
      </div>

      <Card>
        <Space style={{ width: '100%', marginBottom: 16 }} wrap>
          <Input placeholder="Tìm theo tiêu đề, nội dung hoặc người đăng" value={searchInput} onChange={(e)=> setSearchInput(e.target.value)} onPressEnter={onSearch} allowClear style={{ width: 340 }} />
          <Button type="primary" icon={<SearchOutlined />} onClick={onSearch}>Tìm kiếm</Button>
          <Select allowClear placeholder="Danh mục" value={category} onChange={(v)=> { setCategory(v); setPage(1); }} style={{ width: 180 }}>
            {['announcement','discussion','question'].map(c => (<Option key={c} value={c}>{c}</Option>))}
          </Select>
          <Select allowClear placeholder="Trạng thái" value={status} onChange={(v)=> { setStatus(v); setPage(1); }} style={{ width: 180 }}>
            <Option value="active">Đang hiển thị</Option>
            <Option value="hidden">Đã ẩn</Option>
            <Option value="deleted">Đã xóa</Option>
          </Select>
        </Space>

        <Table
          rowKey={(r: Post) => r.post_id}
          loading={isLoading}
          dataSource={list}
          columns={[
            { title: 'Tiêu đề', dataIndex: 'title' },
            { title: 'Người đăng', render: (_:any, r:Post) => r.users?.full_name || '-' },
            { title: 'Loại nội dung', dataIndex: 'media_type' },
            { title: 'Danh mục', dataIndex: 'category' },
            { title: 'Trạng thái', dataIndex: 'status', render: (v) => <Tag color={v==='active'?'green':v==='hidden'?'orange':'red'}>{v}</Tag> },
            { title: 'Thời gian', render: (_:any, r:Post) => (<div><div>{formatVietnamTimestamp(r.created_at)}</div><Text type="secondary" style={{ fontSize: 12 }}>Cập nhật: {formatVietnamTimestamp(r.updated_at)}</Text></div>) },
            { title: 'Hành động', render: (_:any, r:Post) => (
              <Space>
                <Select size="small" value={r.status} onChange={(v)=> setStatusMutation.mutate({ id: r.post_id, status: v })} style={{ width: 120 }}>
                  <Option value="active">Hiển thị</Option>
                  <Option value="hidden">Ẩn</Option>
                  <Option value="deleted">Xóa</Option>
                </Select>
                <Button size="small" icon={<EyeOutlined />} onClick={()=> { setDetail(r); setDrawer('reactions'); setTab('all'); setLbPage(1); }}>Tương tác</Button>
                <Button size="small" icon={<CommentOutlined />} onClick={()=> { setDetail(r); setDrawer('comments'); setLbPage(1); }}>Bình luận</Button>
              </Space>
            ) },
          ]}
          pagination={{ current: page, pageSize: PAGE_SIZE, total, onChange: (p)=> setPage(p), showTotal: ()=> `Trang ${page}/${totalPages || 1} - Tổng: ${total} bài viết` }}
        />
      </Card>

      <Drawer width={720} title={drawer==='reactions'? `Tương tác — ${detail?.title}` : `Bình luận — ${detail?.title}`} open={!!drawer} onClose={()=> setDrawer(null)}>
        {drawer==='reactions' && (
          <>
            <Space style={{ marginBottom: 12 }}>
              <Button type={tab==='all'?'primary':'default'} onClick={()=> { setTab('all'); setLbPage(1); }}>Tất cả</Button>
              <Button type={tab==='like'?'primary':'default'} onClick={()=> { setTab('like'); setLbPage(1); }}>Lượt thích</Button>
              <Button type={tab==='dislike'?'primary':'default'} onClick={()=> { setTab('dislike'); setLbPage(1); }}>Không thích</Button>
            </Space>
            <Table
              rowKey={(r: Reaction)=> r.reaction_id}
              dataSource={reactions}
              pagination={{ current: lbPage, pageSize: PAGE_SIZE, total: reactionsTotal, onChange: (p)=> setLbPage(p) }}
              columns={[
                { title: 'User ID', dataIndex: 'user_id' },
                { title: 'Loại', dataIndex: 'reaction_type' },
                { title: 'Thời gian', render: (_:any, r:Reaction)=> formatVietnamTimestamp(r.created_at) },
              ]}
            />
          </>
        )}
        {drawer==='comments' && (
          <>
            <Space style={{ marginBottom: 12 }}>
              <Select placeholder="Trạng thái" allowClear value={commentStatus} onChange={(v)=> { setCommentStatus(v); setLbPage(1); }} style={{ width: 180 }}>
                <Option value="active">Hiển thị</Option>
                <Option value="hidden">Ẩn</Option>
                <Option value="deleted">Xóa</Option>
              </Select>
            </Space>
            <div>
              {commentTree.length === 0 && <Text type="secondary">Không có bình luận</Text>}
              {commentTree.map((n) => renderCommentNode(n))}
            </div>
            <div style={{ marginTop: 12 }}>
              <Space>
                <Button disabled={lbPage<=1} onClick={()=> setLbPage((p)=> Math.max(1, p-1))}>Trang trước</Button>
                <Text>Trang {lbPage}</Text>
                <Button disabled={commentTree.length < PAGE_SIZE && commentsTotal <= lbPage*PAGE_SIZE} onClick={()=> setLbPage((p)=> p+1)}>Trang sau</Button>
              </Space>
            </div>
          </>
        )}
      </Drawer>
    </div>
  );
};

export default PostsManagementPage;


