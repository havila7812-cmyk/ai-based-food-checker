import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";

const links = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/analyze", label: "Analyze" },
  { to: "/history", label: "History" },
  { to: "/insights", label: "Insights" },
  { to: "/health-impact", label: "Health Impact" },
  { to: "/reminder", label: "Reminder" },
  { to: "/chat", label: "AI Chat" },
];

function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = localStorage.getItem("fa_user");
  const [darkMode, setDarkMode] = useState(localStorage.getItem("fa_theme") === "dark");

  useEffect(() => {
    document.body.classList.toggle("dark-mode", darkMode);
    localStorage.setItem("fa_theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  const logout = () => {
    localStorage.removeItem("fa_user");
    navigate("/register");
  };

  if (!user && ["/", "/register", "/login"].includes(location.pathname)) {
    return null;
  }

  return (
    <nav className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <button className="text-lg font-semibold text-slate-900" onClick={() => navigate("/dashboard")}>
          Food Analyzer
        </button>

        <div className="flex items-center gap-2">
          {links.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                location.pathname === item.to
                  ? "bg-teal-600 text-white"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDarkMode((v) => !v)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            {darkMode ? "Light" : "Dark"}
          </button>
          <button
            onClick={logout}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
