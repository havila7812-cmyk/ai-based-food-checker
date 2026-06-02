import { useMemo, useState } from "react";
import API from "../services/api";

function Assistant() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);

  const context = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("fa_last_result") || "null");
    } catch {
      return null;
    }
  }, []);

  const ask = async (e) => {
    e.preventDefault();
    console.log("ask() called with question:", question);
    if (!question.trim()) return;
    setLoading(true);
    setAnswer("");
    try {
      console.log("Sending POST to /assistant with:", { question, context });
      const res = await API.post("/assistant", { question, context });
      console.log("Response from backend:", res);
      setAnswer(res.data.answer || "No response.");
    } catch (err) {
      console.error("Error in API call:", err);
      // Local fallback when backend assistant endpoint is unavailable.
      const q = question.toLowerCase();
      const status = String(context?.status || "").toLowerCase();
      const food = context?.food || context?.product_name || "food";
      const allergens = (context?.matched_allergens || []).join(", ");

      if (q.includes("allergy")) {
        setAnswer(allergens ? `Detected allergen risk: ${allergens}. Avoid if sensitive.` : `No major allergen match detected in the latest ${food} scan.`);
      } else if (q.includes("safe") || q.includes("eat") || q.includes("spoil")) {
        setAnswer(status === "spoiled" ? `${food} looks spoiled. Do not consume.` : `Latest scan suggests ${food} is safer to consume now. Store properly.`);
      } else if (q.includes("insect") || q.includes("fly")) {
        setAnswer("Flies and insects are attracted by sugars, moisture, and odor compounds released by aging food.");
      } else {
        setAnswer("I can help with freshness, allergy risk, spoilage reminders, storage, and safe eating guidance.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="text-3xl font-bold text-slate-900">AI Food Assistant</h1>
      <form onSubmit={ask} className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
        <label className="block text-sm font-medium text-slate-700">Ask anything about your food</label>
        <textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          className="mt-2 w-full rounded-lg border border-slate-300 p-3"
          rows={4}
          placeholder="Is this safe to eat? What happens if I keep it outside?"
        />
        <button className="mt-4 rounded-lg bg-teal-600 px-4 py-2 font-semibold text-white" disabled={loading}>
          {loading ? "Thinking..." : "Ask Assistant"}
        </button>
      </form>

      {answer && <div className="mt-4 rounded-2xl bg-white p-6 shadow-sm text-slate-800">{answer}</div>}
    </main>
  );
}

export default Assistant;
