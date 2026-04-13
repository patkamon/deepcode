import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { listTeamsForUser } from "@/lib/queries/teams";

export default async function TeamsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  const teams = await listTeamsForUser(session.user.id);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Teams
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Teams you belong to. Open a team to manage members and assignments.
        </p>
      </div>

      <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        {teams.length === 0 ? (
          <li className="px-4 py-10 text-center text-sm text-zinc-500">
            You are not in any team yet. Ask an admin to invite you, or create
            one via the API.
          </li>
        ) : (
          teams.map((t) => (
            <li key={t.id}>
              <Link
                href={`/teams/${t.id}`}
                className="flex items-center justify-between px-4 py-4 transition hover:bg-zinc-50"
              >
                <span className="font-medium text-zinc-900">{t.name}</span>
                <span className="text-sm text-zinc-500">
                  {t.members.length} member
                  {t.members.length === 1 ? "" : "s"} →
                </span>
              </Link>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
