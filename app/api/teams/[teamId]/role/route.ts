import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireUserId } from "@/lib/session";
import { adminCount, findMember } from "@/lib/team-helpers";
import { Team } from "@/models/Team";

const roleSchema = z.object({
  userId: z.string().trim().min(1, "userId is required"),
  role: z.enum(["admin", "user"]),
});

type RouteContext = { params: Promise<{ teamId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireUserId();
  if (auth.error) return auth.error;

  const { teamId } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(teamId)) {
    return NextResponse.json({ error: "Invalid team id" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = roleSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues.map((i) => i.message).join(", ");
    return NextResponse.json({ error: message }, { status: 400 });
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

  if (!mongoose.Types.ObjectId.isValid(parsed.data.userId)) {
    return NextResponse.json({ error: "Invalid user id" }, { status: 400 });
  }

  const member = findMember(team, parsed.data.userId);
  if (!member) {
    return NextResponse.json({ error: "Member not found on this team" }, { status: 404 });
  }

  if (member.role === "admin" && parsed.data.role === "user") {
    if (adminCount(team) <= 1) {
      return NextResponse.json(
        { error: "Cannot remove the last admin from the team" },
        { status: 400 }
      );
    }
  }

  member.role = parsed.data.role;
  await team.save();

  return NextResponse.json({
    team: {
      id: team._id.toString(),
      name: team.name,
      members: team.members.map((m) => ({
        userId: m.userId.toString(),
        role: m.role,
      })),
    },
  });
}
