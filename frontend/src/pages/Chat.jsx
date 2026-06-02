import { useEffect, useMemo, useState } from "react";
import API from "../services/api";
import { getCurrentUser, getCurrentUserId } from "../utils/userSession";

function Chat() {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [recentScans, setRecentScans] = useState([]);

  const context = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("fa_last_result") || "null");
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    API.get("/get-scans", { params: { user_id: getCurrentUserId() } })
      .then((res) => setRecentScans((res.data.scans || []).slice(-5)))
      .catch(() => setRecentScans([]));
  }, []);

  const resolveFoodFromQuery = (txt, fallbackFood) => {
    const foods = ["apple", "banana", "tomato", "strawberry", "fish", "meat", "beef", "bread", "carrot", "cucumber"];
    const match = foods.find((f) => txt.includes(f));
    return match || fallbackFood;
  };

  const localFallback = (q) => {
    const txt = q.toLowerCase();
    const status = String(context?.status || "").toLowerCase();
    const baseFood = String(context?.food || context?.product_name || "food").toLowerCase();
    const food = resolveFoodFromQuery(txt, baseFood);
    const allergens = (context?.matched_allergens || []).join(", ");

    const conciseSpoilage = `${food} looks spoiled. Risk: food poisoning, vomiting, diarrhea. Avoid eating.`;
    const asksSpoiledWhy = txt.includes("spoiled") && (txt.includes("why") || txt.includes("not eat") || txt.includes("avoid"));

    if (txt.includes("allergy")) {
      return allergens ? `Allergy risk: ${allergens}. Avoid if sensitive.` : `No major allergy match found in latest ${food} scan.`;
    }
    if (asksSpoiledWhy) {
      return `Do not eat spoiled ${food}: bacteria and toxins can cause food poisoning, vomiting, diarrhea, and stomach infection.`;
    }
    if (txt.includes("risk") || txt.includes("risks") || txt.includes("danger")) {
      if (status === "spoiled") return conciseSpoilage;
      return `${food} risk signs: mold, sour smell, color change, and slimy texture. If these appear, discard.`;
    }
    if (txt.includes("problem") || txt.includes("issue") || txt.includes("harm")) {
      if (txt.includes("tomato") || food.toLowerCase().includes("tomato")) {
        return "Spoiled tomato can cause stomach infection, vomiting, diarrhea, and cramps. Do not consume.";
      }
      return status === "spoiled" ? conciseSpoilage : `${food} is currently lower risk. Eat soon and store well.`;
    }
    if (txt.includes("safe") || txt.includes("eat") || txt.includes("spoil")) {
      return status === "spoiled" ? conciseSpoilage : `${food} appears safer now. Consume soon and refrigerate if needed.`;
    }
    if (txt.includes("benefit") || txt.includes("healthy")) {
      if (food.toLowerCase().includes("tomato") || txt.includes("tomato")) {
        return "Tomato benefits: vitamin C, antioxidants (lycopene), hydration, and heart support.";
      }
      return `Benefits of ${food}: nutrients and energy if consumed fresh and in moderation.`;
    }
    if (txt.includes("diet") || txt.includes("plan")) {
      return "Diet tip: half plate vegetables, quarter protein, quarter whole grains; reduce packaged sugar.";
    }
    if (txt.includes("what we can eat") || txt.includes("what can we eat") || txt.includes("what should i eat") || txt.includes("eat next")) {
      return "Eat next: fresh fruit, lean protein, steamed vegetables, and water. Avoid sugary processed snacks.";
    }
    if (txt.includes("insect") || txt.includes("fly")) {
      return "Flies are attracted by odor, sugar, and moisture from aging food. Keep food sealed and dry.";
    }
    return "Ask briefly: allergy risk, spoilage problem, storage, insects, or diet.";
  };

  const send = async (e) => {
    e.preventDefault();
    if (!question.trim()) return;

    const q = question.trim();
    setMessages((m) => [...m, { role: "user", text: q }]);
    setQuestion("");
    setLoading(true);

    try {
      const user = getCurrentUser();
      const historySummary = recentScans.map((s) => ({
        product_name: s.product_name,
        mode: s.mode,
        is_allergy_risk: !!s.is_allergy_risk,
      }));
      const res = await API.post("/assistant", {
        question: q,
        context: {
          ...(context || {}),
          user_allergies: user?.allergies || [],
          history_summary: historySummary,
        },
      });
      const apiAnswer = String(res?.data?.answer || "").trim();
      const lower = apiAnswer.toLowerCase();
      const isGeneric =
        !apiAnswer ||
        lower.startsWith("i can help with freshness") ||
        lower.startsWith("ask briefly") ||
        lower.includes("ask about allergy risk") ||
        lower.includes("what to eat next") ||
        lower.includes("storage, insects");
      setMessages((m) => [...m, { role: "assistant", text: !apiAnswer || isGeneric ? localFallback(q) : apiAnswer }]);
    } catch {
      setMessages((m) => [...m, { role: "assistant", text: localFallback(q) }]);
    } finally {
      setLoading(false);
    }
  };

  const startVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMessages((m) => [...m, { role: "assistant", text: "Voice input is not supported in this browser." }]);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setListening(true);
    recognition.start();

    recognition.onresult = (event) => {
      const transcript = event?.results?.[0]?.[0]?.transcript || "";
      setQuestion(transcript);
    };
    recognition.onerror = () => {
      setMessages((m) => [...m, { role: "assistant", text: "Could not capture voice. Try again." }]);
    };
    recognition.onend = () => setListening(false);
  };

  const quickPrompts = [
    "Can I eat this now?",
    "Benefits of this food",
    "Why not eat if spoiled?",
    "Suggest a simple diet plan",
    "What should I eat next?",
  ];

  return (
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="text-3xl font-bold text-slate-900">AI Assistant</h1>

      <div className="mt-6 rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-3 flex flex-wrap gap-2">
          {quickPrompts.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setQuestion(item)}
              className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
            >
              {item}
            </button>
          ))}
        </div>

        <div className="max-h-80 space-y-3 overflow-y-auto rounded-lg bg-slate-50 p-4">
          {messages.length === 0 && <p className="text-sm text-slate-500">Ask: Is this healthy? Suggest diet plan.</p>}
          {messages.map((msg, idx) => (
            <div key={idx} className={`rounded-lg px-3 py-2 text-sm ${msg.role === "user" ? "ml-auto max-w-[80%] bg-teal-600 text-white" : "max-w-[85%] bg-white text-slate-800"}`}>
              {msg.text}
            </div>
          ))}
        </div>

        <form onSubmit={send} className="mt-4 flex gap-2">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2"
            placeholder="Ask anything about food..."
          />
          <button className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white" disabled={loading}>
            {loading ? "..." : "Send"}
          </button>
          <button
            type="button"
            onClick={startVoice}
            className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white"
            disabled={listening}
          >
            {listening ? "Listening..." : "Voice"}
          </button>
        </form>
      </div>
    </main>
  );
}

export default Chat;
