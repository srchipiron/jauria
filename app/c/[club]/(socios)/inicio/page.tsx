import { CelebrarLogros } from "@/components/celebracion";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ChevronRight, CircleHelp, IdCard, Store, Trophy, UserPlus, Vote, Wallet, Wrench } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { MovimientoEnLaLiga } from "@/components/manada-viva";
import { PrimerosPasos, type PasoInicial } from "@/components/primeros-pasos";
import { Campo, Textarea } from "@/components/ui/input";
import { pedirSerSocio } from "@/lib/acciones";
import { cuandoVence, cuandoVenceKm, diasHasta, DIAS_DE_AVISO, estaCerca, hoyPeninsular, nombreDeFecha, type TipoDeFecha } from "@/lib/taller";
import { TarjetaEncuesta } from "@/components/encuesta";
import { FondoGenerico } from "@/components/fondo-generico";
import { PuestaEnMarcha } from "@/components/puesta-en-marcha";
import { encuestasDelClub } from "@/lib/encuestas";
import { InsigniaRango } from "@/components/insignia-rango";
import { SubidaDeRango } from "@/components/subida-de-rango";
import { ajustesManada } from "@/lib/ajustes-manada";
import { MetaDelClub, TuRival } from "@/components/manada-piezas";
import { nombreConEstrellas, puntosDeSalida, rangoDe, rival, salidaDaPuntos, type Progreso, type Reto, retosParaCelebrar } from "@/lib/manada";
import { TarjetaNoticia, TituloSeccion, Vacio } from "@/components/tarjetas";
import { urlDeFoto } from "@/lib/fotos";
import { cuantos, cuantoFalta, fechaLarga, hora, textoPlazas } from "@/lib/formato";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_SALIDA, esClub, nombreVisible, palabras, type Noticia, type Salida } from "@/lib/tipos";
import { Avatar } from "@/components/avatar";
import { COLUMNAS_NOTICIA } from "@/lib/tipos";

type FechaDeInicio = { id: string; moto_id: string; tipo: TipoDeFecha; titulo: string | null; vence: string; vence_km: number | null; motos: { nombre: string | null } | null };

export const metadata: Metadata = { title: "Inicio" };

// Inicio del socio: la próxima salida y las últimas noticias. La base de datos ya filtra lo que puede ver.
export default async function Inicio({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const [{ club, usuario, saludo, foto, fotoDeMoto, tipoDeMoto, puede }, aj] = await Promise.all([exigirSocio(slug), ajustesManada()]);

  const supabase = await crearCliente();
  const ANIO = () => Number(new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", year: "numeric" }).format(new Date()));
  const veoLoPrivado = puede("privado.ver");
  const hoy = hoyPeninsular();
  const enUnMes = new Date(Date.parse(`${hoy}T00:00:00Z`) + DIAS_DE_AVISO * 86400000).toISOString().slice(0, 10);
  const deClub = esClub(club.tipo);
  const pal = palabras(club.tipo);
  // Todo lo que no depende de nada, a la vez (cada consulta es un viaje a la base de datos): la próxima salida, las
  // noticias, mis salidas y mis lecturas, las encuestas abiertas, las cuotas y mi rango en la manada.
  const [{ data: proximas }, { data: noticias }, { data: misSalidas }, { data: marcas }, abiertas, { data: cuotas }, { data: misPagos }, { data: manada }, { data: liga }, { data: retos }, { data: metaClub }, { data: kmClub }, { data: miAlta }, { data: fechasDelTaller }, { data: yaPedido }, { data: kmDelTaller }] =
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
      supabase.from("miembros").select("alta_en, rol").eq("club_id", club.id).eq("usuario_id", usuario.id).maybeSingle(),
      // Mi taller: lo que vence de aquí a un mes (o ya ha vencido), con el nombre de la moto.
      // (O que vence por km: esas se miran con los km de cada moto, más abajo.)
      supabase.from("taller_fechas").select("id, moto_id, tipo, titulo, vence, vence_km, motos(nombre)").eq("usuario_id", usuario.id)
        .or(`vence.lte.${enUnMes},vence_km.not.is.null`).order("vence").limit(40),
      // El simpatizante de un club: si ya ha pedido ser socio.
      !veoLoPrivado && deClub ? supabase.rpc("he_pedido_ser_socio", { p_club: club.id }) : Promise.resolve({ data: null }),
      // Los km más altos apuntados en Mi taller (para lo que vence por km).
      supabase.from("taller_apuntes").select("moto_id, km").eq("usuario_id", usuario.id).not("km", "is", null).order("km", { ascending: false }).limit(200),
    ]);
  // Mi taller: lo que vence en un mes o le faltan menos de 1.000 km (como mucho 4).
  const kmPorMoto = new Map<string, number>();
  for (const a of (kmDelTaller ?? []) as { moto_id: string; km: number }[]) if (!kmPorMoto.has(a.moto_id)) kmPorMoto.set(a.moto_id, a.km);
  const porVencer = ((fechasDelTaller ?? []) as unknown as FechaDeInicio[])
    .filter((x) => estaCerca(x, kmPorMoto.get(x.moto_id) ?? null, hoy))
    .slice(0, 4);
  // La próxima salida del club: la oficial que antes venga (una ruta libre no le quita el sitio a la del club).
  const proximasSalidas = (proximas ?? []) as (Salida & { con_organizador: boolean; fecha_puesta_en: string })[];
  const proxima = proximasSalidas.find((s) => s.oficial) ?? proximasSalidas[0] ?? null;
  const mia = proxima && (misSalidas ?? []).some((a) => a.salida_id === proxima.id);
  // Ya empezada («En marcha»): no se puede apuntar nadie, así que ni «+N puntos» ni «Ver y apuntarme».
  const proximaEmpezada = !!proxima && new Date(proxima.fecha) <= new Date();
  // Segunda tanda, a la vez: quién va a la próxima (sus caras) y mi última salida de las dos últimas semanas (lo que me
  // queda por hacer en ella: fotos y moto del día).
  const hace14 = new Date(Date.now() - 14 * 86_400_000).toISOString();
  const [{ data: vanALaProxima, count: vanALaProximaTotal }, { data: misUltimas }] = await Promise.all([
    proxima
      ? supabase.from("asistencias").select("usuario_id, perfiles(nombre, mote, foto_ruta)", { count: "exact" }).eq("salida_id", proxima.id).not("fue", "is", false).order("apuntado_en").limit(6)
      : Promise.resolve({ data: [], count: null }),
    veoLoPrivado
      ? supabase
          .from("asistencias")
          .select("salida_id, fue, salidas!inner(id, titulo, fecha, estado)")
          .eq("usuario_id", usuario.id)
          .eq("club_id", club.id)
          .gte("salidas.fecha", hace14)
          .lt("salidas.fecha", new Date().toISOString())
          .eq("salidas.estado", "programada")
          .limit(5)
      : Promise.resolve({ data: [] }),
  ]);
  type Cara = { usuario_id: string; perfiles: { nombre: string; mote: string | null; foto_ruta: string | null } | null };
  const caras = ((vanALaProxima ?? []) as unknown as Cara[]).filter((c) => c.usuario_id !== usuario.id);
  // Quién va (sin quien, al pasar lista, no fue), sin contarme a mí.
  const vanOtros = (vanALaProximaTotal ?? proxima?.apuntados ?? 0) - (mia ? 1 : 0);
  type Ultima = { salida_id: string; fue: boolean | null; salidas: { id: string; titulo: string; fecha: string } };
  const ultima = ((misUltimas ?? []) as unknown as Ultima[]).filter((u) => u.fue !== false).sort((a, b) => b.salidas.fecha.localeCompare(a.salidas.fecha))[0] ?? null;
  const [{ count: misFotos }, { count: miVoto }] = ultima
    ? await Promise.all([
        supabase.from("salida_fotos").select("id", { count: "exact", head: true }).eq("salida_id", ultima.salida_id).eq("autor_id", usuario.id),
        supabase.from("votos_moto_del_dia").select("salida_id", { count: "exact", head: true }).eq("salida_id", ultima.salida_id).eq("votante_id", usuario.id),
      ])
    : [{ count: 0 }, { count: 0 }];
  const pendientesDeUltima = ultima
    ? [
        (misFotos ?? 0) < aj.puntos.fotos_por_salida ? `sube tus fotos (+${aj.puntos.foto} cada una)` : null,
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
  const miPuesto = ligaConPuntos.findIndex((p) => p.usuario_id === usuario.id) + 1;
  const delanteEnLiga = ligaConPuntos.slice(0, Math.max(0, miPuesto - 1)).map((p) => ({ id: p.usuario_id, nombre: p.mote?.trim() || p.nombre, puntos: p.puntos }));
  const misRetos = (retos ?? []) as Reto[];
  const meta = (metaClub?.meta_km as number | null) ?? null;
  const kmHechos = Number(((kmClub ?? []) as { km: number }[])[0]?.km ?? 0);
  const retosHechos = misRetos.filter((r) => r.n >= r.meta).length;
  const retoCercano = misRetos.filter((r) => r.n < r.meta).sort((a, b) => b.n / b.meta - a.n / a.meta)[0] ?? null;
  const sinVotar = abiertas.filter((e) => !e.resultados.some((r) => r.mio));
  // Cuotas pendientes: las que me tocan (desde que entré; a los simpatizantes, ninguna) y no he pagado.
  const pagadas = new Set((misPagos ?? []).map((p) => p.cuota_id as string));
  const altaDia = miAlta?.alta_en ? (miAlta.alta_en as string).slice(0, 10) : "";
  const cuotasPendientes =
    miAlta?.rol === "simpatizante"
      ? 0
      : (cuotas ?? []).filter((c) => !pagadas.has(c.id as string) && (!c.vence || (c.vence as string) >= altaDia)).length;


  const accesos = [
    ...(veoLoPrivado ? [{ href: "encuestas", texto: "Encuestas", Icono: Vote, aviso: sinVotar.length ? `${sinVotar.length} por votar` : null }] : []),
    { href: "carne", texto: "Mi carné", Icono: IdCard, aviso: null },
    { href: "taller", texto: "Mi taller", Icono: Wrench, aviso: porVencer.length ? cuantos(porVencer.length, "fecha cerca", "fechas cerca") : null },
    // Cuotas y descuentos de comercios son cosa de clubes, no de un grupo de amigos.
    ...(deClub && (cuotas ?? []).length ? [{ href: "cuotas", texto: "Cuotas", Icono: Wallet, aviso: cuotasPendientes > 0 ? `${cuotasPendientes} pendiente${cuotasPendientes === 1 ? "" : "s"}` : null }] : []),
    ...(deClub ? [{ href: "comercios", texto: "Descuentos", Icono: Store, aviso: null }] : []),
    { href: "calendario", texto: "Calendario", Icono: CalendarDays, aviso: null },
    // La Manada es de la gente del club: al simpatizante no se le ofrece (luego le diría que no es para él).
    ...(veoLoPrivado ? [{ href: "ranking", texto: "La Manada", Icono: Trophy, aviso: null }] : []),
    { href: "ayuda", texto: "Ayuda", Icono: CircleHelp, aviso: null },
  ];

  // Sus primeras dos semanas: una lista corta de primeros pasos con su barra (se tachan solos al hacerlos).
  const nuevo = !!miAlta?.alta_en && Date.now() - Date.parse(miAlta.alta_en as string) < 14 * 86_400_000;
  const { data: miMensaje } =
    nuevo && veoLoPrivado
      ? await supabase.from("chat_mensajes").select("id").eq("club_id", club.id).eq("autor_id", usuario.id).limit(1)
      : { data: null };
  const pasosIniciales: PasoInicial[] | null = nuevo
    ? [
        { clave: "foto", texto: "Pon tu foto, para que te reconozcan", href: `/c/${slug}/perfil`, hecho: !!foto },
        { clave: "moto", texto: "Apunta tu moto", href: `/c/${slug}/perfil/motos`, hecho: !!(tipoDeMoto || fotoDeMoto) },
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

      {/* Sus primeras dos semanas: invitación a leer la ayuda antes de usar la app. */}
      {pasosIniciales ? <PrimerosPasos slug={slug} pasos={pasosIniciales} /> : null}

      {veoLoPrivado && miPuesto > 0 ? (
        <MovimientoEnLaLiga
          clave={`${club.id}:${ANIO()}`}
          puesto={miPuesto}
          delante={delanteEnLiga}
          misPuntos={ligaConPuntos[miPuesto - 1]?.puntos ?? 0}
          enlace={`/c/${slug}/ranking`}
        />
      ) : null}

      {/* Para quien lo administra: los pasos para que el club o grupo arranque. Desaparece al completarlos. */}
      {puede("club.administrar") ? <PuestaEnMarcha slug={slug} club={club} /> : null}

      {/* El simpatizante de un club: pasar a socio con un toque (le llega a la junta). */}
      {deClub && miAlta?.rol === "simpatizante" ? (
        <section id="ser-socio" className="scroll-mt-24 rounded-2xl border border-primary/50 bg-primary/10 p-5">
          <h2 className="flex items-center gap-2 text-xl font-bold"><UserPlus className="size-6 text-primary" />¿Quieres ser socio?</h2>
          {yaPedido ? (
            <p className="mt-2 text-foreground/85">Ya se lo has pedido a la junta. Te dirán algo pronto.</p>
          ) : (
            <>
              <p className="mt-2 text-foreground/85">Como socio te apuntas a las salidas, entras en el chat y en La Manada. Pídeselo a la junta con un toque.</p>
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
      <section className="order-1 xl:order-none">
        <TituloSeccion>Próxima salida</TituloSeccion>
        {proxima ? (
          <Link
            href={`/c/${slug}/salidas/${proxima.id}`}
            className="siempre-oscuro aparece relative isolate block overflow-hidden rounded-xl border border-tono/10 bg-background outline-none transition-[border-color] hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring"
          >
            {proxima.cartel_ruta ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={urlDeFoto(proxima.cartel_ruta, "pequena")!} alt="" className="absolute inset-0 -z-20 size-full object-cover" />
            ) : (
              <FondoGenerico className="absolute inset-0 -z-20 opacity-80" />
            )}
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/85 to-background/10" />
            <div className="flex flex-col gap-2 p-5 pt-28 lg:p-7 lg:pt-44">
              {/* Lo que falta y lo que da, en una línea de rótulo: sin pastillas de colores encima del cartel. */}
              <p className="rotulo flex flex-wrap gap-x-2 text-primary">
                <span>{cuantoFalta(proxima.fecha)}</span>
                {mia ? <span className="text-exito">· Vas</span> : !proximaEmpezada && salidaDaPuntos(proxima, club.tipo) && puede("salidas.apuntarse") ? <span className="text-foreground/80">· +{puntosDeSalida(proxima.ruta_km, aj, proxima.con_organizador === false)} puntos</span> : proxima.oficial ? null : <span className="text-foreground/80">· Libre · no oficial</span>}
                {proxima.abierta ? null : <span className="text-foreground/80">· Solo {pal.socios}</span>}
              </p>
              <h2 className="titular text-4xl lg:text-5xl">{proxima.titulo}</h2>
              <p className="font-semibold text-foreground/90">
                {fechaLarga(proxima.fecha)} · {hora(proxima.fecha)} h
              </p>
              <p className="text-sm text-muted-foreground">{proxima.punto_encuentro}</p>
              {caras.length ? (
                // Las caras de quién va: ver a los amigos anima más que un número.
                <p className="flex items-center gap-2 text-sm">
                  <span className="flex -space-x-2">
                    {caras.slice(0, 4).map((c) => (
                      <Avatar key={c.usuario_id} nombre={nombreVisible(c.perfiles)} foto={c.perfiles?.foto_ruta} className="size-7 border-2 border-background text-xs" />
                    ))}
                  </span>
                  <span className="font-semibold">
                    Van {caras.slice(0, 2).map((c) => nombreVisible(c.perfiles)).join(", ")}
                    {vanOtros > 2 ? ` y ${vanOtros - 2} más` : ""}
                  </span>
                </p>
              ) : null}
              <p className="text-sm text-muted-foreground">
                {textoPlazas(proxima.apuntados, proxima.plazas)}
                {proxima.ruta_km ? ` · ruta de ${Number(proxima.ruta_km).toLocaleString("es-ES")} km` : ""}
              </p>
              <span className="brillo mt-2 inline-flex h-12 items-center justify-center rounded-xl bg-primary font-bold text-primary-foreground lg:self-start lg:px-10">
                {mia ? "Ver quién va" : puede("salidas.apuntarse") && !proximaEmpezada ? "Ver y apuntarme" : "Ver la salida"}
              </span>
            </div>
          </Link>
        ) : (
          <Vacio>No hay ninguna salida a la vista.</Vacio>
        )}
      </section>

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

      {/* Mi taller: lo que está a punto de vencer (solo lo ve su dueño). */}
      {porVencer.length ? (
        <Link href={`/c/${slug}/taller`} className="order-4 flex items-center gap-3 border-l-4 border-destructive bg-card py-3 pr-3 pl-4 hover:bg-muted xl:order-none">
          <span className="min-w-0 flex-1">
            {porVencer.map((x) => (
              <span key={x.id} className="block font-semibold">
                {nombreDeFecha(x)}
                {x.motos?.nombre ? ` de ${x.motos.nombre}` : ""}:{" "}
                {diasHasta(x.vence, hoy) > DIAS_DE_AVISO && x.vence_km !== null ? cuandoVenceKm(x.vence_km, kmPorMoto.get(x.moto_id) ?? null) : cuandoVence(x.vence, hoy)}
              </span>
            ))}
            <span className="text-sm text-muted-foreground">Está en «Mi taller». Solo lo ves tú.</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
        </Link>
      ) : null}

      {!foto || !fotoDeMoto ? (
        <Link href={`/c/${slug}/perfil`} className="order-4 flex items-center gap-3 border-l-4 border-primary/60 bg-card py-3 pr-3 pl-4 hover:bg-muted xl:order-none">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{!foto && !fotoDeMoto ? "Pon tu foto y la de tu moto" : !foto ? "Te falta tu foto" : "Te falta la foto de tu moto"}</span>
            <span className="text-sm text-muted-foreground">Así en el {pal.club} te ponen cara. Es un momento.</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
        </Link>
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
      <div className="contents xl:flex xl:flex-col xl:gap-8 xl:pt-11">
      {miRango ? (
        <div className="order-2 flex flex-col gap-8 xl:order-none">
          <SubidaDeRango slug={slug} usuario={usuario.id} rango={miRango.actual} />
          <CelebrarLogros clave={`retos:${club.id}:${usuario.id}`} logros={retosParaCelebrar((retos ?? []) as Reto[], new Date().toISOString().slice(0, 7))} />
          <Link
            href={`/c/${slug}/ranking`}
            className="canto flex items-center gap-4 rounded-xl p-4 transition-colors hover:border-primary/60"
          >
            <InsigniaRango rango={miRango.actual} className="size-16 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className="titular text-2xl" style={{ color: miRango.actual.color }}>
                  {nombreConEstrellas(miRango.actual.nombre, miRango.estrellas)}
                </span>
                <span className="font-black tabular-nums">{misPuntos.toLocaleString("es-ES")} pts</span>
              </span>
              <span className="mt-1.5 block h-2.5 overflow-hidden rounded-full bg-muted">
                <span
                  className="block h-full rounded-full"
                  style={{ width: `${Math.max(4, miRango.avance * 100)}%`, background: miRango.actual.color }}
                />
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">
                {miRango.siguiente ? `Te faltan ${miRango.faltan.toLocaleString("es-ES")} para ${miRango.siguiente.nombre}` : `Leyenda: te faltan ${miRango.faltan.toLocaleString("es-ES")} para la siguiente estrella`}
              </span>
            </span>
          </Link>
          {miRival ? (
            <TuRival
              slug={slug}
              anio={ANIO()}
              r={miRival}
              proxima={proxima && !mia && !proximaEmpezada && salidaDaPuntos(proxima, club.tipo) ? { titulo: proxima.titulo, puntos: puntosDeSalida(proxima.ruta_km, aj, proxima.con_organizador === false) } : null}
              compacto
            />
          ) : null}
          {misRetos.length ? (
            // El reto que tienes más cerca, con lo que te falta (una meta cercana anima más que tres puntitos).
            <Link href={`/c/${slug}/ranking#retos`} className="canto -mt-4 flex flex-col gap-2 rounded-xl px-4 py-3 hover:border-primary/60">
              <span className="flex items-center justify-between gap-3">
                <span className="font-semibold">Retos del mes</span>
                <span className="flex items-center gap-1.5" aria-label={`${retosHechos} de ${misRetos.length} retos cumplidos`}>
                  {misRetos.map((r) => (
                    <span key={r.codigo} className={`size-3.5 rounded-full ${r.n >= r.meta ? "bg-exito" : "bg-muted"}`} />
                  ))}
                  <span className="ml-1 font-black tabular-nums">{retosHechos}/{misRetos.length}</span>
                </span>
              </span>
              {retoCercano ? (
                <span className="flex flex-col gap-1.5">
                  <span className="text-sm text-foreground/85">
                    {retoCercano.titulo}: {Math.min(retoCercano.n, retoCercano.meta)} de {retoCercano.meta}
                    <strong className="text-primary"> · +{aj.puntos.reto}</strong>
                  </span>
                  <span className="h-2 overflow-hidden rounded-full bg-muted">
                    <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (retoCercano.n / retoCercano.meta) * 100)}%` }} />
                  </span>
                </span>
              ) : null}
            </Link>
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
          {accesos.map(({ href, texto, Icono, aviso }) => (
            <li key={href} className="border-b border-tono/10">
              <Link href={`/c/${slug}/${href}`} className="flex min-h-14 items-center gap-2.5 py-2 font-bold hover:text-primary">
                <Icono className="size-5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 leading-tight">
                  {texto}
                  {aviso ? <span className="block text-sm font-semibold text-destructive">{aviso}</span> : null}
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
