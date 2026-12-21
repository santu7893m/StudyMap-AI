import { Link } from "@tanstack/react-router";

export function Logo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const dim = size === "sm" ? "h-7 w-7" : size === "lg" ? "h-10 w-10" : "h-8 w-8";
  const text = size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-lg";
  return (
    <Link to="/" className="flex items-center gap-2.5 group">
      <div
        className={`${dim} relative grid place-items-center rounded-xl bg-gradient-primary shadow-glow`}
      >
        <svg viewBox="0 0 24 24" fill="none" className="h-1/2 w-1/2 text-primary-foreground">
          <circle cx="6" cy="6" r="2" fill="currentColor" />
          <circle cx="18" cy="6" r="2" fill="currentColor" />
          <circle cx="12" cy="14" r="2.5" fill="currentColor" />
          <circle cx="6" cy="20" r="1.5" fill="currentColor" />
          <circle cx="18" cy="20" r="1.5" fill="currentColor" />
          <path
            d="M6 6 L12 14 L18 6 M12 14 L6 20 M12 14 L18 20"
            stroke="currentColor"
            strokeWidth="1.2"
          />
        </svg>
      </div>
      <span className={`font-display font-bold ${text} tracking-tight`}>
        StudyMap <span className="text-gradient">AI</span>
      </span>
    </Link>
  );
}
