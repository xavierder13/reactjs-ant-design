import { useCallback, useEffect, useState } from "react";
import {
  Drawer, Descriptions, Tag, Typography, Space, Button, Input, Checkbox, Upload, Select, Timeline, Spin, Modal, Divider, App,
} from "antd";
import { PaperClipOutlined, SendOutlined, UploadOutlined, LockOutlined, ReloadOutlined } from "@ant-design/icons";

import ticketApi from "../../services/ticket/ticketApi";
import handleApiError from "../../utils/handleApiError";
import downloadBlobResponse from "../../utils/downloadBlobResponse";
import { formatDate } from "../../utils/formatDate";
import { STATUS_COLORS, PRIORITY_COLORS, topicPath } from "./ticketConstants";

// A status that needs remarks (TicketService::changeStatus)
const NEEDS_REMARKS = ["Resolved", "Reopened", "On Hold", "Cancelled"];
const STATUS_BUTTONS = {
  "In Progress": { label: "Start Working", color: "cyan" },
  "On Hold": { label: "Put On Hold", color: "orange" },
  Resolved: { label: "Mark Resolved", color: "green" },
  Closed: { label: "Close (Solved)", color: "green" },
  Reopened: { label: "Reopen", color: "magenta" },
  Cancelled: { label: "Cancel Ticket", color: "red" },
};

const dateTime = (v) => (v ? `${formatDate(v)} ${String(v).slice(11, 16)}` : "—");

// One ticket: details, the conversation (internal notes for handlers only),
// a reply box, the status buttons the API allows and the assignment.
export default function TicketDrawer({ ticketId, onClose, onChanged }) {
  const { message } = App.useApp();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [body, setBody] = useState("");
  const [internal, setInternal] = useState(false);
  const [files, setFiles] = useState([]);
  const [sending, setSending] = useState(false);
  const [statusModal, setStatusModal] = useState(null); // the status being set
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!ticketId) return;
    setLoading(true);
    try {
      const { data } = await ticketApi.show(ticketId);
      setDetail(data);
    } catch (error) {
      handleApiError(error, message);
    } finally {
      setLoading(false);
    }
  }, [ticketId, message]);

  useEffect(() => {
    const run = async () => { await load(); };
    run();
  }, [load]);

  const afterChange = (data) => {
    setDetail(data);
    message.success(data.message || "Saved.");
    onChanged?.();
  };

  const send = async () => {
    setSending(true);
    try {
      const { data } = await ticketApi.comment(ticketId, { body, is_internal: internal }, files);
      setBody("");
      setFiles([]);
      setInternal(false);
      afterChange(data);
    } catch (error) {
      handleApiError(error, message);
    } finally {
      setSending(false);
    }
  };

  const setStatus = async (status, text) => {
    setBusy(true);
    try {
      const { data } = await ticketApi.status(ticketId, { status, remarks: text || null });
      setStatusModal(null);
      setRemarks("");
      afterChange(data);
    } catch (error) {
      handleApiError(error, message);
    } finally {
      setBusy(false);
    }
  };

  const assign = async (userId) => {
    setBusy(true);
    try {
      const { data } = await ticketApi.assign(ticketId, userId);
      afterChange(data);
    } catch (error) {
      handleApiError(error, message);
    } finally {
      setBusy(false);
    }
  };

  const download = async (attachment) => {
    try {
      const response = await ticketApi.attachment(attachment.id);
      await downloadBlobResponse(response, attachment.original_name, message);
    } catch (error) {
      handleApiError(error, message);
    }
  };

  const ticket = detail?.ticket;
  const can = detail?.can || {};
  const attachmentLinks = (list = []) => list.map((a) => (
    <Button key={a.id} type="link" size="small" icon={<PaperClipOutlined />} onClick={() => download(a)} style={{ paddingInline: 0 }}>
      {a.original_name}
    </Button>
  ));

  return (
    <Drawer
      keyboard={false}
      open={!!ticketId}
      onClose={onClose}
      width={760}
      title={ticket ? <Space wrap>{ticket.ticket_no}<Tag color={STATUS_COLORS[ticket.status]}>{ticket.status}</Tag></Space> : "Ticket"}
      extra={<Button icon={<ReloadOutlined />} onClick={load} disabled={loading}>Refresh</Button>}
      destroyOnHidden
    >
      <Spin spinning={loading && !detail}>
        {ticket && (
          <Space orientation="vertical" size={16} style={{ width: "100%" }}>
            <Descriptions size="small" column={{ xs: 1, md: 2 }} bordered>
              <Descriptions.Item label="Concern" span={2}><Typography.Text strong>{ticket.concern}</Typography.Text></Descriptions.Item>
              <Descriptions.Item label="Topic" span={2}>{topicPath({ ...ticket.topic, department: ticket.department })}</Descriptions.Item>
              <Descriptions.Item label="Filed by">{ticket.user?.name}{ticket.branch ? ` · ${ticket.branch.name}` : ""}</Descriptions.Item>
              <Descriptions.Item label="Filed">{dateTime(ticket.created_at)}</Descriptions.Item>
              <Descriptions.Item label="Priority"><Tag color={PRIORITY_COLORS[ticket.priority]}>{ticket.priority}</Tag></Descriptions.Item>
              <Descriptions.Item label="Target">{dateTime(ticket.due_at)}</Descriptions.Item>
              <Descriptions.Item label="Assigned to" span={2}>
                {can.assign ? (
                  <Select
                    allowClear
                    placeholder="Not assigned"
                    style={{ width: 260 }}
                    value={ticket.assigned_to ?? undefined}
                    loading={busy}
                    onChange={(v) => assign(v ?? null)}
                    options={(detail.handlers || []).map((h) => ({ value: h.id, label: h.name }))}
                  />
                ) : (ticket.assignee?.name || "Not assigned")}
              </Descriptions.Item>
              <Descriptions.Item label="Details" span={2}>
                <Typography.Paragraph style={{ whiteSpace: "pre-wrap", marginBottom: 0 }}>{ticket.description}</Typography.Paragraph>
                {attachmentLinks((ticket.attachments || []).filter((a) => !a.ticket_comment_id))}
              </Descriptions.Item>
            </Descriptions>

            {(can.statuses || []).length > 0 && (
              <Space wrap>
                {can.statuses.map((status) => (
                  <Button
                    key={status}
                    color={STATUS_BUTTONS[status]?.color}
                    variant="outlined"
                    loading={busy && statusModal === status}
                    onClick={() => (NEEDS_REMARKS.includes(status) ? setStatusModal(status) : setStatus(status))}
                  >
                    {STATUS_BUTTONS[status]?.label || status}
                  </Button>
                ))}
              </Space>
            )}

            <Divider titlePlacement="start" style={{ margin: 0 }}>Conversation</Divider>
            {detail.comments.length ? (
              <Timeline
                items={detail.comments.map((c) => ({
                  key: c.id,
                  color: c.event ? "gray" : c.is_internal ? "orange" : "green",
                  content: (
                    <div>
                      <Space size={6} wrap>
                        <Typography.Text strong>{c.user?.name}</Typography.Text>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>{dateTime(c.created_at)}</Typography.Text>
                        {c.event && <Tag>{c.event}</Tag>}
                        {c.is_internal && <Tag icon={<LockOutlined />} color="orange">Internal note</Tag>}
                      </Space>
                      {c.body && <Typography.Paragraph style={{ whiteSpace: "pre-wrap", margin: "4px 0 0" }}>{c.body}</Typography.Paragraph>}
                      {attachmentLinks(c.attachments)}
                    </div>
                  ),
                }))}
              />
            ) : (
              <Typography.Text type="secondary">No messages yet.</Typography.Text>
            )}

            {can.comment && (
              <Space orientation="vertical" style={{ width: "100%" }}>
                <Input.TextArea rows={3} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a message" />
                <Space wrap style={{ width: "100%", justifyContent: "space-between" }}>
                  <Space wrap>
                    <Upload
                      multiple
                      fileList={files.map((f) => ({ uid: f.uid, name: f.name, status: "done" }))}
                      beforeUpload={(file) => { setFiles((prev) => (prev.length >= 5 ? prev : [...prev, file])); return false; }}
                      onRemove={(f) => setFiles((prev) => prev.filter((p) => p.uid !== f.uid))}
                    >
                      <Button icon={<UploadOutlined />} disabled={files.length >= 5}>Attach</Button>
                    </Upload>
                    {can.internal_note && (
                      <Checkbox checked={internal} onChange={(e) => setInternal(e.target.checked)}>Internal note (handlers only)</Checkbox>
                    )}
                  </Space>
                  <Button type="primary" icon={<SendOutlined />} loading={sending} disabled={!body.trim() && !files.length} onClick={send}>Send</Button>
                </Space>
              </Space>
            )}
          </Space>
        )}
      </Spin>

      <Modal
        keyboard={false}
        open={!!statusModal}
        title={STATUS_BUTTONS[statusModal]?.label || statusModal}
        onCancel={() => { setStatusModal(null); setRemarks(""); }}
        onOk={() => setStatus(statusModal, remarks)}
        okButtonProps={{ disabled: !remarks.trim() }}
        confirmLoading={busy}
        destroyOnHidden
      >
        <Typography.Paragraph type="secondary">Remarks are required — they are added to the conversation.</Typography.Paragraph>
        <Input.TextArea rows={4} maxLength={2000} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
      </Modal>
    </Drawer>
  );
}
