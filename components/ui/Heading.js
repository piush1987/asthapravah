
export default function Heading({
  title,
  subtitle = "",
  align = "center",
  className = ""
}) {
  const alignment = {
    left: "text-left",
    center: "text-center",
    right: "text-right"
  };

  return (
    <div className={`mb-8 ${alignment[align] || alignment.center} ${className}`}>
      <h2 className="font-heading text-2xl font-normal text-[var(--primary)] md:text-3xl">
        {title}
      </h2>

      {subtitle && (
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-[var(--muted)] md:text-base">
          {subtitle}
        </p>
      )}

      <div className={`mt-4 flex ${align === "left" ? "justify-start" : align === "right" ? "justify-end" : "justify-center"}`}>
        <div className="h-1 w-16 rounded-full bg-[var(--secondary)]" />
      </div>
    </div>
  );
}
