import { useMemo } from "react";
import { getFoodScore, getHealthInsights } from "../utils/healthInsights";

function HealthImpact() {
  const result = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("fa_last_result") || "null");
    } catch {
      return null;
    }
  }, []);

  if (!result) {
    return <main className="mx-auto max-w-5xl p-6">No scan result found. Analyze an image first.</main>;
  }

  const impact = result.health_impact || {};
  const mode = String(result.selectedMode || result.mode || "").toLowerCase();
  const score = getFoodScore(result);
  const insightRows = getHealthInsights(result);
  const fallback = {
    level: result.status === "spoiled" ? "high" : mode === "packed" ? "medium" : "low",
    summary:
      result.status === "spoiled"
        ? `Eating ${result.food || result.product_name || "this food"} may cause food poisoning symptoms.`
        : mode === "packed"
          ? `Packed-food health impact is estimated from ingredients and allergen-related signals.`
          : `Latest scan suggests lower immediate risk for ${result.food || result.product_name || "this food"}.`,
    advice:
      result.status === "spoiled"
        ? "Avoid consumption and discard safely."
        : mode === "packed"
          ? "Check label quality, sugar/fat/additives, and personal allergen sensitivity before frequent intake."
          : "Consume soon and store properly.",
  };

  const isRisk = (impact.level || fallback.level || "").toLowerCase() === "high" || String(result.status || "").toLowerCase() === "spoiled";
  const level = String(impact.level || fallback.level || "low").toLowerCase();
  const levelClass = level === "high" ? "bg-rose-100 text-rose-800" : level === "medium" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800";

  return (
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="text-3xl font-bold text-slate-900">Health Impact</h1>
      {isRisk && (
        <div className="mt-4 rounded-xl bg-red-600 p-3 text-sm font-semibold text-white">
          Food likely spoiled or high risk. Avoid consumption.
        </div>
      )}

      <section className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <p>
            <span className="font-semibold">Level:</span>{" "}
            <span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${levelClass}`}>
              {impact.level || fallback.level}
            </span>
          </p>
          <p className="mt-2"><span className="font-semibold">Summary:</span> {impact.summary || fallback.summary}</p>
          <p className="mt-2"><span className="font-semibold">Advice:</span> {impact.advice || fallback.advice}</p>
          <p className="mt-3"><span className="font-semibold">Health Score:</span> {score} / 10</p>
          <p className="mt-2 text-sm text-slate-600">This helper informs and warns based on visual/ingredient signals; it is not a medical diagnosis.</p>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <h3 className="text-lg font-semibold">Structured Insights</h3>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-slate-700">
            {insightRows.map((item, idx) => (
              <li key={`${item}-${idx}`}>{item}</li>
            ))}
          </ul>

          {mode === "packed" && (
            <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
              <p>
                <span className="font-semibold">Ingredients:</span>{" "}
                {Array.isArray(result.ingredients) && result.ingredients.length
                  ? result.ingredients.join(", ")
                  : "Not clearly detected"}
              </p>
              <p className="mt-2">
                <span className="font-semibold">Allergy:</span>{" "}
                 {result.is_allergy_risk && result.matched_allergens && result.matched_allergens.length > 0
                   ? `Risk detected (${result.matched_allergens[0]})`
                   : "No direct match for selected allergy profile"}
              </p>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default HealthImpact;
