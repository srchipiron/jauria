import { PideSerSocio } from "@/components/pide-ser-socio";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { BotonImprimir } from "@/components/boton-imprimir";
import { CompartirTarjeta } from "@/components/compartir-tarjeta";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { urlDeFoto } from "@/lib/fotos";
import { fechaConAnio, isoAFechaLocal } from "@/lib/formato";
import { puestoEn, temporadaPorCerrar } from "@/lib/manada";
import { direccionDelSitio, exigirSocio } from "@/lib/sesion";
import { SinPlan } from "@/components/sin-plan";
import { crearCliente } from "@/lib/supabase/server";
import { esClub, nombreVisible, palabras } from "@/lib/tipos";

export const metadata: Metadata = { title: "Resumen del año" };

type Resumen = {
  salidas: number;
  km: number;
  asistencias: number;
  personas_distintas: number;
  socios: number;
  altas: number;
  noticias: number;
  fotos: number;
  recaudado: number | null;
  mejor_salida_id: string | null;
  mejor_salida_titulo: string | null;
  mejor_salida_fecha: string | null;
  mejor_salida_asistentes: number | null;
};

const numero = new Intl.NumberFormat("es-ES");
const euros = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const MEDALLAS = ["🥇", "🥈", "🥉"];

// El resumen del año del club: para la asamblea (se imprime o se guarda en PDF) y para presumir.
export default async function ResumenDelAnio({ params }: { params: Promise<{ club: string; anio?: string[] }> }) {
  const { club: slug, anio: trozos } = await params;
  const { club, miClub, puede } = await exigirSocio(slug);
  if (!puede("privado.ver")) {
    // El simpatizante no ve lo de dentro: se le explica en vez de un «no existe».
    const pal = palabras(club.tipo);
    return (
      <>
        <h1 className="titular text-3xl">Resumen del año</h1>
        <p className="text-muted-foreground">
          El resumen del año es para los {pal.socios} del {pal.club}: cuenta las salidas, quién fue y las fotos, que solo ven por dentro.
        </p>
        <PideSerSocio slug={slug} tipo={club.tipo} rol={miClub.rol} genero={miClub.genero} />
        <Link href={`/c/${slug}/inicio`} className="inline-flex min-h-11 items-center self-start font-semibold text-primary underline-offset-4 hover:underline">
          Volver al inicio
        </Link>
      </>
    );
  }
  const esteAnio = Number(isoAFechaLocal(new Date().toISOString()).slice(0, 4));
  const anio = trozos?.length ? Number(trozos[0]) : esteAnio;
  if (trozos && (trozos.length > 1 || !Number.isInteger(anio) || anio < 2020 || anio > esteAnio)) notFound();

  const supabase = await crearCliente();
  // Desde mayo de 2027, el resumen del año va con el plan (en un club; un grupo lo tiene siempre).
  if (esClub(club.tipo)) {
    const { data: completa } = await supabase.rpc("web_completa", { p_club: club.id });
    if (completa === false) return <SinPlan titulo="Resumen del año" que="El resumen del año" slug={slug} administra={puede("club.administrar")} />;
  }
  const desde = `${anio}-01-01T00:00:00+01:00`;
  const hasta = `${anio + 1}-01-01T00:00:00+01:00`;
  const [{ data: resumenData }, { data: manadaData }, { data: fotosData }] = await Promise.all([
    supabase.rpc("resumen_del_anio", { p_club: club.id, p_anio: anio }).maybeSingle(),
    supabase.rpc("manada", { p_club: club.id, p_anio: anio }),
    supabase.from("salida_fotos").select("id, ruta").eq("club_id", club.id).gte("creada_en", desde).lt("creada_en", hasta).order("creada_en", { ascending: false }).limit(6),
    // En enero, abrir el del año que acaba de terminar da por visto su aviso.
    anio === temporadaPorCerrar(new Date()) ? supabase.rpc("marcar_visto", { p_canal: "anio", p_ref: club.id }) : null,
  ]);
  const r = resumenData as Resumen | null;
  const podio = ((manadaData ?? []) as { usuario_id: string; nombre: string; mote: string | null; foto_ruta: string | null; puntos: number; rutas: number }[])
    .filter((m) => m.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, 3);
  const fotos = (fotosData ?? []) as { id: string; ruta: string }[];
  const logo = urlDeFoto(club.logo_ruta, "pequena");
  const esGrupo = club.tipo === "grupo";

  const cifras = r
    ? [
        { valor: numero.format(r.salidas), texto: r.salidas === 1 ? "salida" : "salidas" },
        { valor: numero.format(r.km), texto: "km en salidas oficiales" },
        { valor: numero.format(r.asistencias), texto: `veces que alguien fue (${r.personas_distintas} ${r.personas_distintas === 1 ? "persona" : "personas"})` },
        { valor: numero.format(r.socios), texto: `${esGrupo ? "miembros" : "socios"} (${r.altas} ${r.altas === 1 ? "nuevo" : "nuevos"} este año)` },
        { valor: numero.format(r.noticias), texto: r.noticias === 1 ? "noticia" : "noticias" },
        { valor: numero.format(r.fotos), texto: r.fotos === 1 ? "foto en las galerías" : "fotos en las galerías" },
        ...(r.recaudado !== null && !esGrupo ? [{ valor: euros.format(Number(r.recaudado)), texto: "cobrado en cuotas (solo lo ve la junta)" }] : []),
      ]
    : [];

  return (
    <div className="imprimible flex flex-col gap-8">
      <div className="no-imprimir flex items-center justify-between gap-2">
        {anio > 2020 ? (
          <Link href={`/c/${slug}/resumen/${anio - 1}`} className="inline-flex h-11 items-center gap-1 rounded-full border px-4 font-semibold hover:bg-muted">
            <ChevronLeft className="size-4" />
            {anio - 1}
          </Link>
        ) : (
          <span />
        )}
        {anio < esteAnio ? (
          <Link href={`/c/${slug}/resumen/${anio + 1}`} className="inline-flex h-11 items-center gap-1 rounded-full border px-4 font-semibold hover:bg-muted">
            {anio + 1}
            <ChevronRight className="size-4" />
          </Link>
        ) : null}
      </div>

      <header className="flex items-center gap-4">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" className="size-20 shrink-0 rounded-2xl border bg-white object-contain p-1" />
        ) : null}
        <div className="min-w-0">
          <p className="text-lg font-semibold text-muted-foreground">{club.nombre}</p>
          <h1 className="titular text-4xl">El año {anio}</h1>
          {anio === esteAnio ? <p className="text-muted-foreground">Hasta hoy. Se completa solo según pasan las salidas.</p> : null}
        </div>
      </header>

      {r && r.salidas + r.noticias + r.fotos + r.altas > 0 ? (
        <>
          <ul className="grid grid-cols-2 gap-3">
            {cifras.map((c) => (
              <li key={c.texto} className="rounded-2xl border bg-card p-4">
                <p className="text-3xl font-black text-primary tabular-nums">{c.valor}</p>
                <p className="mt-1 leading-tight text-muted-foreground">{c.texto}</p>
              </li>
            ))}
          </ul>

          {r.mejor_salida_id && r.mejor_salida_fecha ? (
            <section>
              <TituloSeccion>La salida con más gente</TituloSeccion>
              <Link href={`/c/${slug}/salidas/${r.mejor_salida_id}`} className="block rounded-2xl border bg-card p-4 hover:bg-muted">
                <p className="text-xl font-bold">{r.mejor_salida_titulo}</p>
                <p className="text-muted-foreground">
                  {fechaConAnio(r.mejor_salida_fecha)} · fueron {r.mejor_salida_asistentes}
                </p>
              </Link>
            </section>
          ) : null}

          {podio.length ? (
            <section>
              <TituloSeccion>Podio del ranking</TituloSeccion>
              <ol className="flex flex-col gap-2">
                {podio.map((m, i) => (
                  <li key={m.usuario_id} className="flex items-center gap-3 rounded-2xl border bg-card p-3">
                    <span className="text-3xl" aria-label={`Puesto ${puestoEn(podio, i)}`}>
                      {MEDALLAS[puestoEn(podio, i) - 1]}
                    </span>
                    <Avatar nombre={nombreVisible(m)} foto={m.foto_ruta} className="size-11" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-lg font-bold">{nombreVisible(m)}</span>
                      <span className="text-sm text-muted-foreground">
                        {numero.format(m.puntos)} puntos · {m.rutas} {m.rutas === 1 ? "salida" : "salidas"}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {fotos.length ? (
            <section>
              <TituloSeccion>Algunas fotos</TituloSeccion>
              <ul className="grid grid-cols-3 gap-2">
                {fotos.map((f) => (
                  <li key={f.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={urlDeFoto(f.ruta, "pequena") ?? ""} alt="" className="aspect-square w-full rounded-xl object-cover" />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : (
        <Vacio>Todavía no hay nada que contar de {anio}. En cuanto haya salidas, aquí saldrá el resumen.</Vacio>
      )}

      {r && r.salidas > 0 ? (
        <div className="no-imprimir">
          <CompartirTarjeta
            imagen={`/c/${slug}/tarjeta-del-anio/${anio}`}
            enlace={`${await direccionDelSitio()}/c/${slug}`}
            texto={`🏍️ Así ha sido nuestro ${anio}: ${numero.format(r.salidas)} ${r.salidas === 1 ? "salida" : "salidas"}`}
            fichero={`${slug}-${anio}`}
            rotulo={`Compartid vuestro ${anio}`}
            detalle={`En una imagen, sin nombres.${club.privado ? "" : ` Lleva a la web del ${palabras(club.tipo).club}.`}`}
          />
        </div>
      ) : null}

      <div className="no-imprimir flex flex-col items-start gap-2">
        <BotonImprimir />
        <p className="text-sm text-muted-foreground">{esGrupo ? "Para guardarlo o pasarlo por WhatsApp en PDF." : "Para leerlo en la asamblea o pasarlo por el grupo en PDF."}</p>
      </div>
      <p className="hidden text-sm print:block">Hecho con Jauría · jauria.club</p>
    </div>
  );
}
