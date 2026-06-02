function Loader({ text = "Loading..." }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-white/80 p-4 shadow-sm">
      <div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-teal-600" />
      <p className="text-sm text-slate-700">{text}</p>
    </div>
  );
}

export default Loader;
