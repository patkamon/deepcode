import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/sign-out-button";
import { authOptions } from "@/lib/auth";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  return (
    <div className="mx-auto flex min-h-full max-w-2xl flex-1 flex-col gap-6 px-6 py-12">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900">Dashboard</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Signed in as{" "}
            <span className="font-medium text-zinc-800">
              {session.user.email}
            </span>
          </p>
        </div>
        <SignOutButton />
      </div>
      <p className="text-sm text-zinc-500">
        Assignment table and filters will go here in a later step.
      </p>
      <Link href="/" className="text-sm font-medium text-blue-600 hover:underline">
        ← Home
      </Link>
    </div>
  );
}
