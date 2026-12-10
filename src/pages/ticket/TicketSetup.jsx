import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Table, Tag, Button, Input, Space, Tooltip, Popconfirm, Modal, Form, Select, InputNumber, Switch, Row, Col, Typography, App,
} from "antd";
import { PlusOutlined, ReloadOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";

import useAuth from "../../hooks/useAuth";
import useTableColumns from "../../hooks/useTableColumns";
import ticketApi from "../../services/ticket/ticketApi";
import handleApiError from "../../utils/handleApiError";
import { tablePagination } from "../../utils/tablePagination";

// Ticket Setup (ticket-setup): topics by Department → Section → Topic, each
// with its common concerns (the requester's choices), a resolution target
// and the users who handle its tickets.
const TicketSetup = () => {
  const { message } = App.useApp();
  const { hasRole, hasPermission } = useAuth();
  const canSetup = hasRole("Administrator") || hasPermission("ticket-setup");
  const [form] = Form.useForm();

  const [data, setData] = useState({ topics: [], departments: [], users: [] });
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null); // null closed, {} new, topic = edit
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: res } = await ticketApi.topics();
      setData({ topics: res.topics || [], departments: res.departments || [], users: res.users || [] });
    } catch (error) {
      handleApiError(error, message);
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    const run = async () => { await load(); };
    run();
  }, [load]);

  // sections already used in the chosen department (typed ones are kept too)
  const departmentId = Form.useWatch("department_id", form);
  const sectionOptions = useMemo(() => [...new Set(data.topics
    .filter((t) => t.department_id === departmentId && t.section).map((t) => t.section))]
    .map((s) => ({ value: s, label: s })), [data.topics, departmentId]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return data.topics;
    return data.topics.filter((t) => [t.name, t.section, t.department?.name, ...(t.concerns || []), ...(t.handlers || []).map((h) => h.user?.name)]
      .some((v) => String(v || "").toLowerCase().includes(term)));
  }, [data.topics, search]);

  const save = async () => {
    let values;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const payload = { ...values, section: values.section?.[0] ?? null, is_active: !!values.is_active };
    setSaving(true);
    try {
      const { data: res } = editing?.id ? await ticketApi.topicUpdate(editing.id, payload) : await ticketApi.topicStore(payload);
      message.success(res.message || "Saved.");
      setEditing(null);
      load();
    } catch (error) {
      handleApiError(error, message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (topic) => {
    try {
      const { data: res } = await ticketApi.topicDelete(topic.id);
      message.success(res.message || "Deleted.");
      load();
    } catch (error) {
      handleApiError(error, message);
    }
  };

  const columns = [
    { title: "Department", key: "department", render: (_, r) => r.department?.name, sorter: (a, b) => String(a.department?.name).localeCompare(String(b.department?.name)) },
    { title: "Section", dataIndex: "section", key: "section", render: (v) => v || <Typography.Text type="secondary">—</Typography.Text> },
    { title: "Topic", dataIndex: "name", key: "name" },
    { title: "Concerns", key: "concerns", render: (_, r) => (r.concerns || []).map((c) => <Tag key={c}>{c}</Tag>) },
    { title: "Target", dataIndex: "target_hours", key: "target_hours", width: 90, render: (v) => (v ? `${v} h` : "—") },
    { title: "Handlers", key: "handlers", render: (_, r) => (r.handlers || []).map((h) => <Tag color="green" key={h.id}>{h.user?.name}</Tag>) },
    { title: "Status", dataIndex: "is_active", key: "is_active", width: 90, render: (v) => <Tag color={v ? "green" : "default"}>{v ? "Active" : "Inactive"}</Tag> },
    {
      title: "Actions", key: "actions", width: 100, fixed: "right",
      render: (_, r) => canSetup && (
        <Space>
          <Tooltip title="Edit">
            <Button size="small" color="green" variant="outlined" icon={<EditOutlined />} onClick={() => setEditing(r)} />
          </Tooltip>
          <Popconfirm title="Delete this topic?" description="Only a topic without tickets can be deleted." onConfirm={() => remove(r)}>
            <Tooltip title="Delete">
              <Button size="small" danger icon={<DeleteOutlined />} />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];
  const { columns: shownColumns, chooser } = useTableColumns("table:/tickets/setup", columns);

  return (
    <>
      <Space wrap style={{ marginBottom: 12, width: "100%", justifyContent: "space-between" }}>
        <Input.Search allowClear placeholder="Department, section, topic, concern, handler" style={{ width: 320 }} onChange={(e) => setSearch(e.target.value)} />
        <Space wrap>
          {chooser}
          <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>Refresh</Button>
          {canSetup && <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing({})}>New Topic</Button>}
        </Space>
      </Space>
      <Table rowKey="id" loading={loading} columns={shownColumns} dataSource={filtered} pagination={tablePagination()} scroll={{ x: 1100 }} />

      <Modal
        keyboard={false}
        open={!!editing}
        title={editing?.id ? "Edit Topic" : "New Topic"}
        onCancel={() => !saving && setEditing(null)}
        onOk={save}
        okText="Save"
        confirmLoading={saving}
        width={720}
        destroyOnHidden
        afterOpenChange={(open) => {
          if (!open) return;
          form.resetFields();
          form.setFieldsValue(editing?.id ? {
            department_id: editing.department_id,
            section: editing.section ? [editing.section] : [],
            name: editing.name,
            description: editing.description,
            concerns: editing.concerns || [],
            target_hours: editing.target_hours,
            is_active: !!editing.is_active,
            handler_ids: (editing.handlers || []).map((h) => h.user_id),
          } : { is_active: true, concerns: [], handler_ids: [], section: [] });
        }}
      >
        <Form form={form} layout="vertical">
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item name="department_id" label="Department" rules={[{ required: true, message: "Choose the department." }]}>
                <Select showSearch optionFilterProp="label" options={data.departments.map((d) => ({ value: d.id, label: d.name }))} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="section" label="Section" extra="Optional — pick one or type a new one.">
                <Select mode="tags" maxCount={1} placeholder="e.g. Payroll, Benefits" options={sectionOptions} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="name" label="Topic" rules={[{ required: true, whitespace: true, message: "Topic is required." }, { max: 150 }]}>
                <Input maxLength={150} placeholder="e.g. Payslip concern" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="target_hours" label="Resolution target (hours)">
                <InputNumber min={1} max={2160} style={{ width: "100%" }} placeholder="None" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="concerns" label="Common concerns" extra="The requester picks one, or chooses Other and writes their own. Type and press Enter.">
                <Select mode="tags" placeholder="e.g. Wrong deduction, Missing allowance" open={false} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="description" label="Description (shown to the requester)">
                <Input.TextArea rows={2} maxLength={2000} />
              </Form.Item>
            </Col>
            <Col xs={24} md={18}>
              <Form.Item name="handler_ids" label="Handlers" extra="They see and work this topic's tickets.">
                <Select mode="multiple" showSearch optionFilterProp="label" options={data.users.map((u) => ({ value: u.id, label: u.name }))} />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item name="is_active" label="Active" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </>
  );
};

export default TicketSetup;
