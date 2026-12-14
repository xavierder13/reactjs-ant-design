---
name: payroll-assistant
description: Help Center (the former Payroll Assistant, no AI) — searchable how-to topics for every module, permission-filtered, with question → answer walk-throughs, "On this page" topics, F1, and read-only "Check my case" lookups. Use for src/components/payroll_assistant/, src/pages/help/, /help, the payroll_assistant endpoints, adding / changing topics (a new or changed feature updates its topic), checks or the search.
---

# Help Center (Payroll Assistant engine)

User decisions: **no AI** (2026-10-15); the Payroll Assistant became the
**overall Help Center** (2026-12-07), with the ERP repo's Help Center ideas —
a section per module, each user sees only topics of pages they can open,
"On this page" help, F1. It answers "how do I…" from editable topics — it
never changes data. **A new or changed feature adds / updates its topic**
(vueportal `HelpCenterTopicSeeder`, menu / button names as on screen).

## Files

- vueportal: `AssistantTopic` (`assistant_topics`: code, **module**
  (`AssistantTopic::MODULES` = module → categories, menu order), title,
  category (of the module), keywords, summary, `tree`, `check`, `outcomes`,
  **permissions** (JSON, any one shows it; null = everyone), **routes** (JSON
  page paths for "On this page"), active, sort_order; audited 'Payroll';
  `visibleTo()`), `AssistantSearch` (`assistant_searches`: every search + its
  best topic, null = unanswered); migrations `2026_10_23_100000`,
  `2026_12_07_110000` (module / permissions / routes; existing topics got the
  payroll-assistant permissions). `Services/PayrollAssistantService.php`
  (`visibleTopics`, `canSee`, `canManage`, `checksFor`),
  `PayrollAssistantController`, `PayrollAssistantMaintenance` — read endpoints
  (search / options / show / check) open to **every signed-in user**, filtered
  in the service; `topics/*` = `help-center-manage` or
  `payroll-assistant-manage`. Prefix stays `payroll_assistant`.
  Seeders (firstOrCreate by code — never overwrite edits):
  `PayrollAssistantTopicSeeder` (module Payroll, shown to payroll-assistant
  holders), `HelpCenterTopicSeeder` (every other module, each topic with the
  menu permissions of its pages and its routes).
- React: `services/payroll/payrollAssistantApi.js` (contract in its header),
  `components/payroll_assistant/` — `HelpCenterButton` (top-bar "?" for
  everyone + F1, Drawer, "Help Center" link; closes when a step opens a page),
  `HelpCenterPanel` (search, "On this page" via `helpCenterHelpers.topicsForPath`
  — longest route prefix wins — and browse by module → category in a Collapse),
  `AssistantTopicView` (walk-through + Check my case); `pages/help/HelpCenterPage`
  (`/help`, every signed-in user, menu **Help Center** at the bottom; managers
  also get Topics / Unanswered) and `AssistantTopicFormModal` (module, category,
  Shown to = permissions, Pages it helps on = routes). `/payroll-assistant`
  redirects to `/help`.

## Topic tree

`{ start, nodes: { id: { q, options: [{ label, next }] } | { title, steps:
[{ text, link?, link_label? }], note? } } }`. `checkTree()` refuses a missing
start, a choice leading nowhere, a node that is neither, an empty step, a
link not starting with `/`, or a check outcome opening no node. The editor
shows steps one per line; `text [Button label](/page)` makes a page button
(`stepsToText` / `textToSteps` round-trip exactly — verified).

## Search (no AI)

`normalize` (lowercase, accents, letters / digits) → words minus English /
Filipino STOPWORDS. Per query word: title × 3, keywords × 2, summary × 1
when a topic word matches — equal, prefix (4+ letters) or Levenshtein ≤ 1
(5+ letters); + 5 per multi-word keyword phrase found whole. Better answers
come from **keywords**: add the words people actually type (Taglish,
misspellings). Unanswered searches (90 days) show on the page.

## Checks (`PayrollAssistantService::CHECKS`, read-only)

code → needs, permission, outcomes:
- `duplicate_deduction` (cut-off, deduction-list): same type + amount per
  deduction entered twice, or the same loan twice on the payslip → where
  the payslip stands (`payrollState`).
- `attendance` (cut-off, dtr-list): DtrService days → no_punches (likely a
  biometric ID mismatch), no_schedule, incomplete, absent, late (with
  over-break), ok.
- `missing_from_payroll` (cut-off, payroll-run-list): inactive, no_salary,
  in_payroll, other_run (per-company runs), paid, not_generated.
- `after_approval` (cut-off, payroll-run-list): payrollState —
  not_generated, draft, pending, before_pay, later_locked, after_pay_admin
  (Administrator / payroll-run-rollback-paid), after_pay.
- `tax_refund` (year, payroll-report-view): annualFor → refund,
  to_withhold, settled, exempt.
A topic's `outcomes` maps each result to an answer node; the view opens it.
A new check = a method `check<Code>` + its CHECKS row + outcomes.
