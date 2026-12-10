import axios from "../../api/axiosInstance";

// Ticketing — vueportal TicketController / TicketService (prefix `ticket`,
// POST only). Errors: 422 field bag or { success: false, message }.
//   index(params)  { view: 'mine'|'handle'|'all', status?, priority?, department_id?, ticket_topic_id?,
//                    assigned_to?, active_only?, date_from?, date_to? } → { tickets, sees_all, handles_topics }
//   create()       → { topics: [{ id, department_id, department, section, name, description, concerns[], target_hours }],
//                    priorities, statuses, extensions, max_kb }
//   store(values, files)  multipart { ticket_topic_id, concern, description, priority, files[] } → { ticket }
//   show(id)       → { ticket, comments: [{ id, user, body, is_internal, event, attachments, created_at }],
//                    handlers: [{ id, name }], can: { comment, internal_note, assign, statuses[] } }
//   comment(id, { body, is_internal }, files) / status(id, { status, remarks }) / assign(id, assigned_to)
//                  → the same shape as show(), plus message
//   attachment(attachmentId) → blob
//   topics() → { topics (with department, handlers[].user), departments, users }  (ticket-setup)
//   topicStore(values) / topicUpdate(id, values) { department_id, section, name, description, concerns[],
//                    target_hours, is_active, handler_ids[] } / topicDelete(id)
const multipart = (values, files = []) => {
  const formData = new FormData();
  Object.entries(values).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    formData.append(key, typeof value === "boolean" ? (value ? "1" : "0") : value);
  });
  files.forEach((file) => formData.append("files[]", file));
  return formData;
};
const MULTIPART = { headers: { "Content-Type": "multipart/form-data" } };

const ticketApi = {
  index: (params) => axios.post("/ticket/index", params),
  create: () => axios.post("/ticket/create"),
  store: (values, files) => axios.post("/ticket/store", multipart(values, files), MULTIPART),
  show: (id) => axios.post(`/ticket/show/${id}`),
  comment: (id, values, files) => axios.post(`/ticket/comment/${id}`, multipart(values, files), MULTIPART),
  status: (id, values) => axios.post(`/ticket/status/${id}`, values),
  assign: (id, assignedTo) => axios.post(`/ticket/assign/${id}`, { assigned_to: assignedTo ?? null }),
  attachment: (attachmentId) => axios.post("/ticket/attachment", { attachment_id: attachmentId }, { responseType: "blob" }),
  topics: () => axios.post("/ticket/topics"),
  topicStore: (values) => axios.post("/ticket/topic/store", values),
  topicUpdate: (id, values) => axios.post(`/ticket/topic/update/${id}`, values),
  topicDelete: (id) => axios.post(`/ticket/topic/delete/${id}`),
};

export default ticketApi;
