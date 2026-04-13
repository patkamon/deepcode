import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Assignment } from "@/models/Assignment";
import { Team } from "@/models/Team";
import { User } from "@/models/User";

export type AssignmentListItem = {
  id: string;
  teamId: string;
  teamName: string | null;
  assigneeId: string;
  assigneeName: string;
  assigneeEmail: string;
  problem: {
    title: string;
    slug: string;
    difficulty: "easy" | "medium" | "hard";
    url: string;
  };
  deadline: string;
  completed: boolean;
  completedAt: string | null;
};

export type AssignmentQueryInput = {
  viewerUserId: string;
  /** When set, skips an extra DB round-trip (same IDs from `getAdminTeamIds`). */
  adminTeamIds?: mongoose.Types.ObjectId[];
  teamId?: string;
  assigneeId?: string;
  completed?: "true" | "false" | "all";
  deadlineFrom?: string;
  deadlineTo?: string;
};

/** Teams where the user is an admin (for dashboard permissions). */
export async function getAdminTeamIds(
  viewerUserId: string
): Promise<mongoose.Types.ObjectId[]> {
  await connectDB();
  const viewer = new mongoose.Types.ObjectId(viewerUserId);
  const teams = await Team.find({
    members: { $elemMatch: { userId: viewer, role: "admin" } },
  })
    .select("_id")
    .lean();
  return teams.map((t) => t._id as mongoose.Types.ObjectId);
}

/** Distinct members from teams the viewer admins (+ self) for member filter dropdown. */
export async function listMemberFilterOptions(viewerUserId: string) {
  await connectDB();
  const viewer = new mongoose.Types.ObjectId(viewerUserId);
  const map = new Map<
    string,
    { id: string; name: string; email: string }
  >();

  const adminTeams = await Team.find({
    members: { $elemMatch: { userId: viewer, role: "admin" } },
  })
    .populate("members.userId", "name email")
    .lean();

  for (const team of adminTeams) {
    const members = team.members as unknown as Array<{
      userId: { _id: mongoose.Types.ObjectId; name: string; email: string };
    }>;
    for (const m of members) {
      const id = m.userId._id.toString();
      map.set(id, {
        id,
        name: m.userId.name,
        email: m.userId.email,
      });
    }
  }

  const self = await User.findById(viewer).select("name email").lean();
  if (self) {
    map.set(viewerUserId, {
      id: viewerUserId,
      name: self.name,
      email: self.email,
    });
  }

  return Array.from(map.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
}

async function assertViewerCanAccessTeam(
  viewerUserId: string,
  teamId: string
): Promise<boolean> {
  const count = await Team.countDocuments({
    _id: new mongoose.Types.ObjectId(teamId),
    "members.userId": new mongoose.Types.ObjectId(viewerUserId),
  });
  return count > 0;
}

export async function queryAssignments(
  input: AssignmentQueryInput
): Promise<AssignmentListItem[]> {
  await connectDB();
  const viewer = new mongoose.Types.ObjectId(input.viewerUserId);

  const adminTeamIds =
    input.adminTeamIds ?? (await getAdminTeamIds(input.viewerUserId));

  const visibility: Record<string, unknown> = {
    $or: [
      { userId: viewer },
      ...(adminTeamIds.length ? [{ teamId: { $in: adminTeamIds } }] : []),
    ],
  };

  const and: Record<string, unknown>[] = [visibility];

  if (input.teamId) {
    if (!mongoose.Types.ObjectId.isValid(input.teamId)) {
      return [];
    }
    const ok = await assertViewerCanAccessTeam(
      input.viewerUserId,
      input.teamId
    );
    if (!ok) return [];
    and.push({ teamId: new mongoose.Types.ObjectId(input.teamId) });
  }

  if (input.assigneeId) {
    if (!mongoose.Types.ObjectId.isValid(input.assigneeId)) {
      return [];
    }
    and.push({ userId: new mongoose.Types.ObjectId(input.assigneeId) });
  }

  if (input.completed === "true") {
    and.push({ completed: true });
  } else if (input.completed === "false") {
    and.push({ completed: false });
  }

  const deadlineCond: { $gte?: Date; $lte?: Date } = {};
  if (input.deadlineFrom) {
    const from = new Date(input.deadlineFrom);
    if (!Number.isNaN(from.getTime())) deadlineCond.$gte = from;
  }
  if (input.deadlineTo) {
    const to = new Date(input.deadlineTo);
    if (!Number.isNaN(to.getTime())) deadlineCond.$lte = to;
  }
  if (Object.keys(deadlineCond).length) {
    and.push({ deadline: deadlineCond });
  }

  const filter: Record<string, unknown> =
    and.length === 1 ? and[0]! : { $and: and };

  const rows = await Assignment.find(filter as never)
    .populate("teamId", "name")
    .populate("userId", "name email")
    .sort({ deadline: 1 })
    .lean();

  return rows.map((a) => {
    const team = a.teamId as unknown as {
      _id: mongoose.Types.ObjectId;
      name: string;
    } | null;
    const assignee = a.userId as unknown as {
      _id: mongoose.Types.ObjectId;
      name: string;
      email: string;
    };
    return {
      id: a._id.toString(),
      teamId: team?._id?.toString() ?? String(a.teamId),
      teamName: team?.name ?? null,
      assigneeId: assignee._id.toString(),
      assigneeName: assignee.name,
      assigneeEmail: assignee.email,
      problem: a.problem as AssignmentListItem["problem"],
      deadline: (a.deadline as Date).toISOString(),
      completed: a.completed,
      completedAt: a.completedAt
        ? (a.completedAt as Date).toISOString()
        : null,
    };
  });
}

/** @deprecated use queryAssignments — kept for gradual migration */
export async function listAssignmentsForUser(
  userId: string,
  query: { teamId?: string; completed?: "true" | "false" | "all" }
): Promise<AssignmentListItem[]> {
  return queryAssignments({
    viewerUserId: userId,
    teamId: query.teamId,
    completed: query.completed ?? "all",
  });
}
