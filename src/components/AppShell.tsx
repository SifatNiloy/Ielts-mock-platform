"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { BarChart3, ClipboardCheck, Dumbbell, GraduationCap, LayoutDashboard, Library, MessagesSquare, Settings } from "lucide-react";
import type { ReactNode } from "react";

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
  // The exam screen is full-screen, like the real test.
  if (path.startsWith("/exam/")) return <>{children}</>;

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
        <p className="px-3 text-xs text-faint">Local mode · no login</p>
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

