import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Team } from "@/models/Team";

function memberUserIdString(m: {
  userId: unknown;
}): string {
  const u = m.userId as
    | mongoose.Types.ObjectId
    | { _id: mongoose.Types.ObjectId };
  if (u && typeof u === "object" && "_id" in u) {
    return (u as { _id: mongoose.Types.ObjectId })._id.toString();
  }
  return (u as mongoose.Types.ObjectId).toString();
}

export type TeamMemberRow = {
  userId: string;
  name: string;
  email: string;
  role: "admin" | "user";
};

export type TeamSummary = {
  id: string;
  name: string;
  members: TeamMemberRow[];
};

export async function listTeamsForUser(userId: string): Promise<TeamSummary[]> {
  await connectDB();
  const oid = new mongoose.Types.ObjectId(userId);
  const teams = await Team.find({ "members.userId": oid })
    .populate("members.userId", "name email")
    .sort({ name: 1 })
    .lean();

  return teams.map((t) => ({
    id: t._id.toString(),
    name: t.name,
    members: (t.members as unknown as Array<{
      userId: { _id: mongoose.Types.ObjectId; name: string; email: string };
      role: "admin" | "user";
    }>).map((m) => ({
      userId: m.userId._id.toString(),
      name: m.userId.name,
      email: m.userId.email,
      role: m.role,
    })),
  }));
}

export async function getTeamForUser(
  teamId: string,
  userId: string
): Promise<{ team: TeamSummary; role: "admin" | "user" } | null> {
  if (!mongoose.Types.ObjectId.isValid(teamId)) {
    return null;
  }
  await connectDB();
  const team = await Team.findById(teamId)
    .populate("members.userId", "name email")
    .lean();
  if (!team) {
    return null;
  }

  const members: TeamMemberRow[] = (
    team.members as unknown as Array<{
      userId: { _id: mongoose.Types.ObjectId; name: string; email: string };
      role: "admin" | "user";
    }>
  ).map((m) => ({
    userId: m.userId._id.toString(),
    name: m.userId.name,
    email: m.userId.email,
    role: m.role,
  }));

  const me = team.members.find((m) => memberUserIdString(m) === userId);
  if (!me) {
    return null;
  }

  return {
    team: {
      id: team._id.toString(),
      name: team.name,
      members,
    },
    role: me.role,
  };
}
