import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { History, LayoutDashboard, LogOut, Menu, MessageSquareText, FileText, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Logo } from "./Logo";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/documents", label: "Documents", icon: FileText, end: false },
  { to: "/chat", label: "Chat", icon: MessageSquareText, end: false },
  { to: "/history", label: "History", icon: History, end: false },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-4 pt-6">
        <Logo />
      </div>
      <nav aria-label="Main" className="flex-1 px-3">
        <ul className="space-y-0.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-control px-3 py-2.5 text-[0.9375rem] transition-colors ${
                    isActive ? "font-semibold text-ink" : "text-mute hover:bg-paper hover:text-ink"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className="size-[1.125rem] flex-none" aria-hidden="true" />
                    <span className={isActive ? "hl" : ""}>{label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="border-t border-rule px-5 py-4">
        <p className="truncate font-semibold">{user?.fullName}</p>
        <p className="truncate text-[0.8125rem] text-mute">{user?.email}</p>
        <button type="button" className="btn btn-ghost btn-sm -ml-3 mt-2" onClick={logout}>
          <LogOut className="size-4" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  );
}

export function Layout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const closeDrawer = () => {
    setDrawerOpen(false);
    menuButtonRef.current?.focus();
  };

  useEffect(() => {
    if (!drawerOpen) return;
    closeButtonRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  return (
    <div className="min-h-dvh lg:pl-60">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-rule bg-sheet lg:block">
        <SidebarContent />
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-rule bg-sheet px-4 lg:hidden">
        <Logo />
        <button
          ref={menuButtonRef}
          type="button"
          className="btn btn-ghost -mr-2 size-10 p-0"
          aria-label="Open menu"
          aria-expanded={drawerOpen}
          aria-controls="mobile-nav"
          onClick={() => setDrawerOpen(true)}
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
      </header>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/45" onClick={closeDrawer} aria-hidden="true" />
          <div id="mobile-nav" role="dialog" aria-modal="true" aria-label="Menu" className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-sheet">
            <button
              ref={closeButtonRef}
              type="button"
              className="btn btn-ghost absolute right-2 top-2 size-10 p-0"
              aria-label="Close menu"
              onClick={closeDrawer}
            >
              <X className="size-5" aria-hidden="true" />
            </button>
            <SidebarContent onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}

      <main id="main" tabIndex={-1} className="min-w-0 outline-none">
        <Outlet />
      </main>
    </div>
  );
}
