"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import type { TeamMemberRow } from "@/lib/queries/teams";

export function MemberRoleSelect({
  teamId,
  members,
  member,
}: {
  teamId: string;
  members: TeamMemberRow[];
  member: TeamMemberRow;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const adminCount = useMemo(
    () => members.filter((m) => m.role === "admin").length,
    [members]
  );

  async function onChange(next: "admin" | "user") {
    if (next === member.role) return;
    if (next === "user" && member.role === "admin" && adminCount <= 1) {
      setError("Cannot demote the only admin. Promote another admin first.");
      return;
    }
    setError("");
    setPending(true);
    try {
      const res = await fetch(`/api/teams/${teamId}/role`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: member.userId, role: next }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to update role");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <select
          value={member.role}
          disabled={pending}
          onChange={(e) =>
            onChange(e.target.value as "admin" | "user")
          }
          className="rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-900 disabled:opacity-50"
          aria-label={`Role for ${member.name}`}
        >
          <option
            value="user"
            disabled={member.role === "admin" && adminCount <= 1}
          >
            user
          </option>
          <option value="admin">admin</option>
        </select>
        {pending ? (
          <span className="text-xs text-zinc-500">Saving…</span>
        ) : null}
      </div>
      {error ? (
        <span className="text-xs text-red-600">{error}</span>
      ) : member.role === "admin" && adminCount <= 1 ? (
        <span className="text-xs text-zinc-500">
          Sole admin — add another admin before demoting.
        </span>
      ) : null}
    </div>
  );
}

/** Read-only badge for non-admins */
export function MemberRoleBadge({ role }: { role: "admin" | "user" }) {
  return (
    <Badge variant={role === "admin" ? "team" : "neutral"}>{role}</Badge>
  );
}
