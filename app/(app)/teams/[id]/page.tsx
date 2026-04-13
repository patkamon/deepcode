import Link from "next/link";
import { getServerSession } from "next-auth";
import { notFound, redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { DeleteTeamButton } from "@/components/teams/delete-team-button";
import { InviteMemberButton } from "@/components/teams/invite-member-button";
import {
  MemberRoleBadge,
  MemberRoleSelect,
} from "@/components/teams/member-role-select";
import { TeamAdminPanel } from "@/components/teams/team-admin-panel";
import { authOptions } from "@/lib/auth";
import { getTeamForUser } from "@/lib/queries/teams";

type PageProps = { params: Promise<{ id: string }> };

export default async function TeamDetailPage({ params }: PageProps) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { id } = await params;
  const result = await getTeamForUser(id, session.user.id);
  if (!result) {
    notFound();
  }

  const { team, role } = result;
  const isAdmin = role === "admin";

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/teams"
            className="text-sm font-medium text-blue-600 hover:underline"
          >
            ← All teams
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900">
            {team.name}
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Your role:{" "}
            <Badge variant={isAdmin ? "team" : "neutral"}>{role}</Badge>
          </p>
        </div>
        {isAdmin ? (
          <div className="flex flex-wrap items-center gap-2">
            <InviteMemberButton teamId={team.id} />
            <TeamAdminPanel teamId={team.id} members={team.members} />
            <DeleteTeamButton teamId={team.id} teamName={team.name} />
          </div>
        ) : null}
      </div>

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
          Members
        </h2>
        <div className="mt-3 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium uppercase text-zinc-500">
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {team.members.map((m) => (
                <tr key={m.userId}>
                  <td className="px-4 py-3 font-medium text-zinc-900">
                    {m.name}
                  </td>
                  <td className="px-4 py-3 text-zinc-600">{m.email}</td>
                  <td className="px-4 py-3">
                    {isAdmin ? (
                      <MemberRoleSelect
                        teamId={team.id}
                        members={team.members}
                        member={m}
                      />
                    ) : (
                      <MemberRoleBadge role={m.role} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
