import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { MensajeParaElGrupo } from "@/components/mensaje-para-el-grupo";
import { Campo, Input } from "@/components/ui/input";
import { crearInvitacion } from "@/lib/acciones";
import { abrirEntrada } from "@/lib/acciones-entrada";
import { caducaElEnlace, DIAS_DEL_ENLACE } from "@/lib/enlace-de-entrada";
import { cuantos, fechaConAnio, fechaLarga, hora } from "@/lib/formato";
import { formasDeInvitar, type FormaDeInvitar } from "@/lib/formas-de-invitar";
import { direccionDelSitio, exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { esClub, nombresDeRol, palabras, type Rol } from "@/lib/tipos";

export const metadata: Metadata = { title: "Mete a tu gente" };

// A quién se puede invitar (el presidente no se nombra por invitación).
const ROLES_INVITABLES: { rol: Rol; ayuda: string; enGrupo?: string }[] = [
  { rol: "socio", ayuda: "Ve todo lo del club y se apunta a las salidas.", enGrupo: "Ve todo lo del grupo y se apunta a las salidas." },
  { rol: "aspirante", ayuda: "Como el socio, mientras está a prueba." },
  { rol: "simpatizante", ayuda: "Solo ve lo público." },
  { rol: "jefe_ruta", ayuda: "Además, crea salidas.", enGrupo: "Además, organiza salidas y pasa lista." },
  { rol: "junta", ayuda: "Además, lleva socios, noticias y salidas.", enGrupo: "Ayuda a llevar el grupo: la gente, las noticias y las salidas." },
];

/**
 * «Mete a tu gente», paso a paso: primero a quién y luego solo lo que hace falta para eso (el mensaje para el grupo de
 * WhatsApp, la invitación a una persona o el código para quien está delante). Cada respuesta es una dirección (`?como=`):
 * el botón de atrás del móvil vuelve a la pregunta. Alargar, cambiar o cerrar el enlace sigue en `/junta/entrada`.
 */
export default async function MeteATuGente({ params, searchParams }: { params: Promise<{ club: string }>; searchParams: Promise<{ como?: string | string[] }> }) {
  const [{ club: slug }, { como }] = await Promise.all([params, searchParams]);
  const { club, puede } = await exigirSocio(slug);
  if (!puede("socios.gestionar")) redirect(`/c/${slug}/inicio`);
  const formas = formasDeInvitar(club.tipo);
  const forma = formas.find((f) => f.como === como);
  const aqui = `/c/${slug}/junta/invitar`;

  return (
    <>
      <Link href={forma ? aqui : `/c/${slug}/junta#invitar`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {forma ? "Mete a tu gente" : esClub(club.tipo) ? "Panel de la junta" : "Organizar el grupo"}
      </Link>
      <header>
        <h1 className="titular text-3xl">{forma?.titulo ?? "¿A quién quieres meter?"}</h1>
        {forma ? null : <p className="mt-1 text-muted-foreground">Elige y te lo damos hecho.</p>}
      </header>

      {!forma ? (
        <ListaDeFormas slug={slug} formas={formas} />
      ) : forma.como === "persona" ? (
        <AUnaPersona slug={slug} tipo={club.tipo} puedeJunta={puede("club.administrar")} />
      ) : (
        <ConEnlace slug={slug} club={club} como={forma.como} />
      )}
    </>
  );
}

function ListaDeFormas({ slug, formas }: { slug: string; formas: FormaDeInvitar[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {formas.map((f) => (
        <li key={f.como}>
          <Link href={`/c/${slug}/junta/invitar?como=${f.como}`} className="canto flex min-h-20 items-center gap-3 rounded-xl p-4 hover:bg-muted">
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold">{f.opcion}</span>
              <span className="text-muted-foreground">{f.ayuda}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function AUnaPersona({ slug, tipo, puedeJunta }: { slug: string; tipo: Parameters<typeof esClub>[0]; puedeJunta: boolean }) {
  const deClub = esClub(tipo);
  const nombres = nombresDeRol(tipo);
  // En un grupo de amigos no hay aspirantes ni simpatizantes: se entra como miembro.
  const roles = ROLES_INVITABLES.filter((r) => (deClub || r.enGrupo) && (r.rol !== "junta" || puedeJunta));
  return (
    <Formulario accion={crearInvitacion.bind(null, slug)} boton="Crear invitación" tamano="lg">
      <Campo etiqueta="Nombre de la persona" htmlFor="invitar-nombre">
        <Input id="invitar-nombre" name="nombre" required maxLength={120} />
      </Campo>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">¿Cómo entra?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {roles.map(({ rol, ayuda, enGrupo }) => (
            <label key={rol} className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
              <input type="radio" name="rol" value={rol} defaultChecked={rol === "socio"} className="mt-1 size-5 shrink-0 accent-(--primary)" />
              <span>
                <span className="block font-semibold">{nombres[rol]}</span>
                <span className="text-sm text-muted-foreground">{deClub ? ayuda : enGrupo}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Campo etiqueta="Email (opcional)" htmlFor="invitar-email" ayuda="Si lo sabes, le llega también por correo.">
        <Input id="invitar-email" name="email" type="email" autoComplete="off" inputMode="email" maxLength={200} />
      </Campo>
    </Formulario>
  );
}

async function ConEnlace({ slug, club, como }: { slug: string; club: Awaited<ReturnType<typeof exigirSocio>>["club"]; como: "grupo" | "delante" }) {
  const supabase = await crearCliente();
  const [{ data }, { data: proxima }, { data: deAperturas }, sitio] = await Promise.all([
    supabase.from("enlaces_entrada").select("token, activo, usos, cambiado_en").eq("club_id", club.id).maybeSingle(),
    supabase.from("salidas").select("id, titulo, fecha, punto_encuentro").eq("club_id", club.id).eq("oficial", true).neq("estado", "cancelada")
      .gt("fecha", new Date().toISOString()).order("fecha").limit(1).maybeSingle(),
    supabase.rpc("enlace_entrada_aperturas", { p_club: club.id }),
    direccionDelSitio(),
  ]);
  const e = data as { token: string; activo: boolean; usos: number; cambiado_en: string } | null;
  const caduca = e ? caducaElEnlace(e.cambiado_en) : null;
  const vale = Boolean(e?.activo) && caduca!.getTime() > Date.now();
  const pal = palabras(club.tipo);
  const comoEntran = esClub(club.tipo) ? " Entran como aspirantes y luego los pasas a socios desde su ficha." : "";

  if (!e || !vale) {
    return (
      <section className="flex flex-col gap-4">
        {/* Quien la cerró lo hizo por algo: se le dice antes de volver a abrirla. */}
        {e ? (
          <p className="border-l-4 border-amber-400 py-1.5 pl-3">
            {e.activo ? "El enlace que teníais ha caducado." : `Ahora mismo la entrada del ${pal.club} está cerrada.`} Al seguir, el mismo enlace vuelve a valer.
          </p>
        ) : null}
        <p className="text-lg">
          Es un solo enlace para todos: cada uno lo abre, se crea su cuenta en un minuto y ya está dentro.{comoEntran}
        </p>
        <Formulario
          accion={abrirEntrada.bind(null, slug, false)}
          boton={e ? "Volver a abrirla" : como === "grupo" ? "Preparar el mensaje" : "Sacar el código"}
          tamano="lg"
        />
        <p className="text-sm text-muted-foreground">Vale {DIAS_DEL_ENLACE} días. Lo puedes cambiar o cerrar cuando quieras.</p>
      </section>
    );
  }

  // Con una salida por delante, el enlace lleva a ella: es la mejor razón para entrar hoy.
  const paraTodos = `${sitio}/c/${slug}/entra/${e.token}`;
  const enlace = `${paraTodos}${proxima ? `?salida=${proxima.id as string}` : ""}`;
  const usos = Number(e.usos ?? 0);
  const aperturas = Number(deAperturas ?? 0);
  const pie = (
    <div className="flex flex-col gap-1 border-t border-tono/10 pt-4 text-sm text-muted-foreground">
      <p>
        {usos ? `Con este enlace ${usos === 1 ? "ha entrado 1 persona" : `han entrado ${usos} personas`}.` : "Aún no ha entrado nadie con este enlace."}
        {aperturas ? ` Sin cuenta, se ha abierto ${cuantos(aperturas, "vez", "veces")}.` : null}
        {comoEntran}
      </p>
      <p>
        Vale hasta el {fechaConAnio(caduca!.toISOString())}. A quien ya estuvo y se fue no le sirve:{" "}
        <Link href={`/c/${slug}/junta/invitar?como=persona`} className="font-semibold text-primary underline underline-offset-2">
          invítale por su nombre
        </Link>
        .
      </p>
      <Link href={`/c/${slug}/junta/entrada`} className="inline-flex min-h-11 items-center self-start font-semibold text-primary underline underline-offset-2">
        Alargarlo, cambiarlo o cerrarlo
      </Link>
    </div>
  );

  if (como === "delante") {
    // Sin la salida: cuanto más corto el enlace, más grandes los cuadros y mejor lo enfoca cualquier móvil.
    const qr = await QRCode.toString(paraTodos, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
    return (
      <>
        <p className="-mt-3 text-lg">Que lo enfoque con la cámara del móvil y toque el enlace que le sale. Le vale a todos los que estén contigo.</p>
        {/* El QR lo genera el servidor a partir del enlace: no viene de fuera. */}
        <div className="mx-auto w-full max-w-80 rounded-xl bg-white p-4" role="img" aria-label="Código QR del enlace de entrada" dangerouslySetInnerHTML={{ __html: qr }} />
        {pie}
      </>
    );
  }

  const laProxima = proxima
    ? `\n\nLa próxima: ${proxima.titulo as string}, ${fechaLarga(proxima.fecha as string).toLowerCase()} a las ${hora(proxima.fecha as string)}, en ${proxima.punto_encuentro as string}. Desde ahí te apuntas.`
    : "";
  const mensaje = `🏍️ Para las salidas vamos a usar Jauría: se ve quién viene, dónde quedamos y la ruta en el mapa, y no se pierde entre mensajes.${laProxima}\n\nAbre este enlace, crea tu cuenta (un minuto, sin instalar nada) y ya estás en ${club.nombre}:`;
  return (
    <>
      <MensajeParaElGrupo mensaje={mensaje} enlace={enlace} aDondeInvitar={`/c/${slug}/junta/invitar?como=persona`} />
      {pie}
    </>
  );
}
