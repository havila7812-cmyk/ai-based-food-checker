import { useEffect, useMemo, useState } from "react";
import API from "../services/api";
import { getFoodScore, getFreshnessDisplay, getHealthInsights } from "../utils/healthInsights";
import { getCurrentUserId } from "../utils/userSession";
import { triggerSnowBurst } from "../utils/snowBurst";
import ConfidenceBarChart from "../components/ConfidenceBarChart";

function Insights() {
  const [rows, setRows] = useState([]);
  const [active, setActive] = useState("summary");

  useEffect(() => {
    API.get("/get-scans", { params: { user_id: getCurrentUserId() } })
      .then((res) => setRows(res.data.scans || []))
      .catch(() => setRows([]));
  }, []);

  const insights = useMemo(() => {
    const text = rows.flatMap((x) => x.ingredients || []).join(" ").toLowerCase();
    const sugarHeavy = text.includes("sugar") || text.includes("zucker");
    const dairyHeavy = text.includes("milk") || text.includes("milch");
    const latest = rows.length ? rows[rows.length - 1] : null;
    return {
      sugarHeavy,
      dairyHeavy,
      latest,
    };
  }, [rows]);

  const latestResult = (() => {
    try {
      return JSON.parse(localStorage.getItem("fa_last_result") || "null");
    } catch {
      return null;
    }
  })();

  const mode = String(latestResult?.selectedMode || latestResult?.mode || "").toLowerCase();
  const healthInsights = getHealthInsights(latestResult || {});
  const score = latestResult ? getFoodScore(latestResult) : null;
  const spoiledScans = rows.filter((r) => String(r.product_name || "").toLowerCase().includes("spoiled")).length;
  const allergyScans = rows.filter((r) => r.is_allergy_risk).length;

  const sections = [
    { key: "summary", label: "Food Summary" },
    { key: "impact", label: "Health Impact" },
    { key: "allergy", label: "Allergy Risk" },
    { key: "score", label: "Health Score" },
    { key: "suggest", label: "Suggestions" },
  ];

  return (
    <main className="mx-auto max-w-6xl p-6">
      <h1 className="text-3xl font-bold text-slate-900">Health Insights</h1>
      <div className="mt-6 grid gap-4 lg:grid-cols-[240px_1fr]">
        <aside className="rounded-2xl border border-slate-200 bg-white/90 p-3 shadow-sm backdrop-blur">
          <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Insight Sections</p>
          <div className="space-y-2">
            {sections.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={(e) => {
                  triggerSnowBurst(e, 10);
                  setActive(s.key);
                }}
                className={`w-full rounded-lg px-3 py-2 text-left text-sm font-semibold ${active === s.key ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </aside>

        <section className="rounded-2xl bg-white p-6 shadow-xl">
          {active === "summary" && (
            <>
              <h2 className="text-xl font-bold text-slate-900">Latest Food Summary</h2>
              <p className="mt-2 text-slate-700">
                {latestResult?.status
                  ? `${latestResult.food || latestResult.product_name || "Food"} is ${latestResult.status}.`
                  : "Analyze a new image to get image-specific health insight."}
              </p>
              {latestResult && (
                <div className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
                  <p><span className="font-semibold">Mode:</span> {mode || "n/a"}</p>
                  <p><span className="font-semibold">Health Score:</span> {score} / 10</p>
                  <p><span className="font-semibold">Freshness:</span> {getFreshnessDisplay(latestResult)}</p>
                  <p><span className="font-semibold">Confidence:</span> {latestResult.confidence ?? "n/a"}%</p>
                </div>
              )}
              {active === "summary" && latestResult && (
                <div className="mt-6">
                  <ConfidenceBarChart
                    confidence={latestResult.confidence}
                    precision={latestResult.image_metrics?.precision}
                    recall={latestResult.image_metrics?.recall}
                    f1={latestResult.image_metrics?.f1_score}
                  />
                </div>
              )}
            </>
          )}

          {active === "impact" && (
            <>
              <h2 className="text-xl font-bold text-slate-900">Health Impact From Latest Image</h2>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-slate-700">
                {healthInsights.map((line, idx) => (
                  <li key={`${line}-${idx}`}>{line}</li>
                ))}
              </ul>
              <div className="mt-4 rounded-xl bg-slate-50 p-4 text-slate-700">
                <p className="font-semibold">What you can eat now</p>
                <ul className="mt-2 list-disc pl-5">
                  {latestResult?.status === "spoiled" ? (
                    <>
                      <li>Avoid this item and choose fresh fruits/vegetables instead.</li>
                      <li>Prefer cooked meals and safe hydration today.</li>
                    </>
                  ) : mode === "packed" ? (
                    <>
                      <li>Prefer low-sugar, low-additive packed options.</li>
                      <li>Pair packaged food with fresh vegetables and water.</li>
                    </>
                  ) : (
                    <>
                      <li>Fresh fruits, steamed vegetables, whole grains, and lean protein.</li>
                      <li>Limit high sugar packaged snacks.</li>
                    </>
                  )}
                </ul>
              </div>
            </>
          )}

          {active === "allergy" && (
            <>
              <h2 className="text-xl font-bold text-slate-900">Allergy Risk</h2>
              <div className="mt-3 rounded-xl bg-slate-50 p-4 text-slate-700">
                <p>
                  <span className="font-semibold">Detected ingredients:</span>{" "}
                  {Array.isArray(latestResult?.ingredients) && latestResult.ingredients.length
                    ? latestResult.ingredients.join(", ")
                    : "Not clearly detected"}
                </p>
                <p className="mt-2">
                  <span className="font-semibold">Current risk:</span>{" "}
                   {latestResult?.is_allergy_risk
                     ? `Risk detected (${(latestResult?.matched_allergens[0] || "no allergen match")})`
                     : "No direct match for selected profile allergies"}
                </p>
                <p className="mt-2">
                  <span className="font-semibold">History count:</span> {allergyScans} allergy-alert scans
                </p>
              </div>
            </>
          )}

          {active === "score" && (
            <>
              <h2 className="text-xl font-bold text-slate-900">Health Score & Patterns</h2>
              <p className="mt-2 text-slate-700">Health Score: <span className="font-semibold">{score ?? "n/a"} / 10</span></p>
              <ul className="mt-3 list-disc pl-5 text-slate-700">
                <li>Spoiled scans in history: {spoiledScans}</li>
                <li>Allergy risk scans in history: {allergyScans}</li>
                {insights.sugarHeavy && <li>You consume high sugar foods frequently.</li>}
                {insights.dairyHeavy && <li>You consume dairy-based foods frequently.</li>}
                {!insights.sugarHeavy && !insights.dairyHeavy && <li>Diet pattern is mixed; continue monitoring.</li>}
              </ul>
            </>
          )}

          {active === "suggest" && (
            <>
              <h2 className="text-xl font-bold text-slate-900">Smart Suggestions</h2>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-slate-700">
                <li>Reduce added sugar intake.</li>
                <li>Increase fresh fruits and vegetables.</li>
                <li>Check labels before frequent packaged snacks.</li>
                {mode === "packed" && <li>Packed-mode allergy checks rely on detected ingredients text quality.</li>}
                <li>Food recommendation: choose apples or cucumbers over processed snacks where possible.</li>
              </ul>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

export default Insights;
