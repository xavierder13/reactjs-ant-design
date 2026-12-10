import { Form, Input, Select, DatePicker, Row, Col } from "antd";

import { DISPLAY_DATE_FORMAT } from "../../../../../utils/formatDate";
// An issued NTE's form fields (everything but the two file slots) — shared
// by the employee record's Disciplinary > NTE tab and the open-cases NTE
// list's edit modal. Render inside the caller's <Form>. Two columns (one on
// a phone), the long text fields full width — the form was a long scroll.
export default function NteFormFields() {
  return (
    <Row gutter={16}>
      <Col xs={24} md={12}>
        <Form.Item name="date_issued" label="Date Issued" rules={[{ required: true, message: "Please select a date." }]}>
          <DatePicker style={{ width: "100%" }} format={DISPLAY_DATE_FORMAT} />
        </Form.Item>
      </Col>
      <Col xs={24} md={12}>
        <Form.Item name="issued_by" label="Issued By" rules={[{ required: true, message: "Please enter who issued this." }]}>
          <Input />
        </Form.Item>
      </Col>
      <Col xs={24} md={12}>
        <Form.Item name="nte_code" label="NTE Code" rules={[{ required: true, message: "Please enter the NTE code." }]}>
          <Input />
        </Form.Item>
      </Col>
      <Col xs={24} md={12}>
        <Form.Item name="status" label="Status">
          <Select options={[{ label: "Open", value: "Open" }, { label: "Closed", value: "Closed" }]} />
        </Form.Item>
      </Col>
      <Col xs={24} md={12}>
        <Form.Item name="explanation_date" label="Explanation Date">
          <DatePicker style={{ width: "100%" }} format={DISPLAY_DATE_FORMAT} />
        </Form.Item>
      </Col>
      <Col xs={24} md={12}>
        <Form.Item
          name="date_received_by_hr"
          label="Date Received by HR"
          extra="When the NTE reached HR — Case Resolution Time counts from this date to the disciplinary record's Return Date."
        >
          <DatePicker style={{ width: "100%" }} format={DISPLAY_DATE_FORMAT} />
        </Form.Item>
      </Col>
      <Col xs={24}>
        <Form.Item name="violation" label="Violation" rules={[{ required: true, message: "Please describe the violation." }]}>
          <Input.TextArea rows={3} />
        </Form.Item>
      </Col>
      <Col xs={24}>
        <Form.Item name="remarks" label="Remarks">
          <Input.TextArea rows={3} />
        </Form.Item>
      </Col>
    </Row>
  );
}
