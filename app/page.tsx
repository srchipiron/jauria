import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Bell,
  Bike,
  CalendarDays,
  Camera,
  Check,
  Globe,
  IdCard,
  LocateFixed,
  MapPin,
  MessagesSquare,
  PenLine,
  Route,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Trophy,
  Users,
  Vote,
  Wallet,
  X,
} from "lucide-react";
import { FondoGenerico } from "@/components/fondo-generico";
import { InsigniaRango } from "@/components/insignia-rango";
import { LlamadaFija } from "@/components/llamada-fija";
import { Marca } from "@/components/marca";
import { LigaDeClubes } from "@/components/manada-piezas";
import { MovilDeMuestra } from "@/components/movil-de-muestra";
import type { ClubDeLiga } from "@/lib/manada";
import { Pie } from "@/components/pie";
import { Precios } from "@/components/precios";
import { TarjetaSalida, TituloSeccion, Vacio } from "@/components/tarjetas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ajustesManada } from "@/lib/ajustes-manada";
import { urlDeFoto } from "@/lib/fotos";
import { estadoAdmin, misClubes } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_SALIDA, type Club, type Salida } from "@/lib/tipos";

type ClubDeLista = Pick<Club, "id" | "slug" | "nombre" | "lema" | "localidad" | "provincia" | "color" | "logo_ruta" | "portada_ruta" | "tipo">;

// Cuántos clubes se enseñan de una vez. A partir de unos pocos aparece el buscador.
const TOPE = 24;
const CON_BUSCADOR_DESDE = 7;

// Lo que pasa hoy en el grupo de WhatsApp, Telegram o Facebook, y cómo queda en Jauría.
const COMPARATIVA = [
  { antes: "«¿Quién va el domingo?» se pierde entre 200 mensajes", ahora: "Lista de quién va, con plazas y un toque para apuntarse" },
  { antes: "El punto de encuentro, en un audio de hace tres días", ahora: "Mapa con el punto, la ruta GPX y botón para llegar" },
  { antes: "Las cuotas, en la libreta del tesorero", ahora: "Quién ha pagado, de un vistazo, y carné con QR" },
  { antes: "Las fotos de la ruta, desperdigadas en cien móviles", ahora: "Galería de cada salida y la moto del día" },
];

// La comparación sin trampa: lo que de verdad hacen los grupos de siempre. «medias»: se puede, pero mal o a mano.
type Valor = "si" | "medias" | "no";
const TABLA: { que: string; wa: Valor; tg: Valor; fb: Valor }[] = [
  { que: "Salidas con «me apunto», plazas y quién va", wa: "no", tg: "no", fb: "medias" },
  { que: "Punto de encuentro en el mapa y ruta GPX", wa: "no", tg: "no", fb: "no" },
  { que: "Ver por dónde va cada uno en la ruta", wa: "medias", tg: "medias", fb: "no" },
  { que: "Lo importante no se pierde entre mensajes", wa: "no", tg: "medias", fb: "medias" },
  { que: "Tu teléfono no lo ve todo el grupo", wa: "no", tg: "si", fb: "si" },
  { que: "Cuotas: quién ha pagado", wa: "no", tg: "no", fb: "no" },
  { que: "Carné de socio con QR", wa: "no", tg: "no", fb: "no" },
  { que: "Encuestas", wa: "si", tg: "si", fb: "si" },
  { que: "Web del club para captar gente", wa: "no", tg: "no", fb: "medias" },
  { que: "Puntos y rangos por salir a rodar", wa: "no", tg: "no", fb: "no" },
];

function Marca3({ v }: { v: Valor }) {
  if (v === "si") return <Check aria-label="Sí" className="mx-auto size-6 text-exito" />;
  if (v === "medias")
    return (
      <span aria-label="A medias" className="text-xl font-black text-amber-400">
        ~
      </span>
    );
  return <X aria-label="No" className="mx-auto size-5 text-destructive/80" />;
}

const FUNCIONES = [
  { Icono: CalendarDays, titulo: "Salidas con «me apunto»", texto: "Día, hora, plazas, tipo de moto y quién va." },
  { Icono: Route, titulo: "Mapa y ruta GPX", texto: "Punto de encuentro y ruta para el navegador." },
  { Icono: LocateFixed, titulo: "Ubicación en directo", texto: "Que nadie se quede atrás en la ruta." },
  { Icono: MessagesSquare, titulo: "Chat ordenado", texto: "General, de la junta y uno por salida." },
  { Icono: Vote, titulo: "Encuestas", texto: "Un voto por persona y el resultado claro." },
  { Icono: Wallet, titulo: "Cuotas", texto: "El tesorero marca quién ha pagado." },
  { Icono: IdCard, titulo: "Carné digital", texto: "Con QR, para descuentos y concentraciones." },
  { Icono: Bell, titulo: "Avisos", texto: "Sabes lo nuevo sin leer el chat entero." },
  { Icono: Camera, titulo: "Galería", texto: "Las fotos de cada salida, juntas." },
  { Icono: Trophy, titulo: "La Manada", texto: "Puntos y rangos por salir a rodar." },
  { Icono: Globe, titulo: "Web del club", texto: "Vuestra portada para captar gente nueva." },
  { Icono: ShieldCheck, titulo: "Privado de verdad", texto: "Cada club ve lo suyo y nada más." },
];

// Cómo se empieza: de pedir el club a salir a rodar.
const PASOS = [
  { Icono: PenLine, titulo: "Pide tu club o grupo", texto: "Rellena «Crea tu club o grupo»: nombre, localidad y quién lo lleva. En un día lo tenéis listo, con vuestro logo y vuestros colores." },
  { Icono: Send, titulo: "Invita por WhatsApp", texto: "Cada invitación es un enlace: se manda por WhatsApp y la persona entra en un minuto, sin tiendas de aplicaciones." },
  { Icono: Bike, titulo: "Y a rodar", texto: "Salidas con «me apunto», mapa y ruta, fotos, chat ordenado y puntos para La Manada." },
];

// Lo que pregunta casi todo el mundo antes de probarla. A la vista, sin desplegables.
const PREGUNTAS = [
  { p: "¿Cuánto cuesta?", r: "Nada hasta el 30 de abril de 2027. Después, los grupos de hasta 15 siguen gratis y los clubes pagan al año por Bizum o Revolut: 190 € hasta 50 socios. Si entráis antes, como fundadores, la mitad los dos primeros años (95 €)." },
  { p: "¿Hay que instalar algo de las tiendas?", r: "No. Se abre desde un enlace, como una web, y si queréis se pone en la pantalla de inicio con un toque, como una app más." },
  { p: "¿Es difícil para quien no se lleva bien con el móvil?", r: "Está pensada para eso: letra grande, botones grandes y todo a la vista, sin menús escondidos. Quien sabe usar WhatsApp sabe usar Jauría." },
  { p: "¿Quién ve mi teléfono?", r: "Solo quien organiza (la junta y los jefes de ruta), para localizarte en una salida. Los demás, solo si tú decides enseñarlo." },
  { p: "¿Dejamos el grupo de WhatsApp?", r: "No hace falta: seguid charlando allí si os gusta. Jauría es para organizar: salidas, quién va, cuotas, fotos y avisos, sin que se pierda nada." },
  { p: "¿Y nuestros datos?", r: "Guardados en Europa. Cada club ve lo suyo y nada más, y cualquiera puede irse del club o borrar su cuenta desde «Perfil»." },
  { p: "¿Sirve para un grupo de amigos sin junta?", r: "Sí: elegid «grupo» al crearlo. Sin cargos ni cuotas, y cualquiera puede proponer una salida." },
];

// Portada de Jauría. Quien ya ha entrado va directo a su club (es la pantalla que abre la app instalada).
export default async function Portada({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const mios = await misClubes();
  if (mios[0]) redirect(`/c/${mios[0].slug}/inicio`);
  if ((await estadoAdmin()) !== null) redirect("/admin");

  // Lo que se busca, sin signos que puedan romper el filtro.
  const q = ((await searchParams).q ?? "").replace(/[^\p{L}\p{N} .'-]/gu, "").trim().slice(0, 40);

  const supabase = await crearCliente();
  let consulta = supabase
    .from("clubes")
    .select("id, slug, nombre, lema, localidad, provincia, color, logo_ruta, portada_ruta, tipo", { count: "exact" })
    .order("nombre")
    .limit(TOPE);
  if (q) consulta = consulta.or(`nombre.ilike.%${q}%,localidad.ilike.%${q}%,provincia.ilike.%${q}%`);
  // A la vez: los clubes y la Liga de clubes del mes (solo datos de clubes).
  const [{ data, count }, { data: liga }, aj, { data: proximas }] = await Promise.all([
    consulta,
    supabase.rpc("liga_clubes", { p_mes: null }),
    ajustesManada(),
    supabase
      .from("salidas")
      .select(`${COLUMNAS_SALIDA}, clubes!inner(slug, nombre, color)`)
      .eq("abierta", true)
      .eq("oficial", true)
      .eq("estado", "programada")
      .gte("fecha", new Date().toISOString())
      .order("fecha")
      .limit(3),
  ]);
  const rutas = ((proximas ?? []) as unknown as (Salida & { clubes: { slug: string; nombre: string; color: string } })[]).map(({ clubes, ...salida }) => ({
    salida: salida as Salida,
    club: clubes,
  }));
  const mes = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", month: "long" }).format(new Date());
  const clubes = (data ?? []) as ClubDeLista[];
  const total = count ?? clubes.length;

  return (
    <div className="fondo-club">
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-14 px-5 py-6 lg:max-w-6xl lg:gap-24 lg:px-10">
        <header className="flex items-center justify-between gap-4">
          <Marca />
          <nav aria-label="Secciones" className="hidden items-center gap-6 font-semibold text-foreground/80 lg:flex">
            <a href="#como" className="hover:text-primary">
              Cómo funciona
            </a>
            <a href="#manada" className="hover:text-primary">
              La Manada
            </a>
            <a href="#clubes" className="hover:text-primary">
              Clubes
            </a>
            <a href="#precios" className="hover:text-primary">
              Precios
            </a>
            <a href="#preguntas" className="hover:text-primary">
              Preguntas
            </a>
          </nav>
          <div className="flex gap-2">
            <Button asChild size="sm" className="hidden lg:inline-flex">
              <Link href="/crear">Crea tu club o grupo</Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="hidden sm:inline-flex">
              <Link href="/rutas">Rutas abiertas</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/entrar">Entrar</Link>
            </Button>
          </div>
        </header>

        {/* Lo primero que se ve */}
        <section className="aparece relative lg:grid lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-14">
          <div>
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 font-bold text-primary">
            <span className="size-2 animate-pulse rounded-full bg-primary" />
            Para motoclubs, grupos y amigos que salen en moto
          </p>
          <h1 className="titular text-[3.35rem] sm:text-7xl">
            Sal del grupo de WhatsApp. <span className="tinta block">Rueda en Jauría.</span>
          </h1>
          <p className="mt-5 text-xl leading-relaxed text-foreground/90">
            Salidas, encuestas, cuotas, carné y chat en una app hecha para moteros. Fácil como WhatsApp, pero con todo en su sitio.
          </p>
          <div id="cta-principal" className="mt-7 flex flex-col gap-3 lg:flex-row">
            <Button asChild size="lg" className="h-16 text-xl lg:px-8">
              <Link href="/crear">
                Crea tu club o grupo
                <ArrowRight className="size-6!" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="lg:h-16">
              <Link href="/entrar">Ya soy de uno: entrar</Link>
            </Button>
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-foreground/85">
            {["Sin instalar nada de tiendas", "Se entra con un enlace", "Tus datos, en Europa"].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Check className="size-5 text-primary" />
                {t}
              </li>
            ))}
          </ul>
          </div>
          {/* En el móvil, el mismo móvil de muestra, más pequeño, para que se vea cómo es antes de leer nada más. */}
          <div className="relative mt-8 h-[25rem] overflow-visible lg:hidden">
            <div className="origin-top scale-[0.66]">
              <div className="flota">
                <MovilDeMuestra />
              </div>
            </div>
          </div>
          <div className="flota hidden lg:block">
            <MovilDeMuestra />
          </div>
        </section>

        {/* Frente a lo que usan hoy los clubes: grupos de WhatsApp, Telegram o Facebook */}
        <section>
          <TituloSeccion>Frente a tu grupo de siempre</TituloSeccion>
          <p className="mb-4 text-lg text-foreground/85">
            WhatsApp, Telegram y Facebook están bien para charlar. Para llevar un club o un grupo de rutas, se quedan cortos.
          </p>
          {/* Una sola tabla, que en el móvil también cabe: la cosa a la izquierda y cómo lo hace cada uno. */}
          <div className="mb-6 overflow-hidden rounded-2xl border border-white/[0.06]">
            <table className="w-full text-base lg:text-lg">
              <thead>
                <tr className="text-left text-muted-foreground">
                  <th className="py-3 pl-3 font-bold lg:pl-5">Qué necesita un club o un grupo</th>
                  {["WhatsApp", "Telegram", "Facebook"].map((app) => (
                    <th key={app} className="w-[3.3rem] px-0.5 py-3 text-center text-[0.68rem] font-bold sm:w-28 sm:text-base lg:w-36">
                      {app}
                    </th>
                  ))}
                  <th className="w-[3.5rem] bg-primary/15 px-0.5 py-3 text-center text-[0.8rem] font-black text-primary sm:w-28 sm:text-base lg:w-36">Jauría</th>
                </tr>
              </thead>
              <tbody>
                {TABLA.map(({ que, wa, tg, fb }) => (
                  <tr key={que} className="border-t border-white/[0.06] odd:bg-white/[0.02]">
                    <td className="py-2.5 pr-1 pl-3 leading-snug font-semibold lg:py-3 lg:pl-5">{que}</td>
                    {[wa, tg, fb].map((v, i) => (
                      <td key={i} className="py-2.5 text-center lg:py-3">
                        <Marca3 v={v} />
                      </td>
                    ))}
                    <td className="bg-primary/10 py-2.5 text-center lg:py-3">
                      <Marca3 v="si" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="-mt-3 mb-6 text-sm text-muted-foreground">
            <Check className="inline size-4 text-exito" /> sí · <span className="font-bold text-amber-400">~</span> a medias · <X className="inline size-4 text-destructive" /> no
          </p>
          {/* El antes y el ahora: en el ordenador, debajo de la tabla (en el móvil la tabla ya lo dice). */}
          <ul className="hidden gap-3 lg:grid lg:grid-cols-2">
            {COMPARATIVA.map(({ antes, ahora }) => (
              <li key={antes} className="canto overflow-hidden rounded-2xl">
                <p className="flex items-start gap-3 border-b border-white/5 px-4 py-3 text-muted-foreground">
                  <X className="mt-0.5 size-5 shrink-0 text-destructive" />
                  <span className="line-through decoration-white/25">{antes}</span>
                </p>
                <p className="flex items-start gap-3 px-4 py-3 text-lg font-semibold">
                  <Check className="mt-0.5 size-6 shrink-0 text-exito" />
                  {ahora}
                </p>
              </li>
            ))}
          </ul>
        </section>

        {/* Cómo se empieza */}
        <section id="como" className="scroll-mt-6">
          <TituloSeccion>Empezar es así de fácil</TituloSeccion>
          <ol className="grid gap-3 lg:grid-cols-3 lg:gap-5">
            {PASOS.map(({ Icono, titulo, texto }, i) => (
              <li key={titulo} className="canto relative flex gap-4 overflow-hidden rounded-2xl p-4 lg:block lg:p-5">
                <span aria-hidden="true" className="titular absolute -top-2 right-3 text-8xl text-white/[0.06]">
                  {i + 1}
                </span>
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-[0_0_25px_-8px_var(--primary)]">
                  <Icono className="size-6" />
                </span>
                <div className="relative min-w-0">
                  <p className="text-xl font-black lg:mt-3">
                    <span className="sr-only">Paso {i + 1}: </span>
                    {titulo}
                  </p>
                  <p className="mt-1 text-foreground/85">{texto}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* La Manada: lo que engancha. Los rangos como en un videojuego. */}
        <section id="manada" className="canto asfalto relative scroll-mt-6 overflow-hidden rounded-3xl p-5 lg:p-10">
          <div aria-hidden="true" className="absolute -top-24 -right-24 size-72 rounded-full bg-primary/20 blur-3xl" />
          <div className="relative lg:grid lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-10">
            <div>
              <p className="text-sm font-bold tracking-widest text-primary uppercase">La Manada</p>
              <h2 className="titular mt-1 text-4xl lg:text-6xl">Cada salida suma</h2>
              <p className="mt-3 text-lg text-foreground/85">
                Puntos por ir, por los kilómetros, por organizar y por llegar a la hora. Siete rangos, de {aj.rangos[0]?.nombre} a {aj.rangos.at(-1)?.nombre}, una liga cada
                temporada y un carné de socio que brilla al moverlo.
              </p>
              <ul className="mt-4 flex flex-col gap-2 text-foreground/90">
                {["Sin trampas: las rutas inventadas no puntúan", "Retos del mes y tu rival a la vista", "Liga entre clubes por kilómetros"].map((x) => (
                  <li key={x} className="flex items-center gap-2">
                    <Check className="size-5 shrink-0 text-primary" />
                    {x}
                  </li>
                ))}
              </ul>
            </div>
            <ul className="mt-6 grid grid-cols-4 gap-x-2 gap-y-4 sm:grid-cols-7 lg:mt-0 lg:grid-cols-4 xl:grid-cols-7" aria-label="Los rangos de La Manada">
              {aj.rangos.map((r) => (
                <li key={r.nivel} className="flex flex-col items-center gap-1 text-center">
                  <InsigniaRango rango={r} className="size-16 drop-shadow-[0_6px_14px_rgba(0,0,0,0.6)]" />
                  <span className="text-xs leading-tight font-bold" style={{ color: r.color }}>
                    {r.nombre}
                  </span>
                  <span className="text-[0.7rem] text-muted-foreground tabular-nums">{r.desde.toLocaleString("es-ES")}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Club o grupo */}
        <section>
          <TituloSeccion>Para los dos</TituloSeccion>
          <div className="grid gap-3 lg:grid-cols-2 lg:gap-5">
            {[
              {
                Icono: ShieldCheck,
                titulo: "Motoclubs",
                texto: "Presidente, junta, jefes de ruta y socios, cada uno con lo suyo. Cuotas, carné, noticias para socios y la web del club.",
                href: "/crear?tipo=club",
              },
              {
                Icono: Users,
                titulo: "Grupos de amigos",
                texto: "Sin cargos ni cuotas: tenéis nombre y logo, y cualquiera propone una salida. Lo justo para quedar y rodar.",
                href: "/crear?tipo=grupo",
              },
            ].map(({ Icono, titulo, texto, href }) => (
              <Link key={titulo} href={href} className="canto group flex gap-4 rounded-2xl p-5 transition-transform active:scale-[0.99]">
                <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                  <Icono className="size-7" />
                </span>
                <span className="min-w-0">
                  <span className="titular block text-3xl not-italic">{titulo}</span>
                  <span className="mt-1 block text-foreground/85">{texto}</span>
                  <span className="mt-3 inline-flex items-center gap-1 font-bold text-primary">
                    Lo quiero
                    <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" />
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Todo lo que trae */}
        <section>
          <TituloSeccion>Todo lo que trae</TituloSeccion>
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            {FUNCIONES.map(({ Icono, titulo, texto }) => (
              <li key={titulo} className="canto rounded-2xl p-4">
                <Icono className="size-8 text-primary" />
                <p className="mt-2 text-lg leading-tight font-bold">{titulo}</p>
                <p className="mt-1 text-muted-foreground">{texto}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Los clubes que ya están */}
        <section>
          <TituloSeccion id="clubes">Ya ruedan en Jauría</TituloSeccion>
          {rutas.length ? (
            <div className="mb-6">
              <p className="mb-3 text-lg font-bold">Próximas rutas abiertas: puedes ir aunque no seas del club</p>
              <ul className="grid gap-4 lg:grid-cols-3">
                {rutas.map(({ salida, club }) => (
                  <li key={salida.id} className="flex flex-col gap-1.5" style={{ "--primary": club.color } as React.CSSProperties}>
                    <span className="flex items-center gap-2 font-semibold text-foreground/85">
                      <span aria-hidden="true" className="size-2.5 rounded-full bg-primary" />
                      {club.nombre}
                    </span>
                    <TarjetaSalida salida={salida} href={`/c/${club.slug}/salida/${salida.id}`} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <Link href="/rutas" className="canto group flex items-center gap-4 rounded-2xl p-4 hover:border-primary/60">
              <Route className="size-9 shrink-0 text-primary" />
              <span>
                <span className="block text-lg font-black">Rutas abiertas</span>
                <span className="block text-muted-foreground">Las salidas de todos los clubes, en el mapa y por provincia.</span>
              </span>
            </Link>
            <Link href="/clubes" className="canto group flex items-center gap-4 rounded-2xl p-4 hover:border-primary/60">
              <MapPin className="size-9 shrink-0 text-primary" />
              <span>
                <span className="block text-lg font-black">Mapa de clubes</span>
                <span className="block text-muted-foreground">Busca los clubes y grupos de tu provincia.</span>
              </span>
            </Link>
          </div>

          {total >= CON_BUSCADOR_DESDE || q ? (
            <form action="/#clubes" className="mb-3 flex gap-2">
              <Input name="q" type="search" defaultValue={q} placeholder="Busca por nombre o localidad" aria-label="Buscar club" />
              <Button type="submit" variant="outline" aria-label="Buscar">
                <Search />
              </Button>
            </form>
          ) : null}

          {clubes.length ? (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {clubes.map((club) => {
                const portada = urlDeFoto(club.portada_ruta, "pequena");
                const logo = urlDeFoto(club.logo_ruta, "pequena");
                return (
                  // Cada tarjeta lleva el color y la imagen de su club.
                  <li key={club.id} style={{ "--primary": club.color } as React.CSSProperties}>
                    <Link
                      href={`/c/${club.slug}`}
                      className="aparece group relative isolate flex h-44 flex-col justify-end overflow-hidden rounded-2xl border border-white/10 p-4 outline-none transition-transform hover:border-primary/70 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.99]"
                    >
                      {portada ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={portada} alt="" loading="lazy" className="absolute inset-0 -z-20 size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                      ) : (
                        <FondoGenerico className="absolute inset-0 -z-20 transition-transform duration-500 group-hover:scale-105" />
                      )}
                      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/60 to-transparent" />
                      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-primary" />
                      <span className="absolute top-3 right-3 rounded-full bg-background/70 px-2.5 py-0.5 text-sm font-bold backdrop-blur">
                        {club.tipo === "grupo" ? "Grupo" : "Motoclub"}
                      </span>
                      <span className="flex items-end gap-3">
                        {logo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={logo} alt="" loading="lazy" className="size-12 shrink-0 rounded-xl border border-white/15 bg-background/70 object-contain p-0.5" />
                        ) : null}
                        <span className="min-w-0">
                          <span className="titular block text-3xl drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">{club.nombre}</span>
                          {club.localidad || club.provincia ? (
                            <span className="mt-1 flex items-center gap-1 font-medium text-foreground/90">
                              <MapPin className="size-4 shrink-0 text-primary" />
                              <span className="truncate">{[club.localidad, club.provincia].filter(Boolean).join(" · ")}</span>
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Vacio>{q ? `No hay ningún club que coincida con «${q}».` : "Todavía no hay clubes."}</Vacio>
          )}

          {total > clubes.length ? (
            <p className="mt-3 text-muted-foreground">
              Se enseñan {clubes.length} de {total} clubes. Usa el buscador para encontrar el tuyo.
            </p>
          ) : null}
          {q ? (
            <Link href="/#clubes" className="mt-3 inline-block font-semibold text-primary">
              Ver todos los clubes
            </Link>
          ) : null}
        </section>

        {/* La Liga de clubes: los clubes que más ruedan este mes. Pica a los clubes y enseña que esto se usa. */}
        {(liga ?? []).length ? (
          <section>
            <TituloSeccion>Liga de clubes de {mes}</TituloSeccion>
            <p className="-mt-2 mb-3 text-lg text-foreground/85">Los clubes y grupos de Jauría que más ruedan, por kilómetros por cabeza.</p>
            <div className="lg:max-w-3xl">
              <LigaDeClubes clubes={(liga ?? []) as ClubDeLiga[]} />
            </div>
          </section>
        ) : null}

        {/* Precios: el año gratis y los planes, a la vista */}
        <section id="precios" className="scroll-mt-6">
          <TituloSeccion>Lo que cuesta</TituloSeccion>
          <Precios />
        </section>

        {/* Lo que pregunta todo el mundo */}
        <section id="preguntas" className="scroll-mt-6">
          <TituloSeccion>Preguntas de siempre</TituloSeccion>
          <dl className="grid gap-3 lg:grid-cols-2 lg:gap-4">
            {PREGUNTAS.map(({ p, r }) => (
              <div key={p} className="canto rounded-2xl p-5">
                <dt className="text-lg font-black">{p}</dt>
                <dd className="mt-1 text-foreground/85">{r}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Remate */}
        <section id="remate" className="canto asfalto rounded-3xl p-6 text-center lg:p-14">
          <h2 className="titular text-4xl">¿Lo probáis en el club?</h2>
          <p className="mt-3 text-lg text-foreground/85">Cuéntanos quiénes sois y en un día os la dejamos lista, con vuestro logo y vuestros colores.</p>
          <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:justify-center">
            <Button asChild size="lg" className="lg:px-10">
              <Link href="/crear">Crea tu club o grupo</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/instalar">
                <Smartphone />
                Cómo se instala en el móvil
              </Link>
            </Button>
          </div>
        </section>

        <footer className="mt-auto flex flex-col gap-2 pt-4 text-center text-muted-foreground">
          <span>Jauría · la app para rodar en grupo</span>
          <Pie />
        </footer>
      </main>
      <LlamadaFija arriba="cta-principal" abajo="remate" />
    </div>
  );
}
