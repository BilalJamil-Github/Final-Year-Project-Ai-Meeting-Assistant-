"use client";
import Link from "next/link";
import FinishedRecording from "./finished-recording";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  AudioLines,
  LayoutDashboard,
  Video,
  CheckSquare,
  Folder,
  Layers,
  Plug,
  BookOpen,
  ArrowUpRight,
  Plus,
  Search,
  ArrowRight,
  Clock,
  ChevronRight,
  AlertCircle,
  Check,
  Menu,
  X,
  LogOut,
  Upload,
  FileText,
  Bell,
  RefreshCw,
  Code2,
  Users,
  ShieldCheck,
  MessageSquare,
  Copy,
} from "lucide-react";
import type {
  WorkspaceData,
  Meeting,
  Task,
  Project,
  Analysis,
} from "@/lib/types";
import { demoData } from "@/lib/demo";
type View =
  | "dashboard"
  | "meetings"
  | "tasks"
  | "projects"
  | "scope"
  | "integrations"
  | "guide"
  | "import"
  | "detail";
const empty: WorkspaceData = {
  user: null,
  organizations: [],
  projects: [],
  meetings: [],
  tasks: [],
  scope: [],
  activity: [],
  notifications: [],
  connections: [],
  subscriptions: [],
};
async function api(path: string, body?: unknown) {
  const r = await fetch(
    path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : undefined,
  );
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || "Request failed");
  return data;
}
function Label({ children }: { children: ReactNode }) {
  return (
    <span
      className={`pill ${children === "ready" || children === "Done" || children === "Approved" ? "green" : children === "Blocked" || children === "Needs Review" || children === "High" ? "amber" : ""}`}
    >
      {children}
    </span>
  );
}
function Empty({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <AudioLines size={26} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
function Bullets({ items }: { items: string[] }) {
  return items.length ? (
    <ul className="clean-list">
      {items.map((x, i) => (
        <li key={i}>
          <Check size={15} />
          <span>{x}</span>
        </li>
      ))}
    </ul>
  ) : (
    <p className="muted">Nothing recorded in this conversation.</p>
  );
}
export default function Workspace({
  view: initial = "dashboard",
  meetingId,
  demo = false,
}: {
  view?: View;
  meetingId?: string;
  demo?: boolean;
}) {
  const router = useRouter();
  const [data, setData] = useState<WorkspaceData>(() =>
      demo ? structuredClone(demoData) : empty,
    ),
    [loading, setLoading] = useState(!demo),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [toast, setToast] = useState(""),
    [menu, setMenu] = useState(false),
    [search, setSearch] = useState(""),
    [projectFilter, setProjectFilter] = useState("all"),
    [priorityFilter, setPriorityFilter] = useState("all"),
    [deadlineFilter, setDeadlineFilter] = useState("all"),
    [statusFilter, setStatusFilter] = useState("all"),
    [today] = useState(() => new Date().toISOString().slice(0, 10)),
    [localView, setLocalView] = useState<View>(initial),
    [selected, setSelected] = useState(meetingId || ""),
    [modal, setModal] = useState<"project" | "member" | "workspace" | null>(
      null,
    ),
    [notifications, setNotifications] = useState(false);
  const view = demo ? localView : initial;
  const load = useCallback(async () => {
    if (demo) return;
    try {
      setData(await api("/api/workspace"));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [demo]);
  useEffect(() => {
    void Promise.resolve().then(load);
    if (!demo) {
      const timer = setInterval(() => {
        if (!document.hidden) void load();
      }, 12000);
      return () => clearInterval(timer);
    }
  }, [demo, load]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 5000);
    return () => clearTimeout(t);
  }, [toast]);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const action = async (body: Record<string, unknown>) => {
    if (demo) {
      if (body.action === "task")
        setData((d) => ({
          ...d,
          tasks: d.tasks.map((t) => (t.id === body.id ? { ...t, ...body } : t)),
        }));
      else if (body.action === "scope")
        setData((d) => ({
          ...d,
          scope: d.scope.map((s) =>
            s.id === body.id ? { ...s, status: String(body.status) } : s,
          ),
        }));
      else
        setToast(
          "Demo only. Sign in to save changes or connect an integration.",
        );
      return { ok: true };
    }
    const r = await api("/api/workspace", body);
    await load();
    return r;
  };
  const nav = (v: View) => {
    setMenu(false);
    if (demo) {
      setLocalView(v);
      setSearch("");
    } else router.push(v === "import" ? "/meetings/new" : `/${v}`);
  };
  const open = (m: Meeting) => {
    if (demo) {
      setSelected(m.id);
      setLocalView("detail");
    } else router.push(`/meetings/${m.id}`);
  };
  const project = (id: string) => data.projects.find((p) => p.id === id);
  const meetings = data.meetings.filter(
    (m) =>
      (projectFilter === "all" || m.project_id === projectFilter) &&
      m.title.toLowerCase().includes(search.toLowerCase()),
  );
  const tasks = data.tasks.filter(
    (t) =>
      (projectFilter === "all" || t.project_id === projectFilter) &&
      (priorityFilter === "all" || t.priority === priorityFilter) &&
      (statusFilter === "all" || t.status === statusFilter) &&
      (deadlineFilter === "all" ||
        (deadlineFilter === "none"
          ? !t.deadline
          : !!t.deadline &&
            /^\d{4}-\d{2}-\d{2}$/.test(t.deadline) &&
            t.deadline < today &&
            t.status !== "Done")) &&
      `${t.title} ${t.owner || ""}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const current = data.meetings.find(
    (m) => m.id === (demo ? selected : meetingId),
  );
  const canManage = data.organizations.some((o) => o.role === "pm");
  const navigation: [View, string, typeof Video][] = [
    ["dashboard", "Overview", LayoutDashboard],
    ["meetings", "Meetings", Video],
    ["tasks", "Action items", CheckSquare],
    ["projects", "Projects", Folder],
    ["scope", "Scope intelligence", Layers],
    ["integrations", "Integrations", Plug],
  ];
  const headers: Record<View, [string, string]> = {
    dashboard: [
      "Your conversations, connected.",
      "A clear view of what was decided—and what comes next.",
    ],
    meetings: ["Meetings inbox", "Every conversation. One source of clarity."],
    tasks: [
      "From discussion to done.",
      "Review, assign and move meeting action items forward.",
    ],
    projects: [
      "A home for every project.",
      "Set the baseline. Keep conversations in context.",
    ],
    scope: [
      "Good ideas need clear boundaries.",
      "Compare new requests with the scope you agreed.",
    ],
    integrations: [
      "Bring your tools together.",
      "Connect your conversations to the work that follows.",
    ],
    guide: [
      "A clear path to your first meeting.",
      "Simple steps for your meetings, reports and team.",
    ],
    import: [
      "Bring in a conversation.",
      "Import a transcript to generate evidence-backed intelligence.",
    ],
    detail: [
      current?.title || "Meeting details",
      "One conversation. Every perspective.",
    ],
  };
  return (
    <div className="app-shell">
      <aside className={`sidebar ${menu ? "open" : ""}`}>
        <Link href="/" className="brand">
          <span className="brand-symbol">
            <AudioLines size={20} />
          </span>
          <span>
            Meeting
            <br />
            <b>Intelligence</b>
          </span>
        </Link>
        <button
          className="workspace-switch"
          onClick={() => setModal("workspace")}
        >
          <span className="avatar square">
            {(data.organizations[0]?.name || "W").slice(0, 1)}
          </span>
          <span>
            {data.organizations[0]?.name || "Your workspace"}
            <small>
              {demo
                ? "Demo workspace"
                : canManage
                  ? "Project manager"
                  : "Team workspace"}
            </small>
          </span>
          <ChevronRight size={15} />
        </button>
        <p className="nav-caption">WORKSPACE</p>
        <nav>
          {navigation.map(([key, label, Icon]) => (
            <button
              key={key}
              onClick={() => nav(key)}
              className={
                view === key ||
                (key === "meetings" && ["detail", "import"].includes(view))
                  ? "active"
                  : ""
              }
            >
              <Icon size={18} />
              {label}
              {key === "scope" &&
                data.scope.filter((s) => s.status === "Needs Review").length >
                  0 && (
                  <span className="nav-count">
                    {
                      data.scope.filter((s) => s.status === "Needs Review")
                        .length
                    }
                  </span>
                )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <span className="small">A better meeting starts here.</span>
            <button onClick={() => nav("guide")}>
              How to use MeetIntel <ArrowUpRight size={15} />
            </button>
          </div>
          <button className="sidebar-doc" onClick={() => nav("guide")}>
            <BookOpen size={18} /> Documentation
          </button>
          <div className="user-row">
            <span className="avatar">
              {data.user?.name?.slice(0, 1) || "G"}
            </span>
            <span>
              {data.user?.name || "Guest"}
              <small>
                {demo ? "Sample account" : data.user?.email || "Not signed in"}
              </small>
            </span>
            {!demo && data.user && (
              <button
                aria-label="Sign out"
                onClick={() =>
                  run(async () => {
                    await api("/api/auth/logout", {});
                    router.push("/");
                  })
                }
              >
                <LogOut size={16} />
              </button>
            )}
          </div>
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="mobile-toggle"
              aria-label="Toggle navigation"
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
            <span>Workspace</span>
            <ChevronRight size={14} />
            <strong>
              {view === "detail"
                ? "Meeting details"
                : navigation.find((n) => n[0] === view)?.[1] ||
                  headers[view][0]}
            </strong>
          </div>
          <div className="top-actions">
            <span className="live-label">
              <span className="green-dot" />
              {demo
                ? "Sample data"
                : data.user
                  ? "Workspace online"
                  : "Setup mode"}
            </span>
            <button
              className="icon-button"
              aria-label="Notifications"
              onClick={() => setNotifications(!notifications)}
            >
              <Bell size={18} />
              {data.notifications.some((n) => !n.read) && <i />}
            </button>
            <span className="avatar small-avatar">
              {data.user?.name?.slice(0, 1) || "G"}
            </span>
          </div>
        </header>
        {demo && (
          <div className="demo-banner">
            <span>
              <strong>Interactive demo</strong> · Illustrative sample data.
              Changes stay in this browser session.
            </span>
            <Link href="/login">
              Open your workspace <ArrowUpRight size={14} />
            </Link>
          </div>
        )}
        <main className="workspace-content">
          {notifications && (
            <section className="panel notification-panel">
              <div className="between">
                <h3>Notifications</h3>
                <button
                  className="text-link"
                  onClick={() =>
                    run(async () => {
                      await action({ action: "readNotifications" });
                    })
                  }
                >
                  Mark read
                </button>
              </div>
              {data.notifications.length ? (
                data.notifications.map((n) => <p key={n.id}>{n.message}</p>)
              ) : (
                <p className="muted">You’re all caught up.</p>
              )}
            </section>
          )}
          <Link className="button secondary" href="/record">Record meeting audio</Link>
          <div className="page-heading">
            <div>
              <p className="eyebrow">
                {view === "dashboard"
                  ? `WELCOME${data.user ? `, ${data.user.name.split(" ")[0].toUpperCase()}` : ""}`
                  : view === "detail"
                    ? project(current?.project_id || "")?.name ||
                      "MEETING INTELLIGENCE"
                    : "MEETING INTELLIGENCE"}
              </p>
              <h1>{headers[view][0]}</h1>
              <p>{headers[view][1]}</p>
            </div>
            {!["import", "guide", "detail"].includes(view) && (
              <button className="button" onClick={() => nav("import")}>
                <Plus size={17} /> New meeting
              </button>
            )}
          </div>
          {error && (
            <div className="error-box" role="alert">
              <AlertCircle size={19} />
              <div>
                <strong>{error}</strong>
                {!data.user && (
                  <p>
                    <Link href="/login">Sign in</Link> or{" "}
                    <Link href="/guide">complete setup</Link>. You can also{" "}
                    <Link href="/demo">explore the demo</Link>.
                  </p>
                )}
              </div>
              <button aria-label="Dismiss error" onClick={() => setError("")}>
                <X size={16} />
              </button>
            </div>
          )}
          {loading ? (
            <div className="panel loading">
              <RefreshCw className="spin" /> Loading your workspace…
            </div>
          ) : (
            <>
              {view === "dashboard" && (
                <>
                  <div className="metrics">
                    {[
                      [
                        Video,
                        "Meetings",
                        data.meetings.length,
                        "Conversations in your workspace",
                      ],
                      [
                        CheckSquare,
                        "Open action items",
                        data.tasks.filter((t) => t.status !== "Done").length,
                        "Ready to move forward",
                      ],
                      [
                        AlertCircle,
                        "Blocked tasks",
                        data.tasks.filter((t) => t.status === "Blocked").length,
                        "Waiting for a resolution",
                      ],
                      [
                        Layers,
                        "Scope reviews",
                        data.scope.filter((s) => s.status === "Needs Review")
                          .length,
                        "New requests to consider",
                      ],
                    ].map(([Icon, label, value, sub], i) => {
                      const I = Icon as typeof Video;
                      return (
                        <article className="metric" key={i}>
                          <div className="between">
                            <span>{label as string}</span>
                            <I size={18} />
                          </div>
                          <strong>{value as number}</strong>
                          <small>{sub as string}</small>
                        </article>
                      );
                    })}
                  </div>
                  {!data.organizations.length && (
                    <section className="onboarding panel">
                      <div>
                        <p className="eyebrow">YOUR FIRST STEP</p>
                        <h2>Make room for better conversations.</h2>
                        <p>
                          Create a workspace, define a project, then bring in
                          your first transcript.
                        </p>
                      </div>
                      <button
                        className="button"
                        onClick={() => setModal("workspace")}
                      >
                        Create workspace <ArrowRight size={16} />
                      </button>
                    </section>
                  )}
                  <div className="dashboard-grid">
                    <section className="panel">
                      <div className="panel-heading">
                        <div>
                          <h2>Recent meetings</h2>
                          <p>The context behind your next move.</p>
                        </div>
                        <button
                          className="text-link"
                          onClick={() => nav("meetings")}
                        >
                          View all <ArrowRight size={15} />
                        </button>
                      </div>
                      {data.meetings.length ? (
                        data.meetings.slice(0, 5).map((m) => (
                          <button
                            className="meeting-row"
                            key={m.id}
                            onClick={() => open(m)}
                          >
                            <span className="meeting-icon">
                              <Video size={20} />
                            </span>
                            <span className="row-grow">
                              <strong>{m.title}</strong>
                              <small>
                                {project(m.project_id)?.name} <span>·</span>{" "}
                                {new Date(m.occurred_at).toLocaleDateString(
                                  "en-GB",
                                  { day: "numeric", month: "short" },
                                )}
                              </small>
                            </span>
                            <Label>{m.status}</Label>
                            <ChevronRight size={17} />
                          </button>
                        ))
                      ) : (
                        <Empty
                          title="Your next meeting belongs here."
                          description="Import a transcript to turn the conversation into a clear plan."
                          action={
                            <button
                              className="button secondary"
                              onClick={() => nav("import")}
                            >
                              Import transcript
                            </button>
                          }
                        />
                      )}
                    </section>
                    <section className="attention panel">
                      <p className="eyebrow">NEEDS YOUR ATTENTION</p>
                      <h2>
                        A small review.
                        <br />A big difference.
                      </h2>
                      {data.scope
                        .filter((s) => s.status === "Needs Review")
                        .slice(0, 2)
                        .map((s) => (
                          <button
                            key={s.id}
                            className="attention-item"
                            onClick={() => nav("scope")}
                          >
                            <span className="pill amber">Scope request</span>
                            <h3>{s.title}</h3>
                            <p>{s.reason}</p>
                            <span className="text-link">
                              Review request <ArrowUpRight size={14} />
                            </span>
                          </button>
                        ))}
                      {data.meetings
                        .filter((m) => m.error)
                        .map((m) => (
                          <button
                            className="attention-item"
                            key={m.id}
                            onClick={() => open(m)}
                          >
                            <h3>Processing needs attention</h3>
                            <p>{m.title}</p>
                          </button>
                        ))}
                      {!data.scope.some((s) => s.status === "Needs Review") &&
                        !data.meetings.some((m) => m.error) && (
                          <p>
                            No pending scope reviews or processing failures.
                          </p>
                        )}
                    </section>
                    <section className="panel">
                      <div className="panel-heading">
                        <div>
                          <h2>My action items</h2>
                          <p>The next steps with your name on them.</p>
                        </div>
                        <CheckSquare size={19} />
                      </div>
                      {data.tasks.filter(
                        (t) =>
                          t.owner?.toLowerCase() ===
                          data.user?.email.toLowerCase(),
                      ).length ? (
                        data.tasks
                          .filter(
                            (t) =>
                              t.owner?.toLowerCase() ===
                              data.user?.email.toLowerCase(),
                          )
                          .map((t) => (
                            <TaskRow
                              key={t.id}
                              task={t}
                              canEdit
                              onChange={(status) =>
                                run(async () => {
                                  await action({
                                    action: "task",
                                    id: t.id,
                                    status,
                                  });
                                })
                              }
                            />
                          ))
                      ) : (
                        <Empty
                          title="A clear slate."
                          description="Tasks assigned to your email will appear here."
                        />
                      )}
                    </section>
                    <section className="panel">
                      <div className="panel-heading">
                        <h2>Workspace activity</h2>
                        <Clock size={18} />
                      </div>
                      <div className="activity-list">
                        {data.activity.length ? (
                          data.activity.slice(0, 5).map((a) => (
                            <div key={a.id}>
                              <span className="activity-dot" />
                              <p>
                                {a.action}
                                <small>
                                  {new Date(a.created_at).toLocaleString(
                                    "en-GB",
                                  )}
                                </small>
                              </p>
                            </div>
                          ))
                        ) : (
                          <p className="muted">
                            Updates appear as your team gets to work.
                          </p>
                        )}
                      </div>
                    </section>
                  </div>
                </>
              )}
              {["meetings", "tasks", "scope"].includes(view) && (
                <div className="filter-bar">
                  <label className="search-field">
                    <Search size={17} />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={
                        view === "tasks"
                          ? "Search tasks or owners…"
                          : view === "scope"
                            ? "Search scope requests…"
                            : "Search meetings…"
                      }
                    />
                  </label>
                  <select
                    aria-label="Filter project"
                    value={projectFilter}
                    onChange={(e) => setProjectFilter(e.target.value)}
                  >
                    <option value="all">All projects</option>
                    {data.projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  {view === "tasks" && (
                    <>
                      <select
                        aria-label="Filter priority"
                        value={priorityFilter}
                        onChange={(e) => setPriorityFilter(e.target.value)}
                      >
                        <option value="all">All priorities</option>
                        {["Low", "Medium", "High"].map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                      <select
                        aria-label="Filter status"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                      >
                        <option value="all">All statuses</option>
                        {["To Do", "In Progress", "Blocked", "Done"].map(
                          (x) => (
                            <option key={x}>{x}</option>
                          ),
                        )}
                      </select>
                      <select
                        aria-label="Filter deadline"
                        value={deadlineFilter}
                        onChange={(e) => setDeadlineFilter(e.target.value)}
                      >
                        <option value="all">All deadlines</option>
                        <option value="overdue">Overdue (dated tasks)</option>
                        <option value="none">No deadline</option>
                      </select>
                    </>
                  )}
                  <span className="muted small">
                    {view === "meetings"
                      ? meetings.length
                      : view === "tasks"
                        ? tasks.length
                        : data.scope.length}{" "}
                    items
                  </span>
                </div>
              )}
              {view === "meetings" && (
                <section className="panel">
                  {meetings.length ? (
                    meetings.map((m) => (
                      <button
                        className="meeting-row"
                        key={m.id}
                        onClick={() => open(m)}
                      >
                        <span className="meeting-icon">
                          <Video size={21} />
                        </span>
                        <span className="row-grow">
                          <strong>{m.title}</strong>
                          <small>
                            {project(m.project_id)?.name} ·{" "}
                            {new Date(m.occurred_at).toLocaleString("en-GB")} ·{" "}
                            {m.source}
                          </small>
                        </span>
                        <Label>{m.status}</Label>
                        <ChevronRight size={17} />
                      </button>
                    ))
                  ) : (
                    <Empty
                      title="No meetings here yet."
                      description="Your imported and connected meetings will appear here."
                      action={
                        <button
                          className="button secondary"
                          onClick={() => nav("import")}
                        >
                          Add your first meeting
                        </button>
                      }
                    />
                  )}
                </section>
              )}
              {view === "tasks" && (
                <div className="kanban">
                  {["To Do", "In Progress", "Blocked", "Done"].map((status) => (
                    <section key={status} className="kanban-column">
                      <div className="between">
                        <h3>
                          <span
                            className={`column-dot ${status === "Done" ? "done" : ""}`}
                          />
                          {status}
                        </h3>
                        <span className="count">
                          {tasks.filter((t) => t.status === status).length}
                        </span>
                      </div>
                      {tasks
                        .filter((t) => t.status === status)
                        .map((t) => (
                          <TaskCard
                            key={t.id}
                            task={t}
                            project={project(t.project_id)}
                            email={data.user?.email || ""}
                            busy={busy}
                            save={(body) =>
                              run(async () => {
                                await action(body);
                              })
                            }
                            demo={demo}
                            onError={setError}
                          />
                        ))}
                      {!tasks.some((t) => t.status === status) && (
                        <p className="column-empty">No action items</p>
                      )}
                    </section>
                  ))}
                </div>
              )}
              {view === "projects" && (
                <>
                  <div className="between section-toolbar">
                    <p className="muted">
                      {data.projects.length} projects in your workspaces
                    </p>
                    {canManage && (
                      <button
                        className="button secondary"
                        onClick={() => setModal("project")}
                      >
                        <Plus size={16} /> New project
                      </button>
                    )}
                  </div>
                  <div className="project-grid">
                    {data.projects.map((p) => (
                      <article className="panel project-card" key={p.id}>
                        <span className="project-icon">
                          <Folder size={24} />
                        </span>
                        <Label>{p.role}</Label>
                        <h2>{p.name}</h2>
                        <p>{p.description || "Project workspace"}</p>
                        <div className="project-stats">
                          <span>
                            <b>
                              {
                                data.meetings.filter(
                                  (m) => m.project_id === p.id,
                                ).length
                              }
                            </b>{" "}
                            meetings
                          </span>
                          <span>
                            <b>
                              {
                                data.tasks.filter(
                                  (t) =>
                                    t.project_id === p.id &&
                                    t.status !== "Done",
                                ).length
                              }
                            </b>{" "}
                            open tasks
                          </span>
                        </div>
                        {p.role !== "client" && (
                          <details>
                            <summary>Approved scope baseline</summary>
                            <p className="prewrap">
                              {p.scope || "No baseline defined."}
                            </p>
                            <strong>Excluded</strong>
                            <p>{p.exclusions || "No exclusions recorded."}</p>
                            {p.role === "pm" && (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  const f = new FormData(e.currentTarget);
                                  void run(async () => {
                                    await action({
                                      action: "scopeBaseline",
                                      projectId: p.id,
                                      scope: f.get("scope"),
                                      exclusions: f.get("exclusions"),
                                    });
                                    setToast("Scope baseline saved");
                                  });
                                }}
                              >
                                <label>
                                  Scope
                                  <textarea
                                    name="scope"
                                    defaultValue={p.scope}
                                  />
                                </label>
                                <label>
                                  Exclusions
                                  <textarea
                                    name="exclusions"
                                    defaultValue={p.exclusions}
                                  />
                                </label>
                                <button
                                  className="button secondary"
                                  disabled={busy}
                                >
                                  Save baseline
                                </button>
                              </form>
                            )}
                          </details>
                        )}
                        {p.role === "pm" && (
                          <button
                            className="text-link"
                            onClick={() => {
                              setProjectFilter(p.id);
                              setModal("member");
                            }}
                          >
                            Manage project access <Users size={15} />
                          </button>
                        )}
                      </article>
                    ))}
                  </div>
                  {!data.projects.length && (
                    <section className="panel">
                      <Empty
                        title="Start with the project."
                        description="A scope baseline helps distinguish new ideas from agreed deliverables."
                        action={
                          <button
                            className="button"
                            onClick={() =>
                              setModal(
                                data.organizations.length
                                  ? "project"
                                  : "workspace",
                              )
                            }
                          >
                            {data.organizations.length
                              ? "Create project"
                              : "Create workspace"}
                          </button>
                        }
                      />
                    </section>
                  )}
                </>
              )}
              {view === "scope" && (
                <div className="scope-layout">
                  <section className="panel">
                    <div className="panel-heading">
                      <h2>Requests to review</h2>
                      <Layers size={19} />
                    </div>
                    {data.scope
                      .filter(
                        (s) =>
                          projectFilter === "all" ||
                          s.project_id === projectFilter,
                      )
                      .map((s) => (
                        <article className="scope-request" key={s.id}>
                          <div className="between">
                            <h3>{s.title}</h3>
                            <Label>{s.status}</Label>
                          </div>
                          <p>{s.reason}</p>
                          <div className="notice">
                            <p>
                              <strong>Potential impact</strong>
                              <br />
                              {s.impact}
                            </p>
                          </div>
                          <p className="muted small">
                            Evidence:{" "}
                            {s.evidence.map((id) => `#${id}`).join(", ")}
                          </p>
                          {project(s.project_id)?.role === "pm" && (
                            <label>
                              PM decision
                              <select
                                value={s.status}
                                disabled={busy}
                                onChange={(e) =>
                                  run(async () => {
                                    await action({
                                      action: "scope",
                                      id: s.id,
                                      status: e.target.value,
                                    });
                                  })
                                }
                              >
                                {[
                                  "Needs Review",
                                  "Confirmed In Scope",
                                  "Change Request",
                                  "Approved",
                                  "Rejected",
                                ].map((x) => (
                                  <option key={x}>{x}</option>
                                ))}
                              </select>
                            </label>
                          )}
                          <button
                            className="text-link"
                            onClick={() => {
                              const m = data.meetings.find(
                                (m) => m.id === s.meeting_id,
                              );
                              if (m) open(m);
                            }}
                          >
                            Read the source conversation{" "}
                            <ArrowUpRight size={15} />
                          </button>
                        </article>
                      ))}
                    {!data.scope.length && (
                      <Empty
                        title="No scope changes to review."
                        description="Requests appear after a meeting is compared with your project baseline."
                      />
                    )}
                  </section>
                  <aside className="panel baseline">
                    <p className="eyebrow">THE AGREED BASELINE</p>
                    <h2>Start with what was promised.</h2>
                    {data.projects
                      .filter(
                        (p) =>
                          p.role !== "client" &&
                          (projectFilter === "all" || p.id === projectFilter),
                      )
                      .map((p) => (
                        <div key={p.id}>
                          <h3>{p.name}</h3>
                          <p className="prewrap">
                            {p.scope || "No baseline defined"}
                          </p>
                          <span className="small muted">EXCLUSIONS</span>
                          <p>{p.exclusions || "None recorded"}</p>
                        </div>
                      ))}
                    <p className="small muted">
                      AI flags potential changes. A project manager makes the
                      decision. Approved change requests inform future analyses.
                    </p>
                  </aside>
                </div>
              )}
              {view === "import" && (
                <ImportForm
                  projects={data.projects}
                  busy={busy}
                  demo={demo}
                  submit={(body) =>
                    run(async () => {
                      if (demo) {
                        setToast(
                          "Demo only. Your transcript is not sent or saved.",
                        );
                        return;
                      }
                      const r = await api("/api/meeting/process", body);
                      router.push(`/meetings/${r.meeting.id}`);
                    })
                  }
                  onError={setError}
                />
              )}
              {view === "detail" &&
                (current ? (
                  <MeetingDetail
                    meeting={current}
                    project={project(current.project_id)!}
                    tasks={data.tasks.filter(
                      (t) => t.meeting_id === current.id,
                    )}
                    demo={demo}
                    busy={busy}
                    act={action}
                    run={run}
                    setToast={setToast}
                  />
                ) : (
                  <section className="panel">
                    <Empty
                      title="Meeting not available."
                      description="It may not exist or you may not have permission to view it."
                    />
                  </section>
                ))}
              {view === "integrations" && (
                <Integrations
                  data={data}
                  demo={demo}
                  busy={busy}
                  run={run}
                  act={action}
                  reload={load}
                  setToast={setToast}
                />
              )}
              {view === "guide" && <Guide />}
            </>
          )}
        </main>
        <footer className="app-footer">
          <span>Meeting Intelligence</span>
          <span>
            {demo
              ? "Demo mode · No connected accounts"
              : "Private by design · Reviewed by people"}
          </span>
        </footer>
      </div>
      {toast && (
        <div className="toast" role="status">
          <Check size={18} />
          {toast}
        </div>
      )}
      {busy && (
        <div className="busy-indicator" role="status">
          <RefreshCw className="spin" size={15} /> Saving…
        </div>
      )}
      {modal && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={modal}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="between">
              <h2>
                {modal === "workspace"
                  ? "Create a workspace"
                  : modal === "project"
                    ? "Create a project"
                    : "Grant project access"}
              </h2>
              <button
                className="icon-button"
                aria-label="Close dialog"
                onClick={() => setModal(null)}
              >
                <X size={20} />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                void run(async () => {
                  const body = Object.fromEntries(form.entries());
                  await action({ action: modal, ...body });
                  setModal(null);
                  setToast(
                    demo ? "Demo mode: no data saved" : "Saved successfully",
                  );
                });
              }}
            >
              {modal === "workspace" ? (
                <label>
                  Workspace name
                  <input
                    name="name"
                    placeholder="e.g. Studio workspace"
                    minLength={2}
                    required
                  />
                </label>
              ) : modal === "project" ? (
                <>
                  <label>
                    Workspace
                    <select name="orgId">
                      {data.organizations
                        .filter((o) => o.role === "pm")
                        .map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Project name
                    <input
                      name="name"
                      required
                      minLength={2}
                      placeholder="e.g. Commerce platform"
                    />
                  </label>
                  <label>
                    Description
                    <textarea
                      name="description"
                      placeholder="What are we building?"
                    />
                  </label>
                  <label>
                    Approved scope
                    <textarea
                      name="scope"
                      placeholder="The features and deliverables already agreed"
                    />
                  </label>
                  <label>
                    Exclusions
                    <textarea
                      name="exclusions"
                      placeholder="What is explicitly out of scope?"
                    />
                  </label>
                </>
              ) : (
                <>
                  <p className="muted">
                    They can sign in with the exact Google email below. This
                    does not send an invitation email.
                  </p>
                  <label>
                    Project
                    <select name="projectId" defaultValue={projectFilter}>
                      {data.projects
                        .filter((p) => p.role === "pm")
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Google account email
                    <input name="email" type="email" required />
                  </label>
                  <label>
                    Role
                    <select name="role">
                      <option value="developer">Developer</option>
                      <option value="client">
                        Client · approved reports only
                      </option>
                    </select>
                  </label>
                </>
              )}
              <button className="button full" disabled={busy}>
                {busy ? "Saving…" : "Save"}
                <ArrowRight size={16} />
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
function TaskRow({
  task,
  canEdit,
  onChange,
}: {
  task: Task;
  canEdit: boolean;
  onChange: (s: string) => void;
}) {
  return (
    <div className="task-row">
      <span className="checkbox">
        {task.status === "Done" && <Check size={13} />}
      </span>
      <span className="row-grow">
        <strong>{task.title}</strong>
        <small>{task.deadline || "No deadline specified"}</small>
      </span>
      <select
        aria-label={`Status: ${task.title}`}
        disabled={!canEdit}
        value={task.status}
        onChange={(e) => onChange(e.target.value)}
      >
        {["To Do", "In Progress", "Blocked", "Done"].map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </div>
  );
}
function TaskCard({
  task: t,
  project: p,
  email,
  save,
  busy,
  demo,
  onError,
}: {
  task: Task;
  project?: Project;
  email: string;
  save: (v: Record<string, unknown>) => void;
  busy: boolean;
  demo: boolean;
  onError: (s: string) => void;
}) {
  const [edit, setEdit] = useState(false),
    [jiraOpen, setJiraOpen] = useState(false);
  const pm = p?.role === "pm";
  return (
    <article className="task-card">
      <div className="between">
        <span className="small muted">{p?.name}</span>
        <Label>{t.priority}</Label>
      </div>
      <h3>{t.title}</h3>
      <p>{t.description}</p>
      <div className="task-meta">
        <span className="avatar tiny">
          {t.owner?.slice(0, 1).toUpperCase() || "?"}
        </span>
        <span>{t.owner || "Unassigned"}</span>
      </div>
      <small className="muted">{t.deadline || "No deadline specified"}</small>
      <select
        aria-label={`Status for ${t.title}`}
        disabled={
          busy || (!pm && t.owner?.toLowerCase() !== email.toLowerCase())
        }
        value={t.status}
        onChange={(e) =>
          save({ action: "task", id: t.id, status: e.target.value })
        }
      >
        {["To Do", "In Progress", "Blocked", "Done"].map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <div className="between">
        {pm && (
          <button className="text-link" onClick={() => setEdit(!edit)}>
            Edit task
          </button>
        )}
        {t.jira_url ? (
          <a
            href={t.jira_url}
            target="_blank"
            rel="noreferrer"
            className="text-link"
          >
            {t.jira_key} ↗
          </a>
        ) : (
          pm && (
            <button
              className="text-link"
              onClick={() => setJiraOpen(!jiraOpen)}
            >
              Send to Jira ↗
            </button>
          )
        )}
      </div>
      {t.jira_state === "needs_reconciliation" && (
        <p className="error-text small">
          Check Jira for label mi-{t.id}. Sync requires reconciliation before
          another create attempt.
        </p>
      )}
      {edit && (
        <form
          className="task-edit"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            save({
              action: "task",
              id: t.id,
              title: f.get("title"),
              description: f.get("description"),
              owner: f.get("owner") || null,
              deadline: f.get("deadline") || null,
              priority: f.get("priority"),
            });
            setEdit(false);
          }}
        >
          <label>
            Title
            <input name="title" defaultValue={t.title} required />
          </label>
          <label>
            Description
            <textarea name="description" defaultValue={t.description} />
          </label>
          <label>
            Owner email
            <input
              name="owner"
              defaultValue={t.owner || ""}
              placeholder="person@example.com"
            />
          </label>
          <label>
            Deadline
            <input
              name="deadline"
              defaultValue={t.deadline || ""}
              placeholder="YYYY-MM-DD or review needed"
            />
          </label>
          <label>
            Priority
            <select name="priority" defaultValue={t.priority}>
              {["Low", "Medium", "High"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <button className="button small-button" disabled={busy}>
            Save task
          </button>
        </form>
      )}
      {jiraOpen && <JiraPicker taskId={t.id} demo={demo} onError={onError} />}
    </article>
  );
}
function subscribeRecordingLink(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}
function ImportForm({
  projects,
  busy,
  demo,
  submit,
  onError,
}: {
  projects: Project[];
  busy: boolean;
  demo: boolean;
  submit: (v: unknown) => void;
  onError: (s: string) => void;
}) {
  const [text, setText] = useState(""),
    [resource, setResource] = useState(""),
    [records, setRecords] = useState<
      {
        conferenceRecord: string;
        startTime: string;
        transcripts: { name: string; state: string }[];
      }[]
    >([]);
  const hasRecording = useSyncExternalStore(subscribeRecordingLink,
    () => new URLSearchParams(window.location.hash.slice(1)).has("capture"), () => false);
  if (hasRecording && !demo) return <FinishedRecording projects={projects} />;
  return (
    <div className="import-layout">
      <form
        className="panel import-form"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          submit({
            projectId: f.get("projectId"),
            title: f.get("title"),
            transcript: text,
            date: new Date(String(f.get("date"))).toISOString(),
            ...(resource ? { resourceName: resource } : {}),
          });
        }}
      >
        <h2>The conversation starts here.</h2>
        <p className="muted">
          Only import content you are authorized to process.
        </p>
        <div className="form-grid">
          <label>
            Meeting title
            <input
              name="title"
              placeholder="e.g. Checkout experience · Weekly sync"
              required
              maxLength={180}
            />
          </label>
          <label>
            Project
            <select name="projectId" required>
              <option value="">Choose a project</option>
              {projects
                .filter((p) => p.role !== "client")
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <label>
          Meeting date and time
          <input name="date" type="datetime-local" required />
        </label>
        <label className="upload-drop">
          <Upload size={22} />
          <strong>Choose a transcript file</strong>
          <span>Plain text (.txt) · maximum 150 KB</span>
          <input
            type="file"
            accept=".txt,text/plain"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (file.size > 150000) {
                onError("Choose a text file under 150 KB");
                return;
              }
              setText(await file.text());
              setResource("");
            }}
          />
        </label>
        <label>
          Or paste your transcript
          <textarea
            className="transcript-input"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setResource("");
            }}
            maxLength={150000}
            placeholder={
              "[00:00] Ali: We agreed to improve checkout reliability.\n[00:24] Sara: I will update the error states."
            }
          />
        </label>
        <div className="between">
          <span className="muted small">
            {text.length.toLocaleString()} characters
          </span>
          <span className="small muted">
            Speaker names and timestamps are optional
          </span>
        </div>
        <details className="meet-import">
          <summary>Import from connected Google Meet</summary>
          <button
            type="button"
            className="button secondary"
            onClick={async () => {
              try {
                if (demo)
                  throw new Error(
                    "Connect your Google account in a live workspace.",
                  );
                const r = await api("/api/meet/latest");
                setRecords(r.records);
                if (
                  !r.records.some(
                    (x: { transcripts: unknown[] }) => x.transcripts.length,
                  )
                )
                  onError(
                    "No transcripts available. Enable transcription in an eligible Google Workspace meeting, or use manual import / captions.",
                  );
              } catch (e) {
                onError((e as Error).message);
              }
            }}
          >
            Find recent transcripts
          </button>
          <label>
            Available transcript
            <select
              value={resource}
              onChange={(e) => {
                setResource(e.target.value);
                setText("");
              }}
            >
              <option value="">Select an available transcript</option>
              {records.flatMap((r) =>
                r.transcripts
                  .filter((t) => t.state === "FILE_GENERATED")
                  .map((t) => (
                    <option key={t.name} value={t.name}>
                      {r.startTime} · {r.conferenceRecord}
                    </option>
                  )),
              )}
            </select>
          </label>
        </details>
        <button
          className="button full"
          disabled={busy || (!text.trim() && !resource)}
        >
          {busy ? "Saving conversation…" : "Generate meeting intelligence"}
          <ArrowRight size={17} />
        </button>
      </form>
      <aside>
        <section className="panel import-aside">
          <span className="brand-symbol">
            <AudioLines />
          </span>
          <h2>
            A conversation.
            <br />
            Three perspectives.
          </h2>
          {[
            [Code2, "Developer", "Implementation details and dependencies."],
            [
              Users,
              "Project manager",
              "Ownership, blockers and scope reviews.",
            ],
            [
              ShieldCheck,
              "Client",
              "A concise report, ready for your approval.",
            ],
          ].map(([Icon, title, desc], i) => {
            const I = Icon as typeof Code2;
            return (
              <div className="import-benefit" key={i}>
                <I size={20} />
                <div>
                  <h3>{title as string}</h3>
                  <p>{desc as string}</p>
                </div>
              </div>
            );
          })}
          <div className="notice">
            <p>
              AI can make mistakes. Review owners, dates and scope decisions
              before acting on them.
            </p>
          </div>
        </section>
      </aside>
    </div>
  );
}
function MeetingDetail({
  meeting: m,
  project: p,
  tasks,
  demo,
  busy,
  act,
  run,
  setToast,
}: {
  meeting: Meeting;
  project: Project;
  tasks: Task[];
  demo: boolean;
  busy: boolean;
  act: (v: Record<string, unknown>) => Promise<Record<string, unknown>>;
  run: (f: () => Promise<void>) => Promise<void>;
  setToast: (s: string) => void;
}) {
  const [tab, setTab] = useState(p.role === "client" ? "Client" : "Overview"),
    [query, setQuery] = useState(""),
    [question, setQuestion] = useState(""),
    [answer, setAnswer] = useState<{
      answer: string;
      evidence: number[];
    } | null>(null),
    [share, setShare] = useState(""),
    [report, setReport] = useState<Analysis["clientReport"] | null>(
      m.approved_client || m.analysis?.clientReport || null,
    ),
    [highlight, setHighlight] = useState<number | null>(null);
  const a = m.analysis,
    pm = p.role === "pm";
  const evidence = (ids: number[]) =>
    ids.map((id) => (
      <button
        className="evidence-link"
        key={id}
        onClick={() => {
          setTab("Transcript");
          setQuery("");
          setHighlight(id);
          setTimeout(
            () =>
              document
                .getElementById(`segment-${id}`)
                ?.scrollIntoView({ behavior: "smooth", block: "center" }),
            100,
          );
        }}
      >
        #{id}
      </button>
    ));
  const clientReport = report || m.approved_client || a?.clientReport;
  return (
    <>
      <div className="detail-meta">
        <Label>{m.status}</Label>
        <span>
          <Clock size={15} />
          {new Date(m.occurred_at).toLocaleString("en-GB")}
        </span>
        <span>
          <FileText size={15} />
          {m.source}
        </span>
        {p.role !== "client" && (
          <span>
            {new Set(m.segments.map((s) => s.speaker)).size} speaker labels
          </span>
        )}
        <div className="row-grow" />
        {pm && (
          <button
            disabled={busy}
            className="button secondary small-button"
            onClick={() =>
              run(async () => {
                await act({ action: "retry", id: m.id });
                setToast(
                  "Queued. Existing task edits and Jira mappings are preserved.",
                );
              })
            }
          >
            <RefreshCw size={14} /> Reprocess
          </button>
        )}
        <button
          className="button secondary small-button no-print"
          onClick={() => window.print()}
        >
          Print / PDF
        </button>
      </div>
      {m.error && (
        <div className="error-box">
          <AlertCircle size={18} />
          <p>
            {m.error}
            <br />
            <small>
              Automatic retries require the scheduled worker. PMs can also retry
              manually.
            </small>
          </p>
        </div>
      )}
      {!a && p.role !== "client" && (
        <div className="notice">
          <RefreshCw size={19} />
          <p>
            {m.status === "failed"
              ? "Processing failed. Check configuration and retry."
              : "Transcript processing is pending. This page checks for updates every 12 seconds."}
          </p>
        </div>
      )}
      <div className="tabs no-print">
        {(p.role === "client"
          ? ["Client"]
          : [
              "Overview",
              "Developer",
              "Project Manager",
              "Client",
              "Transcript",
              "Tasks",
              "Scope Intelligence",
            ]
        ).map((t) => (
          <button
            className={tab === t ? "active" : ""}
            key={t}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Overview" && a && (
        <div className="detail-grid">
          <div>
            <section className="panel report-section">
              <p className="eyebrow">THE BIG PICTURE</p>
              <h2>What moved forward.</h2>
              <p className="summary-text">{a.summary}</p>
              <div className="tag-row">
                {a.keyTopics.map((x) => (
                  <Label key={x}>{x}</Label>
                ))}
              </div>
            </section>
            <section className="panel report-section">
              <h2>Decisions, with context.</h2>
              {a.decisions.map((d, i) => (
                <div className="insight-row" key={i}>
                  <Check size={18} />
                  <p>
                    {d.text}
                    <br />
                    {evidence(d.evidence)}
                  </p>
                </div>
              ))}
              {!a.decisions.length && (
                <p className="muted">No explicit decisions found.</p>
              )}
            </section>
          </div>
          <aside>
            <section className="panel report-section">
              <h2>Still to resolve</h2>
              <Bullets items={a.unresolvedQuestions} />
            </section>
            <section className="panel report-section">
              <h2>Blockers & risks</h2>
              {[...a.blockers, ...a.risks].map((x, i) => (
                <div className="insight-row" key={i}>
                  <AlertCircle size={18} />
                  <p>
                    {x.text}
                    <br />
                    {evidence(x.evidence)}
                  </p>
                </div>
              ))}
              {!a.blockers.length && !a.risks.length && (
                <p className="muted">None identified.</p>
              )}
            </section>
          </aside>
        </div>
      )}
      {(tab === "Developer" || tab === "Project Manager") && a && (
        <div className="detail-grid">
          <section className="panel report-section">
            <p className="eyebrow">{tab.toUpperCase()} INTELLIGENCE</p>
            <h2>
              {tab === "Developer"
                ? "Built for implementation."
                : "Make the next move clear."}
            </h2>
            <Bullets
              items={tab === "Developer" ? a.developerReport : a.pmReport}
            />
            {tab === "Developer" && (
              <>
                <h3>Technical changes</h3>
                {a.technicalChanges.map((x, i) => (
                  <p key={i}>
                    {x.text} {evidence(x.evidence)}
                  </p>
                ))}
              </>
            )}
          </section>
          <section className="panel report-section">
            <h2>Extracted action items</h2>
            {a.actionItems.map((t, i) => (
              <div className="scope-request" key={i}>
                <h3>{t.title}</h3>
                <p>{t.description}</p>
                <span className="muted small">
                  {t.owner || "Owner not specified"} ·{" "}
                  {t.deadline || "Deadline not specified"}
                </span>
                <p>{evidence(t.evidence)}</p>
                <Bullets items={t.acceptanceCriteria} />
              </div>
            ))}
          </section>
        </div>
      )}
      {tab === "Client" && clientReport && (
        <section className="panel report-section client-report">
          <div className="between">
            <p className="eyebrow">
              {m.approved_client
                ? "APPROVED CLIENT UPDATE"
                : "DRAFT · PM REVIEW REQUIRED"}
            </p>
            <ShieldCheck size={22} />
          </div>
          <h2>The update, without the noise.</h2>
          <p className="summary-text">{clientReport.summary}</p>
          {(
            [
              ["Decisions", clientReport.decisions],
              ["Deliverables", clientReport.deliverables],
              ["Next steps", clientReport.nextSteps],
              ["Questions", clientReport.questions],
            ] as [string, string[]][]
          ).map(([title, items]) => (
            <div key={title}>
              <h3>{title}</h3>
              <Bullets items={items} />
            </div>
          ))}
          {pm && (
            <div className="share-controls no-print">
              <details>
                <summary>Edit the client-safe report before approval</summary>
                <label>
                  Summary
                  <textarea
                    value={clientReport.summary}
                    onChange={(e) =>
                      setReport({ ...clientReport, summary: e.target.value })
                    }
                  />
                </label>
                {(
                  [
                    "decisions",
                    "deliverables",
                    "nextSteps",
                    "questions",
                  ] as const
                ).map((key) => (
                  <label key={key}>
                    {key} · one item per line
                    <textarea
                      value={clientReport[key].join("\n")}
                      onChange={(e) =>
                        setReport({
                          ...clientReport,
                          [key]: e.target.value.split("\n"),
                        })
                      }
                    />
                  </label>
                ))}
              </details>
              <p className="muted small">
                Approval grants project clients access and creates an expiring
                7-day link containing only this report.
              </p>
              <div className="button-row">
                <button
                  className="button"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      const r = await act({
                        action: "share",
                        id: m.id,
                        report: clientReport,
                      });
                      if (r.url) setShare(String(r.url));
                    })
                  }
                >
                  Approve & create share link <ArrowUpRight size={16} />
                </button>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await act({ action: "revokeShares", id: m.id });
                      setShare("");
                      setToast("Client sharing revoked");
                    })
                  }
                >
                  Revoke sharing
                </button>
              </div>
              {share && (
                <label>
                  Client-safe link
                  <div className="copy-field">
                    <input readOnly value={share} />
                    <button
                      aria-label="Copy share link"
                      className="icon-button"
                      onClick={() =>
                        run(async () => {
                          await navigator.clipboard.writeText(share);
                          setToast("Link copied");
                        })
                      }
                    >
                      <Copy size={16} />
                    </button>
                  </div>
                </label>
              )}
            </div>
          )}
        </section>
      )}
      {tab === "Client" && !clientReport && (
        <Empty
          title="No client report available."
          description="A processed report must be reviewed before it can be shared."
        />
      )}
      {tab === "Transcript" && (
        <section className="panel report-section">
          <div className="between">
            <h2>The original conversation.</h2>
            <span className="muted small">{m.segments.length} segments</span>
          </div>
          <label className="search-field">
            <Search size={18} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search transcript or speaker…"
            />
          </label>
          <div className="transcript-list">
            {m.segments
              .filter((s) =>
                `${s.text} ${s.speaker}`
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              )
              .map((s) => (
                <div
                  id={`segment-${s.id}`}
                  key={s.id}
                  className={`segment ${highlight === s.id ? "highlight" : ""}`}
                >
                  <span className="segment-number">#{s.id}</span>
                  <div>
                    <div className="between">
                      <strong>{s.speaker}</strong>
                      <small className="muted">
                        {s.timestamp || "No timestamp"}
                      </small>
                    </div>
                    <p>{s.text}</p>
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}
      {tab === "Tasks" && (
        <section className="panel report-section">
          <h2>Action items from this meeting.</h2>
          <p className="muted">
            Use the Action items board to edit ownership, deadlines and Jira
            sync.
          </p>
          {tasks.map((t) => (
            <div className="scope-request" key={t.id}>
              <div className="between">
                <h3>{t.title}</h3>
                <Label>{t.status}</Label>
              </div>
              <p>{t.description}</p>
              <p className="small muted">
                {t.owner || "Unassigned"} ·{" "}
                {t.deadline || "No deadline specified"}
              </p>
              {evidence(t.evidence)}
            </div>
          ))}
          {!tasks.length && <p>No action items extracted.</p>}
        </section>
      )}
      {tab === "Scope Intelligence" && a && (
        <div className="detail-grid">
          <section className="panel report-section">
            <h2>Potential changes.</h2>
            {a.scopeChanges.map((s, i) => (
              <div className="scope-request" key={i}>
                <h3>{s.title}</h3>
                <p>{s.reason}</p>
                <p>{s.impact}</p>
                {evidence(s.evidence)}
              </div>
            ))}
            {!a.scopeChanges.length && (
              <p className="muted">
                No supported out-of-scope request identified.
              </p>
            )}
            <p className="muted small">
              Review the live decision status in Scope intelligence.
            </p>
          </section>
          <section className="panel report-section">
            <p className="eyebrow">CURRENT PROJECT BASELINE</p>
            <p className="prewrap">{p.scope || "No scope defined."}</p>
            <h3>Exclusions</h3>
            <p>{p.exclusions || "None recorded."}</p>
          </section>
        </div>
      )}
      {p.role !== "client" && a && (
        <section className="panel ask-meeting no-print">
          <div>
            <span className="brand-symbol">
              <MessageSquare size={19} />
            </span>
            <h2>Ask this meeting.</h2>
            <p>Answers grounded in this conversation.</p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                if (demo) {
                  setAnswer({
                    answer:
                      "This is a demo. The sample conversation says Bilal will implement payment retries, and Sara will improve checkout error states.",
                    evidence: [2, 3],
                  });
                  return;
                }
                setAnswer(await api(`/api/meetings/${m.id}/ask`, { question }));
              });
            }}
          >
            <label className="sr-only" htmlFor="meeting-question">
              Your question
            </label>
            <input
              id="meeting-question"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="What did we agree about payment retries?"
              required
              minLength={3}
              maxLength={1000}
            />
            <button className="button" disabled={busy}>
              Ask <ArrowRight size={16} />
            </button>
          </form>
          {answer && (
            <div className="answer">
              <p>{answer.answer}</p>
              {evidence(answer.evidence)}
            </div>
          )}
        </section>
      )}
    </>
  );
}
function JiraPicker({
  taskId,
  demo,
  onError,
}: {
  taskId: string;
  demo: boolean;
  onError: (s: string) => void;
}) {
  const [sites, setSites] = useState<{ id: string; name: string }[]>([]),
    [site, setSite] = useState(""),
    [projects, setProjects] = useState<
      { id: string; key: string; name: string }[]
    >([]),
    [project, setProject] = useState(""),
    [types, setTypes] = useState<{ id: string; name: string }[]>([]),
    [issueType, setType] = useState(""),
    [result, setResult] = useState(""),
    [reconcileKey, setReconcileKey] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <div className="jira-picker">
      <p className="small">
        Review this task before creating a real Jira issue.
      </p>
      <button
        className="button secondary small-button"
        onClick={async () => {
          try {
            if (demo)
              throw new Error(
                "Live Jira credentials are required. No issue is created in demo mode.",
              );
            setSites((await api("/api/integrations/jira")).sites);
          } catch (e) {
            onError((e as Error).message);
          }
        }}
      >
        Load Jira sites
      </button>
      <label>
        Site
        <select
          value={site}
          onChange={async (e) => {
            setSite(e.target.value);
            setProject("");
            setTypes([]);
            try {
              setProjects(
                (await api(`/api/integrations/jira?site=${e.target.value}`))
                  .values || [],
              );
            } catch (e) {
              onError((e as Error).message);
            }
          }}
        >
          <option value="">Choose site</option>
          {sites.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Jira project
        <select
          value={project}
          onChange={async (e) => {
            setProject(e.target.value);
            setType("");
            try {
              const r = await api(
                `/api/integrations/jira?site=${site}&project=${e.target.value}`,
              );
              setTypes(r.issueTypes || r.values || []);
            } catch (e) {
              onError((e as Error).message);
            }
          }}
        >
          <option value="">Choose project</option>
          {projects.map((p) => (
            <option key={p.id} value={p.key}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Issue type
        <select value={issueType} onChange={(e) => setType(e.target.value)}>
          <option value="">Choose type</option>
          {types.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <button
        className="button small-button"
        disabled={!site || !project || !issueType || busy || !!result}
        onClick={async () => {
          setBusy(true);
          try {
            const r = await api("/api/integrations/jira", {
              taskId,
              site,
              project,
              issueType,
              approved: true,
            });
            setResult(`Created ${r.key}`);
          } catch (e) {
            onError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        Approve & create issue
      </button>
      {result && <p>{result}</p>}
      <details>
        <summary>Recover a previously created issue</summary>
        <p className="small muted">
          If creation was interrupted, find the issue with label mi-{taskId}.
          Select its site above and enter its issue key. The server verifies the
          matching label.
        </p>
        <label>
          Existing issue key
          <input
            value={reconcileKey}
            onChange={(e) => setReconcileKey(e.target.value)}
            placeholder="PROJ-123"
          />
        </label>
        <button
          className="button secondary small-button"
          disabled={!site || !reconcileKey || busy || demo}
          onClick={async () => {
            setBusy(true);
            try {
              const r = await api("/api/integrations/jira/reconcile", {
                taskId,
                site,
                issueKey: reconcileKey,
              });
              setResult(`Linked ${r.key}`);
            } catch (e) {
              onError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          Verify & link existing issue
        </button>
      </details>
    </div>
  );
}
function Integrations({
  data,
  demo,
  busy,
  run,
  act,
  setToast,
}: {
  data: WorkspaceData;
  demo: boolean;
  busy: boolean;
  run: (f: () => Promise<void>) => Promise<void>;
  act: (v: Record<string, unknown>) => Promise<Record<string, unknown>>;
  reload: () => Promise<void>;
  setToast: (s: string) => void;
}) {
  const [pair, setPair] = useState("");
  const connected = (provider: string) =>
    data.connections.some((c) => c.provider === provider);
  return (
    <>
      <div className="integration-grid">
        {[
          [
            "google",
            "Google Meet",
            "Connect your account to bring meeting transcripts and reports into your project.",
            "G",
            "/api/auth/google",
          ],
          [
            "jira",
            "Atlassian Jira",
            "Turn reviewed action items into real Jira issues.",
            "J",
            "/api/integrations/jira/connect",
          ],
        ].map(([provider, title, desc, letter, href]) => (
          <section className="panel integration-card" key={provider}>
            <div className="between">
              <span className={`service-logo ${provider}`}>{letter}</span>
              <Label>
                {connected(provider) ? "Connected" : "Not connected"}
              </Label>
            </div>
            <h2>{title}</h2>
            <p>{desc}</p>
            <div className="button-row">
              {demo ? (
                <button
                  className="button secondary"
                  onClick={() =>
                    setToast("Sign in to connect your own account.")
                  }
                >
                  Connect account <ArrowUpRight size={16} />
                </button>
              ) : (
                <a className="button secondary" href={href}>
                  {connected(provider) ? "Reconnect" : "Connect account"}{" "}
                  <ArrowUpRight size={16} />
                </a>
              )}
              {connected(provider) && (
                <button
                  className="text-link"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await act({ action: "disconnect", provider });
                      setToast(
                        "Local connection removed. You can also revoke the app in your provider account.",
                      );
                    })
                  }
                >
                  Disconnect
                </button>
              )}
            </div>
          </section>
        ))}
      </div>
      <div className="detail-grid">
        <MeetSync projects={data.projects} demo={demo} run={run} busy={busy} setToast={setToast} />
        <section className="panel report-section">
          <h2>Other ways to import</h2>
          <p className="muted">No Google transcript? Use Record meeting audio. Open the extension on the joined Meet call.</p>
          <Link className="button secondary" href="/meetings/new">Import a transcript</Link>
          <details><summary>Optional Chrome extension setup</summary>
          <p className="eyebrow">CHROME CAPTION CAPTURE</p>
          <h2>Another way to bring it in.</h2>
          <p className="muted">
            Load the included extension, enable visible Meet captions and start
            capture explicitly. Inform participants before capturing.
          </p>
          <ol className="number-list">
            <li>
              Load the <code>extension/</code> folder in Chrome’s extensions
              page.
            </li>
            <li>Set your app URL and a project ID in the popup.</li>
            <li>Generate a pairing token below. It expires in 24 hours.</li>
            <li>Turn captions on in Meet, then choose Start capture.</li>
          </ol>
          <button
            className="button secondary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const r = await act({ action: "extensionToken" });
                if (r.token) setPair(String(r.token));
              })
            }
          >
            Generate pairing token
          </button>
          {pair && (
            <label>
              Copy this token to your extension
              <input readOnly value={pair} />
            </label>
          )}
          <details>
            <summary>Project IDs for extension pairing</summary>
            {data.projects
              .filter((p) => p.role !== "client")
              .map((p) => (
                <p key={p.id}>
                  {p.name}
                  <br />
                  <code>{p.id}</code>
                </p>
              ))}
          </details>
          <div className="notice">
            <p>
              Caption capture depends on Meet’s page structure and only captures
              visible captions. If detection fails, use manual transcript
              import.
            </p>
          </div>
          </details>
        </section>
      </div>
    </>
  );
}
function Guide() {
  return <div className="guide-layout">
    <section className="panel report-section">
      <p className="eyebrow">YOUR FIRST MEETING</p><h2>Meet. Review. Move forward.</h2>
      <p className="muted">Set up your project once. Keep your team focused on the conversation.</p>
      <ol className="guide-steps">
        <li><h3>1. Create your project</h3><p>Give it a name and describe what your team agreed to build. Add team members when you are ready.</p></li>
        <li><h3>2. Connect Google Meet</h3><p>Open Integrations, connect the Google account you use for meetings, choose a project and enable automatic import.</p></li>
        <li><h3>3. Hold your meeting</h3><p>Use Google Meet transcription where your account supports it. After the meeting, Google needs time to prepare the transcript. Meetings starting after you enable import will be checked automatically while the sync service is running.</p></li>
        <li><h3>4. Review your report</h3><p>Open Meetings to read the summary, decisions and tasks. Check the supporting transcript before accepting an AI suggestion.</p></li>
        <li><h3>5. Share the next steps</h3><p>Assign tasks, review scope changes and approve the client report. Share the approved link or use Print to save a PDF.</p></li>
      </ol>
    </section>
    <aside><section className="panel report-section"><h2>Need a hand?</h2>
      <h3>My meeting is missing</h3><p>Check that transcription was enabled and that your connected account can access its transcript. A video recording alone is not a transcript. In Integrations, check the last sync and select Check now.</p>
      <h3>I cannot use Meet transcription</h3><p>Use the Meet extension to save meeting audio and mark decisions or action items while listening.</p>
      <h3>Who can see my reports?</h3><p>Project members have access based on their role. Clients see approved reports. Review before sharing.</p>
      <h3>Does it join as a bot?</h3><p>No. It imports transcripts generated by Google Meet. It does not record your microphone or join the participant list.</p>
    </section></aside>
  </div>;
}

function MeetSync({ projects, demo, run, busy, setToast }: {
  projects: WorkspaceData["projects"]; demo: boolean; busy: boolean;
  run: (f: () => Promise<void>) => Promise<void>; setToast: (s: string) => void;
}) {
  const [settings, setSettings] = useState<{ project_id: string; enabled: boolean; checked_at: string | null; error: string | null } | null>(null);
  const [loadError, setLoadError] = useState("");
  const [project, setProject] = useState("");
  const refresh = async () => {
    const result = await api("/api/integrations/meet/sync");
    setSettings(result.settings); setLoadError("");
    if (result.settings) setProject(result.settings.project_id);
  };
  useEffect(() => {
    if (demo) return;
    let active = true;
    const load = () => api("/api/integrations/meet/sync").then(r => {
      if (active) { setSettings(r.settings); setLoadError(""); setProject(p => p || r.settings?.project_id || ""); }
    }).catch(() => { if (active) setLoadError("Automatic import is not set up yet. Ask the app administrator to finish the database setup."); });
    void load(); const timer = setInterval(load, 30000);
    return () => { active = false; clearInterval(timer); };
  }, [demo]);
  return <section className="panel report-section">
    <p className="eyebrow">GOOGLE MEET AUTO-IMPORT</p><h2>Your meetings, in one place.</h2>
    <p className="muted">Choose where new meeting reports should go. We check for transcripts from your connected Google account after your meetings end.</p>
    <Label>{demo ? "Preview only" : settings?.enabled ? "Automatic import enabled" : "Not enabled"}</Label>
    <form onSubmit={e => { e.preventDefault(); void run(async () => {
      if (demo) { setToast("Sign in to enable real Google Meet imports."); return; }
      await api("/api/integrations/meet/sync", { action: "save", projectId: project, enabled: true });
      await refresh(); setToast("Automatic import enabled for new meetings. Your sync service must be running.");
    }); }}>
      <label>Save meeting reports to<select required value={project} onChange={e => setProject(e.target.value)}>
        <option value="">Choose a project</option>{projects.filter(p => p.role !== "client").map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select></label>
      <button className="button primary" disabled={busy}>Enable automatic import</button>
    </form>
    {loadError && <p role="alert">{loadError}</p>}
    {settings && <><p className="small muted">Last checked: {settings.checked_at ? new Date(settings.checked_at).toLocaleString() : "Waiting for the sync service"}</p>
      {settings.error && <p role="alert">Google sync needs attention: {settings.error}</p>}
      <div className="button-row"><button className="button secondary" disabled={busy || !settings.enabled} onClick={() => void run(async () => {
        const r = await api("/api/integrations/meet/sync", { action: "sync" }); await refresh();
        setToast(r.queued ? `${r.queued} Google transcript(s) imported. Reports are processing.` : "No new Google transcripts found. For meetings without Google transcription, use Record meeting audio.");
      })}>Check now</button>
      <button className="text-link" disabled={busy || !settings.enabled} onClick={() => void run(async () => {
        await api("/api/integrations/meet/sync", { action: "save", projectId: settings.project_id, enabled: false }); await refresh();
      })}>Pause import</button></div></>}
    <p className="small muted">Google Meet must generate a transcript, and your account must have access. Recording a video alone is not enough. Existing meetings can be imported from Import meeting.</p>
  </section>;
}
