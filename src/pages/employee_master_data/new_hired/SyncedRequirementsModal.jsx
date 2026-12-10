import { Modal, Table, Tag, Typography, Collapse, Space } from "antd";
import RecordLink from "../../../components/RecordLink";

// After New Hired → Sync: each synced employee's requirement files copied
// from the careers portal (vueportal CareersRequirementService) — the
// portal's own title, the Document Type it was filed under and where to find
// it (Personal Data → Files & Requirements on the employee record).
const STATUS = {
  copied: { color: "success", label: "Copied" },
  skipped: { color: "default", label: "Skipped" },
  failed: { color: "error", label: "Not copied" },
};

const columns = [
  { title: "Portal file", dataIndex: "portal_title", key: "portal_title", render: (v) => v || "-" },
  { title: "Filed as (Document Type)", dataIndex: "document_type", key: "document_type", render: (v) => v || "-" },
  { title: "Where", dataIndex: "section", key: "section" },
  {
    title: "Result",
    dataIndex: "status",
    key: "status",
    render: (status, row) => (
      <Space orientation="vertical" size={0}>
        <Tag color={STATUS[status]?.color}>{STATUS[status]?.label || status}</Tag>
        {row.message && <Typography.Text type="secondary" style={{ fontSize: 12 }}>{row.message}</Typography.Text>}
      </Space>
    ),
  },
];

export default function SyncedRequirementsModal({ results, onClose }) {
  const count = (files, status) => files.filter((f) => f.status === status).length;

  return (
    <Modal
      keyboard={false}
      open={!!results}
      title="Requirements copied from the careers portal"
      onCancel={onClose}
      onOk={onClose}
      okText="Done"
      cancelButtonProps={{ style: { display: "none" } }}
      width={900}
      destroyOnHidden
    >
      <Typography.Paragraph type="secondary">
        Each hire&apos;s files are filed under Employee Master Data → the employee → Personal Data → Files &amp; Requirements,
        under the Document Type shown. A portal title with no matching type keeps its own name. Syncing again copies only new files.
      </Typography.Paragraph>
      <Collapse
        defaultActiveKey={(results || []).map((r) => String(r.applicant_id))}
        items={(results || []).map((r) => ({
          key: String(r.applicant_id),
          label: (
            <Space wrap>
              <RecordLink to={`/employees/${r.employee_id}`}>{r.name}</RecordLink>
              <Tag color="success">{count(r.files, "copied")} copied</Tag>
              {count(r.files, "skipped") > 0 && <Tag>{count(r.files, "skipped")} skipped</Tag>}
              {count(r.files, "failed") > 0 && <Tag color="error">{count(r.files, "failed")} not copied</Tag>}
            </Space>
          ),
          children: r.files.length ? (
            <Table rowKey={(_, i) => i} size="small" columns={columns} dataSource={r.files} pagination={false} />
          ) : (
            <Typography.Text type="secondary">No files on the careers portal.</Typography.Text>
          ),
        }))}
      />
    </Modal>
  );
}
