import Link from "next/link";

// En una invitación o enlace de entrada, sin sesión: primero «Ya tengo cuenta» (quien está en otro club o grupo no crea
// otra; lo pidió el dueño el 8/12/2026) y debajo «Crea tu cuenta». En una sola línea: casi todo el que llega es nuevo, y
// el botón grande de entrar iba por delante del suyo (22/12/2026).
export function YaTengoCuenta({ volver }: { volver: string }) {
  return (
    <p className="flex flex-wrap items-center justify-between gap-x-4 border-y border-tono/10">
      <span className="text-muted-foreground">¿Ya usas Jauría?</span>
      <Link href={`/entrar?siguiente=${encodeURIComponent(volver)}`} className="inline-flex min-h-12 items-center font-semibold text-primary">
        Ya tengo cuenta: entrar
      </Link>
    </p>
  );
}
