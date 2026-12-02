
import Link from "next/link";

const variants = {
  primary: "bg-[var(--primary)] text-white hover:bg-orange-700",
  secondary: "bg-[var(--secondary)] text-white hover:bg-amber-700",
  outline: "border border-[var(--primary)] text-[var(--primary)] hover:bg-orange-50",
  light: "bg-orange-50 text-[var(--primary)] hover:bg-orange-100"
};

export default function Button({
  children,
  href,
  onClick,
  variant = "primary",
  type = "button",
  disabled = false,
  className = ""
}) {
  const classes = `inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold shadow-sm transition duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant] || variants.primary} ${className}`;

  if (href) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={classes}
    >
      {children}
    </button>
  );
}
