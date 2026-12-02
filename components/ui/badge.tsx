import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1 rounded-[5px] px-1.5 py-0.5 text-xs font-bold tracking-wide whitespace-nowrap", {
  variants: {
    variant: {
      default: "bg-primary/15 text-primary",
      neutro: "bg-muted text-muted-foreground",
      exito: "bg-exito/15 text-exito",
      aviso: "bg-destructive/15 text-destructive",
    },
  },
  defaultVariants: { variant: "default" },
});

function Badge({ className, variant, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
