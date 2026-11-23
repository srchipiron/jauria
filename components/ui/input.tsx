import * as React from "react";
import { cn } from "@/lib/utils";

// 16 px de letra: por debajo, el iPhone amplía la pantalla al tocar el campo.
const base =
  "w-full rounded-lg border border-input bg-background px-3 text-base text-foreground placeholder:text-muted-foreground/70 outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-50";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return <input type={type} data-slot="input" className={cn(base, "h-12", className)} {...props} />;
}

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn(base, "min-h-28 py-3 leading-relaxed", className)} {...props} />;
}

function Label({ className, ...props }: React.ComponentProps<"label">) {
  return <label data-slot="label" className={cn("mb-1.5 block text-sm font-medium text-foreground", className)} {...props} />;
}

/** Etiqueta + campo, uno debajo de otro. */
function Campo({ etiqueta, ayuda, htmlFor, children }: { etiqueta: string; ayuda?: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div>
      <Label htmlFor={htmlFor}>{etiqueta}</Label>
      {children}
      {ayuda ? <p className="mt-1.5 text-sm text-muted-foreground">{ayuda}</p> : null}
    </div>
  );
}

export { Input, Textarea, Label, Campo };
