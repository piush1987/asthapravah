
export default function Card({
  children,
  className = "",
  padding = true
}) {
  return (
    <div
      className={`overflow-hidden rounded-2xl border border-[var(--border)] bg-white shadow-[var(--shadow-card)] transition duration-300 hover:-translate-y-1 hover:shadow-lg ${padding ? "p-5" : ""} ${className}`}
    >
      {children}
    </div>
  );
}
