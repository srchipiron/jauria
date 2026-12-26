import { Visor } from "@/components/visor-de-fotos";
import { COLUMNAS_MENSAJE } from "@/lib/tipos";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies, headers } from "next/headers";
import { ArrowLeft, CalendarDays, CalendarPlus, CircleCheck, ClipboardCheck, Clock, Download, ExternalLink, Globe, Lock, MapPin, Navigation, Pencil, Repeat, Route, Share2, Trash2, Trophy, Utensils, Backpack, Euro, Fuel, Gauge, Headphones, Users } from "lucide-react";
import { COLUMNAS_RADIO, leerRadio, nombreDeLaApp } from "@/lib/radio";
import { BotonBtTalk } from "@/components/boton-bttalk";
import { Avatar } from "@/components/avatar";
import { Chat, type Mensaje } from "@/components/chat";
import { EnDirecto } from "@/components/en-directo";
import { BotonSuelto } from "@/components/boton-suelto";
import { AvisameEnElMovil } from "@/components/avisos";
import { EstoyAqui } from "@/components/estoy-aqui";
import { PedirParada } from "@/components/pedir-parada";
import { ProblemaEnRuta } from "@/components/problema-en-ruta";
import { RadioDeRuta } from "@/components/radio-de-ruta";
import { BloqueInscripcion } from "@/components/inscripcion";
import { COLUMNAS_INSCRIPCION, type ConfigInscripcion, type EstadoInscripcion, type Inscripcion } from "@/lib/inscripciones";
import { Denunciar, DenunciarRapido } from "@/components/denunciar";
import { IconoMoto, OpcionesDeTipoDeMoto } from "@/components/icono-moto";
import { Campo, Input } from "@/components/ui/input";
import { anadirMoto, ponerTipoDeMoto } from "@/lib/acciones-motos";
import { Mapa } from "@/components/mapa";
import { PeligrosEnLaRuta } from "@/components/peligros-en-la-ruta";
import { DgtEnLaRuta } from "@/components/dgt-en-la-ruta";
import { RadaresEnLaRuta } from "@/components/radares-en-la-ruta";
import { avisosDeLaDgt, dgtCercaDe, radaresDeLaRuta } from "@/lib/dgt";
import { radaresParaElMapa } from "@/lib/radares";
import { GasolinerasEnLaRuta } from "@/components/gasolineras-en-la-ruta";
import { curvasDe } from "@/lib/curvas";
import { PerfilRuta } from "@/components/perfil-ruta";
import { perfilDeRuta } from "@/lib/perfil-ruta";
import { gasolinerasEnLaRuta } from "@/lib/gasolineras";
import { peligrosCercaDe } from "@/lib/peligros";
import { urlDeFoto } from "@/lib/fotos";
import { enlacesParaLlegar, leerRuta, navegarLaRuta, PASOS_PARA_NAVEGAR, type Punto } from "@/lib/gpx";
import { Button } from "@/components/ui/button";
import { Formulario } from "@/components/formulario";
import { FilasDePapeles, PAPELES, RepartirPapeles, type Papel } from "@/components/papeles-de-la-salida";
import { PreparaLaSalida } from "@/components/prepara-la-salida";
import { OtrosClubesDeLaSalida } from "@/components/otros-clubes-de-la-salida";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { FilaDelTiempo } from "@/components/tiempo";
import { horaPeninsular, previsionDeSalida } from "@/lib/tiempo";
import { leerParadas, tiempoDeRuta } from "@/lib/tiempo-ruta";
import { TiempoEnLaRuta } from "@/components/tiempo-ruta";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { SelectorDeFotos } from "@/components/selector-de-fotos";
import { apuntarse, borrarFotoDeSalida, desapuntarse, esperarSitio, marcarInteres, pasarLista, quitarDeLaLista, subirFotosDeSalida, votarMotoDelDia, hacerOficial, recuperarSalida, yaEnCasa, abrirSalida } from "@/lib/acciones";
import { AvisaATuGente } from "@/components/avisa-a-tu-gente";
import { Compartir } from "@/components/compartir";
import { quitarSinCuenta } from "@/lib/acciones-entrada";
import { enlaceVigente } from "@/lib/enlace-de-entrada";
import { BotonConHoja } from "@/components/hoja";
import { CompartirTarjeta } from "@/components/compartir-tarjeta";
import { ajustesManada } from "@/lib/ajustes-manada";
import { puntosDeSalida, salidaDaPuntos } from "@/lib/manada";
import { fechaLarga, hora, textoPlazas } from "@/lib/formato";
import { proximaVez } from "@/lib/rutas-guardadas";
import { ConEnlaces, Texto } from "@/components/texto";
import { direccionDelSitio, exigirSocio, misBloqueados } from "@/lib/sesion";
import { clubConPlan } from "@/lib/cobro";
import { crearCliente } from "@/lib/supabase/server";
import { misAsistencias, misPapelesAMano } from "@/lib/taller";
import { AntesDeSalir } from "@/components/antes-de-salir";
import { GuardarSinCobertura } from "@/components/guardar-sin-cobertura";
import { cosasAntesDeSalir, HORAS_ANTES_DE_SALIR, type PapelDelTaller } from "@/lib/antes-de-salir";
import { ZONA } from "@/lib/formato";
import { DIFICULTADES, esClub, listaDeTipos, NOMBRE_TIPO_MOTO, nombreVisible, palabras, type Salida, type TipoMoto } from "@/lib/tipos";
import { ES_UUID } from "@/lib/tipos";

export const metadata: Metadata = { title: "Salida" };

type Asistente = { usuario_id: string; fue: boolean | null; perfiles: { nombre: string; mote: string | null; moto: string | null; moto_tipo: TipoMoto | null; foto_ruta: string | null; moto_foto_ruta: string | null } | null };


/** «calimoto.com», para decir a dónde lleva el enlace de la ruta. */
function sitioDe(enlace: string) {
  try {
    return new URL(enlace).hostname.replace(/^www\./, "");
  } catch {
    return "otra app";
  }
}

export default async function DetalleDeSalida({
  params,
}: {
  params: Promise<{ club: string; id: string }>;
}) {
  const { club: slug, id } = await params;
  // El aviso de una acción que ha fallado (votar, borrar una foto) llega en una cookie de medio minuto.
  const galletas = await cookies();
  const aviso = (galletas.get(`aviso-${id}`)?.value ?? "").slice(0, 300);
  // Y el de una que ha salido bien cuando su botón desaparece con ella (quitar a alguien de la lista).
  const hecho = (galletas.get(`hecho-${id}`)?.value ?? "").slice(0, 300);
  const [{ club, usuario, puede, nombre: miNombre }, aj] = await Promise.all([exigirSocio(slug), ajustesManada()]);
  // Si el club tiene el plan (desde mayo de 2027): se pregunta ya y se espera al pintar el directo.
  const conPlanP = clubConPlan(club.id);
  if (!ES_UUID.test(id)) notFound();

  const supabase = await crearCliente();
  // Dudas sobre la salida: su propio chat, para quien ve lo privado del club.
  const conChat = puede("privado.ver");
  // Todo a la vez: la salida, quién va, sus dudas (y darlas por vistas) y a quién le interesa.
  const [{ data: fila }, { data: lista }, { data: mensajes }, , { data: interesadosData }, { data: llegadasData }, ocultos, { data: esperaData }, { data: vueltasData }, { data: terminadaData }, { data: sinCuentaData }] = await Promise.all([
    supabase.from("salidas").select("*, organizador:perfiles!salidas_creado_por_fkey(nombre, mote, foto_ruta)").eq("id", id).eq("club_id", club.id).maybeSingle(),
    supabase.from("asistencias").select("usuario_id, fue, perfiles(nombre, mote, moto, moto_tipo, foto_ruta, moto_foto_ruta)").eq("salida_id", id).order("apuntado_en"),
    conChat
      ? supabase.from("chat_mensajes").select(COLUMNAS_MENSAJE).eq("salida_id", id).order("creado_en", { ascending: false }).limit(60)
      : Promise.resolve({ data: null }),
    // Abrir la salida da sus dudas y sus cambios por vistos (dejan de avisar). Si puede o no, lo decide la base de datos.
    supabase.rpc("marcar_visto", { p_canal: "salida", p_ref: id }),
    // «Me interesa»: lo ven los del club (la base de datos decide).
    supabase.from("salida_interesados").select("usuario_id, perfiles(nombre, mote)").eq("salida_id", id).order("creado_en"),
    // Quién ha llegado al punto de encuentro («Estoy aquí»).
    supabase.from("llegadas").select("usuario_id, llegado_en, donde").eq("salida_id", id),
    // Gente que he bloqueado: no se enseñan sus mensajes ni sus fotos.
    misBloqueados(),
    // Lista de espera: la mía y, para quien organiza, la de todos (la base de datos decide).
    supabase.from("salida_espera").select("usuario_id").eq("salida_id", id),
    // Quién ya está en casa, y si la ruta ha terminado (todos en casa o 14 h después).
    supabase.from("vueltas").select("usuario_id, vuelto_en").eq("salida_id", id),
    supabase.rpc("salida_terminada", { p_salida: id }),
    // Quien ha dicho «Voy» desde el enlace, sin cuenta (la base de datos decide quién los ve).
    supabase.from("van_sin_cuenta").select("id, nombre").eq("salida_id", id).order("creado_en"),
  ]);
  if (!fila) {
    // Quien no ve lo privado (el simpatizante) llega aquí con el enlace de una salida solo para el club: en vez de
    // «esa página no existe», se le explica (sin decir si existe, que no es cosa suya).
    if (puede("privado.ver")) notFound();
    const pal = palabras(club.tipo);
    return (
      <section className="flex flex-col items-center gap-4 py-10 text-center">
        <Lock className="size-10 text-primary" />
        <h1 className="titular text-3xl">Solo para los {pal.socios}</h1>
        <p className="text-lg text-foreground/85">
          Esta salida es solo para los {pal.socios} del {pal.club} (o ya no está). Las salidas abiertas a todo el mundo sí las puedes ver.
        </p>
        <div className="grid w-full gap-2">
          <Button asChild size="lg">
            <Link href={`/c/${slug}/salidas`}>Ver las salidas abiertas</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href={`/c/${slug}/inicio`}>{club.tipo === "grupo" ? "Volver al inicio" : "Quiero ser socio"}</Link>
          </Button>
        </div>
      </section>
    );
  }
  const salida = fila as Salida & { ruta: unknown; paradas: unknown; creado_por: string | null; abrir_obligatorio: boolean; cancelada_en: string | null; recuperada_en: string | null; con_organizador: boolean; fecha_puesta_en: string; organizador: { nombre: string; mote: string | null; foto_ruta: string | null } | null };
  const iniciales = ((mensajes ?? []) as unknown as Mensaje[]).reverse();
  const punto: Punto | null = salida.encuentro_lat !== null && salida.encuentro_lon !== null ? [salida.encuentro_lat, salida.encuentro_lon] : null;
  const ruta = leerRuta(salida.ruta);
  const curvas = ruta ? curvasDe(ruta) : null;
  // Lo que solo depende de la salida se pide ya, todo a la vez (antes iba en unas ocho tandas, una detrás de otra, y en
  // el móvil con poca cobertura se notaba). Cada cosa se espera más abajo, donde se usa.
  const pasada = new Date(salida.fecha) < new Date();
  const cancelada = salida.estado === "cancelada";
  const terminada = terminadaData === true;
  // Quien organiza salidas lleva todas; en un grupo, quien la propuso lleva la suya (editarla y pasar lista).
  const llevoEsta = puede("salidas.organizar") || (puede("salidas.proponer") && salida.creado_por === usuario.id);
  // Para avisar a quien aún no tiene cuenta: el enlace de entrada (solo quien lleva a la gente) y si el club acaba de
  // nacer (menos de 4 dentro), que entonces avisar va lo primero.
  const pEntrada =
    puede("socios.gestionar") && !pasada && !cancelada
      ? Promise.all([
          enlaceVigente(supabase, club.id),
          supabase.from("miembros").select("usuario_id", { count: "exact", head: true }).eq("club_id", club.id).eq("activo", true),
        ])
      : null;
  // Ya hecha o cancelada: si el club la vuelve a poner (mismo nombre), se dice y se lleva a esa.
  const pOtraVez = pasada || cancelada ? proximaVez(supabase, club.id, salida.titulo, salida.id, false) : Promise.resolve(null);
  // Fotos y moto del día: cuando la salida ya ha empezado, para los miembros del club.
  const conRecuerdos = pasada && !cancelada && puede("privado.ver");
  const config = fila as unknown as ConfigInscripcion;
  // Avisos de peligro de los socios que caen cerca de la ruta: mientras la salida no haya pasado (hasta un día después).
  const pAvisosCerca =
    puede("privado.ver") && new Date(salida.fecha).getTime() > Date.now() - 86_400_000 ? peligrosCercaDe(supabase, club.id, ruta, punto) : Promise.resolve([]);
  // Cortes, obras y tramos de riesgo para motos de la DGT cerca de la ruta: en salidas por hacer o en marcha (hasta
  // 14 horas después de la hora de salida, lo que dura el directo). Es cómo está hoy.
  const pDgt =
    !cancelada && new Date(salida.fecha).getTime() - Date.now() > -14 * 3_600_000
      ? dgtCercaDe(ruta, punto)
      : Promise.resolve({ incidencias: [], tramos: [] } as Awaited<ReturnType<typeof dgtCercaDe>>);
  // Radares fijos de la ruta: solo para prepararla (ni en directo ni en marcha).
  const pRadares = !cancelada && !pasada ? radaresDeLaRuta(ruta) : null;
  // Gasolineras con el precio de hoy a menos de 1 km de la ruta: en salidas con trazado que quedan por delante.
  // Cuánto sube y baja la ruta (el terreno no cambia: también en las pasadas).
  const pPerfil = !cancelada && ruta ? perfilDeRuta(ruta) : Promise.resolve(null);
  const pGasolineras = !cancelada && !pasada && ruta ? gasolinerasEnLaRuta(ruta) : Promise.resolve(null);
  // Quién abre, quién cierra, botiquín y mecánica (lo ven quienes ven quién va).
  const pPapeles: Promise<Papel[]> = puede("privado.ver")
    ? Promise.resolve(supabase.from("salida_papeles").select("papel, usuario_id").eq("salida_id", id)).then((r) => (r.data ?? []) as Papel[])
    : Promise.resolve([]);
  // Resumen de la ruta: cuando ha terminado, quién fue y cuántos puntos se llevó cada uno (lo ve la gente del club).
  type LineaDeResumen = { usuario_id: string; donde: string; puntos: number; organiza: boolean; moto_del_dia: boolean };
  const pResumen: Promise<LineaDeResumen[]> =
    terminada && salida.estado === "programada" && conChat
      ? Promise.resolve(supabase.rpc("resumen_de_salida", { p_salida: id })).then((r) => (r.data ?? []) as LineaDeResumen[])
      : Promise.resolve([]);
  // Vale cualquiera de mis motos, no solo la principal (lo mismo que comprueba la base de datos).
  type MiMoto = { id: string; nombre: string | null; tipo: TipoMoto | null };
  const pMisMotos: Promise<MiMoto[]> =
    salida.tipos_moto.length > 0
      ? Promise.resolve(supabase.from("motos").select("id, nombre, tipo").eq("usuario_id", usuario.id).order("creado_en")).then(
          (r) => (r.data ?? []) as MiMoto[],
        )
      : Promise.resolve([]);
  // Matrículas: solo para quien organiza las salidas, y solo las de quienes van y la han puesto.
  const pMatriculas: Promise<[string, string][]> = puede("salidas.organizar")
    ? Promise.resolve(supabase.rpc("matriculas_de_salida", { p_salida: id })).then((r) =>
        ((r.data ?? []) as { usuario_id: string; matricula: string }[]).map((x) => [x.usuario_id, x.matricula] as [string, string]),
      )
    : Promise.resolve([]);
  // Lo que solo hace falta en ciertas salidas (pasar lista, fotos, inscripción, el tiempo), también a la vez.
  const pSegunda = Promise.all([
    pasada && !cancelada && llevoEsta
      ? supabase.from("miembros").select("usuario_id, rol, perfiles(nombre, mote)").eq("club_id", club.id).eq("activo", true)
      : Promise.resolve({ data: null }),
    conRecuerdos ? supabase.from("salida_fotos").select("id, ruta, autor_id").eq("salida_id", id).order("creada_en") : Promise.resolve({ data: null }),
    conRecuerdos ? supabase.rpc("moto_del_dia", { p_salida: id }) : Promise.resolve({ data: null }),
    conRecuerdos
      ? supabase.from("votos_moto_del_dia").select("elegido_id").eq("salida_id", id).eq("votante_id", usuario.id).maybeSingle()
      : Promise.resolve({ data: null }),
    config.inscripcion ? supabase.rpc("inscripcion_estado", { p_salida: id }).maybeSingle() : Promise.resolve({ data: null }),
    config.inscripcion
      ? supabase.from("inscripciones").select(COLUMNAS_INSCRIPCION).eq("salida_id", id).eq("usuario_id", usuario.id).maybeSingle()
      : Promise.resolve({ data: null }),
    // El tiempo del día en el punto de encuentro (Open-Meteo): solo si queda por delante y está en las dos próximas semanas.
    // Con trazado, el tiempo de toda la ruta sustituye al del punto de encuentro: no se piden los dos.
    !cancelada && !terminada && !ruta ? previsionDeSalida(salida.encuentro_lat, salida.encuentro_lon, salida.fecha) : Promise.resolve(null),
    headers().then((h) => h.get("user-agent") ?? ""),
    // El tiempo por toda la ruta a la hora de paso por cada sitio, con las paradas (las puestas o las que tocan por la hora).
    !cancelada && !pasada && ruta
      ? tiempoDeRuta({ ruta, salidaIso: salida.fecha, paradas: leerParadas(salida.paradas), vuelta: salida.vuelta, comida: salida.comida })
      : Promise.resolve(null),
  ]);
  const avisosCerca = await pAvisosCerca;
  const faltaParaSalir = new Date(salida.fecha).getTime() - Date.now();
  const dgt = await pDgt;
  const radares = await pRadares;
  const gasolineras = await pGasolineras;
  const perfil = await pPerfil;
  const otraVez = await pOtraVez;
  const enElMapa = [...avisosCerca, ...avisosDeLaDgt(dgt)];
  const llegar = punto ? enlacesParaLlegar(punto) : null;
  const cartel = urlDeFoto(salida.cartel_ruta);
  const asistentes = (lista ?? []) as unknown as Asistente[];
  const sinCuenta = cancelada ? [] : ((sinCuentaData ?? []) as { id: string; nombre: string }[]);
  const papeles = await pPapeles;

  const voy = asistentes.some((a) => a.usuario_id === usuario.id);
  const interesados = (interesadosData ?? []) as unknown as { usuario_id: string; perfiles: { nombre: string; mote: string | null } | null }[];
  const meInteresa = interesados.some((i) => i.usuario_id === usuario.id);
  // Aviso de rezagado en el directo: para quien lleva la salida y para quien cierra (la escoba).
  const cierroYo = papeles.some((p) => p.papel === "escoba" && p.usuario_id === usuario.id);
  const vigilar =
    llevoEsta || cierroYo
      ? {
          guia: papeles.find((p) => p.papel === "guia")?.usuario_id ?? null,
          grupo: llevoEsta ? `/c/${slug}/salidas/${id}/grupo` : null,
          lleva: salida.creado_por ?? null,
        }
      : null;
  // Pasar lista: mientras no se pase, estar apuntado cuenta como haber ido.
  const listaPasada = asistentes.some((a) => a.fue !== null);
  const fueron = asistentes.filter((a) => a.fue !== false);
  const fui = fueron.some((a) => a.usuario_id === usuario.id);
  const completa = salida.plazas !== null && salida.apuntados >= salida.plazas;
  const enEspera = ((esperaData ?? []) as { usuario_id: string }[]);
  const espero = enEspera.some((e) => e.usuario_id === usuario.id);
  const puedeApuntarse = puede("salidas.apuntarse");
  const llegadas = new Map(((llegadasData ?? []) as { usuario_id: string; llegado_en: string }[]).map((l) => [l.usuario_id, l.llegado_en]));
  // Quien se unió por el camino (cerca de la ruta) en vez de en el punto de encuentro.
  const enRuta = new Set(((llegadasData ?? []) as { usuario_id: string; donde: string }[]).filter((l) => l.donde === "ruta").map((l) => l.usuario_id));
  const miLlegada = llegadas.get(usuario.id) ?? null;
  // La moto del día: en una salida que hay que abrir, mientras la lista no se ha pasado sola (la primera hora), solo
  // votan, y solo se vota a, quienes han llegado (lo mismo que comprueba la base de datos, migración 139).
  const votan = salida.abrir_obligatorio && !listaPasada ? fueron.filter((a) => llegadas.has(a.usuario_id)) : fueron;
  const voto = votan.some((a) => a.usuario_id === usuario.id);
  const vueltas = new Map(((vueltasData ?? []) as { usuario_id: string; vuelto_en: string }[]).map((v) => [v.usuario_id, v.vuelto_en]));
  const miVuelta = vueltas.get(usuario.id) ?? null;
  const resumen = await pResumen;
  // Una salida libre (la propone un socio) solo da puntos si se hace oficial o si 3 marcan «Estoy aquí».
  // En un grupo, la oficial de última hora de un miembro tampoco da puntos (ver `salidaDaPuntos`).
  // Como `private.salida_cuenta`, en lo que se sabe de antemano: una ruta libre solo cuenta si luego llegan tres.
  const daPuntos =
    salida.oficial && !salida.recuperada_en &&
    (club.tipo !== "grupo" || salida.con_organizador || new Date(salida.fecha_puesta_en).getTime() <= new Date(salida.fecha).getTime() - 24 * 60 * 60 * 1000);
  // La base deja votar dos semanas: después se ve quién ganó, hayas votado o no.
  const votacionCerrada = new Date(salida.fecha).getTime() < Date.now() - 14 * 24 * 60 * 60 * 1000;
  const antelacion = !salida.fecha_puesta_en || new Date(salida.fecha_puesta_en).getTime() <= new Date(salida.fecha).getTime() - 24 * 60 * 60 * 1000;
  const cuenta = !salida.recuperada_en && (salidaDaPuntos(salida, club.tipo) || (!salida.oficial && llegadas.size >= 3 && antelacion));
  const puedoHacerlaOficial = !salida.oficial && !salida.recuperada_en && pasada && !cancelada && puede("salidas.organizar") && fui;
  // «Estoy aquí» vale desde 2 horas antes hasta 1 hora después de la hora, para quien va. Si falta el punto en el mapa, lo
  // pone quien la creó al pulsarlo allí (migración 174).
  const msHasta = new Date(salida.fecha).getTime() - Date.now();
  // Con la ruta cargada, quien se une por el camino también lo marca (cerca de la ruta, hasta 14 h después).
  const horaDeLlegar =
    voy && !cancelada && !salida.recuperada_en && msHasta < 2 * 3600_000 && (((punto !== null || salida.creado_por !== null) && msHasta > -3600_000) || (salida.ruta !== null && msHasta > -14 * 3600_000));
  // Abrir la ruta (migración 81): quien la crea marca «Estoy aquí» en el punto de encuentro; si no, o si va una sola
  // persona, a la hora y pico se cancela sola.
  const soyCreador = salida.creado_por === usuario.id;
  const rutaAbierta = salida.creado_por ? llegadas.has(salida.creado_por) && !enRuta.has(salida.creado_por) : llegadas.size > 0;
  const faltaAbrirla = salida.abrir_obligatorio && !cancelada && !rutaAbierta && msHasta > -3600_000;
  const seCanceloSola = cancelada && salida.abrir_obligatorio && !!salida.cancelada_en && new Date(salida.cancelada_en) > new Date(salida.fecha);
  const soloCiertasMotos = salida.tipos_moto.length > 0;
  const misMotos = await pMisMotos;
  const tiposDeMisMotos = misMotos.map((m) => m.tipo).filter((t): t is TipoMoto => t !== null);
  const motosSinTipo = misMotos.filter((m) => !m.tipo);
  const miMotoVale = !soloCiertasMotos || tiposDeMisMotos.some((t) => salida.tipos_moto.includes(t));

  // Dónde se come y se reposta: lo escrito a mano (salidas de antes) o, si no, la parada de ese tipo con su sitio.
  const paradaCon = (tipo: "comida" | "repostaje") => {
    const p = leerParadas(salida.paradas).find((x) => x.tipo === tipo && x.sitio);
    return p ? `${p.sitio} (km ${p.km})` : null;
  };
  const practicos = [
    { Icono: Utensils, titulo: "Dónde se come", valor: salida.comida ?? paradaCon("comida") },
    { Icono: Euro, titulo: "Qué cuesta", valor: salida.precio },
    { Icono: Fuel, titulo: "Dónde se reposta", valor: salida.repostaje ?? paradaCon("repostaje") },
    { Icono: Gauge, titulo: "Dificultad", valor: DIFICULTADES.find((d) => d.valor === salida.dificultad)?.nombre ?? null },
    { Icono: Clock, titulo: "Vuelta prevista", valor: salida.vuelta },
    { Icono: Backpack, titulo: "Qué llevar", valor: salida.llevar },
  ].filter((p) => p.valor);

  const [delClub, fotos, votos, mio, estadoIns, miaIns, prevision, navegador, tiempoRuta] = await pSegunda;
  const estadoInscripcion = estadoIns.data as EstadoInscripcion | null;
  // Con inscripción, la salida está completa cuando lo está la inscripción (un solo cupo, desde la v0.60.7).
  const inscripcionLlena = !!estadoInscripcion && estadoInscripcion.plazas !== null && estadoInscripcion.ocupadas >= estadoInscripcion.plazas;
  const miInscripcion = miaIns.data as Inscripcion | null;
  const llevoInscripciones = puede("salidas.organizar") || puede("socios.gestionar");
  const entrada = await pEntrada;
  const enlaceParaTodos = entrada?.[0] ? `${await direccionDelSitio()}/c/${slug}/entra/${entrada[0]}?salida=${salida.id}` : null;
  const avisarPrimero = entrada !== null && (entrada[1].count ?? 4) < 4;
  const mensajeParaAvisar = `🏍️ ${salida.titulo}\n📅 ${fechaLarga(salida.fecha)} · ${hora(salida.fecha)} h\n📍 ${salida.punto_encuentro}\n\n¿Te vienes? Apúntate aquí:`;
  // A quien la lleva, mientras falte algo: el punto, la ruta, los papeles… paso a paso (se puede esconder).
  const preparar =
    llevoEsta && !cancelada && !pasada ? (
      <PreparaLaSalida
        slug={slug}
        clubId={club.id}
        salida={salida}
        punto={punto}
        ruta={ruta}
        puedeCartel={puede("salidas.organizar")}
        conInscripcion={llevoInscripciones && Boolean(salida.oficial)}
        recienCreada={hecho.startsWith("Salida creada") && !avisarPrimero}
        tipo={club.tipo}
        administra={puede("club.administrar")}
        repartir={asistentes.length > 1 ? { hecho: papeles.length > 0 } : null}
        abrir={salida.oficial || !esClub(club.tipo) ? { hecho: Boolean(salida.abierta), club: palabras(club.tipo).club } : null}
      />
    ) : null;
  // A la hora de «Estoy aquí», llegar va primero: «Prepara la salida» pasa debajo (auditoría del 17/12/2026).
  const toqueDeLlegar = horaDeLlegar || miLlegada !== null;
  // En el móvil, hasta que llegas: nombre, sitio y «Estoy aquí», y luego el mapa. El botón quedaba tres pantallas más
  // abajo, y sin él la salida se cancela (24/12/2026). Una vez allí, manda el mapa.
  const ordenDelNombre = horaDeLlegar && !miLlegada ? "order-2" : "order-4";

  const matriculas = new Map<string, string>(await pMatriculas);
  const otrosDelClub = (
    (delClub.data ?? []) as unknown as { usuario_id: string; rol: string; perfiles: { nombre: string; mote: string | null } | null }[]
  ).filter((m) => m.rol !== "simpatizante" && !asistentes.some((a) => a.usuario_id === m.usuario_id));
  const galeria = ((fotos.data ?? []) as { id: string; ruta: string; autor_id: string }[]).filter((f) => !ocultos.includes(f.autor_id));
  const recuento = (votos.data ?? []) as { usuario_id: string; votos: number }[];
  const miVoto = ((mio.data as { elegido_id?: string } | null)?.elegido_id as string | undefined) ?? null;
  const votosDe = new Map(recuento.map((r) => [r.usuario_id, r.votos]));
  // Gana con 2 votos o más y sin empate (la misma regla que da los puntos).
  const hayGanadora = (recuento[0]?.votos ?? 0) >= 2 && (recuento[0]?.votos ?? 0) > (recuento[1]?.votos ?? 0);
  const ganadora = hayGanadora ? asistentes.find((a) => a.usuario_id === recuento[0]!.usuario_id) : undefined;
  const textoVotos = (n: number) => (n === 1 ? "1 voto" : `${n} votos`);

  // Ubicación en directo: desde 2 horas antes hasta 14 después, para quien va y para quien organiza.
  const faltan = new Date(salida.fecha).getTime() - Date.now();
  const HORA = 60 * 60 * 1000;
  const enDirecto = !cancelada && !terminada && faltan <= 2 * HORA && faltan >= -14 * HORA && (voy || puede("salidas.organizar"));
  // «Tengo un problema en ruta»: en esas mismas horas, para quien va. El teléfono de quien organiza sale si lo enseña
  // (o si quien mira también organiza): lo decide `ficha_socio`.
  const conProblema = enDirecto && voy && conChat && !miVuelta;
  // «Antes de salir»: para quien va, desde el día antes hasta que se arranca. Mira sus papeles en Mi taller.
  const conListaAntes = voy && !cancelada && !terminada && faltan <= HORAS_ANTES_DE_SALIR * HORA && faltan > 0;
  // La hoja para ir sin cobertura: se guarda sola en el móvil de quien va, desde el día antes hasta que termina.
  const conHoja = voy && !miVuelta && !cancelada && !terminada && faltan <= HORAS_ANTES_DE_SALIR * HORA && faltan > -14 * HORA;
  const antesDeSalir = conListaAntes
    ? cosasAntesDeSalir({
        dia: new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date(salida.fecha)),
        papeles: ((await supabase.from("taller_fechas").select("tipo, vence, motos(nombre)").eq("usuario_id", usuario.id).in("tipo", ["itv", "seguro", "carne"])).data ??
          []) as unknown as PapelDelTaller[],
        avisos: tiempoRuta?.avisos ?? [],
        prevision,
        horaDeSalida: horaPeninsular(salida.fecha),
        kmTotales: tiempoRuta?.kmTotales ?? null,
        llevar: salida.llevar,
      })
    : null;
  const organizaOtro = conProblema && salida.creado_por && salida.creado_por !== usuario.id ? salida.creado_por : null;
  // La radio del grupo en otra app (WhatsApp, Zello…, o un grupo de BT Talk): se lee solo durante la salida y para quien va.
  const [{ data: fichaOrganizador }, { data: radio }, { data: misReservados }] = await Promise.all([
    organizaOtro ? supabase.rpc("ficha_socio", { p_club: club.id, p_usuario: organizaOtro }).maybeSingle() : Promise.resolve({ data: null }),
    conProblema ? supabase.from("radio_del_club").select(COLUMNAS_RADIO).eq("club_id", club.id).maybeSingle() : Promise.resolve({ data: null }),
    conProblema ? supabase.from("perfiles_reservados").select("bttalk").eq("usuario_id", usuario.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const tengoBtTalk = Boolean((misReservados as { bttalk: boolean } | null)?.bttalk);
  const radioDelClub = leerRadio(radio);
  const radioExterna = radioDelClub?.app === "enlace" ? radioDelClub.enlace : null;
  const organizadorParaAvisar =
    organizaOtro && salida.organizador
      ? { nombre: nombreVisible(salida.organizador), telefono: (fichaOrganizador as { telefono: string | null } | null)?.telefono ?? null }
      : null;

  // «Cómo llegar» en la barra de abajo: en un iPhone, Apple Maps (la que trae); en lo demás, Google Maps.
  const llegarCon = llegar ? (/iPhone|iPad|iPod/.test(navegador) ? llegar.apple : llegar.google) : null;
  // «Me apunto» va en la barra en el caso de siempre (con sitio, sin inscripción y con una moto que vale).
  const puedoApuntarmeYa =
    !cancelada && !voy && !pasada && puedeApuntarse && miMotoVale && !(config.inscripcion && estadoInscripcion) && !completa;
  const accionFija: "voy" | "apuntarme" | null = cancelada || pasada ? null : voy ? "voy" : puedoApuntarmeYa ? "apuntarme" : null;
  const barraFija = !cancelada && !pasada && (llegar !== null || accionFija !== null);
  // El cartel: arriba si no hay mapa; con mapa, debajo de la descripción.
  const conMapaArriba = enDirecto || punto !== null || ruta !== null;
  const cartelArriba = cartel ? (
    <Visor>
      <a data-foto href={cartel} target="_blank" rel="noreferrer" className="aparece block overflow-hidden rounded-xl bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cartel} alt={`Cartel de ${salida.titulo}`} className="mx-auto max-h-[85vh] w-full object-contain" />
      </a>
    </Visor>
  ) : null;

  // Lista de espera: si alguien se borra (o quita su inscripción), a quien espera le llega el aviso (campana y correo).
  const listaDeEspera = (
          <div className="flex flex-col gap-2 rounded-xl border border-dashed p-4 text-center">
            <p className="font-semibold">Está completa.</p>
            {espero ? (
              <>
                <p className="text-sm text-muted-foreground">Estás en la lista de espera: si queda sitio, te avisamos en la campana y por correo.</p>
                <Formulario accion={esperarSitio.bind(null, slug, salida.id, false)} boton="Salir de la lista de espera" variante="ghost" />
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">Si alguien se borra, te avisamos para que te apuntes.</p>
                <Formulario accion={esperarSitio.bind(null, slug, salida.id, true)} boton="Avísame si queda sitio" variante="outline" />
              </>
            )}
          </div>
  );

  const primeroQueEs = !pasada && !enDirecto;
  const descripcion = salida.descripcion ? <Texto>{salida.descripcion}</Texto> : null;
  // Quién va, en caras: cada una lleva a su ficha. La lista entera (con motos y llegadas) está más abajo.
  const quienVa =
    puede("privado.ver") && asistentes.length && !pasada ? (
    <section aria-labelledby="van-caras">
      <h2 id="van-caras" className="mb-3 text-lg font-bold">
        {/* Solo cuántos van: las plazas que quedan ya están en la hoja de datos de abajo. */}
        {salida.apuntados === 1 ? "Va 1" : `Van ${salida.apuntados}`}
      </h2>
      <ul className="flex flex-wrap gap-1.5" aria-label="Caras de quién va">
        {asistentes.slice(0, asistentes.length > 6 ? 5 : 6).map((a) => (
          <li key={a.usuario_id}>
            <Link href={`/c/${slug}/socios/${a.usuario_id}`} aria-label={nombreVisible(a.perfiles)} title={nombreVisible(a.perfiles)} className="block rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Avatar nombre={nombreVisible(a.perfiles)} foto={a.perfiles?.foto_ruta} className="size-11 text-lg" />
            </Link>
          </li>
        ))}
        {asistentes.length > 6 ? (
          <li>
            <a href="#quien-va" aria-label={`Ver a los ${asistentes.length} que van`} className="flex size-11 items-center justify-center rounded-full bg-muted font-bold">
              +{asistentes.length - 5}
            </a>
          </li>
        ) : null}
      </ul>
      {sinCuenta.length ? (
        <p className="mt-2 text-muted-foreground">
          Y {sinCuenta.length === 1 ? "1 más" : `${sinCuenta.length} más`} sin cuenta: <span className="break-words text-foreground">{sinCuenta.map((s) => s.nombre).join(", ")}</span>
        </p>
      ) : null}
    </section>
  ) : null;

  // En el ordenador ancho (xl), dos columnas: a la izquierda la salida (nombre, tiempo, quién va…) y a la derecha el
  // mapa, alto y quieto al bajar. En el móvil, el orden de siempre: los grupos llevan `order-*` y la columna de la
  // izquierda es `contents` hasta `xl`.
  return (
    <div
      data-pantalla-ancha={conMapaArriba || cartelArriba ? "" : undefined}
      className={`flex flex-col gap-8 xl:grid xl:items-start xl:gap-10 ${conMapaArriba || cartelArriba ? "xl:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]" : "xl:grid-cols-1"}`}
    >
    <div className="contents xl:col-start-1 xl:row-start-1 xl:flex xl:flex-col xl:gap-8">
    <div className="order-1 flex flex-col gap-8 xl:order-1">
      <Link href={`/c/${slug}/salidas`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Todas las salidas
      </Link>

      {aviso ? (
        <p role="alert" className="border-l-4 border-destructive py-1.5 pl-3 text-sm text-destructive">
          {aviso}
        </p>
      ) : null}
      {hecho ? (
        <p role="status" className="border-l-4 border-exito py-1.5 pl-3 text-sm font-semibold text-exito">
          {hecho}
        </p>
      ) : null}
    </div>
      {avisarPrimero ? (
        <div className="order-2 xl:order-2">
          <AvisaATuGente slug={slug} enlace={enlaceParaTodos} mensaje={mensajeParaAvisar} aspirantes={esClub(club.tipo)} recienCreada={hecho.startsWith("Salida creada")} />
        </div>
      ) : null}
      {preparar && !toqueDeLlegar ? <div className="order-2 xl:order-3">{preparar}</div> : null}
      {/* Lo que decide si vas: de qué va y quién va. Estaba cuatro pantallas más abajo, detrás de alturas, tiempo y
          gasolineras (24/12/2026). El día de la salida manda lo del camino y vuelven a su sitio. */}
      <div className="order-5 flex flex-col gap-8 empty:hidden xl:order-4">
        {voy && !pasada && !cancelada ? <AvisameEnElMovil donde="salida" /> : null}
        {primeroQueEs ? descripcion : null}
        {primeroQueEs ? quienVa : null}
      </div>
      {/* En el móvil, primero qué salida es (nombre, día y hora) y luego los avisos de la ruta: con la DGT delante, el
          nombre quedaba fuera de la primera pantalla (auditoría del 21/12/2026). */}
      <div className="order-5 flex flex-col gap-8 empty:hidden xl:order-4">
      <PeligrosEnLaRuta slug={slug} avisos={avisosCerca} />
      <DgtEnLaRuta dgt={dgt} lejana={faltaParaSalir > 36 * 3_600_000} />
      {radares && primeroQueEs ? <RadaresEnLaRuta {...radares} /> : null}
      </div>

      <header className={`${ordenDelNombre} flex flex-col gap-2 xl:order-2`}>
        <p className="text-muted-foreground">
          {fechaLarga(salida.fecha)} · {hora(salida.fecha)} h{salida.ruta_km ? ` · ${Number(salida.ruta_km).toLocaleString("es-ES")} km` : ""}
        </p>
        <h1 className="titular text-3xl not-italic lg:text-5xl">{salida.titulo}</h1>
        <div className="flex flex-wrap gap-1.5">
          {salida.abierta ? <Badge variant="neutro"><Globe className="size-3" />Abierta</Badge> : <Badge variant="neutro"><Lock className="size-3" />Solo {palabras(club.tipo).socios}</Badge>}
          {cancelada ? <Badge variant="aviso">Cancelada</Badge> : null}
          {salida.oficial ? null : <Badge variant="neutro">Libre · no oficial</Badge>}
        </div>
        <p className="mt-1 flex items-start gap-2 text-lg font-semibold">
          {/* El icono es adorno; el lector de pantalla oye «Punto de encuentro:» del texto oculto. Con `aria-label` en
              el icono, la etiqueta chocaba con la del campo del formulario de editar (lo vio una prueba). */}
          <MapPin aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary" />
          <span className="min-w-0">
            <span className="sr-only">Punto de encuentro: </span>
            {salida.punto_encuentro}
          </span>
        </p>
      </header>
      {horaDeLlegar || miLlegada ? (
        <section aria-label="Llegada al punto de encuentro" className={`${ordenDelNombre} xl:order-2`}>
          {miLlegada ? (
            <p className="flex items-center gap-3 border-l-4 border-exito py-2 pl-4 text-lg">
              <span className="text-2xl" aria-hidden="true">📍</span>
              <span>
                <strong>{enRuta.has(usuario.id) ? "Te has unido por el camino" : "Has llegado"}</strong> a las {hora(miLlegada)}.
                {new Date(miLlegada) <= new Date(salida.fecha) ? (daPuntos ? ` ¡Puntual! +${aj.puntos.puntual} puntos.` : " ¡Puntual!") : ""}
              </span>
            </p>
          ) : (
            <EstoyAqui slug={slug} salidaId={salida.id} abrir={soyCreador && salida.abrir_obligatorio} conRuta={salida.ruta !== null} sinPunto={punto === null ? salida.punto_encuentro : null} soyQuienLaCrea={soyCreador} puntos={daPuntos ? aj.puntos.puntual : null} />
          )}
        </section>
      ) : null}
      <div className="order-6 flex flex-col gap-8 xl:order-5">

      {/* Durante la salida, para quien va: la pantalla de los botones enormes (guantes, móvil en el manillar). */}
      {enDirecto && voy && !miVuelta ? (
        <Link
          href={`/c/${slug}/salidas/${salida.id}/en-ruta`}
          className="flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-exito px-4 text-xl font-black text-background"
        >
          <Navigation className="size-6 shrink-0" />
          Modo en ruta
        </Link>
      ) : null}

      {/* Quien lleva la salida: el grupo de un vistazo (quién ha llegado, quién se ha quedado sin señal o lejos…). */}
      {enDirecto && llevoEsta ? (
        <Link
          href={`/c/${slug}/salidas/${salida.id}/grupo`}
          className="flex min-h-14 items-center justify-center gap-3 rounded-2xl border-2 border-primary/60 bg-primary/10 px-4 text-lg font-bold text-primary"
        >
          <Users className="size-6 shrink-0" />
          El grupo en ruta: quién falta
        </Link>
      ) : null}

      {perfil || curvas ? (
        <section aria-labelledby="como-es-la-ruta">
          <h2 id="como-es-la-ruta" className="mb-3 text-lg font-bold">Cómo es la ruta</h2>
          {curvas ? (
            <p className={perfil ? "mb-2 text-foreground/90" : "text-foreground/90"}>
              Tiene <strong>{curvas.nombre}</strong>
              {curvas.mejor ? (
                <>
                  ; lo más revirado, del <strong>km {curvas.mejor.desde} al {curvas.mejor.hasta}</strong>
                </>
              ) : null}
              .
            </p>
          ) : null}
          {perfil ? <PerfilRuta perfil={perfil} /> : null}
        </section>
      ) : null}

      {/* Con trazado: el tiempo por toda la ruta, a la hora de paso y con las paradas. Sin él: el del punto de encuentro. */}
      {tiempoRuta ? (
        <section aria-labelledby="el-tiempo">
          <h2 id="el-tiempo" className="mb-3 text-lg font-bold">El tiempo en la ruta</h2>
          <TiempoEnLaRuta tiempo={tiempoRuta} horaDeSalida={hora(salida.fecha)} editar={llevoEsta ? `/c/${slug}/salidas/${salida.id}/editar#paradas` : null} />
        </section>
      ) : prevision ? (
        <section aria-labelledby="el-tiempo">
          <h2 id="el-tiempo" className="mb-3 text-lg font-bold">El tiempo ese día</h2>
          <FilaDelTiempo prevision={prevision} horaDeSalida={horaPeninsular(salida.fecha)} />
        </section>
      ) : null}

      {gasolineras ? <GasolinerasEnLaRuta datos={gasolineras} lejana={faltaParaSalir > 36 * 3_600_000} /> : null}

      {antesDeSalir ? <AntesDeSalir salidaId={salida.id} cosas={antesDeSalir} taller={`/c/${slug}/taller`} /> : null}
      {conHoja ? <GuardarSinCobertura hoja={`/c/${slug}/salidas/${salida.id}/hoja`} /> : null}

      {primeroQueEs ? null : quienVa}

      {/* Los datos que quedan, como una hoja de ruta: qué es cada cosa en pequeño y el dato al lado. */}
      <dl className="grid grid-cols-[6.5rem_1fr] border-t border-tono/10 lg:grid-cols-[7rem_1fr_7rem_1fr] xl:grid-cols-[6.5rem_1fr]">
        <dt className="rotulo border-b border-tono/10 py-3 pr-3">Plazas</dt>
        <dd className="border-b border-tono/10 py-3">
          <span className="block font-semibold">{salida.plazas === null ? "Sin límite de plazas" : salida.plazas === 1 ? "1 plaza" : `${salida.plazas} plazas`}</span>
          <span className="text-muted-foreground">{textoPlazas(salida.apuntados, salida.plazas, pasada)}</span>
        </dd>
        {salida.organizador ? (
          <>
            <dt className="rotulo border-b border-tono/10 py-3 pr-3">{club.tipo === "grupo" && !salida.con_organizador ? "La propone" : "Organiza"}</dt>
            <dd className="flex items-center gap-2.5 border-b border-tono/10 py-3">
              <Avatar nombre={nombreVisible(salida.organizador)} foto={salida.organizador.foto_ruta} className="size-8 shrink-0 text-xs" />
              {salida.creado_por ? (
                <Link href={`/c/${slug}/socios/${salida.creado_por}`} className="font-semibold underline-offset-2 hover:underline">
                  {nombreVisible(salida.organizador)}
                </Link>
              ) : (
                <span className="font-semibold">{nombreVisible(salida.organizador)}</span>
              )}
            </dd>
          </>
        ) : null}
        {soloCiertasMotos ? (
          <>
            <dt className="rotulo border-b border-tono/10 py-3 pr-3">Motos</dt>
            <dd className="border-b border-tono/10 py-3">
              <span className="flex items-center gap-2 font-semibold">
                <IconoMoto tipo={salida.tipos_moto[0]} className="size-5 text-primary" />
                Solo {listaDeTipos(salida.tipos_moto)}
              </span>
              <span className="text-muted-foreground">Las demás no pueden apuntarse a esta salida.</span>
            </dd>
          </>
        ) : null}
        <FilasDePapeles papeles={papeles} asistentes={asistentes} slug={slug} />
      </dl>
      {llevoEsta && !cancelada && !pasada ? (
        <div id="papeles" className="scroll-mt-24">
          <RepartirPapeles papeles={papeles} asistentes={asistentes} slug={slug} salidaId={salida.id} />
        </div>
      ) : null}

      {/* Lo principal (apuntarse) justo debajo de los datos: antes quedaba bajo el mapa y los botones de compartir. */}
      {otraVez ? (
        <Link href={`/c/${slug}/salidas/${otraVez.id}`} className="flex min-h-12 items-center gap-3 rounded-xl border-2 border-primary p-4 text-lg font-semibold">
          <CalendarDays className="size-6 shrink-0 text-primary" />
          <span>
            ¡La vuelven a hacer! El {fechaLarga(otraVez.fecha)} a las {hora(otraVez.fecha)} h. <span className="text-primary underline underline-offset-2">Apúntate a esa</span>
          </span>
        </Link>
      ) : null}
      <section id="asistencia" aria-label="Tu asistencia" className="scroll-mt-24">
        {cancelada ? (
          <Vacio>{voy && !soyCreador ? "La salida está cancelada. Ibas a ir: no hace falta que hagas nada." : "La salida está cancelada."}</Vacio>
        ) : voy ? (
          <div className="flex flex-col gap-3">
            <p className="flex items-center gap-2 border-l-4 border-exito py-2 pl-4 text-lg font-semibold text-exito">
              <CircleCheck className="size-6 shrink-0" />
              {pasada ? (fui ? "Fuiste a esta salida" : "Te apuntaste a esta salida") : "Vas a esta salida"}
            </p>
            {/* Recién apuntado: con quién vas y lo que te llevarás (lo que más anima a ir de verdad). */}
            {!pasada ? (
              <p className="-mt-1 text-foreground/85">
                {(() => {
                  const otros = asistentes.filter((a) => a.usuario_id !== usuario.id);
                  const nombres = otros.slice(0, 2).map((a) => nombreVisible(a.perfiles));
                  const resto = otros.length - nombres.length;
                  const con = nombres.length
                    ? `Vas con ${nombres.join(nombres.length === 2 && !resto ? " y " : ", ")}${resto > 0 ? ` y ${resto} más` : ""}.`
                    : "De momento solo vas tú: ¡avisa al grupo!";
                  return `${con}${cuenta ? ` Al ir: +${puntosDeSalida(salida.ruta_km, aj, !salida.con_organizador)} puntos.` : ""}`;
                })()}
              </p>
            ) : null}
            {pasada ? null : (
              <Formulario accion={desapuntarse.bind(null, slug, salida.id)} boton="Ya no voy" variante="outline" confirmar="¿Te borras de esta salida?" />
            )}
            {!pasada && !enDirecto ? (
              <p className="text-sm text-muted-foreground">
                El día de la salida, desde 2 horas antes, aquí podrás compartir tu ubicación y ver en el mapa por dónde va cada uno.
              </p>
            ) : null}
          </div>
        ) : pasada ? (
          <Vacio>{terminada ? "Esta salida ya ha pasado." : "La salida ya ha empezado."}</Vacio>
        ) : !puedeApuntarse && config.inscripcion && estadoInscripcion?.abierta && !inscripcionLlena && (puede("privado.ver") || salida.abierta) ? (
          // Quien no puede apuntarse (el simpatizante) sí se inscribe en una salida abierta: se le manda al formulario.
          <a
            href="#inscripcion"
            className="flex h-14 items-center justify-center gap-2 rounded-full bg-primary text-lg font-bold text-primary-foreground"
          >
            Para ir, inscríbete abajo
          </a>
        ) : !puedeApuntarse ? (
          <Vacio>Con tu papel en el {club.tipo === "grupo" ? "grupo" : "club"} no puedes apuntarte desde la app. Habla con {club.tipo === "grupo" ? "quien lo lleva" : "la junta"}.</Vacio>
        ) : !miMotoVale ? (
          <div className="rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">
            <p>
              Esta salida es solo para motos {listaDeTipos(salida.tipos_moto)}.{" "}
              {tiposDeMisMotos.length
                ? `${tiposDeMisMotos.length === 1 ? "La tuya figura" : "Las tuyas figuran"} como ${listaDeTipos([...new Set(tiposDeMisMotos)])}.`
                : "Todavía no has dicho de qué tipo es la tuya."}
            </p>
            {!misMotos.length ? (
              // Sin motos: se añade aquí mismo, con su tipo, y se sigue en la salida.
              <Formulario accion={anadirMoto.bind(null, slug)} boton="Añadir mi moto" className="mt-4 text-left">
                <Campo etiqueta="Marca y modelo" htmlFor="moto-nombre">
                  <Input id="moto-nombre" name="nombre" required maxLength={120} placeholder="Honda Africa Twin" />
                </Campo>
                <OpcionesDeTipoDeMoto elegido={null} />
              </Formulario>
            ) : motosSinTipo.length ? (
              // Alguna sin tipo: decirlo aquí, sin ir a «Mis motos» (allí lo primero es añadir otra y había quien la
              // repetía).
              <Formulario accion={ponerTipoDeMoto.bind(null, slug, salida.id)} boton="Guardar el tipo" className="mt-4 text-left">
                {motosSinTipo.length === 1 ? (
                  <>
                    <input type="hidden" name="moto_id" value={motosSinTipo[0]!.id} />
                    <p className="font-medium text-foreground">¿De qué tipo es tu {motosSinTipo[0]!.nombre ?? "moto"}?</p>
                  </>
                ) : (
                  <fieldset>
                    <legend className="mb-1.5 text-sm font-medium text-foreground">¿Cuál de tus motos?</legend>
                    <div className="flex flex-col gap-1.5">
                      {motosSinTipo.map((m, i) => (
                        <label key={m.id} className="flex min-h-11 items-center gap-3 rounded-lg border px-3 text-base text-foreground has-[:checked]:border-primary">
                          <input type="radio" name="moto_id" value={m.id} defaultChecked={i === 0} className="size-5 shrink-0 accent-primary" />
                          {m.nombre ?? "Sin nombre"}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
                <OpcionesDeTipoDeMoto elegido={null} />
              </Formulario>
            ) : (
              <Link href={`/c/${slug}/perfil/motos`} className="mt-2 inline-block font-semibold text-primary">
                Ver mis motos
              </Link>
            )}
          </div>
        ) : config.inscripcion && estadoInscripcion ? (
          // Con inscripción hay una sola forma de ir: inscribirse (quien se inscribe queda apuntado). Así no hay dos
          // listas ni dos cuentas de plazas, y nadie va sin haber dado su talla o pagado.
          estadoInscripcion.abierta && inscripcionLlena ? (
            listaDeEspera
          ) : estadoInscripcion.abierta ? (
            <a
              href="#inscripcion"
              className="flex h-14 items-center justify-center gap-2 rounded-full bg-primary text-lg font-bold text-primary-foreground"
            >
              Para ir, inscríbete
            </a>
          ) : (
            <Vacio>La inscripción de esta salida está cerrada.</Vacio>
          )
        ) : completa ? (
          listaDeEspera
        ) : (
          // «Me apunto» está en la barra de abajo (siempre a mano); aquí, lo que da y «Me interesa».
          <div className="flex flex-col gap-2">
            <p className="text-center font-semibold text-primary">
              {cuenta
                ? `Si vas: +${puntosDeSalida(salida.ruta_km, aj, !salida.con_organizador)} puntos para el ranking`
                : salida.oficial
                  ? "Se propuso con menos de un día: no da puntos para el ranking."
                  : "Ruta libre: no da puntos mientras no se haga oficial."}
            </p>
            {/* Como en los eventos de Facebook: quien aún no lo sabe, avisa de que le interesa. */}
            {meInteresa ? (
              <Formulario accion={marcarInteres.bind(null, slug, salida.id, false)} boton="★ Te interesa · quitar" variante="ghost" />
            ) : (
              <Formulario accion={marcarInteres.bind(null, slug, salida.id, true)} boton="☆ Me interesa (aún no lo sé)" variante="outline" />
            )}
          </div>
        )}
      </section>

      {primeroQueEs ? null : descripcion}

      {conMapaArriba ? cartelArriba : null}

      {salida.oficial ? null : (
        <section aria-label="Ruta libre" className="border-l-4 border-amber-400 py-2 pl-4">
          <p className="font-black text-amber-300">Ruta libre, no oficial</p>
          <p className="mt-1 text-foreground/90">
            La propone {salida.organizador ? nombreVisible(salida.organizador) : club.tipo === "grupo" ? "un miembro" : "un socio"} por su cuenta: el {club.tipo === "grupo" ? "grupo" : "club"} no la organiza ni se hace
            responsable. Cada uno va bajo su propia responsabilidad.
          </p>
          <p className="mt-2 text-sm text-muted-foreground" hidden={!!salida.recuperada_en}>
            {cuenta
              ? "Cuenta para el ranking: se confirmó que se hizo."
              : `No da puntos para el ranking, salvo que ${club.tipo === "grupo" ? "un guía de ruta" : "un jefe de ruta"} que vaya pase lista y la haga oficial, o que al menos 3 marquéis «Estoy aquí» en el punto de encuentro.`}
          </p>
        </section>
      )}

      {salida.recuperada_en ? (
        <p className="border-l-4 border-primary py-2 pl-4">
          <strong>Guardada después.</strong> Se canceló sola porque no se abrió a tiempo, pero sí se hizo. No da puntos para el ranking.
        </p>
      ) : null}

      {seCanceloSola ? (
        <section aria-label="Se canceló sola" className="flex flex-col gap-3 border-l-4 border-destructive py-2 pl-4">
          <p>
            <strong>Se canceló sola.</strong> Quien la organizaba no la abrió en el punto de encuentro, o llegó una sola persona. No da puntos.
          </p>
          {llevoEsta && msHasta > -14 * 24 * HORA ? (
            <>
              <p>
                <strong>¿La hicisteis?</strong> Guárdala con su ruta y sus fotos. Se queda sin puntos: para eso hay que abrirla con «Estoy aquí».
              </p>
              <Formulario accion={recuperarSalida.bind(null, slug, salida.id)} boton="Sí que la hicimos" tamano="lg" vaciar={false} />
            </>
          ) : null}
        </section>
      ) : faltaAbrirla && soyCreador && horaDeLlegar ? null : faltaAbrirla && soyCreador ? (
        <section aria-label="Abrir la ruta" className="border-l-4 border-primary py-2 pl-4">
          <p className="text-lg font-bold">Tienes que abrir la ruta</p>
          <p className="mt-1 text-foreground/85">
            El día de la salida, en el punto de encuentro, pulsa «Estoy aquí» (desde 2 horas antes hasta 1 hora después de la hora).
            Si no la abres, o si solo vas tú, la salida se cancela sola y no da puntos. Un cuarto de hora antes te avisa la campana{asistentes.length < 2 ? "" : ", y al abrirla, a los demás"}.
          </p>
          {voy && asistentes.length < 2 ? <p className="mt-2 font-semibold">De momento solo vas tú: hace falta que llegue alguien más.</p> : null}
          {punto === null ? (
            <p className="mt-2">
              Falta el punto de encuentro en el mapa. Si lo marcas en{" "}
              <a href="#prepara-la-salida" className="underline underline-offset-2">Prepara la salida</a>, los demás sabrán llegar; si no, será el sitio donde pulses «Estoy aquí».
            </p>
          ) : null}
          {!voy ? <p className="mt-2 font-semibold text-destructive">Y apúntate: para abrirla tienes que ir.</p> : null}
        </section>
      ) : faltaAbrirla ? (
        <p className="text-sm text-muted-foreground">
          La salida se confirma cuando {club.tipo === "grupo" && !salida.con_organizador ? "quien la propone" : "quien la organiza"} la abre en el punto de encuentro. Si no la abre, o si va una sola persona, se cancela sola.
        </p>
      ) : null}

      {preparar && toqueDeLlegar ? preparar : null}

      {/* Terminar la ruta: cada uno dice que ya está en casa. Cuando están todos (o a las 14 h), la ruta termina. */}
      {voy && pasada && !cancelada && (miVuelta || (!terminada && faltan > -24 * HORA)) ? (
        <section aria-label="Ya en casa">
          {miVuelta ? (
            <p className="flex items-center gap-3 border-l-4 border-exito py-2 pl-4 text-lg">
              <span className="text-2xl" aria-hidden="true">🏠</span>
              <span><strong>En casa</strong> desde las {hora(miVuelta)}. Tu ubicación ya no se comparte.</span>
            </p>
          ) : (
            <Formulario accion={yaEnCasa.bind(null, slug, salida.id)} boton="🏠 Ya estoy en casa" variante="outline" tamano="lg" confirmar="¿Ya estás en casa? Dejas de compartir tu ubicación en esta salida.">
              <p className="text-sm text-muted-foreground">Púlsalo al llegar a casa: el grupo se queda tranquilo y dejas de compartir tu ubicación. Cuando estén todos, la ruta termina.</p>
            </Formulario>
          )}
        </section>
      ) : null}
      {terminada && pasada && !cancelada && vueltas.size > 0 && new Date(salida.fecha).getTime() + 14 * HORA > Date.now() ? (
        <p className="border-l-4 border-exito py-2 pl-4 font-semibold">Ruta terminada: todos en casa. 🏁</p>
      ) : null}

      {config.inscripcion && estadoInscripcion && !cancelada ? (
        <section>
          <TituloSeccion id="inscripcion">Inscripción</TituloSeccion>
          {/* El simpatizante (no ve lo privado) se inscribe con su cuenta en las salidas abiertas, como la gente de fuera. */}
          {puede("privado.ver") || salida.abierta ? (
            <BloqueInscripcion
              slug={slug}
              salidaId={salida.id}
              config={config}
              estado={estadoInscripcion}
              mia={miInscripcion}
              nombre={miNombre}
              empezada={pasada}
            />
          ) : (
            // En una salida solo para el club, el simpatizante no se inscribe: se le dice cómo, en vez de un título vacío.
            <Vacio>
              Esta salida es solo para {palabras(club.tipo).socios} y tiene inscripción. Con tu papel en el {palabras(club.tipo).club} no puedes inscribirte desde la app: díselo a{" "}
              {palabras(club.tipo).junta} y te apuntan.
            </Vacio>
          )}
          {llevoInscripciones ? (
            <Link
              href={`/c/${slug}/salidas/${salida.id}/inscritos`}
              className="mt-3 flex h-12 items-center justify-center gap-2 rounded-full border font-semibold hover:bg-muted"
            >
              Ver los inscritos, pagos y camisetas
            </Link>
          ) : null}
        </section>
      ) : null}

      {conProblema ? (
        <section aria-label="Problema en ruta" className="flex flex-col gap-3">
          {/* Para lo que no es una emergencia: la reserva, descansar… */}
          <PedirParada slug={slug} salidaId={salida.id} />
          <ProblemaEnRuta slug={slug} salidaId={salida.id} organizador={organizadorParaAvisar} tipo={club.tipo} asistencias={await misAsistencias(supabase, usuario.id)} papeles={await misPapelesAMano(supabase, slug, usuario.id)} />
        </section>
      ) : null}

      {/* La radio de la ruta: mensajes de voz que suenan solos (fase 1 de hablar en grupo). Para quien va. */}
      {/* Con «Usamos nuestros intercomunicadores» (migración 155) no sale nada: ya se hablan sin el móvil. */}
      {conProblema && radioDelClub?.app !== "intercom" ? (
        <section>
          <TituloSeccion>Hablar en ruta</TituloSeccion>
          {radioDelClub?.app === "bttalk" ? (
            <BotonBtTalk slug={slug} grupo={radioDelClub.grupo} nota={radioDelClub.nota} tengo={tengoBtTalk} />
          ) : radioExterna ? (
            <div className="mb-4 flex flex-col gap-2">
              <a
                href={radioExterna}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-exito px-4 text-lg font-black text-background hover:opacity-90"
              >
                <Headphones className="size-6 shrink-0" />
                Entrar en la llamada del {palabras(club.tipo).club}
              </a>
              <p className="text-sm text-muted-foreground">
                Abre la llamada de {nombreDeLaApp(radioExterna)} del {palabras(club.tipo).club}: sigue con el móvil bloqueado o con Maps delante y suena
                por el intercomunicador.
              </p>
            </div>
          ) : puede("salidas.organizar") || puede("socios.gestionar") ? (
            <p className="mb-3 text-sm text-muted-foreground">
              ¿Queréis hablar con el móvil bloqueado? Pon una llamada de WhatsApp o un grupo de BT Talk del {palabras(club.tipo).club} en{" "}
              <Link href={`/c/${slug}/junta/radio`} className="underline">Hablar en ruta</Link> y saldrá aquí un botón para entrar. Si usáis
              intercomunicadores, dilo allí y esto deja de salir.
            </p>
          ) : null}
          {/* Con llamada de grupo, los mensajes de voz de Jauría quedan plegados: son de reserva (quien no esté en la llamada). */}
          {radioDelClub ? (
            <details className="group rounded-2xl border">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 font-semibold">
                {radioDelClub.app === "bttalk" ? "¿No tienes BT Talk a mano? Mensajes de voz" : "¿No estás en la llamada? Mensajes de voz"}
                <span className="text-muted-foreground transition-transform group-open:rotate-90" aria-hidden="true">›</span>
              </summary>
              <div className="px-2 pb-2">
                <RadioDeRuta slug={slug} salidaId={salida.id} yo={usuario.id} ocultos={ocultos} />
              </div>
            </details>
          ) : (
            <RadioDeRuta slug={slug} salidaId={salida.id} yo={usuario.id} ocultos={ocultos} />
          )}
        </section>
      ) : null}

      {practicos.length ? (
        <section>
          <TituloSeccion>Datos prácticos</TituloSeccion>
          <Card className="flex flex-col gap-3">
            {practicos.map(({ Icono, titulo, valor }) => (
              <p key={titulo} className="flex items-start gap-3">
                <Icono className="mt-0.5 size-5 shrink-0 text-primary" />
                <span>
                  <span className="block font-semibold">{titulo}</span>
                  <span className="whitespace-pre-line text-muted-foreground">
                    <ConEnlaces>{valor ?? ""}</ConEnlaces>
                  </span>
                </span>
              </p>
            ))}
          </Card>
        </section>
      ) : null}

      {/* El mapa ya está arriba: aquí, cómo llegar con cada app, la ruta para el GPS y el enlace a la otra app. */}
      {llegar || ruta || salida.ruta_enlace ? (
        <section>
          <TituloSeccion>{ruta ? "La ruta y cómo llegar" : "Cómo llegar"}</TituloSeccion>
          <div className="flex flex-col gap-3">
            {llegar ? (
              <div>
                <p className="mb-1.5 text-sm font-medium">Cómo llegar al punto de encuentro</p>
                <div className="grid grid-cols-3 gap-2">
                  <Button asChild variant="outline" size="sm" className="h-11 px-2">
                    <a href={llegar.google} target="_blank" rel="noreferrer">Google Maps</a>
                  </Button>
                  <Button asChild variant="outline" size="sm" className="h-11 px-2">
                    <a href={llegar.waze} target="_blank" rel="noreferrer">Waze</a>
                  </Button>
                  <Button asChild variant="outline" size="sm" className="h-11 px-2">
                    <a href={llegar.apple} target="_blank" rel="noreferrer">Apple Maps</a>
                  </Button>
                </div>
              </div>
            ) : null}

            {ruta ? (
              <div className="flex items-center gap-3 rounded-lg border p-3">
                <Route className="size-5 shrink-0 text-primary" />
                <p className="min-w-0 flex-1">
                  <span className="block font-semibold">Ruta de {Number(salida.ruta_km ?? 0).toLocaleString("es-ES")} km</span>
                  <span className="text-sm text-muted-foreground">Descárgala para tu GPS o tu app de rutas.</span>
                </p>
                <Button asChild size="sm" className="h-11">
                  <a href={`/c/${slug}/salidas/${salida.id}/ruta.gpx`} download>
                    <Download />
                    GPX
                  </a>
                </Button>
              </div>
            ) : null}

            {ruta && navegarLaRuta(ruta) ? (
              <div>
                <Button asChild variant="outline" className="h-12 w-full">
                  <a href={navegarLaRuta(ruta)!} target="_blank" rel="noreferrer" data-testid="navegar-ruta">
                    <Navigation />
                    Seguir la ruta con Google Maps
                  </a>
                </Button>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Te lleva al comienzo y luego por la ruta, pasando por {PASOS_PARA_NAVEGAR} puntos de ella. Entre punto y punto va por donde
                  diga Google: para ir clavado, el GPX.
                </p>
              </div>
            ) : null}

            {salida.ruta_enlace ? (
              <Button asChild variant="outline">
                <a href={salida.ruta_enlace} target="_blank" rel="noreferrer">
                  <ExternalLink />
                  Abrir la ruta en {sitioDe(salida.ruta_enlace)}
                </a>
              </Button>
            ) : null}
          </div>
        </section>
      ) : null}

      {llevoEsta ? (
        <Button asChild variant="outline">
          <Link href={`/c/${slug}/salidas/${salida.id}/editar`}>
            <Pencil />
            Editar o cancelar la salida
          </Link>
        </Button>
      ) : null}

      {/* Ya hecha (o cancelada): otra igual con un toque, todo puesto menos el día. */}
      {(pasada || cancelada) && (puede("salidas.organizar") || puede("salidas.proponer")) ? (
        <Button asChild variant="outline">
          <Link href={`/c/${slug}/salidas/nueva?repetir=${salida.id}`}>
            <Repeat />
            Repetirla otro día
          </Link>
        </Button>
      ) : null}

      {!pasada && !cancelada ? (
        <Button asChild variant="outline">
          <a href={`/c/${slug}/salidas/${salida.id}/salida.ics`} download>
            <CalendarPlus />
            Añadir a mi calendario
          </a>
        </Button>
      ) : null}

      {!cancelada ? (
        // Todo lo de compartir en una hoja desde abajo: el enlace (si es abierta) o el aviso por WhatsApp (si es del
        // club) y la salida como imagen. Así la ficha no se llena de botones de compartir.
        <BotonConHoja texto="Compartir la salida" titulo="Compartir la salida" icono={<Share2 />}>
          {!pasada && !cancelada && salida.abierta ? (
            // Abierta: se comparte su página pública (con vista previa), para Facebook, WhatsApp o donde sea.
            <Compartir
              url={`${await direccionDelSitio()}/c/${slug}/salida/${salida.id}`}
              texto={`🏍️ ${salida.titulo} · ${fechaLarga(salida.fecha)}, ${hora(salida.fecha)} h`}
              titulo="Compártela: es abierta, puede venir quien quiera"
            />
          ) : null}

          {!pasada && !cancelada && !salida.abierta && llevoEsta && (salida.oficial || !esClub(club.tipo)) ? (
            // Quien la lleva la abre de un toque: sale en la web y en «Rutas abiertas», donde hay pocas todavía (foro,
            // 10/12/2026). Una ruta libre de un club nunca es abierta, así que a esa no se le ofrece.
            <div className="space-y-2 border-l-4 border-primary py-1 pl-3">
              <p className="text-sm">
                <strong>¿Que venga más gente?</strong> Ábrela: saldrá en la web del {palabras(club.tipo).club} y en «Rutas abiertas» de Jauría, y los moteros de fuera podrán pediros venir.
              </p>
              <Formulario accion={abrirSalida.bind(null, slug, salida.id)} boton="Abrirla a todo el mundo" variante="outline" vaciar={false} confirmar="¿Abrir la salida? La verá cualquiera, con el punto de encuentro y la ruta. Quién va no se ve: solo cuántos sois." />
            </div>
          ) : null}

          {!pasada && !cancelada && !salida.abierta ? (
            // Para avisar a quien todavía está en el grupo de WhatsApp: el enlace lleva a la salida en Jauría. Con la
            // entrada abierta, por ella: así también le vale a quien aún no tiene cuenta.
            <Button asChild variant="outline">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `${mensajeParaAvisar} ${enlaceParaTodos ?? `${await direccionDelSitio()}/c/${slug}/salidas/${salida.id}`}`,
                )}`}
                target="_blank"
                rel="noreferrer"
              >
                <Share2 />
                Avisar por WhatsApp
              </a>
            </Button>
          ) : null}

          {!cancelada ? (
            // La salida como imagen (la ruta, la fecha, el club): para WhatsApp o historias. Una cerrada no lleva su enlace
            // sino el de la web del club, y la imagen nunca lleva el punto de encuentro ni quién va.
            <CompartirTarjeta
              imagen={`/c/${slug}/salidas/${salida.id}/tarjeta.png`}
              enlace={salida.abierta ? `${await direccionDelSitio()}/c/${slug}/salida/${salida.id}` : `${await direccionDelSitio()}/c/${slug}`}
              texto={resumen.length >= 2 ? `🏍️ ${salida.titulo}: fuimos ${resumen.length}` : `🏍️ ${salida.titulo} · ${fechaLarga(salida.fecha)}, ${hora(salida.fecha)} h`}
              fichero={salida.titulo.normalize("NFD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "salida"}
              rotulo={resumen.length >= 2 ? "Compartid lo que hicisteis" : "Compártela como imagen"}
              detalle={
                resumen.length >= 2
                  ? `La ruta y cuántos fuisteis, sin nombres. Lleva a la web del ${palabras(club.tipo).club}.`
                  : salida.abierta
                    ? "La ruta, la fecha y el enlace para apuntarse. Para WhatsApp o historias."
                    : `Sin el punto de encuentro ni quién va: lleva a la web del ${palabras(club.tipo).club}.`
              }
            />
          ) : null}
        </BotonConHoja>
      ) : null}

      {interesados.length && !pasada ? (
        <section>
          <TituloSeccion>Les interesa ({interesados.length})</TituloSeccion>
          <p className="text-lg text-foreground/85">{interesados.map((i) => nombreVisible(i.perfiles)).join(", ")}</p>
        </section>
      ) : null}

      {/* Salidas entre clubes (migración 121): invitar a otros clubes y ver quién viene de visita. */}
      {salida.oficial && !cancelada && !pasada && puede("salidas.organizar") ? (
        <OtrosClubesDeLaSalida slug={slug} salidaId={salida.id} puedeInvitar />
      ) : null}

      <section id="quien-va" className="scroll-mt-24">
        <TituloSeccion>{listaPasada ? `Quién fue (${fueron.length} de ${salida.apuntados})` : pasada ? `Quién iba (${salida.apuntados})` : `Quién va (${salida.apuntados})`}</TituloSeccion>
        {!puede("privado.ver") ? (
          <Vacio>La lista de quién va solo la ven los {palabras(club.tipo).socios}.</Vacio>
        ) : asistentes.length ? (
          // En el móvil, una lista; en el ordenador, fichas sueltas en dos columnas.
          <ul className="divide-y rounded-xl border bg-card lg:grid lg:grid-cols-2 lg:gap-2 lg:divide-y-0 lg:border-0 lg:bg-transparent">
            {asistentes.map((a) => (
              <li key={a.usuario_id}>
               <Link href={`/c/${slug}/socios/${a.usuario_id}`} className={`flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted lg:h-full lg:rounded-xl lg:border lg:bg-card lg:hover:border-primary/60 ${a.fue === false ? "opacity-50" : ""}`}>
                <Avatar nombre={nombreVisible(a.perfiles)} foto={a.perfiles?.foto_ruta} className="size-10 text-base" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {nombreVisible(a.perfiles)}
                    {a.usuario_id === usuario.id ? <span className="font-normal text-muted-foreground"> (tú)</span> : null}
                    {papeles
                      .filter((p) => p.usuario_id === a.usuario_id)
                      .map((p) => (
                        <span key={p.papel} className="font-normal text-muted-foreground">
                          {" "}· {PAPELES.find((x) => x.papel === p.papel)!.largo.toLowerCase()}
                        </span>
                      ))}
                    {a.fue === false ? <span className="font-normal text-muted-foreground"> · no fue</span> : null}
                    {llegadas.has(a.usuario_id) ? (
                      <span className="font-normal text-exito">
                        {" "}· 📍 {enRuta.has(a.usuario_id) ? "se unió por el camino" : "llegó"} a las {hora(llegadas.get(a.usuario_id)!)}
                      </span>
                    ) : null}
                    {vueltas.has(a.usuario_id) ? (
                      <span className="font-normal text-exito"> · 🏠 en casa a las {hora(vueltas.get(a.usuario_id)!)}</span>
                    ) : null}
                  </p>
                  {a.perfiles?.moto || a.perfiles?.moto_tipo ? (
                    <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <IconoMoto tipo={a.perfiles.moto_tipo} className="size-5" />
                      {a.perfiles.moto ?? NOMBRE_TIPO_MOTO[a.perfiles.moto_tipo!]}
                    </p>
                  ) : null}
                  {matriculas.get(a.usuario_id) ? (
                    <p className="text-sm text-muted-foreground" title="La matrícula solo la ve quien organiza las salidas">
                      Matrícula: <span className="font-semibold tracking-wider text-foreground">{matriculas.get(a.usuario_id)}</span>
                    </p>
                  ) : null}
                </div>
               </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Vacio>Todavía no se ha apuntado nadie. ¡Sé el primero!</Vacio>
        )}
        {/* Han dicho «Voy» desde el enlace de WhatsApp: no cuentan para los puntos ni para abrir la ruta. */}
        {sinCuenta.length ? (
          <div className="mt-4">
            <h3 className="font-bold">Sin cuenta ({sinCuenta.length})</h3>
            <p className="text-sm text-muted-foreground">Han dicho «Voy» desde el enlace. Sin cuenta no suman puntos ni reciben avisos.</p>
            <ul className="mt-2 divide-y rounded-xl border bg-card">
              {sinCuenta.map((s) => (
                <li key={s.id} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
                  <span className="min-w-0 font-semibold break-words">{s.nombre}</span>
                  {llevoEsta && !pasada ? (
                    <Formulario accion={quitarSinCuenta.bind(null, slug, salida.id, s.id)} boton="Quitar" variante="ghost" confirmar={`¿Quitar a ${s.nombre} de la lista?`} />
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {resumen.length ? (
        <section>
          <TituloSeccion>
            <span className="inline-flex items-center gap-2">
              <Trophy className="size-5 text-primary" />
              Resumen de la ruta
            </span>
          </TituloSeccion>
          <Card className="flex flex-col gap-3">
            <p className="text-lg font-semibold">
              {resumen.length === 1 ? "Fue 1 persona" : `Fueron ${resumen.length}`}
              {salida.ruta_km ? ` · ${Number(salida.ruta_km).toLocaleString("es-ES")} km` : ""}
              {` · ${resumen.reduce((t, r) => t + r.puntos, 0).toLocaleString("es-ES")} puntos entre todos`}
            </p>
            <ol className="flex flex-col gap-2">
              {resumen.map((r, i) => {
                const p = asistentes.find((a) => a.usuario_id === r.usuario_id)?.perfiles ?? null;
                return (
                  <li key={r.usuario_id} className="flex items-center gap-3">
                    <span className="w-6 shrink-0 text-center font-bold text-muted-foreground">{i + 1}</span>
                    <Avatar nombre={nombreVisible(p)} foto={p?.foto_ruta} className="size-9 shrink-0 text-sm" />
                    <span className="min-w-0 flex-1">
                      <Link href={`/c/${slug}/socios/${r.usuario_id}`} className="block truncate font-semibold hover:underline">{nombreVisible(p)}</Link>
                      <span className="block text-sm text-muted-foreground">
                        {[r.organiza ? "la organizó" : null, r.moto_del_dia ? "🏍️ moto del día" : null, r.donde === "ruta" ? "se unió por el camino" : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    <span className="shrink-0 font-bold text-primary">{r.puntos > 0 ? `+${r.puntos.toLocaleString("es-ES")}` : "0"}</span>
                  </li>
                );
              })}
            </ol>
            {!cuenta ? <p className="text-sm text-muted-foreground">Esta salida no da puntos para el ranking.</p> : null}
          </Card>
        </section>
      ) : null}

      {pasada && !cancelada && salida.abrir_obligatorio ? (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <ClipboardCheck className="mt-0.5 size-4 shrink-0 text-primary" />
          En esta salida la lista se pasa sola: solo cuenta quien marcó «Estoy aquí» en el punto de encuentro.
        </p>
      ) : pasada && !cancelada && asistentes.length > 0 && llevoEsta ? (
        <section>
          <TituloSeccion>
            <span className="inline-flex items-center gap-2">
              <ClipboardCheck className="size-5 text-primary" />
              Pasar lista
            </span>
          </TituloSeccion>
          <p className="mb-3 text-sm text-muted-foreground">
            {listaPasada
              ? "Ya se pasó lista. Puedes corregirla durante las dos semanas siguientes a la salida."
              : "Quita la marca a quien se apuntó y no vino. Así el ranking y la moto del día cuentan solo a quien fue."}
          </p>
          <Card>
            <Formulario accion={pasarLista.bind(null, slug, salida.id)} boton="Guardar la lista" vaciar={false}>
              <ul className="flex flex-col gap-1">
                {asistentes.map((a) => (
                  <li key={a.usuario_id}>
                    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-muted has-checked:font-semibold">
                      <input type="checkbox" name="fue" value={a.usuario_id} aria-label={`Fue ${nombreVisible(a.perfiles)}`} defaultChecked={a.fue !== false} className="size-5 shrink-0 accent-[var(--primary)]" />
                      <Avatar nombre={nombreVisible(a.perfiles)} foto={a.perfiles?.foto_ruta} className="size-8 text-sm" />
                      <span className="truncate">{nombreVisible(a.perfiles)}</span>
                    </label>
                  </li>
                ))}
              </ul>
              {otrosDelClub.length && puede("salidas.organizar") ? (
                <fieldset className="mt-3 border-t pt-3">
                  <legend className="mb-1 text-sm font-bold">¿Vino alguien sin apuntarse? Márcalo aquí</legend>
                  <ul className="flex flex-col gap-1">
                    {otrosDelClub.map((m) => (
                      <li key={m.usuario_id}>
                        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-muted has-checked:font-semibold">
                          <input type="checkbox" name="fue" value={m.usuario_id} aria-label={`Fue ${nombreVisible(m.perfiles)}`} className="size-5 shrink-0 accent-[var(--primary)]" />
                          <span className="truncate">{nombreVisible(m.perfiles)}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </fieldset>
              ) : null}
            </Formulario>
          </Card>
          {/* Quien se añadió por error (en vez de marcar «no fue», que lo deja en la lista): solo quien organiza salidas. */}
          {puede("salidas.organizar") ? (
            <details className="mt-3 rounded-xl border p-3">
              <summary className="cursor-pointer text-sm font-semibold">¿Añadiste a alguien por error? Quítalo de la lista</summary>
              <ul className="mt-2 flex flex-col gap-2">
                {asistentes.map((a) => (
                  <li key={a.usuario_id} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1 truncate">{nombreVisible(a.perfiles)}</span>
                    <Formulario
                      accion={quitarDeLaLista.bind(null, slug, salida.id, a.usuario_id)}
                      boton="Quitar"
                      variante="outline"
                      tamano="sm"
                      confirmar={`¿Quitar a ${nombreVisible(a.perfiles)} de la lista de esta salida?`}
                    />
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </section>
      ) : null}

      {puedoHacerlaOficial ? (
        <section>
          <TituloSeccion>Hacerla oficial</TituloSeccion>
          {listaPasada ? (
            <Card className="flex flex-col gap-3">
              <p>Fuiste a esta ruta libre y ya se ha pasado lista. Si se hizo como debe, hazla oficial: dará puntos a quien fue.</p>
              <Formulario accion={hacerOficial.bind(null, slug, salida.id)} boton="Hacer oficial (da puntos)" tamano="lg" vaciar={false} />
            </Card>
          ) : salida.abrir_obligatorio ? (
            // En las que hay que abrir no hay «Pasar lista»: la base de datos la pasa sola a la hora y pico (migración 81).
            <Vacio>La lista se pasa sola una hora después de la salida: entonces podrás hacerla oficial para que dé puntos.</Vacio>
          ) : (
            <Vacio>Pasa lista primero (arriba): luego podrás hacerla oficial para que dé puntos.</Vacio>
          )}
        </section>
      ) : null}

      {conRecuerdos && votan.length > 1 ? (
        <section>
          <TituloSeccion>La moto del día</TituloSeccion>
          <p className="-mt-2 mb-3 text-sm font-semibold text-primary" hidden={votacionCerrada}>{salida.recuperada_en ? "Aquí se vota por gusto: esta salida no da puntos." : `Votar cuenta para el reto del mes, y la moto ganadora se lleva +${aj.puntos.moto_del_dia} puntos.`}</p>
          {/* Quien fue y aún no ha votado no ve cómo va: así vota la que le gustó, no la que va ganando (como una encuesta de WhatsApp). */}
          {fui && !miVoto && !votacionCerrada ? (
            <p className="mb-3 text-sm text-muted-foreground">Vota y verás cómo va. Se vota en las dos semanas siguientes a la salida.</p>
          ) : ganadora ? (
            <div className="aparece mb-3 overflow-hidden rounded-2xl border border-primary/40 bg-card">
              {ganadora.perfiles?.moto_foto_ruta ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={urlDeFoto(ganadora.perfiles.moto_foto_ruta)!} alt="" className="aspect-video w-full object-cover" />
              ) : null}
              <div className="flex items-center gap-3 p-4">
                <Trophy className="size-8 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="truncate text-lg font-extrabold">{ganadora.perfiles?.moto ?? "La moto más votada"}</p>
                  <p className="text-sm text-muted-foreground">
                    De {nombreVisible(ganadora.perfiles)} · {textoVotos(recuento[0]!.votos)}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <p className="mb-3 text-sm text-muted-foreground">
              {votacionCerrada
                ? "Se quedó sin ganadora: hacían falta 2 votos o más y sin empate."
                : `${recuento.length ? "Aún no hay ganadora: hacen falta 2 votos o más y sin empate." : "Todavía no ha votado nadie."} Se vota en las dos semanas siguientes a la salida.`}
            </p>
          )}
          {votacionCerrada ? null : voto ? (
            <>
              <p className="mb-2 text-sm text-muted-foreground">
                {miVoto ? "Ya has votado. Si cambias de idea, toca otra moto." : "Toca la moto que más te gustó ese día (la tuya no vale)."}
              </p>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {votan
                  .filter((a) => a.usuario_id !== usuario.id)
                  .map((a) => (
                    <li key={a.usuario_id}>
                      <BotonSuelto
                        accion={votarMotoDelDia.bind(null, slug, salida.id, a.usuario_id)}
                        className="h-full"
                        aria-label={`Votar la moto de ${nombreVisible(a.perfiles)}`}
                        aria-pressed={miVoto === a.usuario_id}
                        claseDelBoton={`flex h-full w-full flex-col items-start gap-0.5 rounded-xl border p-3 text-left ${miVoto === a.usuario_id ? "border-primary bg-primary/15" : "bg-card hover:bg-muted"}`}
                      >
                          <span className="flex w-full items-center gap-1.5 font-semibold">
                            <IconoMoto tipo={a.perfiles?.moto_tipo ?? null} className="size-5 shrink-0" />
                            <span className="min-w-0">{a.perfiles?.moto ?? "Su moto"}</span>
                          </span>
                          <span className="w-full truncate text-sm text-muted-foreground">{nombreVisible(a.perfiles)}</span>
                          <span className="text-xs font-semibold text-primary">
                            {miVoto === a.usuario_id ? "Tu voto" : ""}
                            {miVoto ? `${miVoto === a.usuario_id ? " · " : ""}${textoVotos(votosDe.get(a.usuario_id) ?? 0)}` : ""}
                          </span>
                      </BotonSuelto>
                    </li>
                  ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{votan === fueron ? "Votan quienes fueron a la salida." : "Votan quienes han llegado al punto de encuentro."}</p>
          )}
        </section>
      ) : null}



      {conRecuerdos ? (
        <section>
          <TituloSeccion>Fotos de la salida ({galeria.length})</TituloSeccion>
          <p className="-mt-2 mb-3 text-sm font-semibold text-primary" hidden={!!salida.recuperada_en}>+{aj.puntos.foto} puntos por foto (hasta {aj.puntos.fotos_por_salida}) si fuiste.</p>
          {galeria.length ? (
            <Visor>
            <ul className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {galeria.map((foto) => (
                <li key={foto.id} className="relative aspect-square overflow-hidden rounded-lg border bg-muted">
                  <a data-foto href={urlDeFoto(foto.ruta)!} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={urlDeFoto(foto.ruta, "pequena")!} alt="Foto de la salida" loading="lazy" decoding="async" className="size-full object-cover" />
                  </a>
                  {foto.autor_id === usuario.id ? null : (
                    <DenunciarRapido slug={slug} tipo="foto" referencia={foto.id} denunciado={foto.autor_id} etiqueta="Reportar esta foto" className="absolute top-1 left-1" />
                  )}
                  {foto.autor_id === usuario.id || puede("salidas.organizar") ? (
                    <BotonSuelto
                      accion={borrarFotoDeSalida.bind(null, slug, salida.id, foto.id)}
                      confirmar="¿Borrar esta foto? No se puede recuperar."
                      aria-label="Borrar foto"
                      className="absolute top-1 right-1 flex flex-col items-end"
                      claseDelBoton="flex size-8 items-center justify-center rounded-full bg-background/85 text-foreground"
                    >
                      <Trash2 className="size-4" />
                    </BotonSuelto>
                  ) : null}
                </li>
              ))}
            </ul>
            </Visor>
          ) : (
            <p className="mb-3 text-sm text-muted-foreground">Todavía no hay fotos. ¡Sube las tuyas!</p>
          )}
          {/* Suben fotos quienes fueron (o quien organiza), en las dos semanas siguientes. */}
          {(fui || puede("salidas.organizar")) && new Date(salida.fecha).getTime() > Date.now() - 14 * 86_400_000 ? (
            <Card>
              <Formulario accion={subirFotosDeSalida.bind(null, slug, salida.id)} boton="Subir fotos">
                <SelectorDeFotos nombre="fotos" maximo={6} etiqueta="Añadir fotos" />
              </Formulario>
            </Card>
          ) : (
            <p className="text-sm text-muted-foreground">Las fotos las suben quienes fueron, en las dos semanas siguientes a la salida.</p>
          )}
        </section>
      ) : null}

      {conChat ? (
        <section id="dudas" className="scroll-mt-24">
          <TituloSeccion>Dudas sobre la salida</TituloSeccion>
          <p className="mb-3 text-sm text-muted-foreground">Pregunta aquí lo que quieras saber de esta salida. Lo ven los {palabras(club.tipo).socios} del {palabras(club.tipo).club}, vayan o no.</p>
          <Chat
            slug={slug}
            tipo={club.tipo}
            canal="salida"
            salidaId={salida.id}
            invitacion="Escribe tu duda"
            bajarAlAbrir={false}
            iniciales={iniciales}
            yo={usuario.id}
            modero={puede("socios.gestionar") || puede("salidas.organizar")}
            clubId={club.id}
            miNombre={miNombre}
            ocultos={ocultos}
          />
        </section>
      ) : null}



      {puede("privado.ver") && salida.creado_por !== usuario.id ? (
        <Denunciar slug={slug} tipo="salida" referencia={salida.id} denunciado={salida.creado_por} que="esta salida" className="self-start" />
      ) : null}

      {/* Barra fija sobre el menú de abajo (en el ordenador, al pie de la pantalla): «Cómo llegar» y «Me apunto» o «Ya
          vas», siempre a mano aunque se baje a las dudas o a las fotos. Al llegar al final se queda en su sitio. */}
      {barraFija ? (
        <div
          className="sticky bottom-[calc(max(env(safe-area-inset-bottom),0.6rem)+4.75rem)] z-10 -mx-5 border-y border-tono/10 bg-background/95 px-5 py-3 backdrop-blur-xl lg:bottom-4 lg:mx-0 lg:rounded-xl lg:border-x"
          data-barra-salida
        >
          <div className={`grid items-start gap-2.5 ${llegar && accionFija ? "grid-cols-[1fr_1.4fr]" : "grid-cols-1"}`}>
            {llegar ? (
              <a
                href={llegarCon ?? undefined}
                target="_blank"
                rel="noreferrer"
                className="flex h-12 items-center justify-center gap-2 rounded-xl border border-tono/15 bg-card font-bold hover:bg-muted"
              >
                <Navigation className="size-5 shrink-0" />
                Cómo llegar
              </a>
            ) : null}
            {accionFija === "voy" ? (
              <a href="#asistencia" className="flex h-12 items-center justify-center gap-2 rounded-xl border border-exito/50 bg-exito/10 font-bold text-exito">
                <CircleCheck className="size-5 shrink-0" />
                Ya vas
              </a>
            ) : accionFija === "apuntarme" ? (
              <Formulario accion={apuntarse.bind(null, slug, salida.id)} boton="Me apunto" className="gap-2" />
            ) : null}
          </div>
        </div>
      ) : null}
      </div>
    </div>
      {/* Lo primero, por dónde va: el mapa a todo lo ancho (en directo, el de la ubicación de cada uno). Sin mapa, el cartel. */}
      <div className={`order-3 flex flex-col gap-8 empty:hidden xl:col-start-2 xl:row-start-1 ${enDirecto ? "" : "xl:sticky xl:top-6"}`}>
      {enDirecto ? (
        <section aria-label="En directo: la ruta y dónde va cada uno">
          <EnDirecto slug={slug} salidaId={salida.id} titulo={salida.titulo} yo={usuario.id} puedoCompartir={voy && !miVuelta && (await conPlanP)} sinPlan={voy && !miVuelta && !(await conPlanP)} punto={punto} ruta={ruta} vigilar={vigilar} avisos={enElMapa} />
        </section>
      ) : punto || ruta ? (
        <Mapa punto={punto} ruta={ruta} avisos={radares ? [...enElMapa, ...radaresParaElMapa(radares.radares)] : enElMapa} className="-mx-5 h-64 w-auto rounded-none border-x-0 lg:mx-0 lg:h-[26rem] lg:rounded-xl lg:border-x xl:h-[min(calc(100dvh-3rem),44rem)]" />
      ) : cartelArriba}
      </div>
    </div>
  );
}
