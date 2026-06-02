import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ALLERGY_GROUPS } from "../utils/healthInsights";
import { getCurrentUser, saveCurrentUser } from "../utils/userSession";

function Profile() {
  const navigate = useNavigate();
  const current = getCurrentUser();
  const [name, setName] = useState(current.name || "");
  const [email, setEmail] = useState(current.email || "");
  const [allergies, setAllergies] = useState(Array.isArray(current.allergies) ? current.allergies : []);
  const [message, setMessage] = useState("");

  const toggleAllergy = (item) => {
    setAllergies((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]));
  };

  const toggleGroup = (items) => {
    setAllergies((prev) => {
      const next = new Set(prev);
      const allSelected = items.every((item) => next.has(item));
      items.forEach((item) => {
        if (allSelected) next.delete(item);
        else next.add(item);
      });
      return [...next];
    });
  };

  const initials = useMemo(() => (name || email || "U").trim().slice(0, 1).toUpperCase(), [name, email]);

  const save = (e) => {
    e.preventDefault();
    const next = {
      ...current,
      name: name || current.name || "User",
      email: (email || current.email || "demo@food.ai").trim().toLowerCase(),
      allergies,
    };
    saveCurrentUser(next);
    setMessage("Profile saved.");
    navigate("/dashboard");
  };

  return (
    <main className="mx-auto max-w-6xl p-6">
      <div className="rounded-3xl bg-white p-6 shadow-xl">
        <div className="flex items-center gap-4">
          <div className="grid h-14 w-14 place-items-center rounded-full bg-slate-900 text-xl font-bold text-white">{initials}</div>
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Profile</h1>
            <p className="text-slate-600">Edit name, email, and allergy preferences used in packed scan detection.</p>
          </div>
        </div>

        <form onSubmit={save} className="mt-6 grid gap-4 lg:grid-cols-[320px_1fr]">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <label className="block text-sm font-medium text-slate-700">Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
            <label className="mt-4 block text-sm font-medium text-slate-700">Email</label>
            <input value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
            <p className="mt-4 text-sm text-slate-600">Selected allergies: {allergies.length ? allergies.join(", ") : "none"}</p>
            {message && <p className="mt-3 rounded-lg bg-emerald-50 p-2 text-sm text-emerald-700">{message}</p>}
            <div className="mt-4 flex gap-2">
              <button className="rounded-lg bg-teal-600 px-4 py-2 font-semibold text-white">Save Profile</button>
              <Link to="/dashboard" className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700">Cancel</Link>
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            {ALLERGY_GROUPS.map((group) => (
              <div key={group.label} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-bold text-slate-900">{group.label}</h2>
                    <p className="text-xs text-slate-500">Tap a group or individual items</p>
                  </div>
                  <button type="button" onClick={() => toggleGroup(group.items)} className="rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white">
                    Toggle group
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {group.items.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleAllergy(item)}
                      className={`rounded-full border px-3 py-1 text-sm ${allergies.includes(item) ? "border-red-600 bg-red-500 text-white" : "border-slate-300 bg-white text-slate-700"}`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </form>
      </div>
    </main>
  );
}

export default Profile;
