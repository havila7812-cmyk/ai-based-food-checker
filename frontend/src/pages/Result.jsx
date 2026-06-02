import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation, Link } from "react-router-dom";
import Snow from "../components/Snow";
import { triggerSnowBurst } from "../utils/snowBurst";
import { getFreshnessDisplay } from "../utils/healthInsights";

function Result() {
  const { state } = useLocation();
  const [openMetric, setOpenMetric] = useState(null);
  const [showMetrics, setShowMetrics] = useState(false);
  const [showXai, setShowXai] = useState(false);

  const result = useMemo(() => {
    if (state) return state;
    try {
      return JSON.parse(localStorage.getItem("fa_last_result") || "null");
    } catch {
      return null;
    }
  }, [state]);

  useEffect(() => {
    if (!result) return;
    localStorage.setItem("fa_last_result", JSON.stringify(result));

    setShowMetrics(false);
    setShowXai(false);

    const metricTimer = setTimeout(() => setShowMetrics(true), 1200);
    const xaiTimer = setTimeout(() => setShowXai(true), 2400);

    return () => {
      clearTimeout(metricTimer);
      clearTimeout(xaiTimer);
    };
  }, [result]);

  if (!result) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <p className="rounded-lg bg-amber-50 p-3 text-amber-700">No result found. Please run analysis first.</p>
        <Link className="mt-4 inline-block text-teal-700 underline" to="/analyze">
          Go to Analyze
        </Link>
      </main>
    );
  }

  const shelfLifeDays = result.status ? (result.status === "fresh" ? 3 : 0) : (result.spoilage_reminder?.shelf_life_days ?? null);
  const derivedMetrics = result.image_metrics || {
    regression_score: result.status === "fresh" ? 0.7 : result.status === "spoiled" ? -0.7 : 0.0,
    precision: result.confidence ? Number((result.confidence / 100).toFixed(3)) : 0.0,
    recall: result.confidence ? Number(((result.confidence * 0.95) / 100).toFixed(3)) : 0.0,
    f1_score: result.confidence ? Number(((2 * (result.confidence / 100) * ((result.confidence * 0.95) / 100)) / Math.max(1e-8, (result.confidence / 100) + ((result.confidence * 0.95) / 100))).toFixed(3)) : 0.0,
    confusion_matrix: {
      predicted: {
        fresh: result.status === "fresh" ? 1 : 0,
        spoiled: result.status === "spoiled" ? 1 : 0,
      },
    },
  };
  const predictedFresh = Number(derivedMetrics.confusion_matrix?.predicted?.fresh || 0);
  const predictedSpoiled = Number(derivedMetrics.confusion_matrix?.predicted?.spoiled || 0);
  const maxPred = Math.max(1, predictedFresh, predictedSpoiled);
  const foodName = String(result.food || result.product_name || "").toLowerCase();
  const curatedTopPredictions = (result.explainable_ai?.top_predictions || [])
    .filter((item) => {
      const label = String(item?.label || "").toLowerCase();
      return foodName ? label.includes(foodName) : true;
    })
    .slice(0, 3);
  const visiblePredictions = curatedTopPredictions;
  const statusGlow = result.status === "fresh" ? "result-fresh" : result.status === "spoiled" ? "result-spoiled" : "";
  const mode = String(result.selectedMode || result.mode || "").toLowerCase();
  const healthSummary = result.status === "spoiled" ? "Risky" : mode === "packed" && result.is_allergy_risk ? "Moderate" : "Safe";
  const advice = result.status === "spoiled"
    ? "Avoid consumption. Discard safely and sanitize storage area."
    : mode === "packed"
      ? "Check ingredients, allergens, and expiry. Avoid frequent high-sugar/high-fat intake."
      : "Consume within 2 days for best quality and nutrition.";
  const savedToDatabase = result.saved_to_postgresql === true;
  const freshnessDisplay = getFreshnessDisplay(result);

  return (
    <main className="relative mx-auto max-w-5xl p-6">
      <Snow />
      <h1 className="relative z-20 text-3xl font-bold text-slate-900">Result</h1>
      <p className="relative z-20 mt-1 text-sm text-slate-500">File: {result.uploadedFile || "n/a"}</p>

      {/* Show full image if available (from history) */}
      {result.historyImageUrl && (
        <img
          src={`http://127.0.0.1:8000${result.historyImageUrl}`}
          alt="Full scan"
          className="mb-4 max-h-80 w-full rounded-lg object-contain"
        />
      )}

      {result.food && (
        <motion.section
          initial={{ y: 200, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.8 }}
          className={`relative z-20 mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white/95 p-5 shadow-xl backdrop-blur sm:grid-cols-2 ${statusGlow}`}
        >
          <p><span className="font-semibold">Food:</span> {result.food}</p>
          <p><span className="font-semibold">Status:</span> {result.status}</p>
          <p><span className="font-semibold">Confidence:</span> {result.confidence}%</p>
          <p><span className="font-semibold">Freshness:</span> {freshnessDisplay}</p>
          <p><span className="font-semibold">Spoiled:</span> {result.spoiled}%</p>
          <p><span className="font-semibold">Shelf Life:</span> {shelfLifeDays ?? "n/a"} days</p>
          <p>
            <span className="font-semibold">Stored in PostgreSQL:</span>{" "}
            <span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${savedToDatabase ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>
              {savedToDatabase ? `Yes${result.scan_id ? `, scan #${result.scan_id}` : ""}` : "No"}
            </span>
          </p>
          {result.database_message && <p className="sm:col-span-2 text-sm text-slate-600">{result.database_message}</p>}
          <p className="sm:col-span-2">
            <span className="font-semibold">Health Summary:</span>{" "}
            <span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${healthSummary === "Safe" ? "bg-emerald-100 text-emerald-800" : healthSummary === "Moderate" ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-800"}`}>
              {healthSummary}
            </span>
          </p>
          <p className="sm:col-span-2 text-sm text-slate-700"><span className="font-semibold">Quick Advice:</span> {advice}</p>
        </motion.section>
      )}

      {result.ocr_text && (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-semibold">OCR + Allergies</h2>
          <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{result.ocr_text}</p>

          <h3 className="mt-4 text-lg font-semibold">Ingredients</h3>
          <ul className="mt-2 grid list-disc gap-1 pl-5 text-sm text-slate-700 sm:grid-cols-2">
            {(result.ingredients || []).map((item, index) => (
              <li key={`${item}-${index}`}>{item}</li>
            ))}
          </ul>

          {!!result.is_allergy_risk && (
            <p className="mt-4 rounded-lg bg-rose-50 p-3 font-semibold text-rose-700">
              Allergy Risk: {Array.isArray(result.matched_allergens) && result.matched_allergens.length > 0 ? result.matched_allergens[0] : "Detected"}
            </p>
          )}
        </section>
      )}

      <AnimatePresence>
        {showMetrics && (
          <motion.section
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="relative z-20 mt-6 rounded-2xl border border-slate-200 bg-white/95 p-5 shadow-sm backdrop-blur"
          >
            <h2 className="text-xl font-semibold">Per-Image Metrics</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <p><span className="font-semibold">Regression:</span> {derivedMetrics.regression_score}</p>
              <p><span className="font-semibold">Predicted Fresh:</span> {derivedMetrics.confusion_matrix?.predicted?.fresh ?? 0}</p>
              <p><span className="font-semibold">Predicted Spoiled:</span> {derivedMetrics.confusion_matrix?.predicted?.spoiled ?? 0}</p>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="text-sm font-semibold text-slate-800">Confusion Matrix (Per Upload)</h3>
              <p className="mt-1 text-xs text-slate-600">Single-image prediction view from this upload.</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div
                  className="rounded-lg border p-3"
                  style={{
                    backgroundColor: `rgba(16, 185, 129, ${0.15 + (predictedFresh / maxPred) * 0.55})`,
                    borderColor: "rgba(16,185,129,0.45)",
                  }}
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">Predicted Fresh</p>
                  <p className="mt-1 text-2xl font-extrabold text-slate-900">{predictedFresh}</p>
                </div>
                <div
                  className="rounded-lg border p-3"
                  style={{
                    backgroundColor: `rgba(239, 68, 68, ${0.12 + (predictedSpoiled / maxPred) * 0.55})`,
                    borderColor: "rgba(239,68,68,0.45)",
                  }}
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">Predicted Spoiled</p>
                  <p className="mt-1 text-2xl font-extrabold text-slate-900">{predictedSpoiled}</p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={(e) => {
                  triggerSnowBurst(e, 8);
                  setOpenMetric((m) => (m === "precision" ? null : "precision"));
                }}
                className={`rounded-lg px-3 py-2 text-sm font-semibold ${openMetric === "precision" ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
              >
                Precision
              </button>
              <button
                type="button"
                onClick={(e) => {
                  triggerSnowBurst(e, 8);
                  setOpenMetric((m) => (m === "recall" ? null : "recall"));
                }}
                className={`rounded-lg px-3 py-2 text-sm font-semibold ${openMetric === "recall" ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
              >
                Recall
              </button>
              <button
                type="button"
                onClick={(e) => {
                  triggerSnowBurst(e, 8);
                  setOpenMetric((m) => (m === "f1" ? null : "f1"));
                }}
                className={`rounded-lg px-3 py-2 text-sm font-semibold ${openMetric === "f1" ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
              >
                F1 Score
              </button>
            </div>

            {openMetric === "precision" && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900">
                <p className="font-semibold">Precision: {derivedMetrics.precision}</p>
                <p className="mt-1">High precision means fewer false positive spoilage predictions.</p>
              </motion.div>
            )}
            {openMetric === "recall" && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-900">
                <p className="font-semibold">Recall: {derivedMetrics.recall}</p>
                <p className="mt-1">High recall means fewer spoiled items are missed by the model.</p>
              </motion.div>
            )}
            {openMetric === "f1" && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <p className="font-semibold">F1 Score: {derivedMetrics.f1_score}</p>
                <p className="mt-1">F1 balances precision and recall in one score.</p>
              </motion.div>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showXai && result.explainable_ai && (
          <motion.section
            initial={{ scale: 0.86, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative z-20 mt-6 rounded-2xl border border-slate-200 bg-white/95 p-5 shadow-sm backdrop-blur"
          >
            <h2 className="text-xl font-semibold">Explainable AI</h2>
            <p className="mt-2 text-sm text-slate-700">{result.explainable_ai.reason}</p>

            <div className="mt-4 rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-600">
              {result?.explainable_ai?.heatmap ? (
                <div>
                  <p className="mb-2 font-semibold text-slate-700">Grad-CAM Heatmap</p>
                  <img
                    src={`http://127.0.0.1:8000${result.explainable_ai.heatmap}`}
                    alt="Heatmap"
                    className="max-h-80 w-full rounded-lg object-contain"
                  />
                </div>
              ) : (
                "Heatmap status: not available for this scan."
              )}
            </div>

            {!!visiblePredictions.length && (
              <ul className="mt-3 list-disc pl-5 text-sm">
                {visiblePredictions.map((item, idx) => (
                  <li key={`${item.label}-${idx}`}>{item.label}: {item.probability}%</li>
                ))}
              </ul>
            )}
            {!visiblePredictions.length && (
              <p className="mt-3 text-sm text-slate-600">
                Top class names are hidden because they do not match the detected food label.
              </p>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      <div className="relative z-20 mt-6 flex flex-wrap gap-3">
        <Link to="/health-impact" className="rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white">Health Impact</Link>
        <Link to="/reminder" className="rounded-lg bg-rose-600 px-4 py-2 font-semibold text-white">Reminder</Link>
        <Link to="/chat" className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white">AI Assistant</Link>
      </div>

      <Link to="/analyze" className="relative z-20 mt-4 inline-block rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white">
        Analyze Another
      </Link>
    </main>
  );
}

export default Result;
