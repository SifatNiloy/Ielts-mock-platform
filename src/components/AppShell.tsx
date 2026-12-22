"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { BarChart3, ClipboardCheck, Dumbbell, GraduationCap, LayoutDashboard, Library, LogOut, MessagesSquare, Settings } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/mock", label: "Mock tests", icon: ClipboardCheck },
  { href: "/practice", label: "Practice", icon: Dumbbell },
  { href: "/progress", label: "Progress", icon: BarChart3 },
  { href: "/coach", label: "AI Coach", icon: MessagesSquare },
  { href: "/resources", label: "Resources", icon: Library },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const user = useSessionUser(path);
  // The exam screen is full-screen, like the real test; the sign-in page has no navigation.
  if (path.startsWith("/exam/") || path === "/login") return <>{children}</>;

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-surface px-3 py-5 md:flex">
        <Link href="/" className="mb-6 flex items-center gap-2.5 px-3">
          <span className="grid size-9 place-items-center rounded-xl bg-brand text-white">
            <GraduationCap className="size-5" aria-hidden />
          </span>
          <span className="leading-tight">
            <span className="block text-[15px] font-semibold">IELTS Mock</span>
            <span className="block text-xs text-muted">Study-abroad prep</span>
          </span>
        </Link>
        <nav className="flex flex-1 flex-col gap-0.5" aria-label="Main">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-[background-color,color,transform] duration-150 hover:translate-x-0.5",
                  active ? "bg-brand-50 text-brand" : "text-muted hover:bg-bg hover:text-ink",
                )}
              >
                <Icon className="size-[18px] transition-transform duration-200 group-hover:scale-110" aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>
        {user && (
          <div className="mt-3 flex items-center gap-2.5 border-t border-line px-3 pt-4">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-semibold text-brand" aria-hidden>
              {(user.name || user.email)[0].toUpperCase()}
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-sm font-medium">{user.name || user.email.split("@")[0]}</span>
              <span className="block truncate text-xs text-muted">{user.email}</span>
            </span>
            <button onClick={() => void signOut()} title="Sign out" aria-label="Sign out" className="rounded-lg p-1.5 text-muted hover:bg-bg hover:text-ink">
              <LogOut className="size-4" aria-hidden />
            </button>
          </div>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-1 overflow-x-auto border-b border-line bg-surface px-3 py-2 md:hidden">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={clsx("flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium", active ? "bg-brand-50 text-brand" : "text-muted")}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </Link>
            );
          })}
          {user && (
            <button onClick={() => void signOut()} className="flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted">
              <LogOut className="size-4" aria-hidden /> Sign out
            </button>
          )}
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 md:px-8">
          <div key={path} className="page-in">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}


type SessionUser = { email: string; name?: string };

/** The signed-in account (null when sign-in is turned off, e.g. local use). */
function useSessionUser(path: string) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const skip = path === "/login";
  useEffect(() => {
    if (skip) return;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { user: SessionUser | null }) => setUser(d.user))
      .catch(() => {});
  }, [skip]);
  return user;
}

async function signOut() {
  await fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
  window.location.replace("/login");
}
