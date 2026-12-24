import type { WorkspaceData, Analysis, Meeting } from "./types";
const analysis: Analysis = {
  schemaVersion: "1",
  summary:
    "The team agreed to improve checkout error recovery before the next client review. Bilal will handle the API retry behavior, while Sara owns the checkout interface. Referral rewards are a new request and need a separate scope decision.",
  keyTopics: ["Checkout reliability", "Payment retries", "Referral request"],
  decisions: [
    { text: "Limit automated payment retries to two attempts.", evidence: [2] },
  ],
  actionItems: [
    {
      title: "Improve checkout error states",
      description: "Show a clear recovery action after a declined payment.",
      owner: "sara@example.com",
      deadline: null,
      priority: "High",
      acceptanceCriteria: ["A declined payment shows a retry action"],
      evidence: [3],
    },
  ],
  technicalChanges: [
    { text: "Return a stable error code from the payment API.", evidence: [2] },
  ],
  blockers: [
    {
      text: "Test credentials from the payment provider are still pending.",
      evidence: [4],
    },
  ],
  risks: [
    { text: "Provider access may delay integration testing.", evidence: [4] },
  ],
  scopeChanges: [
    {
      title: "Referral rewards",
      reason:
        "Referral functionality is not included in the approved checkout scope.",
      impact: "Requires separate estimation and approval.",
      evidence: [5],
    },
  ],
  unresolvedQuestions: ["When will the payment provider share test access?"],
  developerReport: [
    "Expose a stable payment error code and cap automatic retries at two attempts.",
    "Show a retry action after payment failure.",
  ],
  pmReport: [
    "Confirm provider access before scheduling the integration test.",
    "Review the referral request against the approved scope.",
  ],
  clientReport: {
    summary:
      "We agreed on clearer payment recovery and are preparing checkout improvements for review.",
    decisions: ["Improve the checkout recovery experience."],
    deliverables: ["Checkout error states", "Payment retry behavior"],
    nextSteps: ["Review checkout improvements at the next check-in."],
    questions: ["Would you like a separate estimate for referral rewards?"],
  },
};
const meeting: Meeting = {
  id: "demo-meeting",
  project_id: "demo-project",
  title: "Checkout experience · Weekly sync",
  occurred_at: "2026-11-13T10:00:00Z",
  source: "Manual Import",
  status: "ready",
  segments: [
    {
      id: 1,
      speaker: "Ali · PM",
      timestamp: "00:00",
      text: "Our agreed scope covers checkout and payment reliability.",
    },
    {
      id: 2,
      speaker: "Bilal",
      timestamp: "00:24",
      text: "I will return a stable payment error code and cap retries at two attempts.",
    },
    {
      id: 3,
      speaker: "Sara",
      timestamp: "01:02",
      text: "I will add a clear retry action when a payment is declined.",
    },
    {
      id: 4,
      speaker: "Bilal",
      timestamp: "01:35",
      text: "We are still waiting for the provider's test credentials. Integration testing may be delayed.",
    },
    {
      id: 5,
      speaker: "Client",
      timestamp: "02:08",
      text: "Could we also add referral rewards? Please give us a separate estimate.",
    },
  ],
  analysis,
  error: null,
  created_at: "2026-11-13T10:00:00Z",
  approved_client: null,
  conference_name: null,
};
export const demoData: WorkspaceData = {
  user: { email: "bilal@example.com", name: "Bilal" },
  organizations: [{ id: "demo-org", name: "Studio workspace", role: "pm" }],
  projects: [
    {
      id: "demo-project",
      org_id: "demo-org",
      name: "Commerce platform",
      description: "A more reliable shopping experience.",
      scope:
        "Checkout user experience, payment retry handling and order confirmation.",
      exclusions: "Referral rewards and loyalty programs.",
      role: "pm",
    },
  ],
  meetings: [meeting],
  tasks: [
    {
      id: "demo-task-1",
      meeting_id: meeting.id,
      project_id: "demo-project",
      title: "Improve checkout error states",
      description: "Show a retry action after declined payments.",
      owner: "sara@example.com",
      deadline: null,
      priority: "High",
      status: "In Progress",
      evidence: [3],
      jira_key: null,
      jira_url: null,
      jira_state: "not_synced",
      acceptance_criteria: ["A declined payment shows a retry action"],
    },
    {
      id: "demo-task-2",
      meeting_id: meeting.id,
      project_id: "demo-project",
      title: "Implement payment retry behavior",
      description: "Stable API errors and at most two retries.",
      owner: "bilal@example.com",
      deadline: null,
      priority: "High",
      status: "Blocked",
      evidence: [2, 4],
      jira_key: null,
      jira_url: null,
      jira_state: "not_synced",
      acceptance_criteria: ["Retry count never exceeds two"],
    },
  ],
  scope: [
    {
      id: "demo-scope",
      project_id: "demo-project",
      meeting_id: meeting.id,
      title: "Referral rewards",
      reason: "Not in the checkout baseline.",
      impact: "Requires a separate estimate.",
      status: "Needs Review",
      evidence: [5],
    },
  ],
  activity: [
    {
      id: "demo-activity",
      action: "Illustrative meeting processed for this demo",
      created_at: "2026-11-13T10:00:00Z",
    },
  ],
  notifications: [],
  connections: [],
  subscriptions: [],
};
