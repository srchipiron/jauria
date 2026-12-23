import { ALMACEN_GRATIS_GB, PESO_MEDIO_MB } from "@/lib/fotos-servidor";
import Link from "next/link";
import { Building2, ChevronRight, CircleCheck, Euro, Flag, HardDrive, KeyRound, LifeBuoy, Plus, ShieldAlert, Sticker, UserPlus, Users, Wrench } from "lucide-react";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { urlDeFoto } from "@/lib/fotos";
import { fechaCorta, fechaLarga, hora } from "@/lib/formato";
import { BotonConHoja } from "@/components/hoja";
import { crearCliente } from "@/lib/supabase/server";
import { Formulario } from "@/components/formulario";
import { copiarFotosAdmin, descartarPeticionAdmin, guardarCobroAdmin, modoActualizacionAdmin } from "@/lib/acciones-admin";
import { datosDeCobro } from "@/lib/cobro";
import { Campo, Input } from "@/components/ui/input";
import type { PeticionAlta } from "@/app/admin/clubes/nuevo/page";
import { entorno } from "@/lib/novedades";
import { titularCompleto } from "@/lib/legal";

type Vigilancia = {
  fallos_entrada: number;
  cuentas_frenadas: number;
  conexiones_frenadas: number;
  peor_cuenta: number;
  peor_conexion: number;
  cuentas_nuevas: number;
  errores: number;
};

// Cuándo merece la pena avisar: alguien frenado ahora mismo por probar contraseñas, una cuenta o una conexión con
// muchos fallos en el día, o un aluvión de cuentas nuevas. Devuelve la explicación (o null si todo es normal).
function actividadRara(v: Vigilancia): string | null {
  const motivos = [
    v.cuentas_frenadas ? `${v.cuentas_frenadas} ${v.cuentas_frenadas === 1 ? "cuenta frenada" : "cuentas frenadas"} ahora por fallar la contraseña` : null,
    v.conexiones_frenadas ? `${v.conexiones_frenadas} ${v.conexiones_frenadas === 1 ? "conexión frenada" : "conexiones frenadas"} por probar contraseñas` : null,
    !v.cuentas_frenadas && v.peor_cuenta >= 10 ? `una cuenta ha fallado ${v.peor_cuenta} veces hoy` : null,
    !v.conexiones_frenadas && v.peor_conexion >= 30 ? `una conexión ha fallado ${v.peor_conexion} veces hoy` : null,
    v.cuentas_nuevas >= 30 ? `${v.cuentas_nuevas} cuentas nuevas en un día` : null,
  ].filter(Boolean);
  return motivos.length ? `${motivos.join(" · ")}. Mira abajo, en «Vigilancia».` : null;
}

export type ClubAdmin = {
  id: string;
  slug: string;
  nombre: string;
  localidad: string | null;
  provincia: string | null;
  color: string;
  activo: boolean;
  logo_ruta: string | null;
  creado_en: string;
  socios: number;
  presidentes: string | null;
  imagenes: number;
  limite_imagenes: number;
  avisos_abiertos: number;
  ultima_salida: string | null;
};

// Portada de la administración (cara nueva, 5/12/2026): primero lo que pide tu atención, luego los números, las altas
// pendientes y los clubes; a la derecha en el ordenador, el modo actualización y el registro.
export default async function Administracion({ searchParams }: { searchParams: Promise<{ borrado?: string }> }) {
  const supabase = await crearCliente();
  const [{ data, error: e1 }, { data: avisos, error: e2 }, { data: anotado }, { data: peticiones, error: e3 }, { data: sitio }, { count: reportes, error: e4 }, { data: deAvisosDePago, error: e5 }, cobro, { data: deVigilancia, error: e6 }, { data: deSinRevisar, error: e7 }, { count: pegatinas, error: e8 }, { data: deSinNadie, error: e9 }] = await Promise.all([
    supabase.rpc("admin_clubes"),
    supabase.rpc("admin_incidencias"),
    supabase.rpc("admin_registro"),
    supabase.rpc("admin_peticiones_alta"),
    supabase.from("estado_sitio").select("mantenimiento, mensaje, vuelve_hacia").maybeSingle(),
    // Reportes de contenido que ninguna junta ha atendido todavía, en todos los clubes.
    supabase.from("denuncias").select("id", { count: "exact", head: true }).eq("estado", "abierta"),
    // Clubes que han pulsado «Ya hemos pagado» y aún no tienen el pago apuntado.
    supabase.from("suscripciones").select("club_id, pago_avisado_en").not("pago_avisado_en", "is", null).order("pago_avisado_en"),
    datosDeCobro(),
    // Lo raro de las últimas 24 horas (migración 168): fallos al entrar, frenados, cuentas nuevas y errores.
    supabase.rpc("admin_vigilancia"),
    // Creados desde «Crea tu club» y aún sin revisar (privados hasta que se den por buenos): lo primero de la portada.
    supabase.from("clubes").select("id, nombre, tipo, creado_en").eq("revisado", false).order("creado_en"),
    // Pegatinas que esperan tu visto bueno para salir en el muro de la portada (migración 161).
    supabase.from("pegatinas").select("club_id", { count: "exact", head: true }).eq("estado", "pendiente"),
    // Clubes sin nadie al mando cuya invitación ha caducado, no existe o está a punto (migración 172).
    supabase.rpc("admin_clubes_sin_nadie"),
  ]);
  // Si algo no se ha podido leer, «Todo en orden» sería mentira.
  const sinLeer = [e1, e2, e3, e4, e5, e6, e7, e8, e9].some(Boolean);
  const vigilancia = (deVigilancia ?? null) as Vigilancia | null;
  const rara = vigilancia ? actividadRara(vigilancia) : null;
  const sinRevisar = (deSinRevisar ?? []) as { id: string; nombre: string; tipo: string; creado_en: string }[];
  const sinNadie = (deSinNadie ?? []) as { club_id: string; nombre: string; caduca_en: string | null }[];
  const avisosDePago = (deAvisosDePago ?? []) as { club_id: string; pago_avisado_en: string }[];
  const parada = Boolean(sitio?.mantenimiento);
  // Con el alta al momento, quien deja su email crea su club él mismo al tocar el botón del correo: hasta entonces su
  // petición no espera por ti y va aparte, sin contar en «Lo que pide tu atención» (22/12/2026, tras Segomingueros).
  const altaAlMomento = entorno() !== "real" || titularCompleto();
  const abiertas = ((peticiones ?? []) as PeticionAlta[]).filter((p) => p.estado === "pendiente");
  const sinConfirmar = (p: PeticionAlta) => altaAlMomento && Boolean(p.contacto_email) && !p.confirmada_en;
  const pendientes = abiertas.filter((p) => !sinConfirmar(p));
  const esperando = abiertas.filter(sinConfirmar);
  const ahora = Date.now();
  const registro = (anotado ?? []) as { creado_en: string; quien: string; accion: string; detalle: Record<string, unknown> }[];
  const clubes = (data ?? []) as ClubAdmin[];
  const abiertos = ((avisos ?? []) as { estado: string }[]).filter((a) => a.estado === "abierta").length;
  const socios = clubes.reduce((suma, c) => suma + c.socios, 0);
  const activos = clubes.filter((c) => c.activo).length;
  const { borrado } = await searchParams;
  // Cuánto llevan los clubes del almacén de fotos (a ojo: no se guarda el peso de cada una; las de los perfiles van aparte).
  const fotos = clubes.reduce((suma, c) => suma + c.imagenes, 0);
  const gigas = (fotos * PESO_MEDIO_MB) / 1024;
  const porCiento = Math.max(1, Math.round((gigas / ALMACEN_GRATIS_GB) * 100));
  const almacenLleno = gigas > ALMACEN_GRATIS_GB * 0.8;

  // Lo que pide tu atención: solo lo que hay que hacer, cada cosa con su sitio.
  const atencion = [
    abiertos
      ? {
          href: "/admin/avisos",
          Icono: LifeBuoy,
          texto: `${abiertos} ${abiertos === 1 ? "aviso sin contestar" : "avisos sin contestar"}`,
          ayuda: "Problemas o dudas que os mandan desde la app",
        }
      : null,
    pendientes.length
      ? {
          href: "#altas",
          Icono: UserPlus,
          texto: `${pendientes.length} ${pendientes.length === 1 ? "club pide" : "clubes piden"} darse de alta`,
          ayuda: "Desde la portada de Jauría",
        }
      : null,
    ...sinNadie.map((c) => ({
      href: `/admin/clubes/${c.club_id}#presidente`,
      Icono: KeyRound,
      texto: `${c.nombre} no tiene a nadie al mando`,
      ayuda: !c.caduca_en
        ? "Ni presidente ni invitación: mándale una"
        : Date.parse(c.caduca_en) <= Date.now()
          ? `Su invitación caducó el ${fechaCorta(c.caduca_en)} sin usarse: crea otra`
          : `Su invitación caduca el ${fechaCorta(c.caduca_en)} y no la ha usado`,
    })),
    reportes
      ? {
          href: "/admin/avisos#denuncias",
          Icono: Flag,
          texto: `${reportes} ${reportes === 1 ? "reporte" : "reportes"} sin atender en los clubes`,
          ayuda: "Los atiendes tú desde aquí, sin entrar en cada club",
        }
      : null,
    pegatinas
      ? {
          href: "/admin/pegatinas",
          Icono: Sticker,
          texto: `${pegatinas} ${pegatinas === 1 ? "pegatina espera" : "pegatinas esperan"} tu visto bueno`,
          ayuda: "Para el muro de la portada de Jauría",
        }
      : null,
    rara
      ? {
          href: "#vigilancia",
          Icono: ShieldAlert,
          texto: "Actividad rara en las últimas 24 horas",
          ayuda: rara,
        }
      : null,
    almacenLleno
      ? {
          href: "#numeros",
          Icono: HardDrive,
          texto: `El almacén de fotos va por el ${porCiento} %`,
          ayuda: "Pasado el tope gratis, cuesta unos 0,015 $ por GB y mes",
        }
      : null,
    ...avisosDePago.map((a) => ({
      href: `/admin/clubes/${a.club_id}`,
      Icono: Euro,
      texto: `${clubes.find((c) => c.id === a.club_id)?.nombre ?? "Un club"} dice que ya ha pagado`,
      ayuda: `Desde el ${fechaCorta(a.pago_avisado_en)}: mira la cuenta y apunta el pago`,
    })),
  ].filter((x) => x !== null);

  return (
    <div data-ancho className="flex flex-col gap-8">
      <header>
        <p className="text-muted-foreground">{fechaLarga(new Date().toISOString())}</p>
        <h1 className="titular text-4xl">Administración</h1>
      </header>

      {borrado ? (
        <p role="status" className="flex items-center gap-2 border-l-4 border-exito py-1 pl-3 font-semibold">
          <CircleCheck className="size-5 shrink-0 text-exito" />
          Club borrado, con todo lo suyo.
        </p>
      ) : null}

      {sinRevisar.length ? (
        <section aria-labelledby="por-revisar" className="border-l-4 border-primary py-2 pl-4 lg:pl-5">
          <h2 id="por-revisar" className="text-xl font-bold">
            Por revisar ({sinRevisar.length})
          </h2>
          <p className="text-sm text-muted-foreground">Ya lo pueden usar; su web sigue cerrada hasta que lo des por bueno. Al hacerlo les avisamos por su chat y por correo.</p>
          <ul className="mt-2 flex flex-col border-t border-tono/10">
            {sinRevisar.map((c) => (
              <li key={c.id} className="border-b border-tono/10">
                <Link href={`/admin/clubes/${c.id}`} className="flex min-h-12 items-center justify-between gap-3 py-2 font-semibold hover:text-primary">
                  <span className="truncate">{c.nombre}</span>
                  <span className="shrink-0 text-sm font-normal text-muted-foreground">{c.tipo === "grupo" ? "Grupo" : "Club"} · {fechaLarga(c.creado_en)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* La parada, lo primero y en grande: mientras esté encendido, nadie más puede usar la app. */}
      {parada ? (
        <section className="border-l-4 border-primary py-2 pl-4 lg:pl-5">
          <div className="flex items-start gap-3">
            <Wrench className="mt-1 size-7 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-bold">La app está parada</h2>
              <p className="text-foreground/85">Todo el mundo ve «Al ralentí». Tú sigues entrando para comprobar. Apágalo cuando esté todo bien.</p>
              <Link href="/mantenimiento" target="_blank" className="mt-1 inline-block font-semibold text-primary underline underline-offset-2">
                Ver cómo se ve
              </Link>
            </div>
          </div>
          <div className="mt-4">
            <Formulario accion={modoActualizacionAdmin.bind(null, false)} boton="Apagar: abrir la app a todos" tamano="lg" vaciar={false} />
          </div>
        </section>
      ) : null}

      <div className="flex flex-col gap-8 xl:grid xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <div className="flex min-w-0 flex-col gap-8">
          <section aria-labelledby="atencion">
            <TituloSeccion id="atencion">Lo que pide tu atención</TituloSeccion>
            {sinLeer ? (
              <p role="alert" className="mb-3 border-l-4 border-amber-400 py-1 pl-3">
                No se ha podido leer todo: puede faltar algo aquí. Recarga en un momento.
              </p>
            ) : null}
            {atencion.length ? (
              <ul className="flex flex-col border-t border-tono/10">
                {atencion.map(({ href, Icono, texto, ayuda }) => (
                  <li key={texto} className="border-b border-tono/10">
                    <Link href={href} className="flex min-h-16 items-center gap-3 py-2 hover:text-primary">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                        <Icono className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold">{texto}</span>
                        <span className="block text-sm text-muted-foreground">{ayuda}</span>
                      </span>
                      <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : sinLeer ? null : (
              <p className="flex items-center gap-2 border-l-4 border-exito py-1 pl-3 font-semibold">
                <CircleCheck className="size-5 shrink-0 text-exito" />
                Todo en orden: ni avisos, ni altas, ni reportes pendientes.
              </p>
            )}
          </section>

          {/* Los números, en una fila de cifras (sin cajas: se leen de un vistazo). */}
          <section id="numeros" aria-label="Jauría en números" className="scroll-mt-24">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-tono/10 py-4 sm:grid-cols-4">
              {[
                {
                  Icono: Building2,
                  valor: clubes.length,
                  texto: clubes.length === 1 ? "club o grupo" : "clubes y grupos",
                  sub: activos === clubes.length ? "todos activos" : `${activos} activos`,
                },
                { Icono: Users, valor: socios, texto: socios === 1 ? "persona" : "personas", sub: "en algún club" },
                { Icono: LifeBuoy, valor: abiertos, texto: abiertos === 1 ? "aviso abierto" : "avisos abiertos", sub: "sin contestar" },
                {
                  Icono: HardDrive,
                  valor: `${porCiento} %`,
                  texto: "del almacén",
                  sub: `${fotos} ${fotos === 1 ? "foto" : "fotos"} · ${gigas < 0.1 ? "menos de 0,1" : gigas.toFixed(1).replace(".", ",")} de ${ALMACEN_GRATIS_GB} GB`,
                },
              ].map(({ Icono, valor, texto, sub }) => (
                <div key={texto} className="min-w-0">
                  <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Icono className="size-4 shrink-0" />
                    {texto}
                  </dt>
                  <dd className="text-3xl font-extrabold tabular-nums">{valor}</dd>
                  <dd className="truncate text-sm text-muted-foreground">{sub}</dd>
                </div>
              ))}
            </dl>
          </section>

          {vigilancia ? (
            <section id="vigilancia" aria-label="Vigilancia" className="scroll-mt-24">
              <TituloSeccion>Vigilancia · últimas 24 horas</TituloSeccion>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
                {[
                  { valor: vigilancia.fallos_entrada, texto: "contraseñas mal puestas", sub: vigilancia.peor_cuenta ? `la que más, ${vigilancia.peor_cuenta} una cuenta` : "ninguna" },
                  {
                    valor: vigilancia.cuentas_frenadas + vigilancia.conexiones_frenadas,
                    texto: "frenados ahora",
                    sub: "5 fallos por cuenta o 20 por conexión en 15 min",
                  },
                  { valor: vigilancia.cuentas_nuevas, texto: "cuentas nuevas", sub: "altas por invitación, enlace o Google" },
                  { valor: vigilancia.errores, texto: "errores en la app", sub: "los ves en «Métricas»" },
                ].map(({ valor, texto, sub }) => (
                  <div key={texto} className="min-w-0">
                    <dt className="text-sm text-muted-foreground">{texto}</dt>
                    <dd className="text-2xl font-extrabold tabular-nums">{valor}</dd>
                    <dd className="text-sm text-muted-foreground">{sub}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-sm text-muted-foreground">
                Nadie puede probar contraseñas sin freno: a los 5 fallos esa cuenta espera 15 minutos. Aquí no se guardan emails ni
                direcciones, solo huellas, y se borran a las 24 horas.
              </p>
            </section>
          ) : null}

          {pendientes.length ? (
            <section id="altas" className="scroll-mt-24">
              <TituloSeccion>Piden darse de alta ({pendientes.length})</TituloSeccion>
              <ul className="flex flex-col gap-2">
                {pendientes.map((p) => (
                  <PeticionPendiente key={p.id} p={p} />
                ))}
              </ul>
            </section>
          ) : null}

          {esperando.length ? (
            <section>
              <TituloSeccion>Esperan a confirmar su correo ({esperando.length})</TituloSeccion>
              <p className="-mt-1 mb-3 text-sm text-muted-foreground">
                No tienes que hacer nada: en cuanto toquen el botón del correo, se crea solo y te llega el aviso para revisarlo. Si
                lo vuelven a pedir con otro correo y lo confirman, esta se cierra sola. A los dos días el botón caduca.
              </p>
              <ul className="flex flex-col gap-2">
                {esperando.map((p) => (
                  <PeticionPendiente key={p.id} p={p} esperando caducada={new Date(p.creada_en).getTime() < ahora - 48 * 3600_000} />
                ))}
              </ul>
            </section>
          ) : null}

          <section>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-xl leading-tight font-bold tracking-tight">Clubes y grupos</h2>
              <Button asChild size="sm" className="h-11">
                <Link href="/admin/clubes/nuevo">
                  <Plus />
                  Nuevo club
                </Link>
              </Button>
            </div>
            {clubes.length ? (
              <>
                <ul className="flex flex-col border-t border-tono/10">
                  {clubes.slice(0, 8).map((club) => {
                    const logo = urlDeFoto(club.logo_ruta, "pequena");
                    return (
                      <li key={club.id} className="border-b border-tono/10">
                        <Link href={`/admin/clubes/${club.id}`} className="flex min-h-16 items-center gap-3 py-2 hover:text-primary">
                          {logo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={logo} alt="" className="size-10 shrink-0 rounded-lg border border-tono/10 bg-background object-contain p-0.5" />
                          ) : (
                            <span aria-hidden="true" className="size-10 shrink-0 rounded-lg border border-tono/10" style={{ background: club.color }} />
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate font-bold">{club.nombre}</span>
                              {club.activo ? null : <Badge variant="aviso">Desactivado</Badge>}
                              {club.avisos_abiertos ? <Badge variant="aviso">{club.avisos_abiertos} avisos</Badge> : null}
                            </span>
                            <span className="block truncate text-sm text-muted-foreground">
                              {club.socios} {club.socios === 1 ? "persona" : "personas"} · {club.presidentes ? club.presidentes : "sin presidente todavía"} ·
                              /c/{club.slug}
                            </span>
                          </span>
                          <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                <Link href="/admin/clubes" className="mt-3 inline-flex min-h-11 items-center gap-1 font-semibold text-primary">
                  {clubes.length > 8 ? `Ver los ${clubes.length}, con filtros y en tabla` : "Ver en tabla, con filtros"}
                  <ChevronRight className="size-4" />
                </Link>
              </>
            ) : (
              <Vacio>Todavía no hay clubes.</Vacio>
            )}
          </section>
        </div>

        {/* A la derecha en el ordenador (debajo en el móvil): las herramientas y lo último que se ha hecho. */}
        <div className="flex min-w-0 flex-col gap-8">
          {parada ? null : (
            <section className="rounded-2xl border border-tono/10 bg-card p-4">
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <Wrench className="size-5 text-muted-foreground" />
                Modo actualización
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Antes de publicar cambios grandes: todos ven «Al ralentí» menos tú, y al apagarlo la pantalla de cada uno se recarga sola.
              </p>
              <BotonConHoja texto="Parar la app un rato" titulo="Parar la app un rato" className="mt-3 w-full">
                <Formulario
                  accion={modoActualizacionAdmin.bind(null, true)}
                  boton="Encender el modo actualización"
                  tamano="lg"
                  vaciar={false}
                  confirmar="¿Parar la app? Nadie podrá usarla hasta que lo apagues."
                >
                  <Campo etiqueta="Mensaje (opcional)" htmlFor="mensaje-parada">
                    <Input id="mensaje-parada" name="mensaje" maxLength={280} placeholder="Estamos poniendo Jauría a punto…" />
                  </Campo>
                  <Campo etiqueta="Volvemos en (minutos, opcional)" htmlFor="minutos-parada">
                    <Input id="minutos-parada" name="minutos" inputMode="numeric" maxLength={4} placeholder="30" />
                  </Campo>
                </Formulario>
                <Link href="/mantenimiento" target="_blank" className="font-semibold text-primary underline underline-offset-2">
                  Ver cómo se ve
                </Link>
              </BotonConHoja>
            </section>
          )}

          <section className="rounded-2xl border border-tono/10 bg-card p-4">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Euro className="size-5 text-muted-foreground" />
              Cómo te pagan
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Lo ve quien lleva cada club en «Plan del club», con botones para copiar, y va en los recordatorios. El Bizum sirve también para escribirte por
              WhatsApp.
            </p>
            <div className="mt-3">
              <Formulario accion={guardarCobroAdmin} boton="Guardar" variante="outline" vaciar={false}>
                <Campo etiqueta="Teléfono de Bizum" htmlFor="cobro-bizum">
                  <Input id="cobro-bizum" name="bizum" type="tel" inputMode="tel" maxLength={20} defaultValue={cobro.bizum ?? ""} />
                </Campo>
                <Campo etiqueta="Enlace de Revolut" htmlFor="cobro-revolut" ayuda="Como https://revolut.me/tunombre">
                  <Input id="cobro-revolut" name="revolut" inputMode="url" maxLength={120} defaultValue={cobro.revolut ?? ""} />
                </Campo>
              </Formulario>
            </div>
          </section>

          {process.env.NEXT_PUBLIC_FOTOS_URL ? (
            <section className="rounded-2xl border border-tono/10 bg-card p-4">
              <h2 className="text-lg font-bold">Fotos de antes al almacén nuevo</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Copia al almacén nuevo las fotos que se subieron antes del cambio y hace su versión pequeña. Va por tandas: pulsa hasta que diga «¡Todas!». Se
                puede repetir sin miedo.
              </p>
              <div className="mt-3">
                <Formulario accion={copiarFotosAdmin} boton="Copiar fotos" variante="outline" tamano="lg" vaciar={false} />
              </div>
            </section>
          ) : null}

          <section>
            <TituloSeccion>Lo último que se ha hecho</TituloSeccion>
            <p className="-mt-1 mb-3 text-sm text-muted-foreground">Desde la administración. Si ves algo que no has hecho tú, cambia tu contraseña y avisa.</p>
            {registro.length ? (
              <ol className="flex flex-col border-l-2 border-tono/10 text-sm">
                {registro.slice(0, 12).map((r, i) => (
                  <li key={i} className="relative pb-3 pl-4 last:pb-0">
                    <span aria-hidden="true" className="absolute top-1.5 -left-[5px] size-2 rounded-full bg-tono/40" />
                    <p className="font-semibold">{r.accion}</p>
                    <p className="text-muted-foreground">
                      {fechaCorta(r.creado_en)}, {hora(r.creado_en)} h · {r.quien}
                      {Object.values(r.detalle).filter((v) => typeof v === "string").length
                        ? ` · ${Object.values(r.detalle)
                            .filter((v) => typeof v === "string")
                            .join(" · ")}`
                        : ""}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <Vacio>Todavía no hay nada anotado.</Vacio>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

/** Una petición de «Crea tu club o grupo» sin atender, con sus dos botones. */
function PeticionPendiente({ p, esperando = false, caducada = false }: { p: PeticionAlta; esperando?: boolean; caducada?: boolean }) {
  return (
    <li className={esperando ? "rounded-xl border border-tono/10 bg-card p-4" : "rounded-xl border border-l-4 border-tono/10 border-l-primary bg-card p-4"}>
      <p className="flex flex-wrap items-center gap-2">
        <span className="font-bold">{p.nombre_club}</span>
        <Badge variant="neutro">{p.tipo === "grupo" ? "Grupo" : "Motoclub"}</Badge>
      </p>
      <p className="text-sm text-muted-foreground">
        {[p.localidad, p.provincia].filter(Boolean).join(", ") || "Sin localidad"} · {p.contacto_nombre} ·{" "}
        {[p.contacto_email, p.contacto_telefono].filter(Boolean).join(" · ")} · {fechaCorta(p.creada_en)}
      </p>
      {esperando ? (
        <p className="mt-1 text-sm">{caducada ? "No tocó el botón del correo y ya ha caducado: puedes descartarla." : "Aún no ha tocado el botón del correo."}</p>
      ) : null}
      {p.mensaje ? <p className="mt-2 text-sm whitespace-pre-line">{p.mensaje}</p> : null}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:max-w-sm">
        <Button asChild className="h-11" variant={esperando ? "outline" : "default"}>
          <Link href={`/admin/clubes/nuevo?peticion=${p.id}`}>Darlo de alta</Link>
        </Button>
        <Formulario accion={descartarPeticionAdmin.bind(null, p.id)} boton="Descartar" variante="outline" />
      </div>
    </li>
  );
}
