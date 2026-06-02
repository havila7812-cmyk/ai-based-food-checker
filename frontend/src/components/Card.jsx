function Card({ title, children, className = "" }) {
  return (
    <section className={`rounded-2xl bg-white p-6 shadow-xl ${className}`}>
      {title && <h2 className="text-xl font-bold text-slate-900">{title}</h2>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

export default Card;
