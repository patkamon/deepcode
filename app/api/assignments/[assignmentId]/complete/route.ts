import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { findMember } from "@/lib/team-helpers";
import { Assignment } from "@/models/Assignment";
import { Team } from "@/models/Team";
import { requireUserId } from "@/lib/session";

const patchSchema = z.object({
  completed: z.boolean(),
});

type RouteContext = { params: Promise<{ assignmentId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireUserId();
  if (auth.error) return auth.error;

  const { assignmentId } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(assignmentId)) {
    return NextResponse.json({ error: "Invalid assignment id" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues.map((i) => i.message).join(", ");
    return NextResponse.json({ error: message }, { status: 400 });
  }

  await connectDB();

  const assignment = await Assignment.findById(assignmentId);
  if (!assignment) {
    return NextResponse.json({ error: "Assignment not found" }, { status: 404 });
  }

  const isAssignee = assignment.userId.toString() === auth.userId;
  const team = await Team.findById(assignment.teamId);
  if (!team) {
    return NextResponse.json({ error: "Team not found" }, { status: 404 });
  }
  const member = findMember(team, auth.userId);
  const isAdmin = member?.role === "admin";

  if (!isAssignee && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  assignment.completed = parsed.data.completed;
  assignment.completedAt = parsed.data.completed ? new Date() : null;
  await assignment.save();

  return NextResponse.json({
    assignment: {
      id: assignment._id.toString(),
      completed: assignment.completed,
      completedAt: assignment.completedAt
        ? assignment.completedAt.toISOString()
        : null,
    },
  });
}
