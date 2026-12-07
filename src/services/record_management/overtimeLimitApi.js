import axios from '../../api/axiosInstance';

// Backend: vueportal OvertimeLimitController (+ OvertimeLimitService), prefix
// `overtime_limit` (overtime_limit.maintenance → overtime-limit-list/-create/
// -edit/-delete; Administrator bypasses). POST-only.
// - getAll(year?) → { overtime_limits: [{ id, date (YYYY-MM-DD), max_hours (number),
//   memo, remarks (string|null), status (1/0), overtime_limit_branches: [{ branch_id, branch: { id, code, name } }] }] }
//   newest date first; `year` limits it to that year.
// - getCreate() → { branches: [{ id, code, name }] } — every branch.
// - create/update payload: { date: 'YYYY-MM-DD', max_hours (0–16, ≤ 2 decimals;
//   0 = no OT that day), memo, remarks (optional, ≤ 2000; HR notes, not shown to
//   employees), status: 1|0, branch_ids: [≥ 1] } — update
//   replaces the branch set. → { message, overtime_limit }
// - Validation failures: HTTP 422 `{ field: [messages] }` (`branch_ids.N`
//   keys for a bad branch); business errors 422 `{ message }`.
// - delete(id) → { message } (its branch rows too).
// The limit is enforced on overtime filing by vueportal OvertimeService::check():
// an employee of one of the branches can't have more than max_hours of pending +
// approved OT that day (the lowest active limit wins); no override.
const overtimeLimitApi = {
  getAll:    (year)        => axios.post('/overtime_limit/index', { year: year || null }),
  getCreate: ()            => axios.post('/overtime_limit/create'),
  create:    (payload)     => axios.post('/overtime_limit/store', payload),
  update:    (id, payload) => axios.post(`/overtime_limit/update/${id}`, payload),
  delete:    (id)          => axios.post(`/overtime_limit/delete/${id}`),
};

export default overtimeLimitApi;
