import { useMemo, useState } from 'react';
import dayjs from 'dayjs';
import { Table, Tag, Alert, Select, Input, Button, Space, Tooltip, Segmented, App } from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import useAuth from '../../../hooks/useAuth';
import useOvertimeLimits from '../../../hooks/useOvertimeLimits';
import overtimeLimitApi from '../../../services/record_management/overtimeLimitApi';
import handleApiError from '../../../utils/handleApiError';
import { formatDate } from '../../../utils/formatDate';
import RecordRowActions from '../RecordRowActions';
import OvertimeLimitFormModal from './OvertimeLimitFormModal';
import { tablePagination } from '../../../utils/tablePagination';
import useTableColumns from '../../../hooks/useTableColumns';

const hoursText = (h) => `${Number(h)} h`;

const branchNames = (limit) => limit.overtime_limit_branches
  .map((b) => b.branch?.name || `#${b.branch_id}`)
  .sort((a, b) => a.localeCompare(b));

// Daily OT hours limits (company memo): for a date, an employee of one of the
// listed branches can't file more than the maximum hours of overtime (pending +
// approved, that day) — enforced by the backend on file, edit and approve.
// One year at a time; branch / memo search and Active filter in memory.
const OvertimeLimitIndex = () => {
  const { message } = App.useApp();
  const { hasPermission, hasRole } = useAuth();
  const [year, setYear] = useState(dayjs().year());
  const { items, isLoading, error, refetch } = useOvertimeLimits(year);

  const [searchText, setSearchText]     = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [modalOpen, setModalOpen]       = useState(false);
  const [editing, setEditing]           = useState(null);

  const isAdmin   = hasRole('Administrator');
  const canCreate = isAdmin || hasPermission('overtime-limit-create');
  const canEdit   = isAdmin || hasPermission('overtime-limit-edit');
  const canDelete = isAdmin || hasPermission('overtime-limit-delete');

  const rows = useMemo(() => {
    const search = searchText.toLowerCase();
    return items.filter((l) => (showInactive || Number(l.status) === 1)
      && (!search || `${l.memo} ${l.remarks || ''} ${branchNames(l).join(' ')}`.toLowerCase().includes(search)));
  }, [items, searchText, showInactive]);

  const openCreate = () => { setEditing(null); setModalOpen(true); };
  const openEdit   = (record) => { setEditing(record); setModalOpen(true); };
  const closeModal = () => { setModalOpen(false); setEditing(null); };
  const handleSaved = () => { closeModal(); refetch(); };

  const handleDelete = async (id) => {
    try {
      const { data } = await overtimeLimitApi.delete(id);
      message.success(data.message);
      refetch();
    } catch (err) {
      handleApiError(err, message);
    }
  };

  const columns = [
    {
      title: 'Date',
      dataIndex: 'date',
      width: 150,
      render: (date) => `${formatDate(date)} (${dayjs(date).format('ddd')})`,
      sorter: (a, b) => a.date.localeCompare(b.date),
    },
    {
      title: 'Max OT Hours',
      dataIndex: 'max_hours',
      width: 130,
      render: (h) => (Number(h) === 0 ? <Tag color='red'>No OT</Tag> : <Tag color='orange'>{hoursText(h)}</Tag>),
      sorter: (a, b) => Number(a.max_hours) - Number(b.max_hours),
    },
    { title: 'Memo / Reason', dataIndex: 'memo' },
    {
      title: 'Remarks / Notes',
      dataIndex: 'remarks',
      ellipsis: { showTitle: false },
      render: (text) => (text ? <Tooltip title={text}>{text}</Tooltip> : '-'),
    },
    {
      title: 'Branches',
      key: 'branches',
      render: (_, record) => {
        const names = branchNames(record);
        return (
          <Tooltip title={names.join(', ')}>
            <Space size={[0, 4]} wrap>
              {names.slice(0, 3).map((n) => <Tag key={n}>{n}</Tag>)}
              {names.length > 3 && <Tag>+{names.length - 3} more</Tag>}
            </Space>
          </Tooltip>
        );
      },
    },
    {
      title: 'Status',
      dataIndex: 'status',
      width: 100,
      render: (value) => (Number(value) === 1 ? <Tag color='green'>Active</Tag> : <Tag>Inactive</Tag>),
    },
    {
      title: 'Actions',
      width: 100,
      render: (_, record) => (
        <RecordRowActions
          canEdit={canEdit}
          canDelete={canDelete}
          onEdit={() => openEdit(record)}
          onDelete={() => handleDelete(record.id)}
          deleteTitle='Delete this OT hours limit?'
          deleteDescription='Overtime that day is no longer limited. Set it Inactive instead to keep the record.'
        />
      ),
    },
  ];
  const { columns: shownColumns, chooser } = useTableColumns('table:record_management/overtime_limit/OvertimeLimitIndex', columns);

  const years = useMemo(() => {
    const set = new Set([year]);
    [-1, 0, 1].forEach((d) => set.add(dayjs().year() + d));
    return [...set].sort((a, b) => b - a).map((y) => ({ value: y, label: y }));
  }, [year]);

  return (
    <div>
      {error && <Alert type='error' showIcon title={error} style={{ marginBottom: 16 }} />}
      <Space wrap style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <Space wrap>
          <Select value={year} options={years} onChange={setYear} style={{ width: 100 }} />
          <Input.Search placeholder='Search memo, remarks or branch' allowClear onChange={(e) => setSearchText(e.target.value)} style={{ width: 240 }} />
          <Segmented
            value={showInactive ? 'all' : 'active'}
            onChange={(v) => setShowInactive(v === 'all')}
            options={[{ value: 'active', label: 'Active' }, { value: 'all', label: 'Incl. inactive' }]}
          />
        </Space>
        <Space wrap>
          {chooser}
          <Button icon={<ReloadOutlined />} onClick={refetch} loading={isLoading}>Refresh</Button>
          {canCreate && <Button type='primary' icon={<PlusOutlined />} onClick={openCreate}>Create OT Hours Limit</Button>}
        </Space>
      </Space>

      <Table
        rowKey='id'
        size='small'
        columns={shownColumns}
        dataSource={rows}
        loading={isLoading}
        pagination={tablePagination(20)}
        title={() => `${year}: ${rows.length} limit${rows.length === 1 ? '' : 's'} — employees of the listed branches can't file more overtime than the maximum on that day.`}
      />

      <OvertimeLimitFormModal open={modalOpen} limit={editing} onClose={closeModal} onSaved={handleSaved} />
    </div>
  );
};

export default OvertimeLimitIndex;
