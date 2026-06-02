import { useMemo } from "react";
import { getInsectRisk, getShelfLifeEstimate } from "../utils/healthInsights";

function Reminder() {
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

  const reminder = result.spoilage_reminder || {};
  const insectInfo = getInsectRisk(result || {});
  const estimatedShelf = getShelfLifeEstimate(result || {});
  const fallback = {
    shelf_life_days: estimatedShelf,
    message:
      result.status === "spoiled"
        ? "This food appears spoiled. Dispose immediately and sanitize storage area."
        : estimatedShelf <= 1
          ? "Consume within 24 hours and keep refrigerated."
          : "Store in clean, cool conditions and check odor/texture daily.",
    insects: insectInfo.insects,
    why_insects_come: insectInfo.why,
  };
  const shelfDays = reminder.shelf_life_days ?? fallback.shelf_life_days;
  const alertText = shelfDays <= 0 ? "Expired" : shelfDays <= 1 ? "Eat soon" : "Fresh window";
  const alertClass = shelfDays <= 0 ? "bg-rose-600 text-white" : shelfDays <= 1 ? "bg-amber-500 text-white" : "bg-emerald-600 text-white";

  return (
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="text-3xl font-bold text-slate-900">Spoilage Reminder</h1>
      <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
        <div className={`mb-3 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${alertClass}`}>
          {alertText === "Expired" ? "❌ Expired" : alertText === "Eat soon" ? "⚠ Eat Soon" : "✅ Fresh Window"}
        </div>
        <p><span className="font-semibold">Shelf life estimate:</span> {shelfDays} days</p>
        <p className="mt-2"><span className="font-semibold">Reminder:</span> {reminder.message || fallback.message}</p>
        <p className="mt-2"><span className="font-semibold">Insects attracted:</span> {(reminder.insects || fallback.insects).join(", ")}</p>
        <p className="mt-2"><span className="font-semibold">Why insects come:</span> {reminder.why_insects_come || fallback.why_insects_come}</p>
      </div>
    </main>
  );
}

export default Reminder;
