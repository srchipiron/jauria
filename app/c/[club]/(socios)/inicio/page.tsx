import { CelebrarLogros } from "@/components/celebracion";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ChevronRight, Plus, CupSoda, Package, Inbox, ScrollText, DoorClosed, DoorOpen, CircleCheck, CircleHelp, IdCard, Store, TriangleAlert, Trophy, UserPlus, Vote, Wallet } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { MovimientoEnLaLiga } from "@/components/manada-viva";
import { PrimerosPasos, type PasoInicial } from "@/components/primeros-pasos";
import { Campo, Textarea } from "@/components/ui/input";
import { apuntarse, pedirSerSocio } from "@/lib/acciones";
import { diasHasta, DIAS_DE_AVISO, estaCerca, hoyPeninsular, kmHasta, nombreDeFecha, type TipoDeFecha } from "@/lib/taller";
import { alSalir, horaPeninsular, previsionDeSalida } from "@/lib/tiempo";
import { IconoTiempo } from "@/components/tiempo";
import { CuadroChat } from "@/components/cuadro-chat";
import { TarjetaEncuesta } from "@/components/encuesta";
import { PuestaEnMarcha } from "@/components/puesta-en-marcha";
import { SedeAhora, type SedeDeInicio } from "@/components/sede-ahora";
import { encuestasDelClub } from "@/lib/encuestas";
import { SubidaDeRango } from "@/components/subida-de-rango";
import { ajustesManada } from "@/lib/ajustes-manada";
import { MetaDelClub, TuRival } from "@/components/manada-piezas";
import { nombreConEstrellas, puestoEn, puntosDeSalida, rangoDe, rival, salidaDaPuntos, type Progreso, type Reto, retosParaCelebrar } from "@/lib/manada";
import { TarjetaNoticia, TituloSeccion, Vacio } from "@/components/tarjetas";
import { cuantoFalta, hora, trozosFecha } from "@/lib/formato";
import { exigirSocio, misBloqueados, misClubes } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { misRutasGuardadas } from "@/lib/rutas-guardadas";
import { COLUMNAS_SALIDA, esClub, nombreVisible, palabras, type Noticia, type Salida } from "@/lib/tipos";
import { AvisameEnElMovil } from "@/components/avisos";
import { Avatar } from "@/components/avatar";
import { COLUMNAS_NOTICIA } from "@/lib/tipos";

type FechaDeInicio = { id: string; moto_id: string | null; tipo: TipoDeFecha; titulo: string | null; vence: string; vence_km: number | null; motos: { nombre: string | null } | null };

export const metadata: Metadata = { title: "Inicio" };

// Inicio del socio: la próxima salida y las últimas noticias. La base de datos ya filtra lo que puede ver.
export default async function Inicio({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const [{ club, miClub, usuario, saludo, foto, fotoDeMoto, tipoDeMoto, nombreDeMoto, puede }, aj] = await Promise.all([exigirSocio(slug), ajustesManada()]);
  // «Pon en marcha»: para quien lleva el club o grupo, no para la administración de Jauría cuando entra a arreglarlo.
  const loLlevo = puede("club.administrar") && miClub.cargo !== "Administración de Jauría";

  const supabase = await crearCliente();
  // La sede (si el club la usa): arriba, en verde si está abierta, y en «Lo demás».
  const conSede = esClub(club.tipo) && club.sede_activa && puede("privado.ver");
  const sedeAhora: Promise<SedeDeInicio | null> = conSede
    ? Promise.all([
        supabase.rpc("sede_estado", { p_club: club.id }),
        supabase.from("sede_presencias").select("usuario_id").eq("club_id", club.id).is("salio_en", null),
      ]).then(([{ data: e }, { data: p }]) => {
        const estado = e as { abierta: boolean; hasta: string | null; tengo_llave: boolean } | null;
        if (!estado) return null;
        const dentro = estado.abierta ? ((p ?? []) as { usuario_id: string }[]) : [];
        return {
          abierta: estado.abierta,
          hasta: estado.hasta,
          tengoLlave: estado.tengo_llave,
          dentro: dentro.length,
          estoyDentro: dentro.some((d) => d.usuario_id === usuario.id),
          aforo: club.sede_aforo,
        };
      })
    : Promise.resolve(null);
  const ANIO = () => Number(new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", year: "numeric" }).format(new Date()));
  const veoLoPrivado = puede("privado.ver");
  const hoy = hoyPeninsular();
  const enUnMes = new Date(Date.parse(`${hoy}T00:00:00Z`) + DIAS_DE_AVISO * 86400000).toISOString().slice(0, 10);
  const deClub = esClub(club.tipo);
  const pal = palabras(club.tipo);
  // Las salidas de sus otros clubes y grupos, a la vez que lo demás (solo pregunta si está en más de uno).
  const deOtrosClubes = salidasDeMisOtrosClubes(supabase, club.id);
  // Las rutas que guardé «para hacerla otro día» y que su club vuelve a hacer (de este club o de cualquier otro).
  const guardadasQueVuelven = misRutasGuardadas(supabase).then((l) => l.filter((r) => r.vuelve));
  const hace14 = new Date(Date.now() - 14 * 86_400_000).toISOString();
  // Todo lo que no depende de nada, a la vez (cada consulta es un viaje a la base de datos): la próxima salida, las
  // noticias, mis salidas y mis lecturas, las encuestas abiertas, las cuotas y mi rango en la manada.
  const [{ data: proximas }, { data: noticias }, { data: misSalidas }, { data: marcas }, abiertas, { data: cuotas }, { data: misPagos }, { data: manada }, { data: liga }, { data: retos }, { data: metaClub }, { data: kmClub }, { data: miAlta }, { data: fechasDelTaller }, { data: yaPedido }, { data: kmDelTaller }, , { count: peligrosVivos }, { data: miMensaje }, { data: misUltimas }, { count: fechasApuntadas }, { count: papelesSubidos }] =
    await Promise.all([
      supabase.from("salidas").select(`${COLUMNAS_SALIDA}, con_organizador, fecha_puesta_en`).eq("club_id", club.id).eq("estado", "programada")
        .gte("fecha", new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString()).order("fecha").limit(5),
      supabase.from("noticias").select(COLUMNAS_NOTICIA).eq("club_id", club.id).order("fijada", { ascending: false }).order("publicada_en", { ascending: false }).limit(5),
      // Sin las salidas en las que, al pasar lista, se marcó que no fue.
      supabase.from("asistencias").select("salida_id").eq("club_id", club.id).eq("usuario_id", usuario.id).not("fue", "is", false),
      supabase.from("noticias_leidas").select("noticia_id").eq("club_id", club.id).eq("usuario_id", usuario.id),
      veoLoPrivado ? encuestasDelClub(club.id, { soloAbiertas: true, tope: 5 }) : Promise.resolve([]),
      // Un grupo de amigos no lleva cuotas.
      deClub && !club.sin_cuotas ? supabase.from("cuotas").select("id, vence").eq("club_id", club.id) : Promise.resolve({ data: [] }),
      deClub ? supabase.from("cuota_pagos").select("cuota_id").eq("club_id", club.id).eq("usuario_id", usuario.id) : Promise.resolve({ data: [] }),
      veoLoPrivado ? supabase.rpc("manada_con_rango", { p_club: club.id }) : Promise.resolve({ data: null }),
      veoLoPrivado ? supabase.rpc("manada", { p_club: club.id, p_anio: ANIO() }) : Promise.resolve({ data: null }),
      veoLoPrivado ? supabase.rpc("mis_retos", { p_club: club.id }) : Promise.resolve({ data: null }),
      // La meta de km del club para la temporada y lo que lleva.
      supabase.from("clubes").select("meta_km").eq("id", club.id).maybeSingle(),
      veoLoPrivado ? supabase.rpc("km_del_club", { p_club: club.id, p_anio: ANIO() }) : Promise.resolve({ data: null }),
      // Desde cuándo soy del club: las cuotas de antes no me tocan.
      supabase.from("miembros").select("alta_en, vuelta_en, rol").eq("club_id", club.id).eq("usuario_id", usuario.id).maybeSingle(),
      // Mi taller: lo que vence de aquí a un mes (o ya ha vencido), con el nombre de la moto.
      // (O que vence por km: esas se miran con los km de cada moto, más abajo.)
      supabase.from("taller_fechas").select("id, moto_id, tipo, titulo, vence, vence_km, motos(nombre)").eq("usuario_id", usuario.id)
        .or(`vence.lte.${enUnMes},vence_km.not.is.null`).order("vence").limit(40),
      // El simpatizante de un club: si ya ha pedido ser socio.
      !veoLoPrivado && deClub ? supabase.rpc("he_pedido_ser_socio", { p_club: club.id }) : Promise.resolve({ data: null }),
      // Los km más altos apuntados en Mi taller (para lo que vence por km).
      supabase.from("taller_apuntes").select("moto_id, km").eq("usuario_id", usuario.id).not("km", "is", null).order("km", { ascending: false }).limit(1000),
      // Abrir el inicio da por visto el aviso «Ya eres de pleno derecho» (al pasar de simpatizante o aspirante a socio).
      supabase.rpc("marcar_visto", { p_canal: "socio", p_ref: club.id }),
      // Los avisos de peligro vivos (para «Peligros» en los accesos) y si ya he escrito en el chat (primeros pasos):
      // antes iban después, cada uno en su propio viaje a la base de datos; ahora a la vez que lo demás.
      veoLoPrivado
        ? supabase.from("peligros").select("id", { count: "exact", head: true }).eq("club_id", club.id).gt("caduca_en", new Date().toISOString())
        : Promise.resolve({ count: 0 }),
      veoLoPrivado ? supabase.from("chat_mensajes").select("id").eq("club_id", club.id).eq("autor_id", usuario.id).limit(1) : Promise.resolve({ data: null }),
      // Mis salidas de las dos últimas semanas (lo que me queda por hacer en la última: fotos y moto del día).
      veoLoPrivado
        ? supabase
            .from("asistencias")
            .select("salida_id, fue, salidas!inner(id, titulo, fecha, estado, recuperada_en)")
            .eq("usuario_id", usuario.id)
            .eq("club_id", club.id)
            .gte("salidas.fecha", hace14)
            .lt("salidas.fecha", new Date().toISOString())
            .eq("salidas.estado", "programada")
            .order("salidas(fecha)", { ascending: false })
            .limit(5)
        : Promise.resolve({ data: [] }),
      // ¿Tiene algo apuntado en Mi taller? Si no, el cuadro invita a empezar en vez de decir «Al día».
      supabase.from("taller_fechas").select("id", { count: "exact", head: true }).eq("usuario_id", usuario.id),
      // Los papeles de la moto (póliza, permiso…) también cuentan: quien ha subido su seguro no tiene el taller «vacío».
      supabase.from("taller_papeles").select("id", { count: "exact", head: true }).eq("usuario_id", usuario.id),
    ]);
  const [otrasSalidas, rutasQueVuelven] = await Promise.all([deOtrosClubes, guardadasQueVuelven]);
  // Mi taller: lo que vence en un mes o le faltan menos de 1.000 km (como mucho 4).
  const kmPorMoto = new Map<string, number>();
  for (const a of (kmDelTaller ?? []) as { moto_id: string; km: number }[]) if (!kmPorMoto.has(a.moto_id)) kmPorMoto.set(a.moto_id, a.km);
  const porVencer = ((fechasDelTaller ?? []) as unknown as FechaDeInicio[])
    .filter((x) => estaCerca(x, kmPorMoto.get(x.moto_id ?? "") ?? null, hoy))
    .slice(0, 4);
  // La próxima salida del club: la oficial que antes venga (una ruta libre no le quita el sitio a la del club).
  const proximasSalidas = (proximas ?? []) as (Salida & { con_organizador: boolean; fecha_puesta_en: string })[];
  const proxima = proximasSalidas.find((s) => s.oficial) ?? proximasSalidas[0] ?? null;
  const mia = proxima && (misSalidas ?? []).some((a) => a.salida_id === proxima.id);
  // Las que vuelven, sin repetir lo que ya sale arriba (la próxima salida o la de otro club), como mucho 3.
  const yaSale = new Set([proxima?.id, ...otrasSalidas.map((o) => o.id)]);
  const vuelven = rutasQueVuelven.filter((r) => r.vuelve && !yaSale.has(r.vuelve.id)).slice(0, 3);
  // Ya empezada («En marcha»): no se puede apuntar nadie, así que ni «+N puntos» ni «Ver y apuntarme».
  const proximaEmpezada = !!proxima && new Date(proxima.fecha) <= new Date();
  // Sin ninguna salida todavía, quien lo lleva ya tiene arriba «¿Cuándo salís?»: sobra ofrecerle crearla otra vez aquí
  // (auditoría del 24/12/2026).
  const sinEstrenar =
    !proxima && loLlevo && ((await supabase.from("salidas").select("id", { count: "exact", head: true }).eq("club_id", club.id)).count ?? 0) === 0;
  // Segunda tanda, a la vez: quién va a la próxima (sus caras), el tiempo, el chat y lo que me queda por hacer en mi
  // última salida (fotos y moto del día).
  type Ultima = { salida_id: string; fue: boolean | null; salidas: { id: string; titulo: string; fecha: string; recuperada_en: string | null } };
  const ultima = ((misUltimas ?? []) as unknown as Ultima[]).filter((u) => u.fue !== false).sort((a, b) => b.salidas.fecha.localeCompare(a.salidas.fecha))[0] ?? null;
  const [{ data: vanALaProxima, count: vanALaProximaTotal }, prevision, { data: ultimosDelChat }, ocultos, { count: misFotos }, { count: miVoto }, { count: vanSinCuenta }] = await Promise.all([
    proxima
      ? supabase.from("asistencias").select("usuario_id, perfiles(nombre, mote, foto_ruta)", { count: "exact" }).eq("salida_id", proxima.id).not("fue", "is", false).order("apuntado_en").limit(6)
      : Promise.resolve({ data: [], count: null }),
    // El tiempo del día de la próxima salida en su punto de encuentro (Open-Meteo; si no contesta, no sale).
    proxima ? previsionDeSalida(proxima.encuentro_lat, proxima.encuentro_lon, proxima.fecha) : Promise.resolve(null),
    // Lo último del chat general, para su cuadro (sin la gente que he bloqueado, que se quita más abajo).
    veoLoPrivado
      ? supabase.from("chat_mensajes").select("texto, autor_id, audio_ruta, perfiles(nombre, mote)").eq("club_id", club.id).eq("canal", "general").order("creado_en", { ascending: false }).limit(5)
      : Promise.resolve({ data: [] }),
    veoLoPrivado ? misBloqueados() : Promise.resolve([] as string[]),
    // En mi última salida: cuántas fotos he subido y si he votado la moto del día.
    ultima
      ? supabase.from("salida_fotos").select("id", { count: "exact", head: true }).eq("salida_id", ultima.salida_id).eq("autor_id", usuario.id)
      : Promise.resolve({ count: 0 }),
    ultima
      ? supabase.from("votos_moto_del_dia").select("salida_id", { count: "exact", head: true }).eq("salida_id", ultima.salida_id).eq("votante_id", usuario.id)
      : Promise.resolve({ count: 0 }),
    // Quien ha dicho «Voy» a la próxima desde el enlace, sin cuenta.
    proxima ? supabase.from("van_sin_cuenta").select("id", { count: "exact", head: true }).eq("salida_id", proxima.id) : Promise.resolve({ count: 0 }),
  ]);
  type UltimoDelChat = { texto: string | null; autor_id: string; audio_ruta: string | null; perfiles: { nombre: string; mote: string | null } | null };
  const ultimoDelChat = ((ultimosDelChat ?? []) as unknown as UltimoDelChat[]).find((m) => !ocultos.includes(m.autor_id)) ?? null;
  const lineaDelChat = ultimoDelChat
    ? `${ultimoDelChat.autor_id === usuario.id ? "Tú" : nombreVisible(ultimoDelChat.perfiles)}: ${ultimoDelChat.audio_ruta && !ultimoDelChat.texto ? "mensaje de voz" : `«${(ultimoDelChat.texto ?? "").trim()}»`}`
    : null;
  const tiempoAlSalir = proxima && prevision ? alSalir(prevision, horaPeninsular(proxima.fecha)) : null;
  type Cara = { usuario_id: string; perfiles: { nombre: string; mote: string | null; foto_ruta: string | null } | null };
  const caras = ((vanALaProxima ?? []) as unknown as Cara[]).filter((c) => c.usuario_id !== usuario.id);
  // Quién va (sin quien, al pasar lista, no fue), sin contarme a mí.
  const vanOtros = (vanALaProximaTotal ?? proxima?.apuntados ?? 0) - (mia ? 1 : 0);
  const pendientesDeUltima = ultima
    ? [
        (misFotos ?? 0) < aj.puntos.fotos_por_salida ? `sube tus fotos${ultima.salidas.recuperada_en ? "" : ` (+${aj.puntos.foto} cada una)`}` : null,
        !miVoto ? "vota la moto del día" : null,
      ].filter(Boolean)
    : [];
  // Cuáles de las noticias he marcado ya como leídas, para señalar las que no.
  const leidas = new Set((marcas ?? []).map((m) => m.noticia_id as string));
  const yoEnLaManada = ((manada ?? []) as Progreso[]).find((p) => p.usuario_id === usuario.id);
  const misPuntos = yoEnLaManada?.puntos ?? 0;
  const miRango = veoLoPrivado ? rangoDe(misPuntos, aj, yoEnLaManada?.rango_max) : null;
  // La liga de este año: a quién tienes delante. Y cómo vas en los retos del mes.
  const miRival = veoLoPrivado ? rival((liga ?? []) as Progreso[], usuario.id) : null;
  // Cómo te has movido en la liga desde la última vez (te han adelantado o has adelantado).
  const ligaConPuntos = ((liga ?? []) as Progreso[]).filter((p) => p.puntos > 0 || p.usuario_id === usuario.id);
  const miSitio = ligaConPuntos.findIndex((p) => p.usuario_id === usuario.id);
  const miPuesto = miSitio < 0 ? 0 : puestoEn(ligaConPuntos, miSitio);
  const delanteEnLiga = ligaConPuntos.slice(0, Math.max(0, miPuesto - 1)).map((p) => ({ id: p.usuario_id, nombre: p.mote?.trim() || p.nombre, puntos: p.puntos }));
  const misRetos = (retos ?? []) as Reto[];
  const meta = (metaClub?.meta_km as number | null) ?? null;
  const kmHechos = Number(((kmClub ?? []) as { km: number }[])[0]?.km ?? 0);
  const retosHechos = misRetos.filter((r) => r.n >= r.meta).length;
  const retoCercano = misRetos.filter((r) => r.n < r.meta).sort((a, b) => b.n / b.meta - a.n / a.meta)[0] ?? null;
  const sinVotar = abiertas.filter((e) => !e.resultados.some((r) => r.mio));
  // Cuotas pendientes: las que me tocan (desde que entré, o desde que volví; a los simpatizantes, ninguna) y no he pagado.
  const pagadas = new Set((misPagos ?? []).map((p) => p.cuota_id as string));
  const altaDia = ((miAlta?.vuelta_en ?? miAlta?.alta_en ?? "") as string).slice(0, 10);
  const cuotasPendientes =
    miAlta?.rol === "simpatizante"
      ? 0
      : (cuotas ?? []).filter((c) => !pagadas.has(c.id as string) && (!c.vence || (c.vence as string) >= altaDia)).length;


  const sede = await sedeAhora;
  const abiertaLaSede = !!sede?.abierta;
  type Acceso = { href: string; texto: string; Icono: typeof CalendarDays; aviso: string | null; tono?: "bien" | "apagado" };
  const accesos: Acceso[] = [
    // La sede, primero: es lo que se mira al pensar en pasarse.
    ...(conSede ? [{ href: "sede", texto: "Sede", Icono: abiertaLaSede ? DoorOpen : DoorClosed, aviso: abiertaLaSede ? "Abierta" : "Cerrada", tono: abiertaLaSede ? ("bien" as const) : ("apagado" as const) }] : []),
    ...(deClub && club.nevera_activa && veoLoPrivado ? [{ href: "nevera", texto: "Nevera", Icono: CupSoda, aviso: null }] : []),
    ...(deClub && club.material_activo && veoLoPrivado ? [{ href: "material", texto: "Material", Icono: Package, aviso: null }] : []),
    ...(deClub && club.normas_activas && veoLoPrivado ? [{ href: "normas", texto: "Normas", Icono: ScrollText, aviso: null }] : []),
    ...(deClub && club.buzon_activo ? [{ href: "buzon", texto: "Buzón", Icono: Inbox, aviso: null }] : []),
    ...(veoLoPrivado ? [{ href: "encuestas", texto: "Encuestas", Icono: Vote, aviso: sinVotar.length ? `${sinVotar.length} por votar` : null }] : []),
    { href: "carne", texto: "Mi carné", Icono: IdCard, aviso: null },
    // Cuotas y descuentos de comercios son cosa de clubes, no de un grupo de amigos.
    ...(deClub && (cuotas ?? []).length ? [{ href: "cuotas", texto: "Cuotas", Icono: Wallet, aviso: cuotasPendientes > 0 ? `${cuotasPendientes} pendiente${cuotasPendientes === 1 ? "" : "s"}` : null }] : []),
    ...(deClub ? [{ href: "comercios", texto: "Descuentos", Icono: Store, aviso: null }] : []),
    { href: "calendario", texto: "Calendario", Icono: CalendarDays, aviso: null },
    // Peligros en la carretera: con el número de avisos vivos, que es lo que hace mirarlos antes de salir.
    ...(veoLoPrivado ? [{ href: "peligros", texto: "Peligros", Icono: TriangleAlert, aviso: peligrosVivos ? `${peligrosVivos} ahora` : null }] : []),
    // el ranking es de la gente del club: al simpatizante no se le ofrece (luego le diría que no es para él). Si tiene
    // su cuadro arriba (con su rango), aquí sobra.
    ...(veoLoPrivado && !miRango ? [{ href: "ranking", texto: "Ranking", Icono: Trophy, aviso: null }] : []),
    { href: "ayuda", texto: "Ayuda", Icono: CircleHelp, aviso: null },
  ];

  // La próxima salida, en una tarjeta compacta: «Vie 11 dic · 09:00 h · faltan 6 días».
  const trozos = proxima ? trozosFecha(proxima.fecha) : null;
  const cuandoEs =
    proxima && trozos
      ? `${trozos.semana.charAt(0).toUpperCase()}${trozos.semana.slice(1)} ${trozos.dia} ${trozos.mes} · ${hora(proxima.fecha)}\u00a0h · ${cuantoFalta(proxima.fecha).toLowerCase().replaceAll(" ", "\u00a0")}`
      : "";
  // «Me apunto» a un toque, aquí mismo, solo en el caso sencillo: oficial, con sitio, sin inscripción ni motos concretas.
  // Lo demás (ruta libre, completa, inscripción…) se explica en la salida, así que el botón lleva allí.
  const apuntoAqui =
    !!proxima &&
    !mia &&
    !proximaEmpezada &&
    puede("salidas.apuntarse") &&
    proxima.oficial &&
    !proxima.inscripcion &&
    proxima.tipos_moto.length === 0 &&
    (proxima.plazas === null || proxima.apuntados < proxima.plazas);

  // Los cuatro cuadros de debajo: cada uno lleva a su sitio.
  const CUADRO = "canto flex min-h-32 min-w-0 flex-col gap-1 rounded-xl p-4 transition-colors hover:border-primary/60";
  const NUMERO = "text-3xl leading-tight font-extrabold tabular-nums";
  const mes = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", month: "long" }).format(new Date());
  const tallerPrimero = porVencer[0] ?? null;
  const tallerCuando = (() => {
    if (!tallerPrimero) return null;
    const d = diasHasta(tallerPrimero.vence, hoy);
    const falta = kmHasta(tallerPrimero.vence_km, kmPorMoto.get(tallerPrimero.moto_id ?? "") ?? null);
    // Si llega antes por km que por fecha, se dicen los km.
    if (d > DIAS_DE_AVISO && falta !== null) return falta < 0 ? { texto: "Pasada", mal: true } : { texto: `${falta.toLocaleString("es-ES")} km`, mal: false };
    if (d < 0) return { texto: "Vencida", mal: true };
    if (d === 0) return { texto: "Hoy", mal: true };
    if (d === 1) return { texto: "Mañana", mal: true };
    return { texto: `${d} días`, mal: false };
  })();

  // Sus primeras dos semanas: una lista corta de primeros pasos con su barra (se tachan solos al hacerlos).
  const nuevo = !!miAlta?.alta_en && Date.now() - Date.parse(miAlta.alta_en as string) < 14 * 86_400_000;
  const tengoMoto = !!(nombreDeMoto || tipoDeMoto || fotoDeMoto);
  // Mi taller sin estrenar: su cuadro pregunta por la ITV y lleva a las tres preguntas.
  const tallerVacio = (fechasApuntadas ?? 0) + (papelesSubidos ?? 0) === 0;
  const pasosIniciales: PasoInicial[] | null = nuevo
    ? [
        { clave: "foto", texto: "Pon tu foto, para que te reconozcan", href: `/c/${slug}/perfil#mis-datos`, hecho: !!foto },
        { clave: "moto", texto: "Apunta tu moto", href: `/c/${slug}/perfil/motos`, hecho: tengoMoto },
        // Solo con la moto puesta: sin ella no hay a qué ponerle la ITV.
        ...(tengoMoto ? [{ clave: "taller", texto: "Pon cuándo te caduca la ITV, el seguro o el carné", href: `/c/${slug}/taller/empezar`, hecho: (fechasApuntadas ?? 0) > 0 }] : []),
        ...(veoLoPrivado
          ? [
              { clave: "salida", texto: "Apúntate a tu primera salida", href: `/c/${slug}/salidas`, hecho: (misSalidas ?? []).length > 0 },
              { clave: "chat", texto: `Saluda en el chat del ${pal.club}`, href: `/c/${slug}/chat`, hecho: (miMensaje ?? []).length > 0 },
            ]
          : []),
        { clave: "ayuda", texto: "Echa un vistazo a la ayuda", href: `/c/${slug}/ayuda`, hecho: false },
      ]
    : null;

  return (
    <>
      <h1 className="titular text-4xl">Hola, {saludo}</h1>

      {/* Para quien lo administra: los pasos para que el club o grupo arranque. Desaparece al completarlos. Lo primero:
          un grupo sin gente ni salidas no le sirve de nada a quien lo ha creado, por mucha foto que ponga. */}
      {loLlevo ? <PuestaEnMarcha slug={slug} club={club} /> : null}

      {/* Sus primeras dos semanas: invitación a leer la ayuda antes de usar la app. */}
      {pasosIniciales ? <PrimerosPasos slug={slug} pasos={pasosIniciales} /> : null}

      {veoLoPrivado && miPuesto > 0 ? (
        <MovimientoEnLaLiga
          clave={`${club.id}:${ANIO()}`}
          puesto={miPuesto}
          delante={delanteEnLiga}
          misPuntos={ligaConPuntos[miSitio]?.puntos ?? 0}
          enlace={`/c/${slug}/ranking`}
        />
      ) : null}

      {/* La sede, lo primero que se mira al pensar en pasarse: abierta en verde y «Estoy en la sede» de un toque. */}
      {sede ? <SedeAhora slug={slug} sede={sede} /> : null}

      {/* El simpatizante de un club: pasar a socio con un toque (le llega a la junta). */}
      {deClub && miAlta?.rol === "simpatizante" ? (
        <section id="ser-socio" className="scroll-mt-24 border-l-4 border-primary py-2 pl-4">
          <h2 className="flex items-center gap-2 text-xl font-bold"><UserPlus className="size-6 text-primary" />¿Quieres ser socio?</h2>
          {yaPedido ? (
            <p className="mt-2 text-foreground/85">Ya se lo has pedido a la junta. Te dirán algo pronto.</p>
          ) : (
            <>
              <p className="mt-2 text-foreground/85">Como socio te apuntas a las salidas, entras en el chat y en el ranking. Pídeselo a la junta con un toque.</p>
              <Formulario accion={pedirSerSocio.bind(null, slug)} boton="Quiero ser socio" className="mt-3">
                <Campo etiqueta="Cuéntales algo (si quieres)" htmlFor="mensaje-socio">
                  <Textarea id="mensaje-socio" name="mensaje" maxLength={1000} rows={2} />
                </Campo>
              </Formulario>
            </>
          )}
        </section>
      ) : null}

      {/* En el móvil, una sola columna en este orden: salida, rango, voto, accesos, foto y noticias (los `order-*`).
          En un ordenador ancho (xl), dos columnas: la salida y las noticias a la izquierda; lo tuyo, a la derecha. */}
      <div data-pantalla-ancha className="flex flex-col gap-8 xl:grid xl:grid-cols-[minmax(0,1fr)_21rem] xl:items-start xl:gap-8">
      <div className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-8">
      {/* La próxima salida, compacta: cuándo, el tiempo, quién va y «Me apunto» a un toque. */}
      {sinEstrenar ? null : (
      <section aria-label="Próxima salida" className="order-1 xl:order-none">
        {proxima ? (
          <div className="canto aparece flex flex-col gap-3 rounded-xl p-4 lg:p-5">
            <p className="flex items-start justify-between gap-3">
              <span className="text-muted-foreground">{cuandoEs}</span>
              {prevision && tiempoAlSalir ? (
                <span className="flex shrink-0 items-center gap-1 font-bold tabular-nums" title={`Máxima prevista: ${prevision.maxima}°`}>
                  <IconoTiempo codigo={tiempoAlSalir.codigo} className="size-5" />
                  {prevision.maxima}°
                </span>
              ) : null}
            </p>
            <div>
              <h2 className="text-2xl leading-tight font-bold">
                <Link href={`/c/${slug}/salidas/${proxima.id}`} className="hover:text-primary">
                  {proxima.titulo}
                </Link>
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {proxima.punto_encuentro}
                {proxima.ruta_km ? ` · ${Number(proxima.ruta_km).toLocaleString("es-ES")}\u00a0km` : ""}
              </p>
            </div>
            {caras.length ? (
              // Las caras de quién va: ver a los amigos anima más que un número.
              <p className="flex items-center gap-2.5">
                <span className="flex shrink-0 -space-x-2">
                  {caras.slice(0, 4).map((c) => (
                    <Avatar key={c.usuario_id} nombre={nombreVisible(c.perfiles)} foto={c.perfiles?.foto_ruta} className="size-8 border-2 border-card text-xs" />
                  ))}
                </span>
                <span className="min-w-0 text-sm text-muted-foreground">
                  {vanOtros <= 1 ? "Va" : "Van"} {caras.slice(0, 2).map((c) => nombreVisible(c.perfiles)).join(vanOtros > 2 ? ", " : " y ")}
                  {vanOtros > 2 ? ` y ${vanOtros - 2} más` : ""}
                  {proxima.plazas !== null
                    ? ` · ${proxima.apuntados >= proxima.plazas ? "completa" : proxima.plazas - proxima.apuntados === 1 ? "queda 1 plaza" : `quedan ${proxima.plazas - proxima.apuntados} plazas`}`
                    : ""}
                </span>
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">{!mia ? (vanSinCuenta ? "De la app, todavía nadie." : "Todavía no se ha apuntado nadie.") : vanSinCuenta ? "De la app, de momento solo tú." : "De momento solo vas tú: ¡avisa al grupo!"}</p>
            )}
            {vanSinCuenta ? <p className="-mt-1 text-sm text-muted-foreground">Y {vanSinCuenta === 1 ? "va 1 más" : `van ${vanSinCuenta} más`} sin cuenta</p> : null}
            {/* Lo que da o lo que es, en una línea: sin pastillas de colores. */}
            {!mia && !proximaEmpezada && salidaDaPuntos(proxima, club.tipo) && puede("salidas.apuntarse") ? (
              <p className="-mt-1 text-sm font-semibold text-primary">Si vas: +{puntosDeSalida(proxima.ruta_km, aj, proxima.con_organizador === false)} puntos</p>
            ) : !proxima.oficial ? (
              <p className="-mt-1 text-sm text-muted-foreground">Ruta libre · no oficial{proxima.abierta ? "" : ` · solo ${pal.socios}`}</p>
            ) : !proxima.abierta ? (
              <p className="-mt-1 text-sm text-muted-foreground">Solo {pal.socios}</p>
            ) : null}
            {mia ? (
              <Link
                href={`/c/${slug}/salidas/${proxima.id}`}
                className="flex h-12 items-center justify-center gap-2 rounded-xl border border-exito/50 bg-exito/10 font-bold text-exito"
              >
                <CircleCheck className="size-5" />
                Ya vas · ver quién va
              </Link>
            ) : apuntoAqui ? (
              <Formulario accion={apuntarse.bind(null, slug, proxima.id)} boton="Me apunto" tamano="lg" className="gap-2" />
            ) : (
              <Link href={`/c/${slug}/salidas/${proxima.id}`} className="flex h-12 items-center justify-center rounded-xl bg-primary font-bold text-primary-foreground">
                {puede("salidas.apuntarse") && !proximaEmpezada ? "Ver y apuntarme" : "Ver la salida"}
              </Link>
            )}
          </div>
        ) : (
          <>
            <TituloSeccion>Próxima salida</TituloSeccion>
            <Vacio>No hay ninguna salida a la vista.</Vacio>
            {/* Quien puede crearlas, a un toque desde aquí: con el inicio vacío es cuando hay que poner la siguiente. */}
            {puede("salidas.organizar") || puede("salidas.proponer") ? (
              <Link href={`/c/${slug}/salidas/nueva`} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary font-bold text-primary-foreground">
                <Plus className="size-5" />
                {puede("salidas.organizar") ? "Crear la próxima salida" : deClub ? "Proponer una ruta libre" : "Proponer una salida"}
              </Link>
            ) : null}
          </>
        )}
      </section>
      )}

      {sinEstrenar || !veoLoPrivado ? null : <AvisameEnElMovil donde="inicio" className="order-1 xl:order-none" />}

      {/* Cuatro cuadros, cada uno a su sitio: tus puntos, el chat, el reto del mes y lo que vence en Mi taller. */}
      <nav aria-label="De un vistazo" className="order-1 grid grid-cols-2 gap-3 xl:order-none">
        {miRango ? (
          <Link href={`/c/${slug}/ranking`} className={CUADRO}>
            <span className="text-sm text-muted-foreground">Ranking</span>
            <span className={NUMERO}>
              {misPuntos.toLocaleString("es-ES")} <span className="text-base font-semibold">pts</span>
            </span>
            <span className="text-sm font-semibold">
              {nombreConEstrellas(miRango.actual.nombre, miRango.estrellas)} · nivel {miRango.actual.nivel}
            </span>
          </Link>
        ) : null}
        {veoLoPrivado ? <CuadroChat href={`/c/${slug}/chat`} ultimo={lineaDelChat} className={CUADRO} /> : null}
        {veoLoPrivado && misRetos.length ? (
          // El reto del mes: cuántos llevas y, en la barra, el que tienes más cerca.
          <Link href={`/c/${slug}/ranking#retos`} className={CUADRO}>
            <span className="text-sm text-muted-foreground first-letter:uppercase">Retos de {mes}</span>
            <span className={NUMERO}>
              {retosHechos} de {misRetos.length}
            </span>
            {retoCercano ? (
              <>
                <span className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(4, Math.min(100, (retoCercano.n / retoCercano.meta) * 100))}%` }} />
                </span>
                <span className="line-clamp-3 text-sm text-muted-foreground">
                  {Math.min(retoCercano.n, retoCercano.meta)} de {retoCercano.meta}: {retoCercano.titulo}
                </span>
              </>
            ) : (
              <span className="text-sm font-semibold text-exito">¡Todos hechos!</span>
            )}
          </Link>
        ) : veoLoPrivado && abiertas.length ? (
          <Link href={`/c/${slug}/encuestas`} className={CUADRO}>
            <span className="text-sm text-muted-foreground">Encuestas</span>
            <span className={NUMERO}>{sinVotar.length ? `${sinVotar.length} por votar` : "Votado"}</span>
            <span className="text-sm text-muted-foreground">{abiertas.length === 1 ? "1 abierta" : `${abiertas.length} abiertas`}</span>
          </Link>
        ) : cuotasPendientes > 0 ? (
          <Link href={`/c/${slug}/cuotas`} className={CUADRO}>
            <span className="text-sm text-muted-foreground">Cuotas</span>
            <span className={`${NUMERO} text-destructive`}>{cuotasPendientes}</span>
            <span className="text-sm">{cuotasPendientes === 1 ? "pendiente de pagar" : "pendientes de pagar"}</span>
          </Link>
        ) : (
          <Link href={`/c/${slug}/calendario`} className={CUADRO}>
            <span className="text-sm text-muted-foreground">Calendario</span>
            {/* Más pequeño que los números: «Septiembre» no cabía en medio móvil y se partía. */}
            <span className="text-[clamp(1rem,5.5vw,1.875rem)] leading-tight font-extrabold first-letter:uppercase">{mes}</span>
            <span className="text-sm text-muted-foreground">Las salidas del mes</span>
          </Link>
        )}
        {/* Mi taller: lo primero que vence (solo lo ve su dueño). */}
        <Link href={tallerVacio && tengoMoto ? `/c/${slug}/taller/empezar` : `/c/${slug}/taller`} className={CUADRO}>
          <span className="text-sm text-muted-foreground">Mi taller</span>
          {tallerPrimero && tallerCuando ? (
            <>
              <span className={`${NUMERO} ${tallerCuando.mal ? "text-destructive" : "text-primary"}`}>{tallerCuando.texto}</span>
              <span className="line-clamp-2 text-sm font-semibold">
                {nombreDeFecha(tallerPrimero)}
                {tallerPrimero.motos?.nombre ? ` de ${tallerPrimero.motos.nombre}` : ""}
                {porVencer.length > 1 ? <span className="font-normal text-muted-foreground"> · y {porVencer.length - 1} más</span> : null}
              </span>
            </>
          ) : tallerVacio ? (
            <>
              <span className={NUMERO}>{tengoMoto ? "¿La ITV?" : "Vacío"}</span>
              <span className="text-sm text-muted-foreground">{tengoMoto ? "Pon la fecha y te avisamos un mes antes" : "Apunta tu moto y te avisamos de la ITV y el seguro"}</span>
            </>
          ) : (
            <>
              <span className={NUMERO}>Al día</span>
              <span className="text-sm text-muted-foreground">Nada vence este mes</span>
            </>
          )}
        </Link>
      </nav>

      {/* Después de una salida: lo que te queda por hacer en ella (fotos, voto), mientras siga abierto el plazo. */}
      {ultima && pendientesDeUltima.length ? (
        <Link href={`/c/${slug}/salidas/${ultima.salida_id}`} className="order-1 flex items-center gap-3 border-l-4 border-primary bg-card py-3 pr-3 pl-4 hover:bg-muted xl:order-none">
                    <span className="min-w-0 flex-1">
            <span className="block font-bold">Fuiste a «{ultima.salidas.titulo}»</span>
            <span className="text-foreground/85">Te queda: {pendientesDeUltima.join(" y ")}.</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
        </Link>
      ) : null}

      {/* Sin repetir: en sus dos primeras semanas, la foto ya la piden «Tus primeros pasos» (auditoría del 8/12/2026). */}
      {(!foto || !fotoDeMoto) && !(nuevo && !foto) ? (
        <Link href={`/c/${slug}/perfil#mis-datos`} className="order-4 flex items-center gap-3 border-l-4 border-primary/60 bg-card py-3 pr-3 pl-4 hover:bg-muted xl:order-none">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{!foto && !fotoDeMoto ? "Pon tu foto y la de tu moto" : !foto ? "Te falta tu foto" : "Te falta la foto de tu moto"}</span>
            <span className="text-sm text-muted-foreground">Así en el {pal.club} te ponen cara. Es un momento.</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
        </Link>
      ) : null}

      {otrasSalidas.length ? (
        <section className="order-1 xl:order-none">
          <TituloSeccion>En tus otros clubes y grupos</TituloSeccion>
          <ul className="flex flex-col border-t border-tono/10">
            {otrasSalidas.map((o) => {
              const f = trozosFecha(o.fecha);
              return (
                <li key={o.id} className="border-b border-tono/10">
                  <Link href={`/c/${o.club.slug}/salidas/${o.id}`} className="flex min-h-16 items-center gap-3 py-2 hover:text-primary">
                    {/* El día con el color de ese club en el canto: se ve de un vistazo que es de otro sitio. */}
                    <span className="flex w-12 shrink-0 flex-col items-center border-l-4 py-0.5 leading-none" style={{ borderColor: o.club.color }}>
                      <span className="text-xs font-semibold text-muted-foreground uppercase">{f.semana}</span>
                      <span className="text-xl font-black tabular-nums">{f.dia}</span>
                      <span className="text-xs font-semibold text-muted-foreground uppercase">{f.mes}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{o.titulo}</span>
                      <span className="block truncate text-sm text-muted-foreground">
                        {hora(o.fecha)} h · {o.club.nombre}
                      </span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {vuelven.length ? (
        <section aria-label="Vuelve una ruta que guardaste" className="order-1 xl:order-none">
          <TituloSeccion>Vuelve una ruta que guardaste</TituloSeccion>
          <ul className="flex flex-col border-t border-tono/10">
            {vuelven.map((r) => {
              const f = trozosFecha(r.vuelve!.fecha);
              return (
                <li key={r.id} className="border-b border-tono/10">
                  {/* A la página abierta de la ruta: vale aunque no seas de ese club (desde ahí te apuntas). */}
                  <Link href={`/c/${r.club.slug}/salida/${r.vuelve!.id}`} className="flex min-h-16 items-center gap-3 py-2 hover:text-primary">
                    <span className="flex w-12 shrink-0 flex-col items-center border-l-4 py-0.5 leading-none" style={{ borderColor: r.club.color }}>
                      <span className="text-xs font-semibold text-muted-foreground uppercase">{f.semana}</span>
                      <span className="text-xl font-black tabular-nums">{f.dia}</span>
                      <span className="text-xs font-semibold text-muted-foreground uppercase">{f.mes}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{r.titulo}</span>
                      <span className="block truncate text-sm text-muted-foreground">
                        {hora(r.vuelve!.fecha)} h · {r.club.nombre}
                      </span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="order-5 xl:order-none">
        <TituloSeccion>Últimas noticias</TituloSeccion>
        <div className="flex flex-col gap-3">
          {noticias?.length ? (
            (noticias as Noticia[]).map((noticia) => <TarjetaNoticia key={noticia.id} noticia={noticia} slug={slug} conAmbito tipo={club.tipo} sinLeer={!leidas.has(noticia.id)} />)
          ) : (
            <Vacio>Todavía no hay noticias.</Vacio>
          )}
        </div>
      </section>
      </div>

      {/* La columna de la derecha en el ordenador: tu rango, tu rival, los retos, tu voto y los accesos. */}
      <div className="contents xl:flex xl:flex-col xl:gap-8">
      {miRango ? (
        <div className="order-2 flex flex-col gap-8 xl:order-none">
          <SubidaDeRango slug={slug} usuario={usuario.id} rango={miRango.actual} />
          <CelebrarLogros clave={`retos:${club.id}:${usuario.id}`} logros={retosParaCelebrar((retos ?? []) as Reto[], new Date().toISOString().slice(0, 7))} />
          {miRival ? (
            <TuRival
              slug={slug}
              anio={ANIO()}
              r={miRival}
              proxima={proxima && !mia && !proximaEmpezada && salidaDaPuntos(proxima, club.tipo) ? { titulo: proxima.titulo, puntos: puntosDeSalida(proxima.ruta_km, aj, proxima.con_organizador === false) } : null}
              compacto
            />
          ) : null}
          {meta ? <MetaDelClub km={kmHechos} meta={meta} anio={ANIO()} tipo={club.tipo} /> : null}
        </div>
      ) : null}

      {sinVotar[0] ? (
        <section className="order-2 xl:order-none">
          <TituloSeccion>Tu voto cuenta</TituloSeccion>
          <TarjetaEncuesta slug={slug} encuesta={sinVotar[0].encuesta} resultados={sinVotar[0].resultados} puedeLlevarla={false} />
        </section>
      ) : null}

      {/* Lo demás, como una lista en dos columnas (antes, nueve baldosas iguales con su icono grande). El icono pequeño
          y apagado ayuda a encontrarlo; lo que pide atención va escrito al lado. */}
      <nav aria-label="Accesos rápidos" className="order-3 xl:order-none">
        <TituloSeccion>Lo demás</TituloSeccion>
        <ul className="grid grid-cols-2 gap-x-4 border-t border-tono/10">
          {accesos.map(({ href, texto, Icono, aviso, tono }) => (
            <li key={href} className="border-b border-tono/10">
              <Link href={`/c/${slug}/${href}`} className="flex min-h-14 items-center gap-2.5 py-2 font-bold hover:text-primary">
                <Icono className="size-5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 leading-tight">
                  {texto}
                  {aviso ? (
                    <span className={`block text-sm font-semibold ${tono === "bien" ? "text-exito" : tono === "apagado" ? "text-muted-foreground" : "text-destructive"}`}>{aviso}</span>
                  ) : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      </div>
      </div>
    </>
  );
}

type OtraSalida = { id: string; titulo: string; fecha: string; club: { slug: string; nombre: string; color: string } };

/**
 * Para quien está en más de un club o grupo: las próximas salidas de los demás (como mucho 3), para no tener que ir
 * club por club a mirar. Con un solo club no pregunta nada a la base de datos.
 */
async function salidasDeMisOtrosClubes(supabase: Awaited<ReturnType<typeof crearCliente>>, clubId: string): Promise<OtraSalida[]> {
  const otros = (await misClubes()).filter((c) => c.club_id !== clubId);
  if (!otros.length) return [];
  const { data } = await supabase
    .from("salidas")
    .select("id, club_id, titulo, fecha")
    .in(
      "club_id",
      otros.map((c) => c.club_id),
    )
    .eq("estado", "programada")
    .gte("fecha", new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString())
    .order("fecha")
    .limit(3);
  return ((data ?? []) as { id: string; club_id: string; titulo: string; fecha: string }[]).flatMap((s) => {
    const c = otros.find((o) => o.club_id === s.club_id);
    return c ? [{ id: s.id, titulo: s.titulo, fecha: s.fecha, club: { slug: c.slug, nombre: c.nombre, color: c.color } }] : [];
  });
}
