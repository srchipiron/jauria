import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Camera, ChevronRight, CircleHelp, IdCard, Trophy, Vote, Wallet } from "lucide-react";
import { TarjetaEncuesta } from "@/components/encuesta";
import { FondoGenerico } from "@/components/fondo-generico";
import { encuestasDelClub } from "@/lib/encuestas";
import { TarjetaNoticia, TituloSeccion, Vacio } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { urlDeFoto } from "@/lib/fotos";
import { cuantoFalta, fechaLarga, hora, textoPlazas } from "@/lib/formato";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_SALIDA, type Noticia, type Salida } from "@/lib/tipos";
import { COLUMNAS_NOTICIA } from "@/lib/tipos";

export const metadata: Metadata = { title: "Inicio" };

// Inicio del socio: la próxima salida y las últimas noticias. La base de datos ya filtra lo que puede ver.
export default async function Inicio({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, usuario, saludo, foto, fotoDeMoto, puede } = await exigirSocio(slug);

  const supabase = await crearCliente();
  const [{ data: proximas }, { data: noticias }] = await Promise.all([
    supabase.from("salidas").select(COLUMNAS_SALIDA).eq("club_id", club.id).eq("estado", "programada")
      .gte("fecha", new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString()).order("fecha").limit(1),
    supabase.from("noticias").select(COLUMNAS_NOTICIA).eq("club_id", club.id).order("fijada", { ascending: false }).order("publicada_en", { ascending: false }).limit(5),
  ]);
  const proxima = (proximas?.[0] as Salida | undefined) ?? null;
  const { data: mia } = proxima
    ? await supabase.from("asistencias").select("salida_id").eq("salida_id", proxima.id).eq("usuario_id", usuario.id).maybeSingle()
    : { data: null };
  // Cuáles de esas noticias he marcado ya como leídas, para señalar las que no.
  const { data: marcas } = noticias?.length
    ? await supabase.from("noticias_leidas").select("noticia_id").eq("usuario_id", usuario.id).in("noticia_id", noticias.map((n) => n.id as string))
    : { data: null };
  const leidas = new Set((marcas ?? []).map((m) => m.noticia_id as string));

  // Encuestas abiertas (la primera sin votar se vota aquí mismo) y cuotas que me quedan por pagar.
  const veoLoPrivado = puede("privado.ver");
  const [abiertas, { data: cuotas }, { data: misPagos }] = await Promise.all([
    veoLoPrivado ? encuestasDelClub(club.id, { soloAbiertas: true, tope: 5 }) : Promise.resolve([]),
    supabase.from("cuotas").select("id").eq("club_id", club.id),
    supabase.from("cuota_pagos").select("cuota_id").eq("club_id", club.id).eq("usuario_id", usuario.id),
  ]);
  const sinVotar = abiertas.filter((e) => !e.resultados.some((r) => r.mio));
  const cuotasPendientes = (cuotas ?? []).length - (misPagos ?? []).length;

  const accesos = [
    ...(veoLoPrivado ? [{ href: "encuestas", texto: "Encuestas", Icono: Vote, aviso: sinVotar.length ? `${sinVotar.length} por votar` : null }] : []),
    { href: "carne", texto: "Mi carné", Icono: IdCard, aviso: null },
    ...((cuotas ?? []).length ? [{ href: "cuotas", texto: "Cuotas", Icono: Wallet, aviso: cuotasPendientes > 0 ? `${cuotasPendientes} pendiente${cuotasPendientes === 1 ? "" : "s"}` : null }] : []),
    { href: "calendario", texto: "Calendario", Icono: CalendarDays, aviso: null },
    { href: "ranking", texto: "Ranking", Icono: Trophy, aviso: null },
    { href: "ayuda", texto: "Ayuda", Icono: CircleHelp, aviso: null },
  ];

  return (
    <>
      <h1 className="titular text-4xl">Hola, {saludo}</h1>

      <nav aria-label="Accesos rápidos" className="-mt-3">
        <ul className="grid grid-cols-3 gap-2">
          {accesos.map(({ href, texto, Icono, aviso }) => (
            <li key={href}>
              <Link
                href={`/c/${slug}/${href}`}
                className="relative flex h-24 flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-card/80 p-2 text-center font-bold transition-colors hover:border-primary/60 active:scale-[0.98]"
              >
                <Icono className="size-7 text-primary" />
                <span className="leading-tight">{texto}</span>
                {aviso ? (
                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-destructive px-2 py-0.5 text-xs whitespace-nowrap text-white">{aviso}</span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {sinVotar[0] ? (
        <section>
          <TituloSeccion>Tu voto cuenta</TituloSeccion>
          <TarjetaEncuesta slug={slug} encuesta={sinVotar[0].encuesta} resultados={sinVotar[0].resultados} puedeLlevarla={false} />
        </section>
      ) : null}

      {!foto || !fotoDeMoto ? (
        <Link href={`/c/${slug}/perfil`} className="-mt-3 flex items-center gap-3 rounded-xl border border-primary/50 bg-primary/10 p-4 hover:bg-primary/15">
          <Camera className="size-6 shrink-0 text-primary" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{!foto && !fotoDeMoto ? "Pon tu foto y la de tu moto" : !foto ? "Te falta tu foto" : "Te falta la foto de tu moto"}</span>
            <span className="text-sm text-muted-foreground">Así en el club te ponen cara. Es un momento.</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
        </Link>
      ) : null}

      <section>
        <TituloSeccion>Próxima salida</TituloSeccion>
        {proxima ? (
          <Link
            href={`/c/${slug}/salidas/${proxima.id}`}
            className="aparece brillo relative isolate block overflow-hidden rounded-2xl border border-primary/40 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {proxima.cartel_ruta ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={urlDeFoto(proxima.cartel_ruta)!} alt="" className="absolute inset-0 -z-20 size-full object-cover" />
            ) : (
              <FondoGenerico className="absolute inset-0 -z-20 opacity-80" />
            )}
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/85 to-background/10" />
            <div className="flex flex-col gap-2 p-5 pt-28">
              <p className="flex flex-wrap gap-1.5">
                <Badge className="bg-primary text-primary-foreground ring-0">{cuantoFalta(proxima.fecha)}</Badge>
                {mia ? <Badge variant="exito">Vas</Badge> : null}
                {proxima.abierta ? null : <Badge variant="neutro">Solo socios</Badge>}
              </p>
              <h2 className="titular text-3xl">{proxima.titulo}</h2>
              <p className="font-semibold text-foreground/90">
                {fechaLarga(proxima.fecha)} · {hora(proxima.fecha)} h
              </p>
              <p className="text-sm text-muted-foreground">{proxima.punto_encuentro}</p>
              <p className="text-sm text-muted-foreground">
                {textoPlazas(proxima.apuntados, proxima.plazas)}
                {proxima.ruta_km ? ` · ruta de ${Number(proxima.ruta_km).toLocaleString("es-ES")} km` : ""}
              </p>
              <span className="mt-2 inline-flex h-12 items-center justify-center rounded-xl bg-primary font-bold text-primary-foreground">
                {mia ? "Ver quién va" : puede("salidas.apuntarse") ? "Ver y apuntarme" : "Ver la salida"}
              </span>
            </div>
          </Link>
        ) : (
          <Vacio>No hay ninguna salida a la vista.</Vacio>
        )}
      </section>

      <section>
        <TituloSeccion>Últimas noticias</TituloSeccion>
        <div className="flex flex-col gap-3">
          {noticias?.length ? (
            (noticias as Noticia[]).map((noticia) => <TarjetaNoticia key={noticia.id} noticia={noticia} slug={slug} conAmbito sinLeer={!leidas.has(noticia.id)} />)
          ) : (
            <Vacio>Todavía no hay noticias.</Vacio>
          )}
        </div>
      </section>
    </>
  );
}
