"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  PRIORITIES,
  SKILLS,
  type Agent,
  type AssignmentSummary,
  type QueueRequest,
  type UnassignedReason,
} from "../lib/types";
import { validateNewRequest } from "../lib/validate";

type AgentView = Agent & { remainingCapacity: number };
type Message = { type: "success" | "error"; text: string };

const PRIORITY_LABELS = { 1: "1 - High", 2: "2 - Medium", 3: "3 - Low" };
const REASONS: Record<UnassignedReason, string> = {
  no_matching_skill: "No agent has this skill",
  no_capacity: "No capacity left",
};
const EMPTY_FORM = { title: "", priority: "2", skill: "api", effortPoints: "1" };

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const details = data?.fields ? ` ${Object.values(data.fields).join(" ")}` : "";
    throw new Error(`${data?.error ?? `Request failed (${response.status}).`}${details}`);
  }
  return data as T;
}

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong.";

export default function Page() {
  const [requests, setRequests] = useState<QueueRequest[]>([]);
  const [agents, setAgents] = useState<AgentView[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [priority, setPriority] = useState("all");
  const [assignment, setAssignment] = useState("all");
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const [r, a] = await Promise.all([
        api<QueueRequest[]>("/api/requests"),
        api<AgentView[]>("/api/agents"),
      ]);
      setRequests(r);
      setAgents(a);
    } catch (error) {
      setMessage({ type: "error", text: `Could not load the queue. ${errorText(error)}` });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function addRequest(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    const input = {
      title: form.title,
      priority: Number(form.priority),
      skill: form.skill,
      effortPoints: Number(form.effortPoints),
    };
    const result = validateNewRequest(input);
    setErrors(result.ok ? {} : result.errors);
    if (!result.ok) return;

    setBusy(true);
    try {
      const created = await api<QueueRequest>("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.value),
      });
      setForm(EMPTY_FORM);
      setMessage({ type: "success", text: `Added ${created.id}: ${created.title}` });
      await load();
    } catch (error) {
      setMessage({ type: "error", text: errorText(error) });
    } finally {
      setBusy(false);
    }
  }

  async function run() {
    setMessage(null);
    setBusy(true);
    try {
      const s = await api<AssignmentSummary>("/api/assignments", { method: "POST" });
      const left = s.unassigned.map((u) => `${u.id} (${REASONS[u.reason]})`).join(", ");
      setMessage({
        type: "success",
        text: `Assigned ${s.assignedCount} request(s). ${
          left ? `Unassigned: ${left}.` : "Nothing is left unassigned."
        }`,
      });
      await load();
    } catch (error) {
      setMessage({ type: "error", text: errorText(error) });
    } finally {
      setBusy(false);
    }
  }

  const visible = requests.filter(
    (r) =>
      (priority === "all" || r.priority === Number(priority)) &&
      (assignment === "all" || (r.assignedAgentId !== null) === (assignment === "assigned")),
  );
  const agentName = (id: string) => agents.find((a) => a.id === id)?.name ?? id;

  return (
    <main>
      <header>
        <h1>Ops Queue</h1>
        <button onClick={run} disabled={busy || loading}>
          {busy ? "Working..." : "Run assignment"}
        </button>
      </header>

      <div aria-live="polite">
        {message && <p className={`message ${message.type}`}>{message.text}</p>}
      </div>

      <ul className="agents">
        {agents.map((a) => (
          <li key={a.id}>
            <strong>{a.name}</strong> ({a.skills.join(", ")}): {a.remainingCapacity} of {a.capacity}{" "}
            points free
          </li>
        ))}
      </ul>

      <section>
        <h2>Add request</h2>
        <form onSubmit={addRequest} noValidate>
          <label className="wide">
            Title
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              aria-invalid={Boolean(errors.title)}
            />
            {errors.title && <span className="field-error">{errors.title}</span>}
          </label>
          <label>
            Priority
            <select
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Skill
            <select value={form.skill} onChange={(e) => setForm({ ...form, skill: e.target.value })}>
              {SKILLS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Effort (1-5)
            <input
              type="number"
              min="1"
              max="5"
              value={form.effortPoints}
              onChange={(e) => setForm({ ...form, effortPoints: e.target.value })}
              aria-invalid={Boolean(errors.effortPoints)}
            />
            {errors.effortPoints && <span className="field-error">{errors.effortPoints}</span>}
          </label>
          <button type="submit" disabled={busy || loading}>
            Add request
          </button>
        </form>
      </section>

      <section>
        <h2>Requests</h2>
        <div className="filters">
          <label>
            Filter by priority
            <select value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="all">All</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Filter by assignment
            <select value={assignment} onChange={(e) => setAssignment(e.target.value)}>
              <option value="all">All</option>
              <option value="assigned">Assigned</option>
              <option value="unassigned">Unassigned</option>
            </select>
          </label>
        </div>

        {loading ? (
          <p>Loading...</p>
        ) : visible.length === 0 ? (
          <p>No requests to show.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Request</th>
                <th>Priority</th>
                <th>Skill</th>
                <th>Effort</th>
                <th>Assignment</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id}>
                  <td data-label="ID">{r.id}</td>
                  <td data-label="Request">{r.title}</td>
                  <td data-label="Priority">{PRIORITY_LABELS[r.priority]}</td>
                  <td data-label="Skill">{r.skill}</td>
                  <td data-label="Effort">{r.effortPoints}</td>
                  <td data-label="Assignment">
                    {r.assignedAgentId ? (
                      <span className="tag ok">{agentName(r.assignedAgentId)}</span>
                    ) : (
                      <span className="tag no">
                        {r.unassignedReason ? REASONS[r.unassignedReason] : "Not run yet"}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
