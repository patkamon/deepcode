import mongoose from "mongoose";

type MemberEntry = {
  userId: mongoose.Types.ObjectId;
  role: "admin" | "user";
};

type TeamWithMembers = { members: MemberEntry[] };

export function findMember(
  team: TeamWithMembers,
  userId: string
): MemberEntry | undefined {
  return team.members.find((m) => m.userId.toString() === userId);
}

export function adminCount(team: TeamWithMembers): number {
  return team.members.filter((m) => m.role === "admin").length;
}
