import { useEffect, useMemo, useState } from "react";
import API from "../services/api";
import Loader from "../components/Loader";
import { getCurrentUserId } from "../utils/userSession";

function Metrics() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);

  useEffect(() => {
    API.get("/metrics", { params: { user_id: getCurrentUserId() } })
      .then((res) => setData(res.data))
      .catch((err) => setError(err?.response?.data?.detail || "Unable to fetch metrics."))
      .finally(() => setLoading(false));
  }, []);

  const chartRows = useMemo(() => {
    if (!data?.metrics?.mode_counts) return [];
    return Object.entries(data.metrics.mode_counts);
  }, [data]);

  const matrixCells = useMemo(() => {
    const cm = data?.confusion_matrix || {};
    const ff = Number(cm?.fresh?.fresh || 0);
    const fs = Number(cm?.fresh?.spoiled || 0);
    const sf = Number(cm?.spoiled?.fresh || 0);
    const ss = Number(cm?.spoiled?.spoiled || 0);
    const maxVal = Math.max(1, ff, fs, sf, ss);

    return [
      { key: "ff", row: "Actual Fresh", col: "Pred Fresh", value: ff, intensity: ff / maxVal, kind: "good" },
      { key: "fs", row: "Actual Fresh", col: "Pred Spoiled", value: fs, intensity: fs / maxVal, kind: "bad" },
      { key: "sf", row: "Actual Spoiled", col: "Pred Fresh", value: sf, intensity: sf / maxVal, kind: "bad" },
      { key: "ss", row: "Actual Spoiled", col: "Pred Spoiled", value: ss, intensity: ss / maxVal, kind: "good" },
    ];
  }, [data]);

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl p-6">
        <Loader text="Fetching insights..." />
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto max-w-5xl p-6">
        <p className="rounded-lg bg-rose-50 p-3 text-rose-700">{error}</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="text-3xl font-bold text-slate-900">Model Metrics</h1>
      <p className="mt-2 text-slate-600">Live model performance and usage insights.</p>

      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-white p-4 shadow-sm"><p className="text-sm text-slate-500">Total Scans</p><p className="text-2xl font-bold">{data?.metrics?.total_scans ?? 0}</p></div>
        <div className="rounded-2xl bg-white p-4 shadow-sm"><p className="text-sm text-slate-500">Packed</p><p className="text-2xl font-bold">{data?.metrics?.mode_counts?.packed ?? 0}</p></div>
        <div className="rounded-2xl bg-white p-4 shadow-sm"><p className="text-sm text-slate-500">Unpacked</p><p className="text-2xl font-bold">{data?.metrics?.mode_counts?.unpacked ?? 0}</p></div>
        <div className="rounded-2xl bg-white p-4 shadow-sm"><p className="text-sm text-slate-500">Allergy Risk</p><p className="text-2xl font-bold text-rose-600">{data?.metrics?.risk_counts?.risk ?? 0}</p></div>
      </section>

      <section className="mt-6 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="text-lg font-semibold">Mode Distribution Chart</h2>
        <div className="mt-4 space-y-3">
          {chartRows.map(([label, value]) => (
            <div key={label}>
              <div className="mb-1 flex justify-between text-sm text-slate-700">
                <span>{label}</span>
                <span>{value}</span>
              </div>
              <div className="h-3 rounded bg-slate-100">
                <div
                  className="h-3 rounded bg-teal-600"
                  style={{ width: `${Math.max(4, (value / Math.max(1, data.metrics.total_scans)) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="text-lg font-semibold">Confusion Matrix</h2>
        <p className="mt-1 text-sm text-slate-600">Visual matrix of prediction outcomes.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {matrixCells.map((cell) => (
            <div
              key={cell.key}
              className="rounded-xl border p-4"
              style={{
                backgroundColor: cell.kind === "good"
                  ? `rgba(16, 185, 129, ${0.15 + cell.intensity * 0.55})`
                  : `rgba(239, 68, 68, ${0.12 + cell.intensity * 0.55})`,
                borderColor: cell.kind === "good" ? "rgba(16,185,129,0.45)" : "rgba(239,68,68,0.45)",
              }}
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">{cell.row}</p>
              <p className="mt-1 text-sm text-slate-700">{cell.col}</p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">{cell.value}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

export default Metrics;
