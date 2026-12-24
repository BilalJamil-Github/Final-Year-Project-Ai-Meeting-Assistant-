import { z } from "zod";
export const evidence = z.object({
  text: z.string(),
  evidence: z.array(z.number().int().positive()),
});
export const analysisSchema = z.object({
  schemaVersion: z.literal("1"),
  summary: z.string(),
  keyTopics: z.array(z.string()),
  decisions: z.array(evidence),
  actionItems: z.array(
    z.object({
      title: z.string(),
      description: z.string(),
      owner: z.string().nullable(),
      deadline: z.string().nullable(),
      priority: z.enum(["Low", "Medium", "High"]),
      acceptanceCriteria: z.array(z.string()),
      evidence: z.array(z.number().int().positive()),
    }),
  ),
  technicalChanges: z.array(evidence),
  blockers: z.array(evidence),
  risks: z.array(evidence),
  scopeChanges: z.array(
    z.object({
      title: z.string(),
      reason: z.string(),
      impact: z.string(),
      evidence: z.array(z.number().int().positive()),
    }),
  ),
  unresolvedQuestions: z.array(z.string()),
  developerReport: z.array(z.string()),
  pmReport: z.array(z.string()),
  clientReport: z.object({
    summary: z.string(),
    decisions: z.array(z.string()),
    deliverables: z.array(z.string()),
    nextSteps: z.array(z.string()),
    questions: z.array(z.string()),
  }),
});
export type Analysis = z.infer<typeof analysisSchema>;
export type Role = "pm" | "developer" | "client";
export type Segment = {
  id: number;
  speaker: string;
  text: string;
  timestamp: string | null;
};
export type Project = {
  id: string;
  org_id: string;
  name: string;
  description: string;
  scope: string;
  exclusions: string;
  role: Role;
};
export type Meeting = {
  id: string;
  project_id: string;
  title: string;
  occurred_at: string;
  source: string;
  status: string;
  segments: Segment[];
  analysis: Analysis | null;
  error: string | null;
  created_at: string;
  approved_client: Analysis["clientReport"] | null;
  conference_name: string | null;
};
export type Task = {
  id: string;
  project_id: string;
  meeting_id: string;
  title: string;
  description: string;
  owner: string | null;
  deadline: string | null;
  priority: string;
  status: string;
  evidence: number[];
  jira_key: string | null;
  jira_url: string | null;
  jira_state: string;
  acceptance_criteria: string[];
};
export type ScopeChange = {
  id: string;
  project_id: string;
  meeting_id: string;
  title: string;
  reason: string;
  impact: string;
  status: string;
  evidence: number[];
};
export type User = { email: string; name: string; picture?: string };
export type WorkspaceData = {
  user: User | null;
  organizations: { id: string; name: string; role: Role }[];
  projects: Project[];
  meetings: Meeting[];
  tasks: Task[];
  scope: ScopeChange[];
  activity: { id: string; action: string; created_at: string }[];
  notifications: { id: string; message: string; read: boolean }[];
  connections: { provider: string; label: string }[];
  subscriptions: {
    id: string;
    target: string;
    expires_at: string;
    state: string;
    project_id: string;
  }[];
};
