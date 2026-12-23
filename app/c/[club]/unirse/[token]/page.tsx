import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CircleX } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { GoogleParaUnirse } from "@/components/google-para-unirse";
import { InvitacionAbierta } from "@/components/invitacion-abierta";
import { LogoDeQuienInvita, loQueTeEspera, QueTeEspera } from "@/components/que-te-espera";
import { YaTengoCuenta } from "@/components/ya-tengo-cuenta";
import { Simbolo } from "@/components/marca";
import { Pie } from "@/components/pie";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Campo, Input } from "@/components/ui/input";
import { registrarmeConInvitacion, salirYVolver, unirmeConMiCuenta } from "@/lib/acciones";
import { clubPorSlug, misClubes, usuarioActual } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { nombresDeRol, palabras, type Rol } from "@/lib/tipos";
import { metadatosDeEntrada } from "@/lib/vista-previa-entrada";
import { unValor } from "@/lib/utils";

const ES_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

type Invitacion = { club_slug: string; club_nombre: string; club_color: string; nombre: string; email: string | null; rol: Rol; valida: boolean };

/** La invitación, si es de este club (una sola vez por visita: la usan la pantalla y su vista previa). */
const verInvitacion = cache(async (slug: string, token: string): Promise<Invitacion | null> => {
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("invitacion_ver", { p_token: token });
  // Un fallo pasajero no es «esta invitación ya no sirve».
  if (error) throw error;
  return ((data as Invitacion[] | null) ?? []).find((i) => i.club_slug === slug) ?? null;
});

export async function generateMetadata({ params }: { params: Promise<{ club: string; token: string }> }): Promise<Metadata> {
  const { club: slug, token } = await params;
  const [invitacion, club, espera] = await Promise.all([verInvitacion(slug, token), clubPorSlug(slug), loQueTeEspera(token)]);
  return metadatosDeEntrada(invitacion && { ...invitacion, tipo: club?.tipo }, espera, "Te invitan a");
}

// Donde llega la persona invitada con su enlace (o con el QR): se crea la cuenta y entra en el club.
export default async function Unirse({
  params,
  searchParams,
}: {
  params: Promise<{ club: string; token: string }>;
  searchParams: Promise<{ email?: string | string[]; firma?: string | string[] }>;
}) {
  const { club: slug, token } = await params;
  // El correo de la invitación de quien pidió su club trae su email en el enlace: se deja escrito (puede cambiarlo).
  const pedido = await searchParams;
  const emailDelEnlace = unValor(pedido.email).trim().slice(0, 200);
  const [invitacion, elClub, usuario, espera] = await Promise.all([verInvitacion(slug, token), clubPorSlug(slug), usuarioActual(), loQueTeEspera(token)]);
  // Club o grupo de amigos, para hablarle con sus palabras.
  const tipoClub = elClub?.tipo;
  const pal = palabras(tipoClub);

  if (!invitacion?.valida) {
    return (
      <main className="fondo-club mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-5 py-8">
        <p className="flex items-start gap-3 border-l-4 border-destructive py-2 pl-4 text-destructive">
          <CircleX className="mt-0.5 size-6 shrink-0" />
          <span>
            <span className="block text-lg font-bold">Esta invitación ya no sirve</span>
            <span className="text-sm">Puede que ya se haya usado, que la hayan anulado o que haya caducado. Pide a quien te invitó que te mande otra.</span>
          </span>
        </p>
        <Button asChild variant="outline">
          <Link href={invitacion ? `/c/${invitacion.club_slug}` : "/"}>{invitacion ? `Ir a la web de ${invitacion.club_nombre}` : "Ir a Jauría"}</Link>
        </Button>
      </main>
    );
  }

  // Para entrar con la cuenta que ya tiene y volver aquí mismo.
  const aqui = `/c/${slug}/unirse/${token}`;
  const yaEsDelClub = usuario ? (await misClubes()).some((c) => c.slug === slug) : false;
  // Quien acaba de crear su club o grupo llega aquí desde «Confirma tu correo» (con su email en el enlace): no le han
  // invitado, es el último paso. Solo le falta la contraseña (el nombre y el email ya están puestos).
  const loAcabaDeCrear = invitacion.rol === "presidente" && Boolean(emailDelEnlace);

  return (
    <main className="fondo-club mx-auto flex min-h-dvh max-w-md flex-col gap-8 px-5 py-8" style={{ "--primary": invitacion.club_color } as React.CSSProperties}>
      {loAcabaDeCrear ? null : <InvitacionAbierta token={token} />}
      <header>
        <LogoDeQuienInvita espera={espera} />
        <p className="text-sm font-medium text-muted-foreground">{loAcabaDeCrear ? "Último paso para entrar en" : "Te han invitado a"}</p>
        <h1 className="mt-1 text-4xl leading-tight font-extrabold tracking-tight">{invitacion.club_nombre}</h1>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-lg">
          Hola, {invitacion.nombre.split(" ")[0]}.{" "}
          {loAcabaDeCrear ? (
            "Lo llevas tú."
          ) : (
            <>
              Entras como <Badge className="text-sm">{nombresDeRol(tipoClub)[invitacion.rol]}</Badge>
            </>
          )}
        </p>
      </header>

      {yaEsDelClub || loAcabaDeCrear ? null : <QueTeEspera espera={espera} tipo={tipoClub} />}

      {yaEsDelClub ? (
        <section className="flex flex-col gap-4">
          <p className="text-muted-foreground">Ya perteneces a este {pal.club} con la cuenta con la que has entrado. No hace falta que uses la invitación.</p>
          <Button asChild size="lg">
            <Link href={`/c/${slug}/inicio`}>Ir a mi {pal.club}</Link>
          </Button>
        </section>
      ) : usuario ? (
        <section className="flex flex-col gap-4">
          <p className="text-muted-foreground">
            Ya tienes cuenta en Jauría ({usuario.email}). Puedes entrar en este {pal.club} con ella, sin crear otra.
          </p>
          <Formulario accion={unirmeConMiCuenta.bind(null, token)} boton={`Unirme a ${invitacion.club_nombre}`} tamano="lg" />
          {/* En un móvil o tableta compartidos puede estar abierta la cuenta de otra persona. */}
          <form data-salir action={salirYVolver.bind(null, aqui)}>
            <button type="submit" className="w-full text-center font-semibold text-primary">
              ¿No eres tú? Salir y entrar con tu cuenta
            </button>
          </form>
        </section>
      ) : (
        <>
        <YaTengoCuenta volver={aqui} />
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-bold">Crea tu cuenta</h2>
          <GoogleParaUnirse destino={{ a: "invitacion", token }} />
          <p className="text-muted-foreground">Con este email y esta contraseña entrarás a partir de ahora.</p>
          <Formulario accion={registrarmeConInvitacion.bind(null, token, unValor(pedido.firma) || null)} boton="Crear mi cuenta y entrar" tamano="lg" vaciar={false}>
            <Campo etiqueta="Nombre y apellidos" htmlFor="nombre">
              <Input id="nombre" name="nombre" autoComplete="name" required maxLength={120} defaultValue={invitacion.nombre} />
            </Campo>
            <Campo etiqueta="Email" htmlFor="email">
              <Input id="email" name="email" type="email" autoComplete="username" inputMode="email" required maxLength={200} defaultValue={invitacion.email ?? (ES_EMAIL.test(emailDelEnlace) ? emailDelEnlace : undefined)} />
            </Campo>
            {/* A quien lo acaba de crear no se le pide la moto: un campo menos (la pone luego en su perfil). */}
            {loAcabaDeCrear ? null : (
              <Campo etiqueta="Tu moto (opcional)" htmlFor="moto">
                <Input id="moto" name="moto" maxLength={120} />
              </Campo>
            )}
            <Campo etiqueta="Contraseña" htmlFor="contrasena" ayuda="Al menos 8 caracteres, y que no la uses en otra web.">
              <Input id="contrasena" name="contrasena" type="password" autoComplete="new-password" required autoFocus={loAcabaDeCrear} />
            </Campo>
          </Formulario>
        </section>
        </>
      )}

      <footer className="mt-auto flex flex-col items-center gap-2 pt-4 text-sm text-muted-foreground">
        <span className="flex items-center gap-2">
          <Simbolo className="size-5" />
          Jauría · la app para rodar en grupo
        </span>
        <Pie />
      </footer>
    </main>
  );
}
