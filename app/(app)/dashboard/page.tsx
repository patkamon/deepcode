import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { AssignmentsTable } from "@/components/dashboard/assignments-table";
import { CreateTeamButton } from "@/components/teams/create-team-button";
import { authOptions } from "@/lib/auth";
import {
  getAdminTeamIds,
  listMemberFilterOptions,
  queryAssignments,
} from "@/lib/queries/assignments";
import { listTeamsForUser } from "@/lib/queries/teams";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  const uid = session.user.id;

  const adminTeamIds = await getAdminTeamIds(uid);

  const [assignments, teams, memberOptions] = await Promise.all([
    queryAssignments({
      viewerUserId: uid,
      adminTeamIds,
      completed: "all",
    }),
    listTeamsForUser(uid),
    listMemberFilterOptions(uid),
  ]);

  const teamOptions = teams.map((t) => ({ id: t.id, name: t.name }));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Assignments
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Your tasks and, for teams you admin, everyone&apos;s assignments.
          </p>
        </div>
        <CreateTeamButton />
      </div>

      <AssignmentsTable
        initialRows={assignments}
        teamOptions={teamOptions}
        memberOptions={memberOptions}
        sessionUserId={uid}
        adminTeamIds={adminTeamIds.map((x) => x.toString())}
      />
    </div>
  );
}
