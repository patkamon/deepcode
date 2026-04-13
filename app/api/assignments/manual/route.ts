import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { fetchProblemBySlug } from "@/lib/leetcode";
import type { AssignmentProblem } from "@/models/Assignment";
import { Assignment } from "@/models/Assignment";
import { loadTeamAsAdmin } from "@/lib/team-access";
import { findMember } from "@/lib/team-helpers";
import { requireUserId } from "@/lib/session";

const problemSchema = z.object({
  title: z.string().trim().min(1),
  slug: z.string().trim().min(1),
  difficulty: z.enum(["easy", "medium", "hard"]),
  url: z.string().url(),
});

const manualSchema = z
  .object({
    teamId: z.string().trim().min(1),
    userId: z.string().trim().min(1),
    deadline: z.string().refine((s) => !Number.isNaN(Date.parse(s)), {
      message: "Invalid deadline date",
    }),
    problem: problemSchema.optional(),
    slug: z.string().trim().min(1).optional(),
  })
  .refine((d) => d.problem != null || d.slug != null, {
    message: "Provide either problem (full object) or slug to resolve from LeetCode API",
  });

export async function POST(request: Request) {
  const auth = await requireUserId();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = manualSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues.map((i) => i.message).join(", ");
    return NextResponse.json({ error: message }, { status: 400 });
  }

  await connectDB();

  const access = await loadTeamAsAdmin(parsed.data.teamId, auth.userId);
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const { team } = access;

  if (!mongoose.Types.ObjectId.isValid(parsed.data.userId)) {
    return NextResponse.json({ error: "Invalid user id" }, { status: 400 });
  }

  const targetMember = findMember(team, parsed.data.userId);
  if (!targetMember) {
    return NextResponse.json(
      { error: "User is not a member of this team" },
      { status: 400 }
    );
  }

  let problem: AssignmentProblem;
  if (parsed.data.problem) {
    problem = parsed.data.problem;
  } else {
    try {
      problem = await fetchProblemBySlug(parsed.data.slug!);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to load problem";
      return NextResponse.json({ error: msg }, { status: 400 });
    }
  }

  const deadline = new Date(parsed.data.deadline);
  const assignerId = new mongoose.Types.ObjectId(auth.userId);
  const assigneeId = new mongoose.Types.ObjectId(parsed.data.userId);
  const teamObjectId = new mongoose.Types.ObjectId(parsed.data.teamId);

  const doc = await Assignment.create({
    teamId: teamObjectId,
    userId: assigneeId,
    problem,
    assignedBy: assignerId,
    deadline,
    completed: false,
    completedAt: null,
  });

  return NextResponse.json(
    {
      assignment: {
        id: doc._id.toString(),
        teamId: doc.teamId.toString(),
        userId: doc.userId.toString(),
        problem: doc.problem,
        assignedBy: doc.assignedBy.toString(),
        deadline: doc.deadline.toISOString(),
        completed: doc.completed,
        completedAt: doc.completedAt,
      },
    },
    { status: 201 }
  );
}
