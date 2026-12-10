import { useEffect, useState } from 'react';
import { Card, Form, InputNumber, Segmented, Button, Space, Typography, Table, Tag, Alert, Switch, App } from 'antd';
import { ReloadOutlined, SaveOutlined } from '@ant-design/icons';

import useAuth from '../../../../hooks/useAuth';
import recruitmentApi from '../../../../services/recruitment/recruitmentApi';
import { errorMessage } from '../../applicants/requirements';

// Recruitment → Setup → Online Exam (careers-online-exam-settings): how long
// a new exam link stays valid — in hours or days (careers portal
// ExamSetting; links already sent keep their own expiry) — and the exams
// that can be sent (sample MPQ / MDQ from the portal's OnlineExamSeeder),
// each with its timer: on (a countdown of its minutes) or off (no time
// limit — only the link's expiry). Exams already started keep their deadline.
const MAX = { hours: 720, days: 30 };
const KIND = { personality: 'Personality (no pass / fail)', aptitude: 'Aptitude (scored)' };

export default function OnlineExamSettings() {
  const { message } = App.useApp();
  const { hasRole, hasPermission } = useAuth();
  const canEdit = hasRole('Administrator') || hasPermission('careers-online-exam-settings');
  const [form] = Form.useForm();
  const unit = Form.useWatch('link_expiry_unit', form) || 'hours';
  const [settings, setSettings] = useState(null);
  const [exams, setExams] = useState([]);
  const [timers, setTimers] = useState({}); // exam id → { timer_enabled, time_limit_minutes } being edited
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await recruitmentApi.getOnlineExamSettings();
      if (!data?.success) throw Object.assign(new Error(), { response: { data } });
      setSettings(data.settings);
      setExams(data.exams || []);
      setTimers(Object.fromEntries((data.exams || []).map((e) => [e.id, { timer_enabled: e.timer_enabled !== false, time_limit_minutes: e.time_limit_minutes }])));
      form.setFieldsValue({ link_expiry_value: data.settings.link_expiry_value, link_expiry_unit: data.settings.link_expiry_unit });
    } catch (err) {
      setError(errorMessage(err, 'The online exam settings could not be loaded.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const run = async () => { await load(); };
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async () => {
    let values;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    setSaving(true);
    try {
      const examTimers = Object.entries(timers).map(([id, t]) => ({ id: Number(id), ...t }));
      if (examTimers.some((t) => !t.time_limit_minutes)) {
        message.error('Give every exam a time limit (1 – 600 minutes), even when its timer is off.');
        return;
      }
      const { data } = await recruitmentApi.updateOnlineExamSettings({ ...values, exams: examTimers });
      if (!data?.success) throw Object.assign(new Error(), { response: { data } });
      setSettings(data.settings);
      if (Array.isArray(data.exams)) setExams(data.exams);
      message.success(data.message || 'Saved.');
    } catch (err) {
      const bag = err?.response?.data?.error;
      if (bag && typeof bag === 'object') form.setFields(Object.entries(bag).map(([name, errors]) => ({ name, errors: [].concat(errors) })));
      message.error(errorMessage(err, 'The settings could not be saved.'));
    } finally {
      setSaving(false);
    }
  };

  const hours = (settings?.link_expiry_unit === 'days' ? 24 : 1) * (settings?.link_expiry_value || 0);

  return (
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      {error && <Alert type="error" showIcon title={error} />}
      <Card
        title="Exam link expiry"
        loading={loading && !settings}
        extra={<Button icon={<ReloadOutlined />} onClick={load} disabled={loading}>Refresh</Button>}
      >
        <Typography.Paragraph type="secondary">
          A new exam link stays valid for this long after it is created. Links already sent keep their own expiry.
          An exam started before its link expires can still be finished within its time limit.
        </Typography.Paragraph>
        <Form form={form} layout="inline" disabled={!canEdit} initialValues={{ link_expiry_unit: 'hours', link_expiry_value: 48 }}>
          <Form.Item
            name="link_expiry_value"
            rules={[{ required: true, message: 'Required.' }, { type: 'number', min: 1, max: MAX[unit], message: `1 – ${MAX[unit]} ${unit}.` }]}
          >
            <InputNumber min={1} max={MAX[unit]} precision={0} style={{ width: 120 }} />
          </Form.Item>
          <Form.Item name="link_expiry_unit">
            <Segmented options={[{ label: 'Hours', value: 'hours' }, { label: 'Days', value: 'days' }]} />
          </Form.Item>
          {canEdit && (
            <Form.Item>
              <Button type="primary" icon={<SaveOutlined />} onClick={save} loading={saving}>Save</Button>
            </Form.Item>
          )}
        </Form>
        {settings && (
          <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12, fontSize: 12 }}>
            Now: {settings.link_expiry_value} {settings.link_expiry_unit}{settings.link_expiry_unit === 'days' ? ` (${hours} hours)` : ''}
            {settings.updated_at ? ` · changed ${settings.updated_at}${settings.updated_by_email ? ` by ${settings.updated_by_email}` : ''}` : ''}
          </Typography.Text>
        )}
      </Card>
      <Card
        title="Exams"
        extra={canEdit && <Button type="primary" icon={<SaveOutlined />} onClick={save} loading={saving}>Save timers</Button>}
      >
        <Typography.Paragraph type="secondary">
          Timer on: the applicant gets a countdown and the exam is submitted when it runs out. Timer off: no countdown — the exam
          only has to be submitted before the link expires. Exams already started keep the deadline they started with.
        </Typography.Paragraph>
        <Table
          rowKey="id"
          size="small"
          loading={loading}
          pagination={false}
          dataSource={exams}
          columns={[
            { title: 'Code', dataIndex: 'code', width: 90, render: (v) => <Tag>{v}</Tag> },
            { title: 'Exam', dataIndex: 'title', render: (v, r) => <><div>{v}</div><Typography.Text type="secondary" style={{ fontSize: 12 }}>{r.description}</Typography.Text></> },
            { title: 'Type', dataIndex: 'kind', render: (v) => KIND[v] || v },
            { title: 'Items', dataIndex: 'questions_count', align: 'center', width: 80 },
            {
              title: 'Timer',
              key: 'timer_enabled',
              width: 120,
              render: (_, r) => (
                <Switch
                  checked={timers[r.id]?.timer_enabled ?? true}
                  disabled={!canEdit}
                  checkedChildren="On"
                  unCheckedChildren="Off"
                  onChange={(on) => setTimers((t) => ({ ...t, [r.id]: { ...t[r.id], timer_enabled: on } }))}
                />
              ),
            },
            {
              title: 'Time Limit',
              key: 'time_limit_minutes',
              width: 170,
              render: (_, r) => {
                const t = timers[r.id] || {};
                if (!canEdit) return t.timer_enabled === false ? <Typography.Text type="secondary">No time limit</Typography.Text> : `${t.time_limit_minutes} min`;
                return (
                  <Space orientation="vertical" size={0}>
                    <InputNumber
                      min={1}
                      max={600}
                      precision={0}
                      suffix="min"
                      style={{ width: 120 }}
                      value={t.time_limit_minutes}
                      disabled={t.timer_enabled === false}
                      onChange={(v) => setTimers((all) => ({ ...all, [r.id]: { ...all[r.id], time_limit_minutes: v } }))}
                    />
                    {t.timer_enabled === false && <Typography.Text type="secondary" style={{ fontSize: 12 }}>No time limit — until the link expires</Typography.Text>}
                  </Space>
                );
              },
            },
            { title: 'Passing', dataIndex: 'passing_percent', width: 90, render: (v) => (v === null ? '—' : `${v}%`) },
          ]}
          locale={{ emptyText: 'No active exams — run the careers portal OnlineExamSeeder.' }}
        />
      </Card>
    </Space>
  );
}
