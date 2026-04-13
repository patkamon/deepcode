import Image from "next/image";
import Link from "next/link";
import { NavLinks } from "@/components/app/nav-links";
import { SignOutButton } from "@/components/sign-out-button";

export function AppShell({
  children,
  user,
}: {
  children: React.ReactNode;
  user: { name?: string | null; email?: string | null };
}) {
  const initial = (user.name ?? user.email ?? "?")
    .split(/\s+/)
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex min-h-screen flex-col bg-zinc-100 md:flex-row">
      <aside className="border-b border-zinc-200 bg-zinc-50 md:w-56 md:border-b-0 md:border-r">
        <div className="flex h-14 items-center gap-2 px-4 md:h-auto md:flex-col md:items-stretch md:gap-6 md:px-3 md:py-6">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 font-semibold text-zinc-900"
          >
            <Image
              src="/logo.png"
              alt=""
              width={36}
              height={36}
              className="rounded-lg"
            />
            <span>DeepCode</span>
          </Link>
          <NavLinks />
        </div>
      </aside>

      <div className="flex min-h-screen flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-end gap-3 border-b border-zinc-200 bg-white px-4">
          <div className="flex items-center gap-2 text-sm text-zinc-600">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white"
              aria-hidden
            >
              {initial}
            </span>
            <span className="hidden sm:inline">
              {user.name ?? user.email}
            </span>
          </div>
          <SignOutButton />
        </header>
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
