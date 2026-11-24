import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Simbolo } from "@/components/marca";

/**
 * El pie de las páginas públicas (web del club, salida abierta, noticia): quien llega por un enlace compartido ve que
 * esto es Jauría y que puede tener lo mismo para su club o su grupo. Es como se extiende la app de boca en boca.
 */
export function HechoConJauria() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-3 px-5 py-7 text-center">
      <Link href="/" className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
        <Simbolo className="size-6" />
        Hecho con Jauría · la app para rodar en grupo
      </Link>
      <Link
        href="/crear"
        className="inline-flex h-12 items-center gap-2 rounded-xl border border-primary/50 bg-primary/10 px-5 font-bold text-primary hover:bg-primary/20"
      >
        ¿Tienes club o grupo? Pide el tuyo
        <ArrowRight className="size-5" />
      </Link>
    </div>
  );
}
