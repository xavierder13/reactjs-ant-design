import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Table, Tag, Button, Input, Select, Space, Tabs, Tooltip, Checkbox, Typography, App } from "antd";
import { PlusOutlined, ReloadOutlined, EyeOutlined } from "@ant-design/icons";

import useAuth from "../../hooks/useAuth";
import useTableColumns from "../../hooks/useTableColumns";
import ticketApi from "../../services/ticket/ticketApi";
import handleApiError from "../../utils/handleApiError";
import { formatDate } from "../../utils/formatDate";
import { tablePagination } from "../../utils/tablePagination";
import RecordLink from "../../components/RecordLink";
import TicketFormModal from "./TicketFormModal";
import TicketDrawer from "./TicketDrawer";
import { STATUS_COLORS, PRIORITY_COLORS } from "./ticketConstants";

const STATUSES = ["Open", "In Progress", "On Hold", "Resolved", "Reopened", "Closed", "Cancelled"];

// Tickets: My Tickets (filed by me) / To Handle (my topics or assigned to me)
// / All Tickets (ticket-list-all). ?view= opens a tab (the bell links here).
const TicketIndex = () => {
  const { message } = App.useApp();
  const { hasRole, hasPermission } = useAuth();
  const [params, setParams] = useSearchParams();
  const view = params.get("view") || "mine";

  const [tickets, setTickets] = useState([]);
  const [meta, setMeta] = useState({ sees_all: false, handles_topics: false });
  const [loading, setLoading] = useState(false);
  const [options, setOptions] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState();
  const [activeOnly, setActiveOnly] = useState(false);

  const isAdmin = hasRole("Administrator");
  const canCreate = isAdmin || hasPermission("ticket-create");
  const seesAll = isAdmin || hasPermission("ticket-list-all") || meta.sees_all;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await ticketApi.index({ view, status: status || null, active_only: activeOnly ? 1 : null });
      setTickets(data.tickets || []);
      setMeta({ sees_all: !!data.sees_all, handles_topics: !!data.handles_topics });
    } catch (error) {
      handleApiError(error, message);
    } finally {
      setLoading(false);
    }
  }, [view, status, activeOnly, message]);

  useEffect(() => {
    const run = async () => { await load(); };
    run();
  }, [load]);

  const openForm = async () => {
    try {
      if (!options) {
        const { data } = await ticketApi.create();
        setOptions(data);
      }
      setFormOpen(true);
    } catch (error) {
      handleApiError(error, message);
    }
  };

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return tickets;
    return tickets.filter((t) => [t.ticket_no, t.concern, t.topic?.name, t.department?.name, t.user?.name, t.assignee?.name]
      .some((v) => String(v || "").toLowerCase().includes(term)));
  }, [tickets, search]);

  const overdue = (t) => t.due_at && !["Resolved", "Closed", "Cancelled"].includes(t.status) && new Date(t.due_at.replace(" ", "T")) < new Date();

  const columns = [
    {
      title: "Ticket No.", dataIndex: "ticket_no", key: "ticket_no", width: 150,
      sorter: (a, b) => a.id - b.id,
      render: (v, r) => <RecordLink onClick={() => setOpenId(r.id)}>{v}</RecordLink>,
    },
    {
      title: "Concern", dataIndex: "concern", key: "concern",
      render: (v, r) => (
        <div>
          <div>{v}</div>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {[r.department?.name, r.section, r.topic?.name].filter(Boolean).join(" › ")}
          </Typography.Text>
        </div>
      ),
    },
    { title: "Filed by", key: "user", render: (_, r) => <div>{r.user?.name}<div><Typography.Text type="secondary" style={{ fontSize: 12 }}>{r.branch?.name}</Typography.Text></div></div> },
    {
      title: "Priority", dataIndex: "priority", key: "priority", width: 100,
      render: (v) => <Tag color={PRIORITY_COLORS[v]}>{v}</Tag>,
    },
    {
      title: "Status", dataIndex: "status", key: "status", width: 130,
      render: (v, r) => (
        <Space size={4} wrap>
          <Tag color={STATUS_COLORS[v]}>{v}</Tag>
          {overdue(r) && <Tag color="red">Overdue</Tag>}
        </Space>
      ),
    },
    { title: "Assigned to", key: "assignee", render: (_, r) => r.assignee?.name || <Typography.Text type="secondary">Not assigned</Typography.Text> },
    { title: "Filed", dataIndex: "created_at", key: "created_at", width: 110, render: (v) => formatDate(v) },
    { title: "Target", dataIndex: "due_at", key: "due_at", width: 110, render: (v) => formatDate(v) },
    {
      title: "Actions", key: "actions", width: 80, fixed: "right",
      render: (_, r) => (
        <Tooltip title="View">
          <Button size="small" color="blue" variant="outlined" icon={<EyeOutlined />} onClick={() => setOpenId(r.id)} />
        </Tooltip>
      ),
    },
  ];
  const { columns: shownColumns, chooser } = useTableColumns("table:/tickets", columns);

  const tabs = [
    { key: "mine", label: "My Tickets" },
    { key: "handle", label: "To Handle" },
    ...(seesAll ? [{ key: "all", label: "All Tickets" }] : []),
  ];

  return (
    <>
      <Tabs
        activeKey={view}
        onChange={(key) => setParams({ view: key })}
        items={tabs}
        tabBarExtraContent={(
          <Space wrap>
            {chooser}
            <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>Refresh</Button>
            {canCreate && <Button type="primary" icon={<PlusOutlined />} onClick={openForm}>New Ticket</Button>}
          </Space>
        )}
      />
      <Space wrap style={{ marginBottom: 12 }}>
        <Input.Search allowClear placeholder="Ticket no., concern, topic, name" style={{ width: 280 }} onChange={(e) => setSearch(e.target.value)} />
        <Select allowClear placeholder="Status" style={{ width: 160 }} value={status} onChange={setStatus} options={STATUSES.map((s) => ({ value: s, label: s }))} />
        <Checkbox checked={activeOnly} onChange={(e) => setActiveOnly(e.target.checked)}>Not yet resolved only</Checkbox>
      </Space>
      <Table
        rowKey="id"
        loading={loading}
        columns={shownColumns}
        dataSource={filtered}
        pagination={tablePagination()}
        scroll={{ x: 1100 }}
      />

      <TicketFormModal
        open={formOpen}
        options={options}
        onClose={() => setFormOpen(false)}
        onSaved={(ticket) => { setFormOpen(false); load(); if (ticket?.id) setOpenId(ticket.id); }}
      />
      <TicketDrawer ticketId={openId} onClose={() => setOpenId(null)} onChanged={load} />
    </>
  );
};

export default TicketIndex;
