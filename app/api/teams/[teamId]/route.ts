import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireUserId } from "@/lib/session";
import { findMember } from "@/lib/team-helpers";
import { Assignment } from "@/models/Assignment";
import { Team } from "@/models/Team";
import { User } from "@/models/User";

type RouteContext = { params: Promise<{ teamId: string }> };

export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireUserId();
  if (auth.error) return auth.error;

  const { teamId } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(teamId)) {
    return NextResponse.json({ error: "Invalid team id" }, { status: 400 });
  }

  await connectDB();
  const teamObjectId = new mongoose.Types.ObjectId(teamId);
  const team = await Team.findById(teamObjectId);
  if (!team) {
    return NextResponse.json({ error: "Team not found" }, { status: 404 });
  }

  const requester = findMember(team, auth.userId);
  if (!requester || requester.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await Assignment.deleteMany({ teamId: teamObjectId });
  await User.updateMany(
    { teams: teamObjectId },
    { $pull: { teams: teamObjectId } }
  );
  await Team.deleteOne({ _id: teamObjectId });

  return NextResponse.json({ ok: true });
}
