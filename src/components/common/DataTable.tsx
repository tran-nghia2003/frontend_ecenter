import React from 'react';
import { Card, Table, Button, Input } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { usePermissions } from '../../stores/authStore';

const { Search } = Input;

interface DataTableProps {
  title: string;
  description?: string;
  columns: any[];
  dataSource: any[];
  loading?: boolean;
  pagination?: any;
  onSearch?: (value: string) => void;
  onCreate?: () => void;
  createButtonText?: string;
  searchPlaceholder?: string;
  showCreateButton?: boolean;
  extra?: React.ReactNode;
}

const DataTable: React.FC<DataTableProps> = ({
  title,
  description,
  columns,
  dataSource,
  loading = false,
  pagination,
  onSearch,
  onCreate,
  createButtonText = 'Thêm mới',
  searchPlaceholder = 'Tìm kiếm...',
  showCreateButton = true,
  extra,
}) => {
  const permissions = usePermissions();

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">{title}</h1>
          {description && <p className="text-gray-600">{description}</p>}
        </div>
        <div className="flex space-x-2">
          {extra}
          {showCreateButton && onCreate && permissions.canCreateUsers && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={onCreate}
            >
              {createButtonText}
            </Button>
          )}
        </div>
      </div>

      <Card>
        {onSearch && (
          <div className="mb-4">
            <Search
              placeholder={searchPlaceholder}
              allowClear
              enterButton={<SearchOutlined />}
              size="large"
              onSearch={onSearch}
            />
          </div>
        )}

        <Table
          columns={columns}
          dataSource={dataSource}
          loading={loading}
          pagination={pagination}
          scroll={{ x: 800 }}
        />
      </Card>
    </div>
  );
};

export default DataTable;
