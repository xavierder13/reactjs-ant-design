import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Table, Tag, Button, Input, Select, DatePicker, Space, Popconfirm, Tooltip, Dropdown, message } from 'antd';
import { PlusOutlined, EyeOutlined, EditOutlined, SendOutlined, CloseCircleOutlined, DeleteOutlined, ReloadOutlined, FileExcelOutlined, DownloadOutlined, UploadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import useAuth from '../../../hooks/useAuth';
import useManpowerRequests from '../../../hooks/useManpowerRequests';
import manpowerRequestApi from '../../../services/manpower_request/manpowerRequestApi';
import handleApiError from '../../../utils/handleApiError';
import downloadBlobResponse from '../../../utils/downloadBlobResponse';
import { formatDate, DISPLAY_DATE_FORMAT } from '../../../utils/formatDate';
import { tablePagination } from '../../../utils/tablePagination';
import useTableColumns from '../../../hooks/useTableColumns';
import GenerateTemplateModal from '../../employee_master_data/components/GenerateTemplateModal';
import ImportDataModal from '../../employee_master_data/components/ImportDataModal';

const { RangePicker } = DatePicker;

const STATUS_COLORS = {
  Draft:              'default',
  'Pending Approval':  'gold',
  Approved:           'green',
  Disapproved:        'red',
  Returned:           'orange',
  Cancelled:          'default',
};

// Overall fill status of an Approved MRF from its lines' hires (a line is
// Closed once it has a hire — the View page's per-line rule).
const HIRING_COLORS = { Open: 'processing', 'Partially Filled': 'gold', Closed: 'success' };
const hiringStatus = (record) => {
  if (record.status !== 'Approved' || !record.details?.length) return null;
  const closed = record.details.filter((d) => (d.hires || []).length > 0).length;
  if (closed === 0) return 'Open';
  return closed === record.details.length ? 'Closed' : 'Partially Filled';
};

const DATE_FIELDS = [
  { label: 'Date Created',  value: 'created_at' },
  { label: 'Approved Date', value: 'date_approved' },
];

const ManpowerRequestIndex = () => {
  const { hasPermission, hasAnyPermission, hasRole, user } = useAuth();
  const { items, isLoading, refetch } = useManpowerRequests();
  const [messageApi, contextHolder] = message.useMessage();

  const [searchText, setSearchText]   = useState('');
  const [statusFilter, setStatusFilter] = useState(null);
  const [hiringFilter, setHiringFilter] = useState(null);
  const [dateRange, setDateRange]     = useState(null);
  const [dateField, setDateField]     = useState('created_at');
  const [exporting, setExporting]     = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [importOpen, setImportOpen]     = useState(false);

  const canExport = hasRole('Administrator') || hasPermission('manpower-request-export');
  // Mass upload of MRFs approved outside the system (created Approved / Open)
  const canImport = hasRole('Administrator') || hasPermission('manpower-request-import');

  // Editing is Administrator-or-owner, same pattern as canDelete: Admin
  // bypasses ownership, everyone else needs the permission AND to be the
  // requestor. Status gate applies to both — even Administrators can't
  // edit past Draft/Disapproved/Cancelled/Returned.
  const canEdit = (record) =>
    ['Draft', 'Disapproved', 'Cancelled', 'Returned'].includes(record.status) &&
    (hasRole('Administrator') ||
      (hasAnyPermission('manpower-request-create', 'manpower-request-edit') && record.user_id === user.id));

  // Submit and Resubmit share the same backend permission/endpoint.
  // Resubmitting from Returned resumes approval at the same level instead
  // of restarting the chain — see ManpowerRequestService::submit().
  // Same Administrator-or-owner rule as canEdit, matching the backend's
  // ManpowerRequestService::submit().
  const canSubmit = (record) =>
    ['Draft', 'Disapproved', 'Cancelled', 'Returned'].includes(record.status) &&
    (hasRole('Administrator') ||
      (hasPermission('manpower-request-submit') && record.user_id === user.id));

  // Administrator-or-owner, matching ManpowerRequestService::cancel().
  const canCancel = (record) =>
    ['Draft', 'Pending Approval', 'Returned'].includes(record.status) &&
    (hasRole('Administrator') ||
      (hasPermission('manpower-request-cancel') && record.user_id === user.id));

  // Delete is a permanent hard-delete, unlike Cancel (which just changes
  // status). Administrators can delete any Draft/Cancelled request
  // regardless of who created it; everyone else needs the permission AND
  // to be the requestor.
  const canDelete = (record) =>
    ['Draft', 'Cancelled'].includes(record.status) &&
    (hasRole('Administrator') || (hasPermission('manpower-request-delete') && record.user_id === user.id));

  const handleSubmit = async (id) => {
    try {
      const { data } = await manpowerRequestApi.submit(id);
      messageApi.success(data.message);
      refetch();
    } catch (error) {
      handleApiError(error, messageApi);
    }
  };

  const handleCancel = async (id) => {
    try {
      const { data } = await manpowerRequestApi.cancel(id);
      messageApi.success(data.message);
      refetch();
    } catch (error) {
      handleApiError(error, messageApi);
    }
  };

  const handleDelete = async (id) => {
    try {
      const { data } = await manpowerRequestApi.delete(id);
      messageApi.success(data.message);
      refetch();
    } catch (error) {
      handleApiError(error, messageApi);
    }
  };

  // Menu keys are `<report>:<option>` — hiring:Open|Closed|Overall (Approved
  // MRFs only) or status:<MRF status>|All. Both reuse the list's Date
  // Filter + date range.
  const handleExport = async ({ key }) => {
    const [report, option] = key.split(':');
    const dates = {
      date_field: dateField,
      date_from:  dateRange ? dateRange[0].format('YYYY-MM-DD') : null,
      date_to:    dateRange ? dateRange[1].format('YYYY-MM-DD') : null,
    };
    const dateLabel = DATE_FIELDS.find((f) => f.value === dateField).label;
    const period    = dateRange ? `${dateLabel} ${dates.date_from} to ${dates.date_to}` : dayjs().format('YYYY-MM-DD');

    setExporting(true);
    try {
      const response = report === 'hiring'
        ? await manpowerRequestApi.exportReport(option, dates)
        : await manpowerRequestApi.exportStatusReport(option, dates);
      const title = report === 'hiring' ? `MRF Report - ${option}` : `MRF Status Report - ${option}`;
      await downloadBlobResponse(response, `${title} (${period}).xlsx`, messageApi);
    } catch (error) {
      handleApiError(error, messageApi);
    } finally {
      setExporting(false);
    }
  };

  const exportMenuItems = [
    {
      type: 'group',
      label: 'MRF Report (Approved only)',
      children: ['Open', 'Closed', 'Overall'].map((type) => ({ key: `hiring:${type}`, label: `${type} MRFs` })),
    },
    { type: 'divider' },
    {
      type: 'group',
      label: 'Status Report (per position line)',
      children: ['All', ...Object.keys(STATUS_COLORS)].map((status) => ({ key: `status:${status}`, label: status })),
    },
  ];

  const filteredItems = items.filter((record) => {
    const matchesSearch = !searchText || (
      record.mrf_number.toLowerCase().includes(searchText.toLowerCase()) ||
      record.reason?.toLowerCase().includes(searchText.toLowerCase())
    );
    const matchesStatus = !statusFilter || record.status === statusFilter;
    // Inclusive on both ends — date_approved is date-only (midnight), so a
    // strict isAfter(startOf('day')) would drop the range's first day.
    const matchesDate = !dateRange || (
      !!record[dateField] &&
      !dayjs(record[dateField]).isBefore(dateRange[0].startOf('day')) &&
      !dayjs(record[dateField]).isAfter(dateRange[1].endOf('day'))
    );
    const matchesHiring = !hiringFilter || hiringStatus(record) === hiringFilter;
    return matchesSearch && matchesStatus && matchesDate && matchesHiring;
  });

  const columns = [
    {
      title: 'MRF Number',
      dataIndex: 'mrf_number',
      render: (text, record) => <Link to={`/manpower-requests/${record.id}`}>{text}</Link>,
    },
    {
      title: 'Request Date',
      dataIndex: 'request_date',
      render: (date) => formatDate(date, '—'),
    },
    {
      title: 'Requestor',
      dataIndex: ['user', 'name'],
    },
    {
      title: 'Branch',
      dataIndex: ['branch', 'name'],
    },
    {
      title: 'Positions',
      key: 'positions',
      dataIndex: 'details',
      render: (details) => details?.map((d) => d.position?.name).filter(Boolean).join(', ') || '—',
    },
    {
      title: 'Manpower Required',
      key: 'manpower_required',
      dataIndex: 'details',
      render: (details) => details?.reduce((sum, d) => sum + (d.quantity || 0), 0),
    },
    {
      // Fill status of an Approved MRF: one tag per position line (the View
      // page's rule — Open until a hire is recorded, then Closed), with the
      // hired / needed count; an overall tag on top when there are several.
      title: 'Hiring Status',
      key: 'hiring_status',
      render: (_, record) => {
        if (record.status !== 'Approved') return '—';
        const lines = (record.details || []).map((d) => ({
          id: d.id,
          name: d.position?.name || 'Position',
          hired: (d.hires || []).length,
          needed: d.quantity || 0,
        }));
        if (!lines.length) return '—';
        const overall = hiringStatus(record);
        return (
          <Space orientation="vertical" size={2}>
            {lines.length > 1 && <Tag color={HIRING_COLORS[overall]}>{overall}</Tag>}
            {lines.map((l) => (
              <Tooltip key={l.id} title={`${l.hired} of ${l.needed} hired`}>
                <Tag color={l.hired > 0 ? 'success' : 'processing'} style={{ marginInlineEnd: 0 }}>
                  {lines.length > 1 ? `${l.name}: ` : ''}{l.hired > 0 ? 'Closed' : 'Open'} ({l.hired}/{l.needed})
                </Tag>
              </Tooltip>
            ))}
          </Space>
        );
      },
    },
    {
      title: 'Status',
      dataIndex: 'status',
      render: (status) => <Tag color={STATUS_COLORS[status] || 'default'}>{status}</Tag>,
    },
    {
      title: 'Current Level',
      dataIndex: 'current_level',
      render: (level) => level || '—',
    },
    {
      title: 'Created',
      dataIndex: 'created_at',
      render: (date) => formatDate(date),
    },
    {
      title: 'Actions',
      render: (_, record) => (
        <Space>
          <Tooltip title="View">
            <Link to={`/manpower-requests/${record.id}`}>
              <Button color="blue" variant="outlined" icon={<EyeOutlined />} size="small" />
            </Link>
          </Tooltip>

          {canEdit(record) && (
            <Tooltip title="Edit">
              <Link to={`/manpower-requests/${record.id}/edit`}>
                <Button color="green" variant="outlined" icon={<EditOutlined />} size="small" />
              </Link>
            </Tooltip>
          )}

          {canSubmit(record) && (
            <Popconfirm
              title={`${['Disapproved', 'Cancelled', 'Returned'].includes(record.status) ? 'Resubmit' : 'Submit'} this request for approval?`}
              onConfirm={() => handleSubmit(record.id)}
            >
              <Tooltip title={['Disapproved', 'Cancelled', 'Returned'].includes(record.status) ? 'Resubmit for Approval' : 'Submit for Approval'}>
                <Button color="cyan" variant="outlined" icon={<SendOutlined />} size="small" />
              </Tooltip>
            </Popconfirm>
          )}

          {canCancel(record) && (
            <Popconfirm
              title="Cancel this request?"
              onConfirm={() => handleCancel(record.id)}
            >
              <Tooltip title="Cancel Request">
                <Button color="orange" variant="outlined" icon={<CloseCircleOutlined />} size="small" />
              </Tooltip>
            </Popconfirm>
          )}

          {canDelete(record) && (
            <Popconfirm
              title="Delete this request?"
              description="This permanently deletes the draft and cannot be undone."
              onConfirm={() => handleDelete(record.id)}
            >
              <Tooltip title="Delete Request">
                <Button icon={<DeleteOutlined />} size="small" danger />
              </Tooltip>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];
  const { columns: shownColumns, chooser } = useTableColumns('table:manpower_request/request/ManpowerRequestIndex', columns);

  return (
    <div>
      {contextHolder}

      <Space wrap style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <Space wrap>
          <Input.Search
            placeholder="Search MRF number or reason"
            allowClear
            onChange={(e) => setSearchText(e.target.value)}
            style={{ width: 240 }}
          />
          <Select
            placeholder="Status"
            allowClear
            style={{ width: 160 }}
            onChange={setStatusFilter}
            options={Object.keys(STATUS_COLORS).map((s) => ({ label: s, value: s }))}
          />
          <Select
            placeholder="Hiring status"
            allowClear
            style={{ width: 170 }}
            onChange={setHiringFilter}
            options={Object.keys(HIRING_COLORS).map((s) => ({ label: s, value: s }))}
          />
          <Select
            style={{ width: 150 }}
            value={dateField}
            onChange={setDateField}
            options={DATE_FIELDS}
          />
          <RangePicker onChange={setDateRange} format={DISPLAY_DATE_FORMAT} />
        </Space>

        <Space wrap>
          {chooser}
          <Button icon={<ReloadOutlined />} onClick={refetch} loading={isLoading}>
            Refresh
          </Button>
          {canExport && (
            <Dropdown
              trigger={['click']}
              menu={{
                items: exportMenuItems,
                onClick: handleExport,
              }}
            >
              <Button icon={<FileExcelOutlined />} loading={exporting}>Export Report</Button>
            </Dropdown>
          )}
          {canImport && <Button icon={<DownloadOutlined />} onClick={() => setTemplateOpen(true)}>Generate Template</Button>}
          {canImport && <Button icon={<UploadOutlined />} onClick={() => setImportOpen(true)}>Import Approved MRFs</Button>}
          {hasPermission('manpower-request-create') && (
            <Link to="/manpower-requests/create">
              <Button type="primary" icon={<PlusOutlined />}>Create MRF</Button>
            </Link>
          )}
        </Space>
      </Space>

      <Table
        rowKey="id"
        size="small"
        columns={shownColumns}
        dataSource={filteredItems}
        loading={isLoading}
        scroll={{ x: 1000 }}
        pagination={tablePagination(10)}
      />
      <GenerateTemplateModal open={templateOpen} types={['manpower_request']} onClose={() => setTemplateOpen(false)} />
      <ImportDataModal open={importOpen} types={['manpower_request']} onClose={() => setImportOpen(false)} onImported={refetch} />
    </div>
  );
};

export default ManpowerRequestIndex;