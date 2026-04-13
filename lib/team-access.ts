import mongoose from "mongoose";
import { Team } from "@/models/Team";
import { findMember } from "@/lib/team-helpers";

export async function loadTeamAsAdmin(teamId: string, userId: string) {
  if (!mongoose.Types.ObjectId.isValid(teamId)) {
    return { error: "Invalid team id" as const, status: 400 as const };
  }
  const team = await Team.findById(teamId);
  if (!team) {
    return { error: "Team not found" as const, status: 404 as const };
  }
  const member = findMember(team, userId);
  if (!member || member.role !== "admin") {
    return { error: "Forbidden" as const, status: 403 as const };
  }
  return { team };
}
