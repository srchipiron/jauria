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
      <Link href="/" className="flex flex-col items-center gap-2 text-muted-foreground hover:text-foreground">
        <Simbolo className="size-8" />
        <span>
          Hecho con <span className="font-bold text-foreground">Jauría</span> · la app para rodar en grupo
        </span>
      </Link>
      <Link
        href="/crear"
        className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-tono/15 px-5 py-2 text-center font-bold text-primary hover:bg-muted"
      >
        ¿Tienes club o grupo? Pide el tuyo
        <ArrowRight className="size-5" />
      </Link>
    </div>
  );
}
