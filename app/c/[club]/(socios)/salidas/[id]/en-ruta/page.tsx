import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { VigilarGrupo } from "@/components/aviso-de-rezagados";
import { EnDirecto } from "@/components/en-directo";
import { GuardarSinCobertura } from "@/components/guardar-sin-cobertura";
import { EstoyAqui } from "@/components/estoy-aqui";
import { ajustesManada } from "@/lib/ajustes-manada";
import { LlegadaHecha, ModoEnRuta } from "@/components/modo-en-ruta";
import { PedirParada } from "@/components/pedir-parada";
import { ProblemaEnRuta } from "@/components/problema-en-ruta";
import { hora, telefonoWhatsApp } from "@/lib/formato";
import { leerRuta, type Punto } from "@/lib/gpx";
import { peligrosCercaDe } from "@/lib/peligros";
import { avisosDeLaDgt, dgtCercaDe } from "@/lib/dgt";
import { clubConPlan } from "@/lib/cobro";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { misAsistencias, misPapelesAMano } from "@/lib/taller";
import { ES_UUID, nombreVisible } from "@/lib/tipos";

export const metadata: Metadata = { title: "En ruta" };

const HORA = 60 * 60 * 1000;

/**
 * Modo en ruta de una salida: lo mismo que la ficha deja hacer durante el directo, a pantalla completa y con botones
 * enormes. Las reglas (cuándo se puede, quién) son las de la ficha; si ya no toca (la salida ha terminado, ya estás
 * en casa o no vas), se vuelve a la ficha.
 */
export default async function EnRuta({ params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  const conPlanP = clubConPlan(club.id);
  if (!ES_UUID.test(id)) notFound();
  const ficha = `/c/${slug}/salidas/${id}`;

  const supabase = await crearCliente();
  const [{ data: fila }, { data: mia }, { data: llegada }, { data: vuelta }, { data: terminada }, { data: papelesData }] = await Promise.all([
    supabase
      .from("salidas")
      .select("id, titulo, fecha, estado, creado_por, ruta, punto_encuentro, encuentro_lat, encuentro_lon, abrir_obligatorio, oficial, con_organizador, fecha_puesta_en, recuperada_en, organizador:perfiles!salidas_creado_por_fkey(nombre, mote)")
      .eq("id", id)
      .eq("club_id", club.id)
      .maybeSingle(),
    supabase.from("asistencias").select("usuario_id").eq("salida_id", id).eq("usuario_id", usuario.id).maybeSingle(),
    supabase.from("llegadas").select("llegado_en, donde").eq("salida_id", id).eq("usuario_id", usuario.id).maybeSingle(),
    supabase.from("vueltas").select("vuelto_en").eq("salida_id", id).eq("usuario_id", usuario.id).maybeSingle(),
    supabase.rpc("salida_terminada", { p_salida: id }),
    supabase.from("salida_papeles").select("papel, usuario_id").eq("salida_id", id),
  ]);
  if (!fila) notFound();
  const salida = fila as unknown as {
    id: string;
    titulo: string;
    fecha: string;
    estado: string;
    recuperada_en: string | null;
    creado_por: string | null;
    ruta: unknown;
    encuentro_lat: number | null;
    encuentro_lon: number | null;
    punto_encuentro: string;
    abrir_obligatorio: boolean;
    oficial: boolean;
    con_organizador: boolean;
    fecha_puesta_en: string;
    organizador: { nombre: string; mote: string | null } | null;
  };

  // La misma ventana que el directo de la ficha: desde 2 horas antes hasta 14 después, para quien va y no está en casa.
  const faltan = new Date(salida.fecha).getTime() - Date.now();
  const cancelada = salida.estado === "cancelada";
  const voy = !!mia;
  if (cancelada || terminada === true || faltan > 2 * HORA || faltan < -14 * HORA || !voy || vuelta) redirect(ficha);

  const punto: Punto | null = salida.encuentro_lat !== null && salida.encuentro_lon !== null ? [salida.encuentro_lat, salida.encuentro_lon] : null;
  const ruta = leerRuta(salida.ruta);
  const [deSocios, dgt] = await Promise.all([puede("privado.ver") ? peligrosCercaDe(supabase, club.id, ruta, punto) : [], dgtCercaDe(ruta, punto)]);
  const avisos = [...deSocios, ...avisosDeLaDgt(dgt)];
  // Las dudas de la salida (pedir parada, avisar de un problema) son para quien ve lo privado del club.
  const conChat = puede("privado.ver");
  // «Estoy aquí»: con las mismas reglas que en la ficha (la base de datos lo vuelve a comprobar al marcarlo).
  const horaDeLlegar = faltan < 2 * HORA && (((punto !== null || salida.creado_por !== null) && faltan > -HORA) || (salida.ruta !== null && faltan > -14 * HORA));
  const miLlegada = llegada as { llegado_en: string; donde: string } | null;

  // Quien organiza (si no soy yo): su teléfono solo si `ficha_socio` deja verlo, igual que en «Tengo un problema».
  const organizaOtro = salida.creado_por && salida.creado_por !== usuario.id ? salida.creado_por : null;
  const [{ data: fichaOrganizador }, asistencias, misPapeles] = await Promise.all([
    organizaOtro ? supabase.rpc("ficha_socio", { p_club: club.id, p_usuario: organizaOtro }).maybeSingle() : { data: null },
    conChat ? misAsistencias(supabase, usuario.id) : [],
    conChat ? misPapelesAMano(supabase, slug, usuario.id) : [],
  ]);
  const telefono = (fichaOrganizador as { telefono: string | null } | null)?.telefono ?? null;
  const nombreOrganizador = salida.organizador ? nombreVisible(salida.organizador) : null;
  const llamable = telefonoWhatsApp(telefono);

  // Aviso de rezagado encima del mapa: para quien lleva la salida y para quien cierra (la escoba).
  const papeles = (papelesData ?? []) as { papel: string; usuario_id: string }[];
  const llevoEsta = puede("salidas.organizar") || (puede("salidas.proponer") && salida.creado_por === usuario.id);
  const vigilar =
    llevoEsta || papeles.some((p) => p.papel === "escoba" && p.usuario_id === usuario.id)
      ? { guia: papeles.find((p) => p.papel === "guia")?.usuario_id ?? null, lleva: salida.creado_por ?? null, grupo: llevoEsta ? `/c/${slug}/salidas/${id}/grupo` : null }
      : null;

  // Lo mismo que en la ficha de la salida: los puntos se nombran solo si esta salida los da.
  const daPuntos =
    salida.oficial && !salida.recuperada_en && (club.tipo !== "grupo" || salida.con_organizador || new Date(salida.fecha_puesta_en).getTime() <= new Date(salida.fecha).getTime() - 24 * 60 * 60 * 1000);

  return (
    <ModoEnRuta
      ficha={ficha}
      titulo={salida.titulo}
      fecha={salida.fecha}
      llegada={
        miLlegada ? (
          <LlegadaHecha texto={`${miLlegada.donde === "ruta" ? "Te uniste" : "Llegaste"} a las ${hora(miLlegada.llegado_en)}`} />
        ) : horaDeLlegar ? (
          <EstoyAqui slug={slug} salidaId={salida.id} abrir={salida.creado_por === usuario.id && salida.abrir_obligatorio} conRuta={salida.ruta !== null} sinPunto={punto === null ? salida.punto_encuentro : null} soyQuienLaCrea={salida.creado_por === usuario.id} grande puntos={daPuntos ? (await ajustesManada()).puntos.puntual : null} />
        ) : null
      }
      parada={conChat ? <PedirParada slug={slug} salidaId={salida.id} grande /> : null}
      problema={
        conChat ? (
          <ProblemaEnRuta
            slug={slug}
            salidaId={salida.id}
            organizador={organizaOtro && nombreOrganizador ? { nombre: nombreOrganizador, telefono } : null}
            tipo={club.tipo}
            grande
            asistencias={asistencias}
            papeles={misPapeles}
          />
        ) : null
      }
      llamar={llamable && nombreOrganizador ? { quien: "Llamar", nombre: nombreOrganizador, enlace: `tel:+${llamable}` } : null}
      mapa={<EnDirecto slug={slug} salidaId={salida.id} titulo={salida.titulo} yo={usuario.id} puedoCompartir={await conPlanP} sinPlan={!(await conPlanP)} punto={punto} ruta={ruta} avisos={avisos} alto="h-[calc(100dvh-14rem)] min-h-80" />}
      sinCobertura={<GuardarSinCobertura hoja={`/c/${slug}/salidas/${salida.id}/hoja`} callada />}
      vigilar={vigilar ? <VigilarGrupo slug={slug} salidaId={salida.id} yo={usuario.id} vigilar={vigilar} /> : null}
    />
  );
}
