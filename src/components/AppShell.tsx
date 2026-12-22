"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { ChevronDown, LogOut, Settings } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, useIndicator } from "./ui";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/mock", label: "Mock tests" },
  { href: "/practice", label: "Practice" },
  { href: "/progress", label: "Progress" },
  { href: "/coach", label: "AI Coach" },
  { href: "/resources", label: "Resources" },
];

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={clsx("border-l-4 border-accent pl-2 text-[18px] font-black leading-none tracking-tight text-ink transition-[padding] duration-300 group-hover:pl-2.5", className)}>
      IELTS<span className="font-normal transition-colors duration-300 group-hover:text-brand"> Mock</span>
    </span>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const user = useSessionUser(path);
  const scrolled = useScrolled();
  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const activeHref = NAV.find((n) => isActive(n.href))?.href ?? "";
  const { box: deskBox, bar: deskBar } = useIndicator<HTMLElement>(activeHref);
  const { box: mobileBox, bar: mobileBar } = useIndicator<HTMLElement>(activeHref);
  // The exam screen is full-screen, like the real test; the sign-in page has no navigation.
  if (path.startsWith("/exam/") || path === "/login") return <>{children}</>;

  return (
    <div className="flex min-h-screen flex-col">
      <header className={clsx("sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur transition-shadow duration-300", scrolled && "shadow-[0_6px_20px_-12px_rgba(18,24,38,0.25)]")}>
        <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-6 px-5 md:px-8 xl:px-12">
          <Link href="/" aria-label="IELTS Mock home" className="group shrink-0">
            <Wordmark />
          </Link>
          <nav ref={deskBox} className="relative hidden h-full items-stretch md:flex" aria-label="Main">
            <span ref={deskBar} className="ind ind-line" aria-hidden />
            {NAV.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                data-active={isActive(href)}
                aria-current={isActive(href) ? "page" : undefined}
                className={clsx("group/nav flex items-center px-1 text-sm font-medium transition-colors duration-200", isActive(href) ? "text-brand" : "text-muted hover:text-ink")}
              >
                <span className={clsx("rounded-[4px] px-2.5 py-1.5 transition-colors duration-200", !isActive(href) && "group-hover/nav:bg-bg")}>{label}</span>
              </Link>
            ))}
          </nav>
          <div className="ml-auto">
            <AccountMenu user={user} />
          </div>
        </div>
        <nav ref={mobileBox} className="relative flex gap-1 overflow-x-auto border-t border-line px-3 md:hidden" aria-label="Main">
          <span ref={mobileBar} className="ind ind-line" style={{ bottom: 0 }} aria-hidden />
          {NAV.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              data-active={isActive(href)}
              aria-current={isActive(href) ? "page" : undefined}
              className={clsx("shrink-0 px-2.5 py-2 text-[13px] font-medium transition-colors", isActive(href) ? "text-brand" : "text-muted")}
            >
              {label}
            </Link>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-5 py-8 md:px-8 xl:px-12">
        <div key={path} className="page-in">
          {children}
        </div>
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-[1440px] flex-wrap justify-between gap-2 px-5 py-4 text-xs text-muted md:px-8 xl:px-12">
          <span>IELTS Mock: practice tests and AI feedback for your own preparation.</span>
          <span>Not affiliated with IELTS, the British Council, IDP or Cambridge. AI scores are estimates.</span>
        </div>
      </footer>
    </div>
  );
}

/** Account button with a small menu. Signing out takes two steps (menu, then confirm) so it can't happen by accident. */
function AccountMenu({ user }: { user: SessionUser | null }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  const name = user ? user.name || user.email.split("@")[0] : "Account";
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="group flex items-center gap-2 rounded-[5px] py-1 pl-1 pr-2 text-sm transition-colors hover:bg-bg"
      >
        <span className="grid size-8 place-items-center rounded-full bg-brand text-[13px] font-semibold text-white ring-0 ring-brand-100 transition-[box-shadow] duration-300 group-hover:ring-4" aria-hidden>
          {name[0].toUpperCase()}
        </span>
        <span className="hidden max-w-36 truncate font-medium sm:block">{name}</span>
        <ChevronDown className={clsx("size-4 text-muted transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="scale-in absolute right-0 origin-top-right top-full z-40 mt-1.5 w-64 rounded-md border border-line bg-surface py-1 shadow-[0_8px_24px_-12px_rgba(18,24,38,0.3)]">
          {user && (
            <div className="border-b border-line px-4 py-3">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
          )}
          <Link href="/settings" role="menuitem" onClick={() => setOpen(false)} className="group flex items-center gap-2.5 px-4 py-2 text-sm transition-colors hover:bg-bg">
            <Settings className="size-4 text-muted transition-transform duration-500 group-hover:rotate-90 group-hover:text-brand" aria-hidden /> Profile and settings
          </Link>
          {user && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                setConfirm(true);
              }}
              className="group flex w-full items-center gap-2.5 border-t border-line px-4 py-2 text-left text-sm transition-colors hover:bg-bg"
            >
              <LogOut className="size-4 text-muted transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-bad" aria-hidden /> Sign out…
            </button>
          )}
        </div>
      )}
      {confirm && (
        <div className="backdrop-in fixed inset-0 z-50 grid place-items-center bg-ink/50 p-4" role="alertdialog" aria-modal="true" aria-labelledby="signout-title" aria-describedby="signout-desc">
          <div className="scale-in w-full max-w-sm rounded-md border border-line bg-surface p-6 shadow-xl">
            <h2 id="signout-title" className="text-lg font-semibold">
              Sign out?
            </h2>
            <p id="signout-desc" className="mt-1.5 text-sm text-muted">
              Your results stay saved. You will need to sign in with Google again to see them.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              {/* Cancel gets the focus, so pressing Enter does not sign you out. */}
              <Button variant="secondary" autoFocus onClick={() => setConfirm(false)} disabled={busy}>
                Cancel
              </Button>
              <Button
                variant="danger"
                loading={busy}
                onClick={async () => {
                  setBusy(true);
                  await signOut();
                }}
              >
                Sign out
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

type SessionUser = { email: string; name?: string };

/** True once the page has scrolled, so the sticky header can show a shadow. */
function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 4);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return scrolled;
}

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
