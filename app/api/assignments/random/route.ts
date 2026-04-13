import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { fetchRandomProblem, pickDifficulty } from "@/lib/leetcode";
import { Assignment, type AssignmentProblem } from "@/models/Assignment";
import { loadTeamAsAdmin } from "@/lib/team-access";
import { findMember } from "@/lib/team-helpers";
import { requireUserId } from "@/lib/session";

const randomSchema = z.object({
  teamId: z.string().trim().min(1),
  userIds: z.array(z.string().trim().min(1)).min(1),
  deadline: z.string().refine((s) => !Number.isNaN(Date.parse(s)), {
    message: "Invalid deadline date",
  }),
  weights: z
    .object({
      easy: z.number().min(0).optional(),
      medium: z.number().min(0).optional(),
      hard: z.number().min(0).optional(),
    })
    .optional(),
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

  const parsed = randomSchema.safeParse(body);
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

  const deadline = new Date(parsed.data.deadline);
  const assignerId = new mongoose.Types.ObjectId(auth.userId);
  const teamObjectId = new mongoose.Types.ObjectId(parsed.data.teamId);
  const weights = parsed.data.weights ?? {};

  const created: Array<{
    id: string;
    userId: string;
    difficulty: string;
    problem: AssignmentProblem;
  }> = [];

  for (const uid of parsed.data.userIds) {
    if (!mongoose.Types.ObjectId.isValid(uid)) {
      return NextResponse.json({ error: `Invalid user id: ${uid}` }, { status: 400 });
    }
    const member = findMember(team, uid);
    if (!member) {
      return NextResponse.json(
        { error: `User ${uid} is not a member of this team` },
        { status: 400 }
      );
    }

    const difficulty = pickDifficulty(weights);
    let problem;
    try {
      problem = await fetchRandomProblem(difficulty);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to fetch problem";
      return NextResponse.json({ error: msg }, { status: 502 });
    }

    const doc = await Assignment.create({
      teamId: teamObjectId,
      userId: new mongoose.Types.ObjectId(uid),
      problem,
      assignedBy: assignerId,
      deadline,
      completed: false,
      completedAt: null,
    });

    created.push({
      id: doc._id.toString(),
      userId: uid,
      difficulty: problem.difficulty,
      problem: doc.problem,
    });
  }

  return NextResponse.json(
    {
      assignments: created.map((a) => ({
        id: a.id,
        userId: a.userId,
        difficulty: a.difficulty,
        problem: a.problem,
        deadline: deadline.toISOString(),
      })),
    },
    { status: 201 }
  );
}
