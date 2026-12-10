import { useMemo, useState } from "react";
import { Modal, Form, Select, Input, Upload, Button, Row, Col, Typography, Alert, App } from "antd";
import { UploadOutlined } from "@ant-design/icons";

import ticketApi from "../../services/ticket/ticketApi";
import handleApiError from "../../utils/handleApiError";

const OTHER = "__other__";
const GENERAL = "__general__"; // topics without a section, when others in the department have one

// File a ticket: Department → Section → Topic (only active topics), then a
// concern from the topic's list (or the user's own), priority, details and
// up to 5 files. `options` = ticketApi.create()'s answer.
export default function TicketFormModal({ open, options, onClose, onSaved }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [files, setFiles] = useState([]);
  const [saving, setSaving] = useState(false);
  const departmentId = Form.useWatch("department_id", form);
  const section = Form.useWatch("section", form);
  const topicId = Form.useWatch("ticket_topic_id", form);
  const concernChoice = Form.useWatch("concern_choice", form);

  const topics = useMemo(() => options?.topics || [], [options]);
  const departments = useMemo(() => {
    const seen = new Map();
    topics.forEach((t) => seen.set(t.department_id, t.department));
    return [...seen].map(([value, label]) => ({ value, label })).sort((a, b) => String(a.label).localeCompare(String(b.label)));
  }, [topics]);
  const inDepartment = topics.filter((t) => t.department_id === departmentId);
  const sections = [...new Set(inDepartment.map((t) => t.section || GENERAL))];
  const hasSections = sections.some((s) => s !== GENERAL);
  const topicOptions = inDepartment
    .filter((t) => !hasSections || (t.section || GENERAL) === section)
    .map((t) => ({ value: t.id, label: t.name }));
  const topic = topics.find((t) => t.id === topicId);
  const concerns = topic?.concerns || [];

  const reset = () => {
    form.resetFields();
    setFiles([]);
  };

  const handleClose = () => {
    if (saving) return;
    reset();
    onClose();
  };

  const save = async () => {
    let values;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const concern = values.concern_choice && values.concern_choice !== OTHER ? values.concern_choice : values.concern_other;
    setSaving(true);
    try {
      const { data } = await ticketApi.store(
        { ticket_topic_id: values.ticket_topic_id, concern, description: values.description, priority: values.priority },
        files,
      );
      message.success(data.message || "Ticket filed.");
      reset();
      onSaved(data.ticket);
    } catch (error) {
      handleApiError(error, message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      keyboard={false}
      open={open}
      title="New Ticket"
      onCancel={handleClose}
      onOk={save}
      okText="Submit Ticket"
      confirmLoading={saving}
      width={720}
      destroyOnHidden
    >
      {!topics.length && (
        <Alert type="info" showIcon style={{ marginBottom: 16 }} title="No ticket topics are set up yet — ask the HRIS administrator (Tickets → Ticket Setup)." />
      )}
      <Form form={form} layout="vertical" initialValues={{ priority: "Normal" }}>
        <Row gutter={16}>
          <Col xs={24} md={12}>
            <Form.Item name="department_id" label="Department" rules={[{ required: true, message: "Choose the department." }]}>
              <Select
                placeholder="Which department handles it?"
                showSearch
                optionFilterProp="label"
                options={departments}
                onChange={() => form.setFieldsValue({ section: undefined, ticket_topic_id: undefined, concern_choice: undefined })}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            {hasSections ? (
              <Form.Item name="section" label="Section" rules={[{ required: true, message: "Choose the section." }]}>
                <Select
                  placeholder="Section"
                  options={sections.map((s) => ({ value: s, label: s === GENERAL ? "General" : s }))}
                  onChange={() => form.setFieldsValue({ ticket_topic_id: undefined, concern_choice: undefined })}
                />
              </Form.Item>
            ) : (
              <Form.Item label="Section">
                <Input disabled placeholder={departmentId ? "No sections" : "Choose a department first"} />
              </Form.Item>
            )}
          </Col>
          <Col xs={24} md={12}>
            <Form.Item name="ticket_topic_id" label="Topic" rules={[{ required: true, message: "Choose the topic." }]}>
              <Select
                placeholder={departmentId ? "Topic" : "Choose a department first"}
                disabled={!departmentId}
                showSearch
                optionFilterProp="label"
                options={topicOptions}
                onChange={() => form.setFieldsValue({ concern_choice: undefined })}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item name="priority" label="Priority" rules={[{ required: true, message: "Choose a priority." }]}>
              <Select options={(options?.priorities || []).map((p) => ({ value: p, label: p }))} />
            </Form.Item>
          </Col>
          {topic?.description && (
            <Col span={24}>
              <Typography.Paragraph type="secondary" style={{ marginTop: -8 }}>{topic.description}</Typography.Paragraph>
            </Col>
          )}
          <Col xs={24} md={12}>
            <Form.Item name="concern_choice" label="Concern" rules={[{ required: true, message: "Choose the concern." }]}>
              <Select
                placeholder={topic ? "Concern" : "Choose a topic first"}
                disabled={!topic}
                options={[...concerns.map((c) => ({ value: c, label: c })), { value: OTHER, label: "Other (describe)" }]}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            {concernChoice === OTHER && (
              <Form.Item name="concern_other" label="Your concern" rules={[{ required: true, whitespace: true, message: "Write your concern." }, { max: 255 }]}>
                <Input maxLength={255} placeholder="In a few words" />
              </Form.Item>
            )}
          </Col>
          <Col span={24}>
            <Form.Item name="description" label="Details" rules={[{ required: true, whitespace: true, message: "Describe the concern." }, { max: 5000 }]}>
              <Input.TextArea rows={4} maxLength={5000} showCount placeholder="What happened, since when, what you need" />
            </Form.Item>
          </Col>
          <Col span={24}>
            <Form.Item label="Attachments" extra={`Up to 5 files, 10 MB each (${(options?.extensions || []).join(", ")}).`}>
              <Upload
                multiple
                fileList={files.map((f) => ({ uid: f.uid, name: f.name, status: "done" }))}
                beforeUpload={(file) => {
                  setFiles((prev) => (prev.length >= 5 ? prev : [...prev, file]));
                  return false;
                }}
                onRemove={(f) => setFiles((prev) => prev.filter((p) => p.uid !== f.uid))}
              >
                <Button icon={<UploadOutlined />} disabled={files.length >= 5}>Attach files</Button>
              </Upload>
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Modal>
  );
}
