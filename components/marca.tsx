import { cn } from "@/lib/utils";

/** El símbolo de Jauría: una J con la tilde de la «ía» como faro. */
export function Simbolo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={cn("size-9", className)} aria-hidden="true">
      <rect width="512" height="512" rx="112" fill="#f97316" />
      <path d="M300 120v196c0 44-30 76-78 76-40 0-70-22-80-58" fill="none" stroke="#0c0a09" strokeWidth="56" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M352 150l44-52" fill="none" stroke="#0c0a09" strokeWidth="40" strokeLinecap="round" />
    </svg>
  );
}

export function Marca({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-xl font-extrabold tracking-tight", className)}>
      <Simbolo />
      <span>
        Jaur<span className="text-primary">ía</span>
      </span>
    </span>
  );
}
