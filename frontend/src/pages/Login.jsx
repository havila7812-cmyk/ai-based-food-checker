import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { computeUserId } from "../utils/userSession";
import { getCurrentUser } from "../utils/userSession";

function Login() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "", remember: true });
  const [error, setError] = useState("");

  const submit = (e) => {
    e.preventDefault();
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email || "")) {
      setError("Enter a valid email.");
      return;
    }
    if ((form.password || "").length < 6) {
      setError("Password should be at least 6 characters.");
      return;
    }

    const existing = JSON.parse(localStorage.getItem("fa_user") || "{}");
    const email = (form.email || "demo@food.ai").trim().toLowerCase();
    const nextUser = {
      ...existing,
      email,
      id: computeUserId(email),
    };
    if (form.remember) {
      sessionStorage.removeItem("fa_user");
      localStorage.setItem("fa_user", JSON.stringify(nextUser));
    } else {
      localStorage.removeItem("fa_user");
      sessionStorage.setItem("fa_user", JSON.stringify(nextUser));
    }
    navigate("/analyze");
  };

  const existingProfile = (() => {
    const u = getCurrentUser();
    return (u.email || "").toLowerCase() === (form.email || "").toLowerCase() ? u : null;
  })();

  return (
    <main className="app-shell-bg grid min-h-screen place-items-center p-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white/95 p-6 shadow-xl backdrop-blur">
        <h1 className="text-2xl font-bold text-slate-900">Welcome Back</h1>
        <p className="mt-1 text-sm text-slate-600">Login to continue your food safety checks.</p>

        <label className="mt-5 block text-sm font-medium text-slate-700">Email</label>
        <input
          type="email"
          required
          value={form.email}
          onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none ring-teal-500 focus:ring"
        />

        <label className="mt-4 block text-sm font-medium text-slate-700">Password</label>
        <input
          type="password"
          required
          value={form.password}
          onChange={(e) => setForm((s) => ({ ...s, password: e.target.value }))}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none ring-teal-500 focus:ring"
        />

        <label className="mt-4 flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.remember}
            onChange={(e) => setForm((s) => ({ ...s, remember: e.target.checked }))}
          />
          Remember me
        </label>

        {existingProfile?.allergies?.length > 0 && (
          <p className="mt-3 rounded-lg bg-slate-50 p-2 text-xs text-slate-700">
            Saved allergies for this profile: {existingProfile.allergies.join(", ")}
          </p>
        )}

        {error && <p className="mt-3 rounded-lg bg-rose-50 p-2 text-sm text-rose-700">{error}</p>}

        <button className="mt-6 w-full rounded-lg bg-teal-600 px-4 py-2 font-semibold text-white hover:bg-teal-700">
          Login
        </button>

        <p className="mt-4 text-sm text-slate-600">
          New user? <Link className="font-semibold text-teal-700" to="/register">Create account</Link>
        </p>
      </form>
    </main>
  );
}

export default Login;
