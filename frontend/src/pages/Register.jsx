import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ALLERGY_GROUPS } from "../utils/healthInsights";
import { computeUserId } from "../utils/userSession";

function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", allergies: [] });

  const toggleAllergy = (item) => {
    setForm((prev) => ({
      ...prev,
      allergies: prev.allergies.includes(item)
        ? prev.allergies.filter((a) => a !== item)
        : [...prev.allergies, item],
    }));
  };

  const toggleGroup = (groupItems) => {
    setForm((prev) => {
      const selected = new Set(prev.allergies);
      const allSelected = groupItems.every((item) => selected.has(item));
      groupItems.forEach((item) => {
        if (allSelected) {
          selected.delete(item);
        } else {
          selected.add(item);
        }
      });
      return { ...prev, allergies: [...selected] };
    });
  };

  const submit = (e) => {
    e.preventDefault();
    const normalizedEmail = (form.email || "demo@food.ai").trim().toLowerCase();
    localStorage.setItem(
      "fa_user",
      JSON.stringify({
        id: computeUserId(normalizedEmail),
        name: form.name || "User",
        email: normalizedEmail,
        allergies: form.allergies,
      })
    );
    navigate("/analyze");
  };

  return (
    <main className="app-shell-bg grid min-h-screen place-items-center p-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white/95 p-6 shadow-xl backdrop-blur">
        <h1 className="text-2xl font-bold text-slate-900">Create Account</h1>

        <label className="mt-5 block text-sm font-medium text-slate-700">Name</label>
        <input
          required
          value={form.name}
          onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none ring-teal-500 focus:ring"
        />

        <label className="mt-4 block text-sm font-medium text-slate-700">Email</label>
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

        <label className="mt-4 block text-sm font-medium text-slate-700">Select Allergies</label>
        <div className="mt-2 space-y-3 rounded-lg border border-slate-200 p-3">
          {ALLERGY_GROUPS.map((group) => (
            <div key={group.label} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-800">{group.label}</h3>
                <button
                  type="button"
                  onClick={() => toggleGroup(group.items)}
                  className="rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white"
                >
                  Toggle group
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {group.items.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleAllergy(item)}
                    className={`rounded-full border px-3 py-1 text-sm ${form.allergies.includes(item) ? "border-red-600 bg-red-500 text-white" : "border-slate-300 bg-white text-slate-700"}`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <p className="mt-2 text-xs text-slate-500">Select only the ingredients you actually react to. These selections are used for packed-food allergy detection.</p>

        <button className="mt-6 w-full rounded-lg bg-teal-600 px-4 py-2 font-semibold text-white hover:bg-teal-700">
          Register
        </button>

        <p className="mt-4 text-sm text-slate-600">
          Already have an account? <Link className="font-semibold text-teal-700" to="/login">Login</Link>
        </p>
      </form>
    </main>
  );
}

export default Register;
