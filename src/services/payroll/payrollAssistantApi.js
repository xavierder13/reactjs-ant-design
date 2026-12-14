import axios from '../../api/axiosInstance';

// Help Center (no AI; the former Payroll Assistant, now for every module) —
// vueportal PayrollAssistantController + PayrollAssistantService
// (payroll_assistant.maintenance). Every signed-in user reads it; the backend
// returns only the topics whose `permissions` (any one; empty = everyone) the
// user has (Administrator: all) and runs only the checks they may run.
// help-center-manage / payroll-assistant-manage = edit topics, see unanswered.
// - search({ q }) → { topics: [brief] } best first (logged; no match = an
//   unanswered search). brief = { id, code, module, title, category, summary,
//   check, routes }.
// - options() → { modules: [{ module, categories }], topics (brief, active,
//   visible to the user), cutoffs: [{ id, code, date_from, date_to, pay_date }]
//   ([] without checks), checks: [{ code, label, needs: 'cutoff' | 'year',
//   outcomes }] (the user's), can_manage, permissions: [names] (managers) }.
// - show(id) → { topic: { …, tree: { start, nodes: { id: { q, options:
//   [{ label, next }] } | { title, steps: [{ text, link?, link_label? }],
//   note? } } }, check, outcomes: { outcome: node id }, permissions, routes } }
//   — 404 when the user may not read it.
// - check({ check, employee_id, payroll_cutoff_id | year }) → { result: {
//   facts: [{ label, value, level: ok | warn | bad | info }], outcome } } —
//   read-only, within the user's own permissions; 422 { message }.
// - topics: index() → { topics } (all, incl. inactive); unanswered() →
//   { searches: [{ query, times, last_asked }] }; create / update(id) {
//   code, module, title, category (of the module), keywords, summary, tree,
//   check, outcomes, permissions: [names], routes: ['/path'], active,
//   sort_order } → 422 bag (`permissions.N` / `routes.N` keys) or { message }
//   (the tree is checked); delete(id).
const payrollAssistantApi = {
  search:  (q)       => axios.post('/payroll_assistant/search', { q }),
  options: ()        => axios.post('/payroll_assistant/options'),
  show:    (id)      => axios.post(`/payroll_assistant/show/${id}`),
  check:   (payload) => axios.post('/payroll_assistant/check', payload),
  topics:     ()            => axios.post('/payroll_assistant/topics/index'),
  unanswered: ()            => axios.post('/payroll_assistant/topics/unanswered'),
  create:     (payload)     => axios.post('/payroll_assistant/topics/store', payload),
  update:     (id, payload) => axios.post(`/payroll_assistant/topics/update/${id}`, payload),
  delete:     (id)          => axios.post(`/payroll_assistant/topics/delete/${id}`),
};

export default payrollAssistantApi;
