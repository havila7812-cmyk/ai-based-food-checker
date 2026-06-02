import { useState } from "react";
import API from "../services/api";
import Loader from "../components/Loader";
import { useNavigate } from "react-router-dom";
import { getCurrentUser, getCurrentUserId } from "../utils/userSession";

function Analyze() {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [mode, setMode] = useState("unpacked");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const savedUser = getCurrentUser();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!file) {
      setError("Please choose an image first.");
      return;
    }

    try {
      setLoading(true);
      const formData = new FormData();
      formData.append("file", file);
      formData.append("mode", mode);
      formData.append("user_id", String(getCurrentUserId()));

      const userAllergies = Array.isArray(savedUser.allergies) ? savedUser.allergies : [];
      if (mode === "packed" && userAllergies.length) {
        formData.append("allergies", userAllergies.map((a) => a.toLowerCase()).join(","));
      }

      const res = await API.post("/predict", formData);
      const payload = {
        ...res.data,
        uploadedFile: file.name,
        selectedMode: mode,
      };
      localStorage.setItem("fa_last_result", JSON.stringify(payload));
      navigate("/result", { state: payload });
    } catch (err) {
      setError(err?.response?.data?.detail || "Prediction failed. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto max-w-4xl p-6">
      <h1 className="text-3xl font-bold text-slate-900">Analyze Food</h1>
      <p className="mt-2 text-slate-600">Upload image, choose mode, and get instant analysis.</p>

      <form onSubmit={handleSubmit} className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <label className="block text-sm font-medium text-slate-700">Food Image</label>
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const picked = e.target.files?.[0] || null;
            setFile(picked);
            setPreviewUrl(picked ? URL.createObjectURL(picked) : "");
          }}
          className="mt-2 w-full rounded-lg border border-slate-300 p-2"
        />
        <p className="mt-1 text-sm text-slate-500">{file ? `Selected: ${file.name}` : "No file selected"}</p>

        {previewUrl && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Image Preview</p>
            <img src={previewUrl} alt="Preview" className="mt-2 max-h-64 w-full rounded-lg object-contain" />
          </div>
        )}

        <div className="mt-5">
          <p className="text-sm font-medium text-slate-700">Mode</p>
          <div className="mt-2 flex gap-6">
            <label className="flex items-center gap-2">
              <input
                type="radio"
                value="packed"
                checked={mode === "packed"}
                onChange={() => setMode("packed")}
              />
              Packed
            </label>

            <label className="flex items-center gap-2">
              <input
                type="radio"
                value="unpacked"
                checked={mode === "unpacked"}
                onChange={() => setMode("unpacked")}
              />
              Unpacked
            </label>
          </div>
        </div>

        {mode === "packed" && (
          <p className="mt-4 text-sm text-slate-600">
            Using saved allergies: {(Array.isArray(savedUser.allergies) && savedUser.allergies.length)
              ? savedUser.allergies.join(", ")
              : "No allergies selected in profile"}
          </p>
        )}

        {error && <p className="mt-4 rounded bg-rose-50 p-2 text-sm text-rose-700">{error}</p>}

        <button
          type="submit"
          disabled={loading || !file}
          className="mt-6 rounded-lg bg-teal-600 px-5 py-2 font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
        >
          {loading ? "Analyzing..." : "Analyze"}
        </button>
      </form>

      {loading && (
        <div className="mt-4 animate-pulse">
          <Loader text="Sending image to /predict..." />
        </div>
      )}
    </main>
  );
}

export default Analyze;
