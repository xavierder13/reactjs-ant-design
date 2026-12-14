import axios from '../../api/axiosInstance';

// vueportal RecruitmentController endpoints — local HR data, plus the ATS
// lists it proxies from the careers portal (recruitment-portal).
const recruitmentApi = {
  // GET /recruitment/<list> — list is an APPLICANT_STAGES `api` value
  // (applicant_list, screening_list, …, hired_list), each gated by its own
  // careers-*-list permission → { job_applicants: [...], branches,
  // positions, branch_companies }. Rows carry dates as "MM/DD/YYYY"
  // strings and a ready `progress_status` label. On a careers-portal
  // failure vueportal answers with the portal's status and { error }.
  getApplicants: (list) => axios.get(`/recruitment/${list}`),

  // GET /recruitment/view_applicant/{id} (any careers-*-list) → { success,
  // applicant (56 fields; stage dates YYYY-MM-DD, birthdate/date_submitted
  // MM/DD/YYYY, preferences comma ids), educ_attains, experiences,
  // references, fam_members, dependents, applicant_files }.
  viewApplicant: (id) => axios.get(`/recruitment/view_applicant/${id}`),

  // POST /recruitment/file_download { file_id } (careers-file-download) → blob.
  downloadFile: (fileId) => axios.post('/recruitment/file_download', { file_id: fileId }, { responseType: 'blob' }),

  // The calls below run the portal's own ApplicantController /
  // ApplicantFileController methods for the signed-in user (gateway: the
  // portal account with the same email, else the service account). A
  // refusal (a Branch Manager without a matching portal Branch Manager
  // account, a Branch Manager on a stage that isn't current) comes back as 403/422 { error }. The portal itself
  // answers some failures with HTTP 200 — check `success` first.

  // POST /recruitment/update_status (the step's careers-<stage>-change-status) { applicant_id,
  // step 0–5, ...that step's fields } → { success, resp, applicant } where
  // `applicant` has the list-row shape (MM/DD/YYYY dates, employment
  // names). Branch Manager acting on an already-updated Exam/B.I step →
  // 200 { warning }. Screening (step 0) also takes `endorsed_branch_id`
  // (a careers portal branch; kept only while Screening is Passed). Rows and
  // applicants carry `endorsed_to_my_branch` (reached only through that
  // endorsement) — a note; the stage permissions decide what may change.
  // A Branch Manager may change only the applicant's current stage (403).
  updateStatus: (payload) => axios.post('/recruitment/update_status', payload),

  // POST /recruitment/update_hiring_details (careers-update-hiring-details)
  // { applicant_id, every step field } → { success, resp, applicant };
  // validation failure → 200 { error: { field: [msg] } }.
  updateHiringDetails: (payload) => axios.post('/recruitment/update_hiring_details', payload),

  // POST /recruitment/file_upload (careers-file-upload), multipart
  // { applicant_id, document_type, file } → { success: "File has been
  // uploaded", applicant_file }. vueportal validates first (422 { error:
  // { field: [msg] } }); the portal answers its own failures with 200 { error }.
  uploadFile: (applicantId, documentType, file) => {
    const formData = new FormData();
    formData.append('applicant_id', applicantId);
    formData.append('document_type', documentType);
    formData.append('file', file);
    return axios.post('/recruitment/file_upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  },

  // POST /recruitment/file_delete { file_id } (careers-file-delete) →
  // { success: "Record has been deleted" }; 422 { error } once the Final
  // Interview is passed or for the applicant's Resume.
  deleteFile: (fileId) => axios.post('/recruitment/file_delete', { file_id: fileId }),

  // POST /recruitment/send-email (careers-notification-send-email) /
  // send-sms (careers-notification-send-sms) { applicant_id, step,
  // notif_type, position, date?, time?, venue?, facilitator?,
  // facilitator_position?, deadline_date? } → { success: "Email/SMS has been
  // sent", log }. Failures: 200 { error } (no email / unknown template),
  // 422 { error } (invalid phone), 200 { success: false, status, body }
  // (M360 refused), 5xx { error } (mail server).
  sendEmail: (payload) => axios.post('/recruitment/send-email', payload),
  sendSms: (payload) => axios.post('/recruitment/send-sms', payload),

  // POST /recruitment/export/{report} (careers-export) — report: applicants | total_count |
  // sourcing | recruitment | hiring | signing_contract. Body { date_from,
  // date_to, asOfDate, branch_id (1000 = all), report_group, report_type,
  // date_field_param, get_empty_date }. Returns DATA, not a file:
  // { success, applicants } — detailed: an array of rows (status columns
  // already labelled); front page: { [branch]: { total_count: {...},
  // [position]: {...} } }. A Branch Manager always gets their own branch.
  exportReport: (report, payload) => axios.post(`/recruitment/export/${report}`, payload),

  // POST /recruitment/delete_applicant/{id} (careers-applicant-delete) →
  // { success, message } — also deletes the applicant's files.
  deleteApplicant: (id) => axios.post(`/recruitment/delete_applicant/${id}`),

  // POST /recruitment/secondary_details { id: [applicant ids] } (any
  // careers-*-list) → { success, educ_attains, references, files }, each
  // row carrying applicant_id — the list's "incomplete" indicators.
  secondaryDetails: (ids) => axios.post('/recruitment/secondary_details', { id: ids }),

  // GET /recruitment/total_active_employees (any logged-in user)
  // → { total_active_employees } — employee_master_data.active = 1.
  getTotalActiveEmployees: () => axios.get('/recruitment/total_active_employees'),

  // GET /recruitment/vacancies (vacancy-list) → { vacancies: [{ position, position_id,
  //   branch, branch_id, required, current }] } — only rows where required ≠ current.
  getVacancies: () => axios.get('/recruitment/vacancies'),

  // POST /recruitment/export_vacancies (vacancy-export) — body { vacancies:
  //   [{ position, branch, required, current, vacancy }] } → .xls blob of
  //   exactly the rows sent (the page sends what it's showing).
  exportVacancies: (vacancies) => axios.post('/recruitment/export_vacancies', { vacancies }, { responseType: 'blob' }),

  // Online examination — careers portal OnlineExamService through the gateway.
  // The applicant takes it in the separate exam app (recruitment-exam) at the
  // link <EXAM_APP_URL>/exam/<token>. Errors: 422 { error } (string or bag).
  // POST /recruitment/online_exam/settings (careers-online-exam-settings) →
  //   { success, settings: { link_expiry_value, link_expiry_unit: 'hours'|'days',
  //   updated_at, updated_by_email }, exams: [{ id, code, title, kind:
  //   'personality'|'aptitude', description, time_limit_minutes, timer_enabled,
  //   passing_percent, questions_count }] }
  getOnlineExamSettings: () => axios.post('/recruitment/online_exam/settings'),
  // { link_expiry_value (1–720 hours / 1–30 days), link_expiry_unit, exams?: [{ id, timer_enabled,
  //   time_limit_minutes (1–600) }] } → { success, message, settings, exams }
  updateOnlineExamSettings: (payload) => axios.post('/recruitment/online_exam/settings/update', payload),
  // (careers-online-exam-send) { applicant_id, exam_ids, send_email } →
  //   { success, message, link, invitation } — a new link; older active ones stay valid
  inviteOnlineExam: (payload) => axios.post('/recruitment/online_exam/invite', payload),
  // (careers-online-exam-results or -send) → { success, invitations: [{ id, status:
  //   'active'|'expired'|'completed'|'revoked', link (active only), expires_at,
  //   created_at, created_by_email, opened_at, completed_at, revoked_at, emailed_at,
  //   exams: [{ exam_id, code, title, kind, passing_percent, status:
  //   'not_started'|'in_progress'|'submitted', started_at, submitted_at, late,
  //   score, max_score, percent, passed, section_scores, focus_lost_count,
  //   copy_attempt_count }] }] } — newest first. section_scores: aptitude
  //   [{ section, correct, items }], personality [{ section, average (1–5), answered, items }]
  getOnlineExamResults: (applicantId) => axios.post(`/recruitment/online_exam/results/${applicantId}`),
  // (careers-online-exam-results or -send) one submitted exam's answer sheet → { success,
  //   applicant_id, exam: { id, code, title, kind, passing_percent }, submitted_at, score,
  //   max_score, percent, passed, questions: [{ no, id, question, section, answer,
  //   aptitude: options [{ key, text }], correct_option, correct;
  //   personality: answer_label, reverse_scored, scored_as }] } (attempt_id from results)
  // Administrator only → { success, link } — the link + ?preview=<key>: the exam
  // as the applicant sees it, any link status, nothing recorded (no timer / attempt)
  previewOnlineExam: (invitationId) => axios.post('/recruitment/online_exam/preview', { invitation_id: invitationId }),
  getOnlineExamAnswers: (attemptId) => axios.post(`/recruitment/online_exam/answers/${attemptId}`),
  // (careers-online-exam-send) { invitation_id } → { success, message } — not once completed
  revokeOnlineExam: (invitationId) => axios.post('/recruitment/online_exam/revoke', { invitation_id: invitationId }),
};

export default recruitmentApi;
