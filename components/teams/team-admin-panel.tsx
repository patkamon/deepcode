"use client";

import { useEffect, useRef, useState } from "react";
import { Modal } from "@/components/ui/modal";
import type { TeamMemberRow } from "@/lib/queries/teams";

function toDatetimeLocalValue(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function defaultDeadlinePlusDays(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toDatetimeLocalValue(d);
}

export function TeamAdminPanel({
  teamId,
  members,
}: {
  teamId: string;
  members: TeamMemberRow[];
}) {
  const [manualOpen, setManualOpen] = useState(false);
  const [randomOpen, setRandomOpen] = useState(false);

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => setManualOpen(true)}
        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
      >
        Assign problem
      </button>
      <button
        type="button"
        onClick={() => setRandomOpen(true)}
        className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
      >
        Random assignment
      </button>

      <ManualAssignModal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        teamId={teamId}
        members={members}
      />
      <RandomAssignModal
        open={randomOpen}
        onClose={() => setRandomOpen(false)}
        teamId={teamId}
        members={members}
      />
    </div>
  );
}

function ManualAssignModal({
  open,
  onClose,
  teamId,
  members,
}: {
  open: boolean;
  onClose: () => void;
  teamId: string;
  members: TeamMemberRow[];
}) {
  const [userId, setUserId] = useState(members[0]?.userId ?? "");
  const [slug, setSlug] = useState("");
  const [deadline, setDeadline] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setDeadline(defaultDeadlinePlusDays(7));
    if (members[0]?.userId) setUserId(members[0].userId);
  }, [open, members]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/assignments/manual", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId,
          userId,
          slug: slug.trim(),
          deadline: new Date(deadline).toISOString(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Request failed");
        return;
      }
      onClose();
      window.location.reload();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Assign by LeetCode slug"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="manual-assign-form"
            disabled={loading}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {loading ? "Saving…" : "Assign"}
          </button>
        </>
      }
    >
      <form id="manual-assign-form" onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-zinc-500">
            Team member
          </label>
          <select
            required
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          >
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.role === "admin" ? "👑 " : ""}
                {m.name} ({m.email})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-zinc-500">
            Problem slug
          </label>
          <input
            required
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="e.g. two-sum"
            className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          />
          <p className="mt-1 text-xs text-zinc-500">
            Free problems only — LeetCode Premium problems are blocked.
          </p>
        </div>
        <div>
          <label className="block text-xs font-medium text-zinc-500">
            Deadline
          </label>
          <input
            required
            type="datetime-local"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          />
        </div>
        {error ? (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}

function RandomAssignModal({
  open,
  onClose,
  teamId,
  members,
}: {
  open: boolean;
  onClose: () => void;
  teamId: string;
  members: TeamMemberRow[];
}) {
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [deadline, setDeadline] = useState("");
  const [wEasy, setWEasy] = useState(50);
  const [wMed, setWMed] = useState(40);
  const [wHard, setWHard] = useState(10);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const selectAllRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const all: Record<string, boolean> = {};
    members.forEach((m) => {
      all[m.userId] = true;
    });
    setSelected(all);
    setDeadline(defaultDeadlinePlusDays(7));
  }, [open, members]);

  const selectedCount = members.filter((m) => selected[m.userId]).length;
  const allSelected =
    members.length > 0 && selectedCount === members.length;

  useEffect(() => {
    const el = selectAllRef.current;
    if (!el) return;
    el.indeterminate = selectedCount > 0 && selectedCount < members.length;
  }, [selectedCount, members.length]);

  function toggle(id: string) {
    setSelected((s) => ({ ...s, [id]: !s[id] }));
  }

  function toggleSelectAll() {
    const next = !allSelected;
    const o: Record<string, boolean> = {};
    members.forEach((m) => {
      o[m.userId] = next;
    });
    setSelected(o);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const userIds = Object.entries(selected)
      .filter(([, v]) => v)
      .map(([k]) => k);
    if (userIds.length === 0) {
      setError("Select at least one member");
      return;
    }
    if (!deadline) {
      setError("Set a deadline");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/assignments/random", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId,
          userIds,
          deadline: new Date(deadline).toISOString(),
          weights: { easy: wEasy, medium: wMed, hard: wHard },
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Request failed");
        return;
      }
      onClose();
      window.location.reload();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  const sum = wEasy + wMed + wHard;
  const pEasy = sum ? Math.round((wEasy / sum) * 100) : 0;
  const pMed = sum ? Math.round((wMed / sum) * 100) : 0;
  const pHard = sum ? Math.round((wHard / sum) * 100) : 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Random assignment"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="random-assign-form"
            disabled={loading}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {loading ? "Assigning…" : "Assign"}
          </button>
        </>
      }
    >
      <form id="random-assign-form" onSubmit={onSubmit} className="space-y-4">
        <div>
          <p className="text-xs font-medium text-zinc-500">Members</p>
          <ul className="mt-2 max-h-48 space-y-2 overflow-y-auto rounded-lg border border-zinc-200 p-2">
            <li className="border-b border-zinc-100 pb-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-zinc-800">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleSelectAll}
                  className="rounded border-zinc-300"
                />
                Select all members
              </label>
            </li>
            {members.map((m) => (
              <li key={m.userId}>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selected[m.userId] ?? false}
                    onChange={() => toggle(m.userId)}
                    className="rounded border-zinc-300"
                  />
                  <span>
                    {m.role === "admin" ? "👑 " : ""}
                    {m.name}{" "}
                    <span className="text-zinc-500">({m.email})</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-500">
            Deadline
          </label>
          <input
            required
            type="datetime-local"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-3 rounded-lg bg-zinc-50 p-3">
          <p className="text-xs font-medium text-zinc-600">
            Difficulty weights (free problems only — {pEasy}% / {pMed}% /{" "}
            {pHard}%)
          </p>
          <label className="flex items-center gap-3 text-sm">
            <span className="w-14 text-emerald-700">Easy</span>
            <input
              type="range"
              min={0}
              max={100}
              value={wEasy}
              onChange={(e) => setWEasy(Number(e.target.value))}
              className="flex-1 accent-emerald-600"
            />
            <span className="w-8 tabular-nums text-zinc-600">{wEasy}</span>
          </label>
          <label className="flex items-center gap-3 text-sm">
            <span className="w-14 text-amber-800">Medium</span>
            <input
              type="range"
              min={0}
              max={100}
              value={wMed}
              onChange={(e) => setWMed(Number(e.target.value))}
              className="flex-1 accent-amber-600"
            />
            <span className="w-8 tabular-nums text-zinc-600">{wMed}</span>
          </label>
          <label className="flex items-center gap-3 text-sm">
            <span className="w-14 text-red-800">Hard</span>
            <input
              type="range"
              min={0}
              max={100}
              value={wHard}
              onChange={(e) => setWHard(Number(e.target.value))}
              className="flex-1 accent-red-600"
            />
            <span className="w-8 tabular-nums text-zinc-600">{wHard}</span>
          </label>
        </div>

        {error ? (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
