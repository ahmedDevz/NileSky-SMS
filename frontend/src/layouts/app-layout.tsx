import * as React from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ChevronDown,
  ClipboardList,
  FlaskConical,
  GitPullRequest,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Megaphone,
  Menu,
  Settings,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/services/api";
import { cn, initials } from "@/lib/utils";

const navItems = [
  { to: "/overview", label: "Overview", icon: LayoutDashboard, permission: null },
  { to: "/reports", label: "Safety Reporting", icon: ClipboardList, permission: null },
  { to: "/hazards", label: "Hazards & Risks", icon: ShieldAlert, permission: null },
  { to: "/actions", label: "Safety Actions", icon: ListChecks, permission: null },
  { to: "/changes", label: "Management of Change", icon: GitPullRequest, permission: "moc:read" },
  { to: "/assurance", label: "Safety Assurance", icon: Activity, permission: null },
  { to: "/promotion", label: "Safety Promotion", icon: Megaphone, permission: null },
];

const pageTitles: Record<string, string> = {
  "/overview": "Overview",
  "/reports": "Safety Reporting",
  "/hazards": "Hazards & Risks",
  "/actions": "Safety Actions",
  "/changes": "Management of Change",
  "/assurance": "Safety Assurance",
  "/promotion": "Safety Promotion",
  "/admin": "Administration",
  "/audit-trail": "Audit trail",
};

export function AppLayout() {
  const { user, logout, hasPermission } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [userMenu, setUserMenu] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);

  const dashboard = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: () => api.dashboard.summary(),
    staleTime: 60_000,
  });

  React.useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setUserMenu(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  React.useEffect(() => {
    setMobileOpen(false);
    setUserMenu(false);
  }, [location.pathname]);

  const canAccessAdmin = hasPermission("user:manage");
  const canAccessAudit = hasPermission("auditlog:read");
  const visibleNav = navItems.filter((item) => !item.permission || hasPermission(item.permission));
  const mode = dashboard.data?.data_mode;
  const isDemo = mode === "demo" || dashboard.data?.is_demo_data_present;
  const rootPath = "/" + location.pathname.split("/")[1];
  const pageTitle =
    location.pathname.startsWith("/hazards/") ? "Hazard detail"
    : location.pathname.startsWith("/reports/") ? "Report detail"
    : location.pathname.startsWith("/actions/") ? "Action detail"
    : location.pathname.startsWith("/changes/") ? "Change detail"
    : pageTitles[rootPath] ?? "NileSky SMS";

  const sidebar = (
    <div className="flex h-full flex-col bg-slate-950">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <Brand light />
        <button className="rounded p-1 text-slate-400 hover:text-white lg:hidden" onClick={() => setMobileOpen(false)}>
          <X className="h-5 w-5" />
        </button>
      </div>
      <nav className="scrollbar-thin flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">SMS Workspace</p>
        {visibleNav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-white/10 text-white shadow-sm"
                  : "text-slate-400 hover:bg-white/5 hover:text-slate-100",
              )
            }
          >
            <item.icon className="h-4 w-4 shrink-0" />
            {item.label}
          </NavLink>
        ))}
        {canAccessAdmin || canAccessAudit ? (
          <>
            <p className="px-3 pb-2 pt-5 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Governance</p>
            {canAccessAdmin ? (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                    isActive ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-slate-100",
                  )
                }
              >
                <Settings className="h-4 w-4 shrink-0" />
                Administration
              </NavLink>
            ) : null}
            {canAccessAudit ? (
              <NavLink
                to="/audit-trail"
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                    isActive ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-slate-100",
                  )
                }
              >
                <History className="h-4 w-4 shrink-0" />
                Audit trail
              </NavLink>
            ) : null}
          </>
        ) : null}
      </nav>
      <div className="border-t border-white/10 p-4">
        <div className="rounded-lg bg-white/5 p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            Academic prototype
          </div>
          <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">
            NileSky Maintenance Services is a fictional organization. This system is not ECAA-approved or an
            operational SMS.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 animate-slide-in">{sidebar}</aside>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              className="rounded-md p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{pageTitle}</p>
              <p className="hidden text-[11px] text-slate-400 sm:block">
                {new Date().toLocaleDateString("en-GB", {
                  weekday: "long",
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                })}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {mode ? (
              isDemo ? (
                <span className="hidden items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-amber-800 sm:flex">
                  <FlaskConical className="h-3 w-3" /> Demo data
                </span>
              ) : (
                <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 sm:flex">
                  <ShieldCheck className="h-3 w-3" /> Clean mode
                </span>
              )
            ) : null}
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setUserMenu((open) => !open)}
                className="flex items-center gap-2 rounded-lg border border-transparent px-1 py-1 text-left hover:border-slate-200 hover:bg-slate-50"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-100 text-xs font-bold text-primary-800">
                  {initials(user?.full_name)}
                </div>
                <div className="hidden md:block">
                  <p className="max-w-[150px] truncate text-xs font-semibold text-slate-800">{user?.full_name}</p>
                  <p className="max-w-[150px] truncate text-[10px] text-slate-500">{user?.role_label}</p>
                </div>
                <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 md:block" />
              </button>
              {userMenu ? (
                <div className="absolute right-0 mt-2 w-64 animate-fade-in rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg">
                  <div className="border-b border-slate-100 px-3 py-2.5">
                    <p className="text-sm font-semibold text-slate-900">{user?.full_name}</p>
                    <p className="text-xs text-slate-500">{user?.email}</p>
                    <p className="mt-1 text-[11px] font-medium text-primary-700">
                      {user?.role_label}
                      {user?.department_name ? ` · ${user.department_name}` : ""}
                    </p>
                  </div>
                  <button
                    onClick={logout}
                    className="mt-1 flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    <LogOut className="h-4 w-4" /> Sign out
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        {isDemo ? (
          <div className="border-b border-amber-200/80 bg-amber-50 px-4 py-2 sm:px-6">
            <div className="mx-auto flex max-w-7xl items-center gap-2 text-[11px] text-amber-900">
              <FlaskConical className="h-3.5 w-3.5 shrink-0" />
              <span>
                <strong className="font-semibold">Demonstration data mode.</strong> All operational records are
                fictional and clearly marked. They must not be interpreted as real aviation safety data.
              </span>
            </div>
          </div>
        ) : null}

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
