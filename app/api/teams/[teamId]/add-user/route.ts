import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireUserId } from "@/lib/session";
import { findMember } from "@/lib/team-helpers";
import { Team } from "@/models/Team";
import { User } from "@/models/User";

const addUserSchema = z
  .object({
    email: z.string().trim().email().optional(),
    userId: z.string().trim().optional(),
  })
  .refine((data) => data.email || data.userId, {
    message: "Provide email or userId",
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

  const parsed = addUserSchema.safeParse(body);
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

  let targetUser = null;
  if (parsed.data.email) {
    targetUser = await User.findOne({
      email: parsed.data.email.toLowerCase(),
    });
  } else if (parsed.data.userId) {
    if (!mongoose.Types.ObjectId.isValid(parsed.data.userId)) {
      return NextResponse.json({ error: "Invalid user id" }, { status: 400 });
    }
    targetUser = await User.findById(parsed.data.userId);
  }

  if (!targetUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const targetId = targetUser._id.toString();
  if (findMember(team, targetId)) {
    return NextResponse.json(
      { error: "User is already a member of this team" },
      { status: 409 }
    );
  }

  team.members.push({
    userId: targetUser._id,
    role: "user",
  });
  await team.save();

  await User.updateOne(
    { _id: targetUser._id },
    { $addToSet: { teams: team._id } }
  );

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
