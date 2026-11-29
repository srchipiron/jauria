import Link from "next/link";
import { COMMIT, entorno, NOMBRE_ENTORNO, VERSION } from "@/lib/novedades";
import { cn } from "@/lib/utils";

/**
 * Pie de todas las pantallas: versión de la app, en qué sitio se está viendo (desarrollo, pruebas o final)
 * y enlace a las novedades. Sirve para saber de un vistazo qué se está probando.
 */
export function Pie({ className }: { className?: string }) {
  const sitio = entorno();
  return (
    <p className={cn("flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 px-4 text-center text-xs text-muted-foreground", className)}>
      <span>
        Jauría <span data-testid="version">v{VERSION}</span>
      </span>
      <span
        data-testid="entorno"
        className={cn(
          "rounded-full px-2 py-0.5 font-semibold",
          sitio === "real" ? "bg-exito/15 text-exito" : sitio === "pruebas" ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
        )}
      >
        {NOMBRE_ENTORNO[sitio]}
      </span>
      {COMMIT ? <span>{COMMIT}</span> : null}
      <Link href="/novedades" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2 hover:text-foreground">
        Novedades
      </Link>
      {/* Los textos legales, a un toque desde cualquier pantalla (lo pide la ley). */}
      <Link href="/aviso-legal" className="inline-flex min-h-11 items-center underline underline-offset-2 hover:text-foreground">
        Aviso legal
      </Link>
      <Link href="/privacidad" className="inline-flex min-h-11 items-center underline underline-offset-2 hover:text-foreground">
        Privacidad
      </Link>
      <Link href="/cookies" className="inline-flex min-h-11 items-center underline underline-offset-2 hover:text-foreground">
        Cookies
      </Link>
    </p>
  );
}
