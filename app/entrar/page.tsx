import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BotonGoogle } from "@/components/boton-google";
import { EnlaceARecuperar } from "@/components/email-para-recuperar";
import { Formulario } from "@/components/formulario";
import { Marca } from "@/components/marca";
import { Pie } from "@/components/pie";
import { Button } from "@/components/ui/button";
import { Campo, Input } from "@/components/ui/input";
import { entrar, entrarConGoogle } from "@/lib/acciones";
import { clienteDeGoogle, googleActivado } from "@/lib/google";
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

type Props = { searchParams: Promise<{ club?: string; usuario?: string; siguiente?: string; google?: string }> };

export default async function Entrar({ searchParams }: Props) {
  const { club: slug, usuario, siguiente, google } = await searchParams;
  const mios = await misClubes();
  const yaDentro = mios.find((c) => c.slug === slug) ?? mios[0];
  if (yaDentro) redirect(`/c/${yaDentro.slug}/inicio`);

  const [club, conGoogle] = await Promise.all([slug ? clubPorSlug(slug) : null, googleActivado()]);
  // Con el botón de Google, su ventana dice «Jauría» y no la dirección de Supabase. El de siempre, por si no carga.
  const clienteGoogle = conGoogle ? await clienteDeGoogle() : null;
  const botonDeSiempre = (
    <form action={entrarConGoogle.bind(null, siguiente ?? "")} className="flex flex-col gap-2">
      <Button type="submit" variant="outline" size="lg" className="w-full">
        <LogoGoogle />
        Continuar con Google
      </Button>
      <p className="text-center text-sm text-muted-foreground">Si tu cuenta de Jauría usa el mismo correo que tu Google.</p>
    </form>
  );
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
      {/* Debajo del formulario y no arriba: si la contraseña falla, el aviso queda justo encima (auditoría del 17/12/2026). */}
      <EnlaceARecuperar className="-mt-4 inline-flex min-h-11 items-center self-start font-semibold text-primary">
        ¿Se te ha olvidado la contraseña?
      </EnlaceARecuperar>

      {google === "sin-cuenta" ? (
        <p role="alert" className="border-l-4 border-destructive py-1.5 pl-3 text-sm">
          No hay ninguna cuenta de Jauría con ese correo de Google. Para la primera vez hace falta la invitación o el enlace de tu club o grupo: ábrelo y
          ahí ya puedes usar Google.
        </p>
      ) : google === "sin-confirmar" ? (
        <p role="alert" className="border-l-4 border-destructive py-1.5 pl-3 text-sm">
          Tu cuenta aún no ha confirmado el correo. Entra con tu email y tu contraseña y toca el enlace del correo que te mandamos; después ya podrás entrar
          con Google.
        </p>
      ) : google === "error" ? (
        <p role="alert" className="border-l-4 border-destructive py-1.5 pl-3 text-sm">
          No se ha podido entrar con Google. Prueba otra vez o entra con tu email y tu contraseña.
        </p>
      ) : null}

      {conGoogle ? (
        clienteGoogle ? (
          <BotonGoogle cliente={clienteGoogle} destino={{ a: "entrar", siguiente: siguiente ?? "" }} ayuda="Si tu cuenta de Jauría usa el mismo correo que tu Google.">
            {botonDeSiempre}
          </BotonGoogle>
        ) : (
          botonDeSiempre
        )
      ) : null}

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

/** La «G» de Google en sus colores, como pide su guía para el botón. */
function LogoGoogle() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="size-5">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
