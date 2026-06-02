import { Link } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import API from "../services/api";
import { getCurrentUserId } from "../utils/userSession";
import { getCurrentUser } from "../utils/userSession";

function Dashboard() {
  const user = getCurrentUser();
  const [rows, setRows] = useState([]);

  useEffect(() => {
    API.get("/get-scans", { params: { user_id: getCurrentUserId() } })
      .then((res) => setRows(res.data.scans || []))
      .catch(() => setRows([]));
  }, []);

  const quick = useMemo(() => {
    const total = rows.length;
    const spoiled = rows.filter((r) => String(r.product_name || "").toLowerCase().includes("spoiled")).length;
    const fresh = rows.filter((r) => String(r.product_name || "").toLowerCase().includes("fresh")).length;
    const allergy = rows.filter((r) => r.is_allergy_risk).length;
    const latest = total ? rows[total - 1] : null;
    const freshPct = total ? Math.round((fresh / total) * 100) : 0;
    const spoiledPct = total ? Math.round((spoiled / total) * 100) : 0;
    return { total, fresh, spoiled, allergy, latest, freshPct, spoiledPct };
  }, [rows]);

  return (
    <main className="mx-auto max-w-6xl p-6">
      <section className="rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-lg backdrop-blur">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-700">Food Intelligence Dashboard</p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">Hi {user.name || "there"}</h1>
        <p className="mt-2 max-w-3xl text-slate-600">
          Upload a new food image, get freshness and ingredient risk insights, then review explainable AI and personalized health guidance.
        </p>
        <div className="mt-4 inline-flex rounded-full bg-slate-100 px-4 py-2 text-sm text-slate-700">
          User ID: {user.id || "n/a"}
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link to="/analyze" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-black">
            Quick Analyze
          </Link>
          {!!quick.latest && (
            <div className="rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-800">
              Latest warning: {quick.latest.is_allergy_risk ? "Allergy risk detected" : "No allergy alert"}
            </div>
          )}
        </div>
      </section>

      <section className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-white/90 p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Scans</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{quick.total}</p>
        </div>
        <div className="rounded-2xl bg-white/90 p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Fresh %</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700">{quick.freshPct}%</p>
        </div>
        <div className="rounded-2xl bg-white/90 p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Spoiled %</p>
          <p className="mt-1 text-2xl font-extrabold text-rose-700">{quick.spoiledPct}%</p>
        </div>
        <div className="rounded-2xl bg-white/90 p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Allergy Alerts</p>
          <p className="mt-1 text-2xl font-extrabold text-orange-700">{quick.allergy}</p>
        </div>
      </section>

      {!!quick.latest && (
        <section className="mt-4 rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Last Scan Result</h2>
          <p className="mt-2 text-sm text-slate-700">{quick.latest.product_name}</p>
          <p className="mt-1 text-sm text-slate-600">Mode: {quick.latest.mode} | Confidence: {quick.latest.confidence_score ?? "n/a"}</p>
        </section>
      )}

      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        <Link to="/analyze" className="rounded-2xl bg-gradient-to-br from-teal-500 to-cyan-600 p-6 text-white shadow-md hover:brightness-110">
          <h2 className="text-xl font-semibold">Analyze Food</h2>
          <p className="mt-2 text-teal-50">Upload and predict packed or unpacked food.</p>
        </Link>

        <Link to="/history" className="rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 p-6 text-white shadow-md hover:brightness-110">
          <h2 className="text-xl font-semibold">History</h2>
          <p className="mt-2 text-amber-50">Review your own previous scans and risk alerts.</p>
        </Link>

        <Link to="/insights" className="rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-700 p-6 text-white shadow-md hover:brightness-110">
          <h2 className="text-xl font-semibold">Health Insights</h2>
          <p className="mt-2 text-indigo-50">Get image-specific, structured food impact guidance.</p>
        </Link>

        <Link to="/reminder" className="rounded-2xl bg-gradient-to-br from-fuchsia-600 to-rose-600 p-6 text-white shadow-md hover:brightness-110">
          <h2 className="text-xl font-semibold">Smart Reminders</h2>
          <p className="mt-2 text-fuchsia-50">Shelf life and eat-soon alerts for scanned foods.</p>
        </Link>
      </section>

      <section className="mt-4 grid gap-4 sm:grid-cols-2">
        <Link to="/health-impact" className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-sm hover:bg-white">
          <h3 className="text-lg font-semibold text-slate-900">Health Impact</h3>
          <p className="mt-1 text-sm text-slate-600">See score, warnings, and ingredient-based impact details.</p>
        </Link>
        <Link to="/chat" className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-sm hover:bg-white">
          <h3 className="text-lg font-semibold text-slate-900">AI Assistant</h3>
          <p className="mt-1 text-sm text-slate-600">Ask follow-up questions from your latest scan result.</p>
        </Link>
      </section>
    </main>
  );
}

export default Dashboard;
