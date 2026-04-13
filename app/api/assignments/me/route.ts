import { NextResponse } from "next/server";
import { z } from "zod";
import { queryAssignments } from "@/lib/queries/assignments";
import { requireUserId } from "@/lib/session";

const querySchema = z.object({
  teamId: z.string().optional(),
  assigneeId: z.string().optional(),
  completed: z.enum(["true", "false", "all"]).optional().default("all"),
  deadlineFrom: z.string().optional(),
  deadlineTo: z.string().optional(),
});

export async function GET(request: Request) {
  const auth = await requireUserId();
  if (auth.error) return auth.error;

  const url = new URL(request.url);
  const raw = {
    teamId: emptyToUndef(url.searchParams.get("teamId")),
    assigneeId:
      emptyToUndef(url.searchParams.get("assigneeId")) ??
      emptyToUndef(url.searchParams.get("userId")),
    completed: url.searchParams.get("completed") ?? "all",
    deadlineFrom: emptyToUndef(url.searchParams.get("deadlineFrom")),
    deadlineTo: emptyToUndef(url.searchParams.get("deadlineTo")),
  };

  const parsed = querySchema.safeParse(raw);
  if (!parsed.success) {
    const message = parsed.error.issues.map((i) => i.message).join(", ");
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const rows = await queryAssignments({
    viewerUserId: auth.userId,
    teamId: parsed.data.teamId,
    assigneeId: parsed.data.assigneeId,
    completed: parsed.data.completed,
    deadlineFrom: parsed.data.deadlineFrom,
    deadlineTo: parsed.data.deadlineTo,
  });

  return NextResponse.json({ assignments: rows });
}

function emptyToUndef(s: string | null): string | undefined {
  if (s == null || s === "") return undefined;
  return s;
}
