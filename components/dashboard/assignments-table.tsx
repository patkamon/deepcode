"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { ExternalLinkIcon } from "@/components/ui/external-link-icon";
import type { AssignmentListItem } from "@/lib/queries/assignments";

type TeamOption = { id: string; name: string };
type MemberOption = { id: string; name: string; email: string };

function teamBadgeVariant(teamId: string): "team" | "teamAlt" {
  let h = 0;
  for (let i = 0; i < teamId.length; i++) h = (h + teamId.charCodeAt(i)) % 2;
  return h === 0 ? "team" : "teamAlt";
}

function formatDeadline(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function statusLabel(a: AssignmentListItem): {
  label: string;
  overdue: boolean;
} {
  if (a.completed) return { label: "Completed", overdue: false };
  const due = new Date(a.deadline);
  if (due < new Date()) return { label: "Overdue", overdue: true };
  return { label: "Pending", overdue: false };
}

function parseLocalYmd(ymd: string): Date | null {
  const p = ymd.split("-").map(Number);
  if (p.length !== 3 || p.some((n) => Number.isNaN(n))) return null;
  return new Date(p[0]!, p[1]! - 1, p[2]!);
}

function endOfLocalDay(d: Date) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x.toISOString();
}

function startOfLocalDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.toISOString();
}

export function AssignmentsTable({
  initialRows,
  teamOptions,
  memberOptions,
  sessionUserId,
  adminTeamIds,
}: {
  initialRows: AssignmentListItem[];
  teamOptions: TeamOption[];
  memberOptions: MemberOption[];
  sessionUserId: string;
  adminTeamIds: string[];
}) {
  const [teamId, setTeamId] = useState<string>("");
  const [assigneeId, setAssigneeId] = useState<string>("");
  const [deadlineFrom, setDeadlineFrom] = useState<string>("");
  const [deadlineTo, setDeadlineTo] = useState<string>("");
  const [completed, setCompleted] = useState<"all" | "true" | "false">("all");
  const [rows, setRows] = useState(initialRows);
  const [pending, setPending] = useState<string | null>(null);
  const skipFirst = useRef(true);

  const adminSet = useMemo(
    () => new Set(adminTeamIds),
    [adminTeamIds]
  );

  const canToggleRow = useCallback(
    (a: AssignmentListItem) =>
      a.assigneeId === sessionUserId || adminSet.has(a.teamId),
    [sessionUserId, adminSet]
  );

  const fetchRows = useCallback(async () => {
    const params = new URLSearchParams();
    if (teamId) params.set("teamId", teamId);
    if (assigneeId) params.set("assigneeId", assigneeId);
    if (completed !== "all") params.set("completed", completed);
    if (deadlineFrom) {
      const from = parseLocalYmd(deadlineFrom);
      if (from) params.set("deadlineFrom", startOfLocalDay(from));
    }
    if (deadlineTo) {
      const to = parseLocalYmd(deadlineTo);
      if (to) params.set("deadlineTo", endOfLocalDay(to));
    }
    const res = await fetch(`/api/assignments/me?${params}`, {
      credentials: "include",
    });
    if (!res.ok) return;
    const data = (await res.json()) as { assignments: AssignmentListItem[] };
    setRows(data.assignments);
  }, [teamId, assigneeId, completed, deadlineFrom, deadlineTo]);

  useEffect(() => {
    if (skipFirst.current) {
      skipFirst.current = false;
      return;
    }
    fetchRows();
  }, [fetchRows]);

  const toggleComplete = async (id: string, next: boolean) => {
    setPending(id);
    try {
      const res = await fetch(`/api/assignments/${id}/complete`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: next }),
      });
      if (!res.ok) return;
      setRows((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                completed: next,
                completedAt: next ? new Date().toISOString() : null,
              }
            : r
        )
      );
    } finally {
      setPending(null);
    }
  };

  const teamNameById = useMemo(() => {
    const m = new Map<string, string>();
    teamOptions.forEach((t) => m.set(t.id, t.name));
    return m;
  }, [teamOptions]);

  const filterSelectClass =
    "rounded-lg border border-zinc-300 bg-white py-2 pl-3 pr-9 text-sm text-zinc-900 outline-none transition-colors focus:border-zinc-400 focus:ring-0";

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-zinc-500">Team</label>
          <select
            value={teamId}
            onChange={(e) => setTeamId(e.target.value)}
            className={filterSelectClass}
          >
            <option value="">All teams</option>
            {teamOptions.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-zinc-500">Member</label>
          <select
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
            className={filterSelectClass}
          >
            <option value="">All members</option>
            {memberOptions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-zinc-500">
            Due from
          </label>
          <input
            type="date"
            value={deadlineFrom}
            onChange={(e) => setDeadlineFrom(e.target.value)}
            className={filterSelectClass}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-zinc-500">Due to</label>
          <input
            type="date"
            value={deadlineTo}
            onChange={(e) => setDeadlineTo(e.target.value)}
            className={filterSelectClass}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-zinc-500">Status</label>
          <select
            value={completed}
            onChange={(e) =>
              setCompleted(e.target.value as typeof completed)
            }
            className={filterSelectClass}
          >
            <option value="all">All</option>
            <option value="false">Incomplete</option>
            <option value="true">Completed</option>
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium uppercase tracking-wide text-zinc-500">
                <th className="px-4 py-3">Problem</th>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Difficulty</th>
                <th className="px-4 py-3">Deadline</th>
                <th className="px-4 py-3">Team</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-zinc-500"
                  >
                    No assignments match your filters.
                  </td>
                </tr>
              ) : (
                rows.map((a) => {
                  const st = statusLabel(a);
                  const diff = a.problem.difficulty;
                  const canToggle = canToggleRow(a);
                  return (
                    <tr key={a.id} className="hover:bg-zinc-50/80">
                      <td className="px-4 py-3 font-medium text-zinc-900">
                        <a
                          href={a.problem.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-blue-600 hover:underline"
                        >
                          {a.problem.title}
                          <ExternalLinkIcon className="h-3.5 w-3.5 shrink-0 opacity-70" />
                        </a>
                      </td>
                      <td className="px-4 py-3 text-zinc-800">
                        <span className="font-medium">{a.assigneeName}</span>
                        <span className="ml-1 text-xs text-zinc-500">
                          {a.assigneeEmail}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={diff}>{diff}</Badge>
                      </td>
                      <td
                        className={`px-4 py-3 tabular-nums ${st.overdue ? "font-medium text-red-600" : "text-zinc-700"}`}
                      >
                        {formatDeadline(a.deadline)}
                        {st.overdue ? (
                          <span className="ml-1 text-xs text-red-500">
                            Overdue
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={teamBadgeVariant(a.teamId)}>
                          {a.teamName ?? teamNameById.get(a.teamId) ?? "Team"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        {canToggle ? (
                          <label className="flex cursor-pointer items-center gap-2">
                            <span className="relative flex h-5 w-5 items-center justify-center">
                              <input
                                type="checkbox"
                                checked={a.completed}
                                disabled={pending === a.id}
                                onChange={(e) =>
                                  toggleComplete(a.id, e.target.checked)
                                }
                                className="peer sr-only"
                              />
                              <span
                                className={`flex h-5 w-5 items-center justify-center rounded border-2 transition-all duration-200 ease-out peer-focus-visible:ring-2 peer-focus-visible:ring-blue-500 peer-disabled:opacity-50 ${
                                  a.completed
                                    ? "scale-100 border-blue-600 bg-blue-600"
                                    : "border-zinc-300 bg-white peer-hover:border-zinc-400"
                                }`}
                              >
                                <svg
                                  className={`h-3 w-3 text-white transition-transform duration-200 ${
                                    a.completed ? "scale-100" : "scale-0"
                                  }`}
                                  viewBox="0 0 12 12"
                                  fill="none"
                                  aria-hidden
                                >
                                  <path
                                    d="M2 6l3 3 5-5"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              </span>
                            </span>
                            <span
                              className={
                                st.overdue && !a.completed
                                  ? "text-red-600"
                                  : "text-zinc-600"
                              }
                            >
                              {st.label}
                            </span>
                          </label>
                        ) : (
                          <span className="text-zinc-500">
                            {st.label}
                            <span className="sr-only"> (read-only)</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
