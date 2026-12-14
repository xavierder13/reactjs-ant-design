// The topics about the page at `pathname`: the longest matching route prefix
// wins (a topic's `routes`, e.g. '/leave' matches '/leave/balances' unless a
// topic names '/leave/balances' itself).
export const topicsForPath = (topics, pathname) => {
  if (!pathname) return [];
  let best = 0;
  const hits = [];
  topics.forEach((t) => (t.routes || []).forEach((r) => {
    if (!(pathname === r || pathname.startsWith(`${r}/`))) return;
    if (r.length > best) { best = r.length; hits.length = 0; }
    if (r.length === best && !hits.includes(t)) hits.push(t);
  }));
  return hits;
};
