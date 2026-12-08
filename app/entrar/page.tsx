import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { Marca } from "@/components/marca";
import { Pie } from "@/components/pie";
import { Campo, Input } from "@/components/ui/input";
import { entrar } from "@/lib/acciones";
import { clubPorSlug, misClubes } from "@/lib/sesion";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Entrar", robots: { index: false, follow: true } };

// Usuarios del seed (supabase/seed.sql). Solo se enseñan en el equipo de desarrollo, nunca publicado.
const CONTRASENA_LOCAL = "Jauria-local-2026";
const USUARIOS_DE_EJEMPLO = [
  { email: "presidente@demo.test", rol: "Presidente" },
  { email: "junta@demo.test", rol: "Junta" },
  { email: "ruta@demo.test", rol: "Jefe de ruta" },
  { email: "socio@demo.test", rol: "Socio" },
  { email: "aspirante@demo.test", rol: "Aspirante" },
  { email: "simpatizante@demo.test", rol: "Simpatizante" },
  { email: "socio@norte.test", rol: "Socio del otro club" },
  { email: "admin@jauria.test", rol: "Administración de Jauría" },
];

type Props = { searchParams: Promise<{ club?: string; usuario?: string; siguiente?: string }> };

export default async function Entrar({ searchParams }: Props) {
  const { club: slug, usuario, siguiente } = await searchParams;
  const mios = await misClubes();
  const yaDentro = mios.find((c) => c.slug === slug) ?? mios[0];
  if (yaDentro) redirect(`/c/${yaDentro.slug}/inicio`);

  const club = slug ? await clubPorSlug(slug) : null;
  const enDesarrollo = process.env.NODE_ENV === "development";
  const elegido = enDesarrollo ? USUARIOS_DE_EJEMPLO.find((u) => u.email === usuario) : undefined;

  return (
    <main className="fondo-club mx-auto flex min-h-dvh max-w-md flex-col gap-8 px-5 py-8" style={club ? ({ "--primary": club.color } as React.CSSProperties) : undefined}>
      <Link href={club ? `/c/${club.slug}` : "/"} className="inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {club ? club.nombre : "Volver"}
      </Link>

      <div>
        <Marca />
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight">
          {club ? `Entra en tu ${club.tipo === "grupo" ? "grupo" : "club"}` : "Entra en tu club o grupo"}
        </h1>
        <p className="mt-2 text-muted-foreground">Con tu email y tu contraseña de Jauría.</p>
        <Link href="/recuperar" className="mt-2 inline-flex min-h-11 items-center font-semibold text-primary">
          ¿Se te ha olvidado la contraseña?
        </Link>
      </div>

      {/* `key`: al elegir un usuario de ejemplo, los campos se rellenan de nuevo. */}
      <Formulario key={elegido?.email ?? "vacio"} accion={entrar} boton="Entrar" tamano="lg" vaciar={false}>
        <input type="hidden" name="club" value={club?.slug ?? ""} />
        {/* Si viene de una invitación, al entrar vuelve a ella (lo comprueba la acción). */}
        <input type="hidden" name="siguiente" value={siguiente ?? ""} />
        <Campo etiqueta="Email" htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete="username" inputMode="email" required defaultValue={elegido?.email} />
        </Campo>
        <Campo etiqueta="Contraseña" htmlFor="contrasena">
          <Input id="contrasena" name="contrasena" type="password" autoComplete="current-password" required defaultValue={elegido ? CONTRASENA_LOCAL : undefined} />
        </Campo>
      </Formulario>

      {enDesarrollo ? (
        <section className="rounded-xl border border-dashed p-4">
          <h2 className="font-semibold">Usuarios de ejemplo</h2>
          <p className="mt-1 text-sm text-muted-foreground">Toca uno para rellenar los datos y luego «Entrar». Solo sale en este equipo.</p>
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {USUARIOS_DE_EJEMPLO.map((u) => (
              <li key={u.email}>
                <Link
                  href={`/entrar?usuario=${encodeURIComponent(u.email)}${slug ? `&club=${slug}` : ""}`}
                  className={cn(
                    "flex h-11 items-center justify-center rounded-lg border px-2 text-center text-sm font-medium transition-colors hover:bg-muted",
                    elegido?.email === u.email && "border-primary text-primary",
                  )}
                >
                  {u.rol}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Pie className="mt-auto pt-4" />
    </main>
  );
}
