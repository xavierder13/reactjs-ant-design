import { useState } from 'react';
import dayjs from 'dayjs';
import { Modal, Form, Input, InputNumber, DatePicker, Switch, Transfer, Button, Space, Row, Col, App } from 'antd';
import overtimeLimitApi from '../../../services/record_management/overtimeLimitApi';
import handleApiError from '../../../utils/handleApiError';
import { DISPLAY_DATE_FORMAT } from '../../../utils/formatDate';

// The backend's own sanity limit for one filing (OvertimeService::MAX_HOURS).
const MAX_HOURS = 16;

// Create/edit a daily OT hours limit. `limit` = null for create, else the list
// row. Branches via Transfer (record-management rule for picking many), loaded
// from the module's own `create` endpoint; create starts with every branch
// (a memo usually covers the company) — "Clear" to pick a few.
const OvertimeLimitFormModal = ({ open, limit, onClose, onSaved }) => {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [branches, setBranches] = useState([]);
  const [loadingBranches, setLoadingBranches] = useState(false);

  const allIds = branches.map((b) => b.id);
  const branchItems = branches.map((b) => ({ key: b.id, title: b.name, code: b.code }));

  const handleAfterOpenChange = async (isOpen) => {
    form.resetFields();
    if (!isOpen) return;
    if (limit) {
      form.setFieldsValue({
        date: dayjs(limit.date),
        max_hours: Number(limit.max_hours),
        memo: limit.memo,
        remarks: limit.remarks || '',
        status: Number(limit.status) === 1,
        branch_ids: limit.overtime_limit_branches.map((b) => b.branch_id),
      });
    } else {
      form.setFieldsValue({ status: true, branch_ids: [] });
    }
    setLoadingBranches(true);
    try {
      const { data } = await overtimeLimitApi.getCreate();
      setBranches(data.branches);
      if (!limit && !form.getFieldValue('branch_ids')?.length) {
        form.setFieldsValue({ branch_ids: data.branches.map((b) => b.id) });
      }
    } catch (error) {
      handleApiError(error, message);
    } finally {
      setLoadingBranches(false);
    }
  };

  const handleSave = async () => {
    let values;
    try {
      values = await form.validateFields();
    } catch {
      return; // AntD shows inline field errors
    }

    const payload = {
      date: values.date.format('YYYY-MM-DD'),
      max_hours: values.max_hours,
      memo: values.memo.trim(),
      remarks: values.remarks?.trim() || null,
      status: values.status ? 1 : 0,
      branch_ids: values.branch_ids,
    };

    setSaving(true);
    try {
      const { data } = limit
        ? await overtimeLimitApi.update(limit.id, payload)
        : await overtimeLimitApi.create(payload);
      message.success(data.message);
      onSaved();
    } catch (error) {
      // 422 field bag → inline on the field (`branch_ids.N` → branch_ids)
      const bag = error.response?.status === 422 && !error.response.data?.message ? error.response.data : null;
      if (bag) {
        form.setFields(Object.entries(bag).map(([key, errors]) => ({
          name: key.startsWith('branch_ids') ? 'branch_ids' : key,
          errors: [].concat(errors),
        })));
      }
      handleApiError(error, message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      keyboard={false}
      open={open}
      title={limit ? 'Edit OT Hours Limit' : 'Create OT Hours Limit'}
      okText='Save'
      onOk={handleSave}
      confirmLoading={saving}
      onCancel={onClose}
      afterOpenChange={handleAfterOpenChange}
      destroyOnHidden
      width={820}
    >
      <Form form={form} layout='vertical'>
        <Row gutter={16}>
          <Col xs={24} md={8}>
            <Form.Item name='date' label='Date' rules={[{ required: true, message: 'Date is required' }]}>
              <DatePicker format={DISPLAY_DATE_FORMAT} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={24} md={8}>
            <Form.Item
              name='max_hours'
              label='Maximum OT Hours (per employee, that day)'
              extra="Pending + approved OT that day can't go over it. 0 = no OT allowed."
              rules={[{ required: true, message: 'Maximum OT hours is required' }]}
            >
              <InputNumber min={0} max={MAX_HOURS} step={0.5} precision={2} suffix='hours' style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={24} md={8}>
            <Form.Item name='status' label='Active' valuePropName='checked' extra='Inactive keeps the record but no longer limits filing.'>
              <Switch />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item name='memo' label='Memo / Reason' rules={[{ required: true, whitespace: true, message: 'Memo / reason is required' }]}>
          <Input maxLength={255} placeholder='e.g. Memo 2026-045 — inventory count: OT up to 3 hours only' />
        </Form.Item>
        <Form.Item name='remarks' label='Remarks / Notes' extra='Optional — for HR only; employees see the memo, not these notes.'>
          <Input.TextArea rows={2} maxLength={2000} showCount placeholder='e.g. Approved by the COO; applies to the year-end inventory crew' />
        </Form.Item>
        <Form.Item
          label={(
            <Space>
              Branches
              <Button size='small' onClick={() => form.setFieldsValue({ branch_ids: allIds })}>All branches</Button>
              <Button size='small' onClick={() => form.setFieldsValue({ branch_ids: [] })}>Clear</Button>
            </Space>
          )}
          required
        >
          <Form.Item
            name='branch_ids'
            valuePropName='targetKeys'
            noStyle
            rules={[{ required: true, type: 'array', min: 1, message: 'Select at least one branch' }]}
          >
            <Transfer
              dataSource={branchItems}
              titles={['Available Branches', 'Limited']}
              showSearch
              disabled={loadingBranches}
              filterOption={(input, item) => `${item.title} ${item.code || ''}`.toLowerCase().includes(input.toLowerCase())}
              render={(item) => item.title}
              styles={{ section: { width: 'calc(50% - 20px)', height: 320 } }}
            />
          </Form.Item>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default OvertimeLimitFormModal;
