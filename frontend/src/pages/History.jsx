import { useEffect, useMemo, useState } from "react";
import API from "../services/api";
import { getCurrentUserId } from "../utils/userSession";
import { useNavigate } from "react-router-dom";

function History() {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    API.get("/get-scans", { params: { user_id: getCurrentUserId() } })
      .then((res) => setRows((res.data.scans || []).slice().reverse()))
      .catch(() => setRows([]));
  }, []);

  const visibleRows = useMemo(() => {
    if (filter === "all") return rows;
    if (filter === "allergy") return rows.filter((r) => r.is_allergy_risk);
    return rows.filter((r) => String(r.product_name || "").toLowerCase().includes(filter));
  }, [rows, filter]);

  const openAgain = (row) => {
    const name = String(row.product_name || "");
    const status = name.includes("(") ? name.split("(").pop()?.replace(")", "") : "unknown";
    const food = name.split("(")[0].trim();
    const restored = {
      product_name: row.product_name,
      food,
      status,
      mode: row.mode,
      selectedMode: row.mode,
      ingredients: row.ingredients || [],
      contains: row.contains || [],
      matched_allergens: row.matched_allergens || [],
      is_allergy_risk: !!row.is_allergy_risk,
      confidence: row.confidence_score ?? 0,
      uploadedFile: row.image_path || "history-item",
      historyImageUrl: row.image_url || null,
    };
    localStorage.setItem("fa_last_result", JSON.stringify(restored));
    navigate("/result", { state: restored });
  };

  return (
    <main className="mx-auto max-w-6xl p-6">
      <h1 className="text-3xl font-bold text-slate-900">History</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        {["all", "fresh", "spoiled", "allergy"].map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-full px-3 py-1 text-sm font-semibold ${filter === key ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`}
          >
            {key === "allergy" ? "Allergy Risk" : key[0].toUpperCase() + key.slice(1)}
          </button>
        ))}
      </div>
      <div className="mt-6 rounded-2xl bg-white p-6 shadow-xl">
        {visibleRows.length === 0 ? (
          <p className="text-slate-600">No scans yet.</p>
        ) : (
          <ul className="space-y-3">
            {visibleRows.map((r) => (
              <li key={r.id} className="rounded-lg border border-slate-200 p-3">
                {r.image_url && (
                  <img
                    src={`http://127.0.0.1:8000${r.image_url}`}
                    alt={r.product_name}
                    className="mb-3 h-28 w-full rounded-lg object-cover"
                  />
                )}
                <p className="font-semibold">{r.product_name}</p>
                <p className="text-sm text-slate-600">Date: {new Date(r.created_at).toLocaleString()}</p>
                <p className="text-sm text-slate-600">Mode: {r.mode} | Risk: {r.is_allergy_risk ? "Yes" : "No"}</p>
                <p className="text-sm text-slate-600">Stored in PostgreSQL: Yes {r.id ? `(scan #${r.id})` : ""}</p>
                <button
                  type="button"
                  onClick={() => openAgain(r)}
                  className="mt-2 rounded-md bg-indigo-600 px-3 py-1 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Open Result
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}

export default History;
