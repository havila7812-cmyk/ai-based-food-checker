import { NavLink, useNavigate } from "react-router-dom";
import { BarChart3, Bot, Clock3, Home, ShieldCheck, Sparkles, SquarePen, UserCircle2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getCurrentUser } from "../utils/userSession";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: Home },
  { to: "/analyze", label: "Analyze", icon: SquarePen },
  { to: "/history", label: "History", icon: Clock3 },
  { to: "/insights", label: "Insights", icon: Sparkles },
  { to: "/health-impact", label: "Health Impact", icon: ShieldCheck },
  { to: "/reminder", label: "Reminder", icon: BarChart3 },
  { to: "/chat", label: "Chat AI", icon: Bot },
  { to: "/profile", label: "Profile", icon: UserCircle2 },
];

function AppShell({ children }) {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(localStorage.getItem("fa_theme") === "dark");
  const user = getCurrentUser();

  useEffect(() => {
    document.body.classList.toggle("dark-mode", darkMode);
    localStorage.setItem("fa_theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  const logout = () => {
    localStorage.removeItem("fa_user");
    sessionStorage.removeItem("fa_user");
    navigate("/login");
  };

  const initials = useMemo(() => {
    const name = String(user.name || user.email || "U").trim();
    return name.slice(0, 1).toUpperCase();
  }, [user]);

  return (
    <div className="app-shell-bg min-h-screen">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-700">Food Analyzer AI</p>
            <h1 className="text-lg font-bold text-slate-900">Food Intelligence Workspace</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              {darkMode ? "Light" : "Dark"}
            </button>
            <div className="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-2">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-slate-900 text-sm font-bold text-white">{initials}</span>
              <div className="hidden sm:block">
                <p className="text-xs font-semibold text-slate-700">{user.name || user.email || "Guest"}</p>
                <p className="text-[11px] text-slate-500">User ID: {user.id || "n/a"}</p>
              </div>
            </div>
            <button onClick={logout} className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-black">
              Logout
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 p-4 lg:grid-cols-[250px_1fr]">
        <aside className="rounded-3xl border border-slate-200 bg-white/90 p-3 shadow-sm backdrop-blur lg:sticky lg:top-24 lg:h-fit">
          <p className="px-3 pb-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Navigate</p>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-semibold transition ${isActive ? "bg-teal-600 text-white shadow" : "text-slate-700 hover:bg-slate-100"}`
                  }
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </aside>

        <main className="min-h-[calc(100vh-7rem)]">{children}</main>
      </div>
    </div>
  );
}

export default AppShell;
