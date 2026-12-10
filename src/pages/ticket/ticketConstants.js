// Ticket status / priority colours (vueportal Ticket::STATUSES / PRIORITIES).
export const STATUS_COLORS = {
  Open: "blue",
  "In Progress": "processing",
  "On Hold": "orange",
  Resolved: "green",
  Reopened: "magenta",
  Closed: "default",
  Cancelled: "default",
};

export const PRIORITY_COLORS = { Low: "default", Normal: "blue", High: "orange", Urgent: "red" };

// a topic's place: Department › Section › Topic
export const topicPath = (topic) => [topic?.department?.name ?? topic?.department, topic?.section, topic?.name].filter(Boolean).join(" › ");
