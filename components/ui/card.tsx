import * as React from "react";
import { cn } from "@/lib/utils";

function Card({ className, ...props }: React.ComponentProps<"div">) {
  // Con canto de luz del color del club (ver `.canto` en globals.css).
  return <div data-slot="card" className={cn("canto rounded-2xl p-4 text-card-foreground shadow-[0_18px_40px_-28px_rgba(0,0,0,0.9)]", className)} {...props} />;
}

function CardTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return <h3 data-slot="card-title" className={cn("text-lg leading-snug font-semibold", className)} {...props} />;
}

function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="card-description" className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

export { Card, CardTitle, CardDescription };
