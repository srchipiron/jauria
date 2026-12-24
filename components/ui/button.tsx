import * as React from "react";
// Solo esta pieza: desde "radix-ui" a secas venía la biblioteca entera (77 KB) en el chat, las salidas y las noticias.
import * as Slot from "radix-ui/slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Botones grandes: se usan con el dedo (y a veces con guantes).
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-bold transition-[background-color,filter,transform] outline-none active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "brillo bg-primary text-primary-foreground hover:brightness-110",
        outline: "border border-tono/15 bg-tono/[0.04] text-foreground hover:bg-tono/10",
        secondary: "bg-muted text-foreground hover:bg-muted/70",
        ghost: "text-muted-foreground hover:bg-muted hover:text-foreground",
        // Lo que no tiene vuelta atrás (borrar la cuenta, irse del club…): rojo en la letra y el borde, sin relleno.
        peligro: "border border-destructive/50 text-destructive hover:bg-destructive/10",
      },
      size: {
        default: "h-12 px-5 text-base",
        // Ni el pequeño baja de 44 px: se pulsa con el dedo gordo y a veces con guantes.
        sm: "h-11 px-4 text-base",
        lg: "h-14 px-6 text-lg",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

type Props = React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean };

function Button({ className, variant, size, asChild = false, ...props }: Props) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { Button, buttonVariants };
