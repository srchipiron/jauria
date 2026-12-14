import Link from "next/link";
import { Button } from "@/components/ui/button";

// En una invitación o enlace de entrada, sin sesión: las dos puertas a la vista, como en cualquier web seria. Primero
// «Ya tengo cuenta» (quien está en otro club o grupo no crea otra) y debajo, separado, «Crear cuenta».
export function YaTengoCuenta({ volver, club }: { volver: string; club: string }) {
  return (
    <section aria-labelledby="ya-tengo-cuenta" className="flex flex-col gap-3">
      <h2 id="ya-tengo-cuenta" className="text-xl font-bold">
        ¿Ya usas Jauría?
      </h2>
      <p className="text-muted-foreground">
        Si estás en otro club o grupo, entra con tu cuenta de siempre y te unes a {club} con un toque. No hace falta otra.
      </p>
      <Button asChild size="lg" variant="outline">
        <Link href={`/entrar?siguiente=${encodeURIComponent(volver)}`}>Ya tengo cuenta: entrar</Link>
      </Button>
    </section>
  );
}

/** La raya entre «Ya tengo cuenta» y «Crea tu cuenta». */
export function SeparadorDeCuenta() {
  return (
    <div aria-hidden="true" className="flex items-center gap-3 text-sm text-muted-foreground">
      <span className="h-px flex-1 bg-tono/10" />o, si es tu primera vez<span className="h-px flex-1 bg-tono/10" />
    </div>
  );
}
