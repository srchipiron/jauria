import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleX } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { GoogleParaUnirse } from "@/components/google-para-unirse";
import { LogoDeQuienInvita, loQueTeEspera, QueTeEspera } from "@/components/que-te-espera";
import { YaTengoCuenta } from "@/components/ya-tengo-cuenta";
import { Simbolo } from "@/components/marca";
import { Pie } from "@/components/pie";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Campo, Input } from "@/components/ui/input";
import { salirYVolver } from "@/lib/acciones";
import { registrarmeConEnlace, unirmeConEnlace } from "@/lib/acciones-entrada";
import { trasEntrar } from "@/lib/enlace-de-entrada";
import { misClubes, usuarioActual } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { metadatosDeEntrada } from "@/lib/vista-previa-entrada";
import { ES_UUID, nombresDeRol, palabras, type Rol, type TipoClub } from "@/lib/tipos";

type Enlace = { club_slug: string; club_nombre: string; club_color: string; club_tipo: TipoClub; rol: Rol; valida: boolean };

/** El enlace, si es de este club (una sola vez por visita: lo usan la pantalla y su vista previa). */
const verEnlace = cache(async (slug: string, token: string): Promise<Enlace | null> => {
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("enlace_entrada_ver", { p_token: token });
  // Un fallo no es «el enlace no vale».
  if (error) throw new Error(error.message);
  return ((data as Enlace[] | null) ?? []).find((e) => e.club_slug === slug) ?? null;
});

export async function generateMetadata({ params }: { params: Promise<{ club: string; token: string }> }): Promise<Metadata> {
  const { club: slug, token } = await params;
  const [enlace, espera] = await Promise.all([verEnlace(slug, token), loQueTeEspera(token)]);
  return metadatosDeEntrada(enlace && { ...enlace, tipo: enlace.club_tipo }, espera, "Únete a");
}

// Donde llega quien abre el enlace abierto de un club o grupo (o su QR): se crea la cuenta (o usa la suya) y entra.
// Con `?salida=` (el que sale de «Avisa a tu gente»), después va derecho a esa salida; quien ya está dentro, al momento.
export default async function EntrarConEnlace({ params, searchParams }: { params: Promise<{ club: string; token: string }>; searchParams: Promise<{ salida?: string | string[] }> }) {
  const [{ club: slug, token }, { salida: pedida }] = await Promise.all([params, searchParams]);
  const salida = typeof pedida === "string" && ES_UUID.test(pedida) ? pedida : null;
  // Todo a la vez: es la pantalla que se abre desde WhatsApp y tardaba unos 4 segundos en frío.
  const [enlace, usuario, espera] = await Promise.all([verEnlace(slug, token), usuarioActual(), loQueTeEspera(token)]);
  const pal = palabras(enlace?.club_tipo);

  if (!enlace?.valida) {
    return (
      <main className="fondo-club mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-5 py-8">
        <p className="flex items-start gap-3 border-l-4 border-destructive py-2 pl-4 text-destructive">
          <CircleX className="mt-0.5 size-6 shrink-0" />
          <span>
            <span className="block text-lg font-bold">Este enlace ya no sirve</span>
            <span className="text-sm">Lo han cerrado, lo han cambiado por otro o ha caducado (vale 90 días). Pide el nuevo a quien te lo pasó.</span>
          </span>
        </p>
        <Button asChild variant="outline">
          <Link href={enlace ? `/c/${enlace.club_slug}` : "/"}>{enlace ? `Ir a la web de ${enlace.club_nombre}` : "Ir a Jauría"}</Link>
        </Button>
      </main>
    );
  }

  // Para entrar con la cuenta que ya tiene y volver aquí mismo.
  const aqui = `/c/${slug}/entra/${token}${salida ? `?salida=${salida}` : ""}`;
  const yaEsDelClub = usuario ? (await misClubes()).some((c) => c.slug === slug) : false;
  if (yaEsDelClub && salida) redirect(await trasEntrar(await crearCliente(), slug, salida, false));

  return (
    <main className="fondo-club mx-auto flex min-h-dvh max-w-md flex-col gap-8 px-5 py-8" style={{ "--primary": enlace.club_color } as React.CSSProperties}>
      <header>
        <LogoDeQuienInvita espera={espera} />
        <p className="text-sm font-medium text-muted-foreground">Te han pasado el enlace de</p>
        <h1 className="mt-1 text-4xl leading-tight font-extrabold tracking-tight">{enlace.club_nombre}</h1>
        {/* A quien ya está dentro no se le dice con qué papel entraría: conserva el suyo. En un grupo todos entran igual. */}
        {yaEsDelClub || enlace.club_tipo === "grupo" ? null : (
          <p className="mt-3 flex flex-wrap items-center gap-2 text-lg">
            Entras como <Badge className="text-sm">{nombresDeRol(enlace.club_tipo)[enlace.rol]}</Badge>
          </p>
        )}
      </header>

      {yaEsDelClub ? null : <QueTeEspera espera={espera} tipo={enlace.club_tipo} />}

      {yaEsDelClub ? (
        <section className="flex flex-col gap-4">
          <p className="text-muted-foreground">Ya estás en este {pal.club} con la cuenta con la que has entrado.</p>
          <Button asChild size="lg">
            <Link href={`/c/${slug}/inicio`}>Ir a mi {pal.club}</Link>
          </Button>
        </section>
      ) : usuario ? (
        <section className="flex flex-col gap-4">
          <p className="text-muted-foreground">Ya tienes cuenta en Jauría ({usuario.email}). Entra en este {pal.club} con ella, sin crear otra.</p>
          <Formulario accion={unirmeConEnlace.bind(null, token, salida)} boton={`Unirme a ${enlace.club_nombre}`} tamano="lg" />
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
          <GoogleParaUnirse destino={{ a: "enlace", token, salida }} />
          <p className="text-muted-foreground">Con este email y esta contraseña entrarás a partir de ahora.</p>
          <Formulario accion={registrarmeConEnlace.bind(null, token, salida)} boton="Crear mi cuenta y entrar" tamano="lg" vaciar={false}>
            <Campo etiqueta="Nombre y apellidos" htmlFor="nombre">
              <Input id="nombre" name="nombre" autoComplete="name" required maxLength={120} />
            </Campo>
            <Campo etiqueta="Email" htmlFor="email">
              <Input id="email" name="email" type="email" autoComplete="username" inputMode="email" required maxLength={200} />
            </Campo>
            {/* La moto no se pide aquí: un campo menos. Se pone luego en «Mis motos». */}
            <Campo etiqueta="Contraseña" htmlFor="contrasena" ayuda="Al menos 8 caracteres, y que no la uses en otra web.">
              <Input id="contrasena" name="contrasena" type="password" autoComplete="new-password" required />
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
