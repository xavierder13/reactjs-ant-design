import { useEffect, useState } from 'react';
import { Button, Card, Popconfirm, Space, Table, Tabs, Tag, Tooltip, App } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import useAuth from '../../hooks/useAuth';
import payrollAssistantApi from '../../services/payroll/payrollAssistantApi';
import handleApiError from '../../utils/handleApiError';
import { DISPLAY_DATE_FORMAT } from '../../utils/formatDate';
import HelpCenterPanel from '../../components/payroll_assistant/HelpCenterPanel';
import AssistantTopicFormModal from './AssistantTopicFormModal';

// Help Center page (/help — every signed-in user; the Payroll Assistant engine
// for every module): Ask (the same panel as the top-bar "?", browse by module);
// for Help Center managers (help-center-manage / payroll-assistant-manage, as
// options.can_manage), Topics (add / edit / delete, any module, who sees each
// one and the pages it helps on) and Unanswered (searches that found no topic —
// what to write next).
const HelpCenterPage = () => {
  const { message } = App.useApp();
  const { hasPermission, hasRole } = useAuth();
  const canManage = hasRole('Administrator') || hasPermission('help-center-manage') || hasPermission('payroll-assistant-manage');
  const [tab, setTab] = useState('ask');
  const [topics, setTopics] = useState([]);
  const [searches, setSearches] = useState([]);
  const [options, setOptions] = useState({ modules: [], checks: [], permissions: [] });
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(null); // {} = new
  const [askKey, setAskKey] = useState(0); // remounts Ask after topic changes

  const load = async () => {
    if (!canManage) return;
    setLoading(true);
    try {
      const [t, u, o] = await Promise.all([payrollAssistantApi.topics(), payrollAssistantApi.unanswered(), payrollAssistantApi.options()]);
      setTopics(t.data.topics);
      setSearches(u.data.searches);
      setOptions(o.data);
    } catch (error) {
      handleApiError(error, message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const run = async () => { await load(); };
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManage]);

  const remove = async (t) => {
    try {
      const { data } = await payrollAssistantApi.delete(t.id);
      message.success(data.message);
      await load();
      setAskKey((k) => k + 1);
    } catch (error) {
      handleApiError(error, message);
    }
  };

  const topicColumns = [
    { title: 'Title', dataIndex: 'title', render: (v, r) => <span>{v} {!r.active && <Tag>Inactive</Tag>} {r.check && <Tag color='blue'>Check my case</Tag>}</span> },
    { title: 'Module', dataIndex: 'module', width: 170, filters: (options.modules || []).map((m) => ({ text: m.module, value: m.module })), onFilter: (v, r) => r.module === v },
    { title: 'Category', dataIndex: 'category', width: 170 },
    {
      title: 'Shown to',
      dataIndex: 'permissions',
      width: 150,
      render: (p) => (p?.length ? <Tooltip title={p.join(', ')}><Tag>{p.length} permission{p.length === 1 ? '' : 's'}</Tag></Tooltip> : <Tag color='green'>Everyone</Tag>),
    },
    { title: 'Code', dataIndex: 'code', width: 190 },
    {
      title: 'Actions',
      key: 'actions',
      width: 100,
      render: (_, r) => (
        <Space>
          <Tooltip title='Edit'><Button size='small' color='green' variant='outlined' icon={<EditOutlined />} onClick={() => setEditing(r)} /></Tooltip>
          <Popconfirm title='Delete this topic?' okText='Delete' okButtonProps={{ danger: true }} onConfirm={() => remove(r)}>
            <Tooltip title='Delete'><Button size='small' danger icon={<DeleteOutlined />} /></Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const searchColumns = [
    { title: 'Asked', dataIndex: 'query' },
    { title: 'Times', dataIndex: 'times', width: 90, align: 'right' },
    { title: 'Last asked', dataIndex: 'last_asked', width: 170, render: (v) => dayjs(v).format(`${DISPLAY_DATE_FORMAT} hh:mm A`) },
  ];

  const items = [
    { key: 'ask', label: 'Ask', children: <Card size='small' style={{ maxWidth: 820 }}><HelpCenterPanel key={askKey} /></Card> },
    ...(canManage ? [
      {
        key: 'topics',
        label: `Topics (${topics.length})`,
        children: <Table rowKey='id' size='small' loading={loading} columns={topicColumns} dataSource={topics} pagination={{ pageSize: 20, showSizeChanger: true }} />,
      },
      {
        key: 'unanswered',
        label: `Unanswered (${searches.length})`,
        children: <Table rowKey='query' size='small' loading={loading} columns={searchColumns} dataSource={searches} pagination={{ pageSize: 20 }} locale={{ emptyText: 'Every search in the last 90 days found a topic' }} />,
      },
    ] : []),
  ];

  return (
    <div>
      <Tabs
        activeKey={tab}
        onChange={setTab}
        items={items}
        tabBarExtraContent={canManage && tab !== 'ask' ? (
          <Space>
            <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>Refresh</Button>
            <Button type='primary' icon={<PlusOutlined />} onClick={() => setEditing({})}>New Topic</Button>
          </Space>
        ) : null}
      />
      <AssistantTopicFormModal
        open={!!editing}
        topic={editing?.id ? editing : null}
        options={options}
        onClose={() => setEditing(null)}
        onSaved={async () => { setEditing(null); await load(); setAskKey((k) => k + 1); }}
      />
    </div>
  );
};

export default HelpCenterPage;
