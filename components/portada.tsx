import { enAnioGratis } from "@/lib/planes";
import { sitioPublico } from "@/lib/seo";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import {
  ArrowRight,
  Check,
  Download,
  MapPin,
  Search,
  Smartphone,
  X,
} from "lucide-react";
import { FondoGenerico } from "@/components/fondo-generico";
import { GrupoDeMuestra } from "@/components/grupo-de-muestra";
import { InsigniaRango } from "@/components/insignia-rango";
import { LlamadaFija } from "@/components/llamada-fija";
import { Marca } from "@/components/marca";
import { LigaDeClubes } from "@/components/manada-piezas";
import { MovilDeMuestra } from "@/components/movil-de-muestra";
import type { ClubDeLiga } from "@/lib/manada";
import { Pie } from "@/components/pie";
import { Precios } from "@/components/precios";
import { LoQueTrae } from "@/components/lo-que-trae";
import { MedirPortada } from "@/components/medir-embudo";
import { TablaFrente, type GrupoFrente } from "@/components/tabla-frente";
import { formaPequena } from "@/lib/gpx";
import { TrazadoRuta } from "@/components/trazado-ruta";
import { TarjetaSalida, TituloSeccion, Vacio } from "@/components/tarjetas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { leerAjustes } from "@/lib/ajustes-manada";
import { urlDeFoto } from "@/lib/fotos";
import { COLUMNAS_SALIDA, type Club, type Salida } from "@/lib/tipos";
import { tinta } from "@/lib/utils";

type ClubDeLista = Pick<Club, "id" | "slug" | "nombre" | "lema" | "localidad" | "provincia" | "color" | "logo_ruta" | "portada_ruta" | "tipo">;

// Cuántos clubes se enseñan de una vez. A partir de unos pocos aparece el buscador.
const TOPE = 24;
const CON_BUSCADOR_DESDE = 7;

// Lo que pasa hoy en el grupo de WhatsApp, Telegram o Facebook, y cómo queda en Jauría.
const COMPARATIVA = [
  { antes: "«¿Quién va el domingo?» se pierde entre 200 mensajes", ahora: "Lista de quién va, con plazas y un toque para apuntarse" },
  { antes: "El punto de encuentro, en un audio de hace tres días", ahora: "Mapa con el punto, la ruta (GPX o dibujada a dedo) y botón para llegar" },
  { antes: "Las cuotas en una libreta y los tickets en un sobre", ahora: "Quién ha pagado, y las cuentas del club con la foto de cada ticket" },
  { antes: "Las fotos de la ruta, desperdigadas en cien móviles", ahora: "Galería de cada salida y la moto del día" },
];

// La comparación sin trampa: lo que de verdad hacen los grupos de siempre. «medias»: se puede, pero mal o a mano.
// Por apartados; «fuerte» son las que se ven primero en el móvil (lo que ningún grupo hace y más se usa).
const TABLA: GrupoFrente[] = [
  {
    titulo: "En la salida",
    filas: [
      { que: "Salidas con «me apunto», plazas y quién va", wa: "no", tg: "no", fb: "medias", fuerte: true },
      { que: "Salidas con otros clubes, cada uno se apunta desde el suyo", wa: "no", tg: "no", fb: "medias" },
      { que: "Punto de encuentro en el mapa y ruta GPX", wa: "no", tg: "no", fb: "no", fuerte: true },
      { que: "Los bares y ventas de siempre, con un toque", wa: "no", tg: "no", fb: "no" },
      { que: "Quién abre, quién cierra y quién falta en ruta", wa: "no", tg: "no", fb: "no", fuerte: true },
      { que: "Ver por dónde va cada uno en la ruta", wa: "medias", tg: "medias", fb: "no" },
      { que: "El tiempo en la ruta, a la hora en que pasáis", wa: "no", tg: "no", fb: "no" },
      { que: "La salida a mano aunque no haya cobertura", wa: "medias", tg: "medias", fb: "no" },
      { que: "Gravilla y obras en el mapa, que se quitan solas", wa: "medias", tg: "medias", fb: "no" },
      { que: "Cortes de la DGT y tramos de riesgo para motos en vuestra ruta", wa: "no", tg: "no", fb: "no" },
      { que: "Gasolineras de la ruta con el precio de hoy", wa: "no", tg: "no", fb: "no" },
      { que: "Cuánto sube y baja la ruta, con su perfil", wa: "no", tg: "no", fb: "no" },
    ],
  },
  {
    titulo: "En el grupo",
    filas: [
      { que: "Lo importante no se pierde entre mensajes", wa: "no", tg: "medias", fb: "medias", fuerte: true },
      { que: "El móvil avisa de la salida nueva, no de cada «jaja»", wa: "no", tg: "medias", fb: "medias" },
      { que: "Tu teléfono no lo ve todo el grupo", wa: "no", tg: "si", fb: "si" },
      { que: "Encuestas", wa: "si", tg: "si", fb: "si" },
      { que: "Puntos y rangos por salir a rodar", wa: "no", tg: "no", fb: "no" },
    ],
  },
  {
    titulo: "En el club",
    filas: [
      { que: "Cuotas: quién ha pagado", wa: "no", tg: "no", fb: "no", fuerte: true },
      { que: "Cuentas del club con sus tickets, y a Excel", wa: "no", tg: "no", fb: "no" },
      { que: "Libro de actas y de socios, como pide la ley", wa: "no", tg: "no", fb: "no" },
      { que: "Carné de socio con QR", wa: "no", tg: "no", fb: "no" },
      { que: "Web del club para captar gente", wa: "no", tg: "no", fb: "medias" },
    ],
  },
  {
    titulo: "Tu moto y tus datos",
    filas: [
      { que: "Aviso de ITV, seguro y carné antes de que caduquen", wa: "no", tg: "no", fb: "no", fuerte: true },
      { que: "Cartel de moto robada, listo en un toque", wa: "no", tg: "no", fb: "no" },
      { que: "Te llevas tus datos a Excel cuando quieras", wa: "medias", tg: "medias", fb: "medias" },
    ],
  },
];

const FUNCIONES = [
  { titulo: "Salidas con «me apunto»", texto: "Día, hora, plazas, tipo de moto, quién va y lista de espera si se llena." },
  { titulo: "Mapa y ruta", texto: "Punto de encuentro y ruta: la subes en GPX, la dibujas tocando el mapa, pides que te proponga una vuelta de los km que quieras, o repites con un toque una de otras veces. Mapa con relieve, número de cada carretera y foto aérea, y botones para llegar con Google Maps, Waze o Apple Maps, o para seguir la ruta entera con Google Maps." },
  { titulo: "Chat ordenado", texto: "General, de la junta, uno por salida y comentarios en las noticias." },
  { titulo: "Ranking", texto: "Puntos, rangos, retos del mes, más de 40 logros y ligas entre clubes y entre grupos." },
  { titulo: "Cuotas, cuentas, libros y carné", texto: "Quién ha pagado, las cuentas con la foto de cada ticket, el libro de actas y el de socios al día, carné con QR, descuentos en comercios y los papeles del club. Cuotas, cuentas y libros, solo en clubes; el carné, también en grupos." },
  { titulo: "Web del club", texto: "Vuestra portada con salidas abiertas, noticias, galería y «Quiero unirme», que se rellena paso a paso. O, si lo preferís, club privado: solo os veis los de dentro." },
  { titulo: "En ruta", texto: "Ubicación en directo de quien la comparte, «Estoy aquí» al llegar, pedir parada, avisar de un problema y «Ya estoy en casa»." },
  { titulo: "Quién abre y quién cierra", texto: "Guía, escoba, botiquín y mecánico en cada salida, y una pantalla para quien la lleva con quién falta, quién no tiene señal y quién se ha quedado atrás." },
  { titulo: "El tiempo de la ruta", texto: "Lluvia, viento, frío o calor por tramos, a la hora en que pasáis por cada sitio. Y la víspera, el recordatorio avisa si va a llover." },
  { titulo: "Radio del grupo", texto: "Mensajes de voz en la salida y acceso directo a vuestra llamada de WhatsApp o a BT Talk." },
  { titulo: "Inscripciones", texto: "Para concentraciones y eventos: plazas, precio, talla de camiseta, quién ha pagado y lista en Excel." },
  { titulo: "Con otros clubes", texto: "Invitas a otro club o grupo a tu salida y su gente se apunta desde su Jauría; y a una salida abierta de otros vas con un «Voy». Y un calendario público de concentraciones, mes a mes." },
  { titulo: "Noticias y encuestas", texto: "Noticias con fotos y «Lo he leído», y encuestas con el resultado claro." },
  { titulo: "Galería", texto: "Las fotos de cada salida juntas, y se vota la moto del día." },
  { titulo: "Mi taller", texto: "Cada uno apunta lo que hace a su moto y le avisa de ITV, seguro, carné y revisiones, con el teléfono de la grúa a mano y, si se la roban, el cartel para compartir. Solo lo ve él." },
  { titulo: "Avisos", texto: "Lo nuevo sale en la campana, en el móvil aunque tengas la app cerrada y, si quieres, por correo. Solo de lo que tú elijas; si cambian la hora o el sitio de la salida a la que vas, te enteras siempre." },
  { titulo: "Con local o sin él", texto: "Encendéis solo lo que usáis: sede abierta o cerrada con aviso en el móvil, nevera con lo que debe cada uno, el material y quién se lo ha llevado, normas con puntos en el carné y buzón anónimo para la junta. Lo apagado no sale." },
  { titulo: "Cada club, lo suyo", texto: "Lo de un club no lo ven los demás." },
];

// En la carretera: lo que hace Jauría para que el grupo vuelva entero. Por orden, de la víspera a casa.
const RUTA = [
  { titulo: "La víspera", texto: "El recordatorio de la tarde antes avisa si va a llover o a soplar en la ruta, y dónde. Y cada uno tiene su repaso «Antes de salir»: ruedas, luces, depósito y papeles." },
  { titulo: "Los papeles, al día", texto: "Mi taller avisa un mes antes de que caduquen la ITV, el seguro o el carné. Si algo vence antes de la salida, lo dice en rojo." },
  { titulo: "Cada uno sabe su sitio", texto: "Quien lleva la salida reparte quién abre, quién cierra, quién lleva el botiquín y quién entiende de mecánica." },
  { titulo: "Quién falta, de un vistazo", texto: "Quien lleva la salida ve en una pantalla quién no ha llegado, quién se ha quedado sin señal y quién va lejos del grupo, con un botón para llamarle." },
  { titulo: "Nadie se pierde por detrás", texto: "Si alguien se para o se desvía, al que cierra el grupo le vibra el móvil y le sale en rojo quién es y dónde dio señal por última vez." },
  { titulo: "Sin cobertura, también", texto: "La víspera, el móvil guarda la hoja de ruta de la salida: la hora, las paradas, el dibujo de la ruta y a quién llamar. Si en la sierra no hay red, sale igual." },
  { titulo: "La gravilla, avisada", texto: "Quien se encuentra gravilla, obras, aceite o animales lo marca en el mapa con una nota y, si quiere, una foto. Sale en el mapa de la salida y en el directo si la ruta pasa cerca, y se quita solo en uno a tres días." },
  { titulo: "Lo que dice la DGT", texto: "En la salida salen las obras, cortes, accidentes o niebla que tiene la DGT cerca de vuestra ruta, los tramos de riesgo para motos por los que pasáis y los radares fijos." },
  { titulo: "Dónde repostar", texto: "La salida enseña las gasolineras que hay por vuestra ruta, con el precio de hoy, si abren 24 horas y un aviso si hay un tramo largo sin ninguna. Nadie se queda seco en la sierra." },
  { titulo: "Si pasa algo", texto: "«Tengo un problema en ruta» manda tu ubicación al grupo y deja a un toque la grúa de tu seguro y el 112." },
];

// Cómo se empieza: de crearlo a salir a rodar. Es lo que pasa de verdad al entrar («¿Cuándo salís?», en el inicio).
const PASOS = [
  { titulo: "Di quiénes sois", texto: "El nombre, el pueblo y tu correo. Te llega un mensaje con un botón: lo tocas y ya estás dentro, al mando." },
  { titulo: "Pon el día y el sitio", texto: "«El domingo a las nueve, en la gasolinera.» Con eso sale la primera salida y el mensaje para vuestro grupo de WhatsApp, ya escrito." },
  { titulo: "Y que se apunten", texto: "Abren el mensaje, ponen su nombre y tocan «Voy», sin crearse cuenta. Quien quiera la ruta, el chat y los avisos, se la crea ahí mismo." },
];

// Lo que pregunta casi todo el mundo antes de probarla. A la vista, sin desplegables.
// Es una función: el precio cambia solo el 1 de mayo de 2027 (si fuera una lista fija, se quedaría con el texto viejo).
// Lo que sale en Google al buscar «app para motoclub» o «app para grupo motero».
// Dónde está Jauría en redes (@jauriamoto en todas). TikTok, cuando se confirme.
const REDES = [
  ["Instagram", "https://www.instagram.com/jauriamoto/"],
  ["Facebook", "https://www.facebook.com/jauriamoto"],
  ["YouTube", "https://www.youtube.com/@jauriamoto"],
  ["Telegram", "https://t.me/jauriamoto"],
  ["X", "https://x.com/jauriamoto"],
] as const;

/** Lo que leen Google y compañía de la portada: quiénes somos, qué es la app y las preguntas frecuentes. */
function DatosDeLaPortada() {
  const sitio = sitioPublico();
  const datos = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${sitio}/#jauria`, name: "Jauría", url: `${sitio}/`, logo: `${sitio}/iconos/icono-512.png`, email: "hola@jauria.club" },
      { "@type": "WebSite", name: "Jauría", url: `${sitio}/`, inLanguage: "es-ES", publisher: { "@id": `${sitio}/#jauria` } },
      {
        "@type": "SoftwareApplication",
        name: "Jauría",
        applicationCategory: "SportsApplication",
        operatingSystem: "Android, iOS, web",
        url: `${sitio}/`,
        description: "La app para motoclubs y grupos moteros: salidas, rutas, chat, avisos, ubicación en directo, web del club y ranking.",
        offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
        publisher: { "@id": `${sitio}/#jauria` },
      },
      {
        "@type": "FAQPage",
        mainEntity: preguntas().map(({ p, r }) => ({ "@type": "Question", name: p, acceptedAnswer: { "@type": "Answer", text: r } })),
      },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datos).replace(/</g, "\\u003c") }} />;
}

const preguntas = () => [
  {
    p: "¿Cuánto cuesta?",
    r: enAnioGratis()
      ? "Nada hasta el 30 de abril de 2027. Después, hasta 15 personas sigue gratis; un grupo de amigos de hasta 50 paga 39 € al año y un club de hasta 50 socios, 99 € (la mitad si entrasteis antes, como fundadores). Se paga una vez al año, por Bizum o Revolut."
      : "Hasta 15 personas, gratis siempre. Un grupo de amigos de hasta 50 paga 39 € al año y un club de hasta 50 socios, 99 €, y el primer mes lo probáis con todo sin pagar. Se paga una vez al año, por Bizum o Revolut.",
  },
  { p: "¿Cada socio tiene que pagar algo?", r: "No. La paga el club, una vez al año, y entra todo el mundo. Nadie tiene que sacarse una suscripción para él solo." },
  { p: "¿Hay que instalar algo de las tiendas?", r: "No. Se abre desde un enlace, como una web, y si queréis se pone en la pantalla de inicio con un toque, como una app más. En Android, además, hay app para descargar: comparte tu ubicación en ruta aunque bloquees el móvil, lo de dentro se actualiza solo y la monta GitHub a partir de nuestro código público, para que cualquiera pueda comprobar qué hace." },
  { p: "¿Me entero sin abrir la app?", r: "Sí. El móvil te avisa de una salida nueva, un mensaje o una noticia aunque tengas Jauría cerrada, y solo de lo que tú elijas: sin pitidos por cada «jaja» del grupo." },
  { p: "¿Cómo entra la gente?", r: "Para una quedada normal, quien lleva el grupo manda el mensaje de la salida y, para decir «Voy», basta con poner el nombre. Si lleva inscripción o plazas contadas, hace falta cuenta. Y para estar dentro, con el chat, la ruta y los avisos, les pasáis el enlace del club por WhatsApp. Lo abren, tocan «Continuar con Google» y ya están dentro, sin inventarse otra contraseña. Quien no use Google, con su email." },
  { p: "¿Es difícil para quien no se lleva bien con el móvil?", r: "Está pensada para eso: letra grande, botones grandes y todo a la vista, sin menús escondidos." },
  { p: "¿Quién ve mi teléfono?", r: "Solo quien organiza (la junta y los jefes de ruta), para localizarte en una salida. Los demás, solo si tú decides enseñarlo." },
  { p: "¿Dejamos el grupo de WhatsApp?", r: "No hace falta: seguid charlando allí si os gusta. Jauría es para organizar: salidas, quién va, cuotas, fotos y avisos, sin que se pierda nada." },
  { p: "¿Y nuestros datos?", r: "Guardados en Europa. Cada club ve lo suyo y nada más. Y son vuestros: desde «Perfil» cada uno descarga todo lo suyo (Mi taller, salidas, puntos) en un archivo que abre Excel, se va del club o borra su cuenta." },
  { p: "¿Y si un día Jauría cierra?", r: "No os quedáis sin nada: cada uno se lleva lo suyo con «Descargar mis datos» y la junta saca socios, cuotas y cuentas a Excel cuando quiera." },
  { p: "¿Sirve para un grupo de amigos sin junta?", r: "Sí: elegid «grupo» al crearlo. Sin cargos ni cuotas, y cualquiera puede proponer una salida." },
];

/** La portada es la misma para todos: se pregunta siempre como cualquiera de fuera, sin mirar quién la abre. */
const sinSesion = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

/** La Liga de clubes o de grupos del mes, como la ve cualquiera de fuera. */
const liga = async (tipo: "club" | "grupo") => {
  const { data, error } = await sinSesion().rpc("liga_clubes", { p_mes: null, p_tipo: tipo });
  return error ? null : data;
};

const SEMANA = 7 * 86_400_000;
// El 1/1/1970 fue jueves: sumando 3 días (y 1 hora, la de España en invierno) las semanas empiezan el lunes a las 0:00.
const DESFASE = 3 * 86_400_000 + 3_600_000;
const semanaDeHoy = () => Math.floor((Date.now() + DESFASE) / SEMANA);
/** El lunes de esta semana: «La ruta de la semana» se elige entre las de antes, para que no cambie a mitad de semana. */
const esteLunes = () => new Date(semanaDeHoy() * SEMANA - DESFASE).toISOString();

/** Una de la lista que cambia cada lunes (hora peninsular) y es la misma para todos durante la semana. */
function deLaSemana<T>(lista: T[]): T | null {
  return lista.length ? lista[semanaDeHoy() % lista.length]! : null;
}

/**
 * Portada de Jauría, para quien no ha entrado. La enseñan dos pantallas: `app/portada` (guardada ya hecha y servida al
 * momento; el middleware la pone en `/` a quien no tiene sesión) y `app/page.tsx` (al buscar un club, o con sesión
 * pero sin club). Aquí no se leen cookies ni quién mira: si se hiciera, dejaría de poder guardarse.
 */
export async function Portada({ q = "" }: { q?: string }) {
  const supabase = sinSesion();
  let consulta = supabase
    .from("clubes")
    .select("id, slug, nombre, lema, localidad, provincia, color, logo_ruta, portada_ruta, tipo", { count: "exact" })
    // La administración ve también los desactivados (para arreglarlos): aquí, solo los que están en marcha.
    .eq("activo", true)
    .order("nombre")
    .limit(TOPE);
  if (q) consulta = consulta.or(`nombre.ilike.%${q}%,localidad.ilike.%${q}%,provincia.ilike.%${q}%`);
  // A la vez: los clubes y la Liga de clubes del mes (solo datos de clubes).
  const [lista, ligaClubes, ligaGrupos, ajustes, abiertas, pegatinas, pasadas] = await Promise.all([
    consulta,
    liga("club"),
    liga("grupo"),
    supabase.from("ajustes_manada").select("rangos, puntos").eq("id", 1).maybeSingle(),
    supabase
      .from("salidas")
      .select(`${COLUMNAS_SALIDA}, ruta, clubes!inner(slug, nombre, color)`)
      .eq("abierta", true)
      .eq("oficial", true)
      .eq("estado", "programada")
      .gte("fecha", new Date().toISOString())
      .order("fecha")
      .limit(3),
    // El muro de pegatinas: solo las que ha aceptado la administración (migración 161).
    supabase.rpc("muro_de_pegatinas"),
    // Para «La ruta de la semana»: las rutas abiertas que los clubes ya hicieron, como en «Rutas que ya se hicieron».
    supabase
      .from("salidas")
      .select("id, titulo, ruta, ruta_km, clubes!inner(slug, nombre, color, provincia)")
      .eq("abierta", true)
      .eq("oficial", true)
      .eq("estado", "programada")
      .lt("fecha", esteLunes())
      .not("ruta", "is", null)
      .gt("ruta_km", 0)
      .order("fecha", { ascending: false })
      .limit(30),
  ]);
  // Si la base de datos falla, no se guarda una portada a medias: se sigue enseñando la de antes.
  const fallo = lista.error ?? ajustes.error ?? abiertas.error ?? pegatinas.error ?? pasadas.error;
  if (fallo) throw new Error(fallo.message);
  const { data, count } = lista;
  const aj = leerAjustes(ajustes.data);
  const { data: proximas } = abiertas;
  const { data: deMuro } = pegatinas;
  const { data: hechas } = pasadas;
  const rutaDeLaSemana = deLaSemana(
    ((hechas ?? []) as unknown as { id: string; titulo: string; ruta: unknown; ruta_km: number; clubes: { slug: string; nombre: string; color: string; provincia: string | null } }[])
      .map((h) => ({ ...h, forma: formaPequena(h.ruta, 60) }))
      .filter((h) => h.forma),
  );
  const muro = (deMuro ?? []) as { slug: string; nombre: string; ruta: string }[];
  const rutas = ((proximas ?? []) as unknown as (Salida & { ruta: unknown; clubes: { slug: string; nombre: string; color: string } })[]).map(({ clubes, ruta, ...salida }) => ({
    salida: salida as Salida,
    club: clubes,
    forma: formaPequena(ruta, 40),
  }));
  const mes = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", month: "long" }).format(new Date());
  const clubes = (data ?? []) as ClubDeLista[];
  const total = count ?? clubes.length;

  return (
    <div className="fondo-club">
      <DatosDeLaPortada />
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-14 px-5 py-5 lg:max-w-6xl lg:gap-24 lg:px-10 lg:py-6">
        <header className="-mb-4 flex items-center justify-between gap-4 lg:mb-0">
          <Marca />
          <nav aria-label="Secciones" className="hidden items-center gap-6 font-semibold text-foreground/80 lg:flex">
            <a href="#ruta" className="hover:text-primary">
              En la carretera
            </a>
            <a href="#como" className="hover:text-primary">
              Cómo funciona
            </a>
            <a href="#manada" className="hover:text-primary">
              Ranking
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
        <section data-parte="inicio" className="relative lg:grid lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-14">
          <div>
          <p className="rotulo mb-3 text-primary lg:mb-4">Para motoclubs y grupos de amigos</p>
          <h1 className="titular text-[3.35rem] sm:text-7xl">
            Las salidas del grupo, <span className="tinta block">en su sitio.</span>
          </h1>
          <p className="mt-4 text-lg text-foreground/90 lg:mt-5 lg:text-xl lg:leading-relaxed">
            Quién va, dónde quedáis, la ruta en el mapa y quién se ha quedado atrás. En los clubes, además, cuotas y carné de socio.
          </p>
          <div id="cta-principal" className="mt-5 flex flex-col gap-3 lg:mt-7 lg:flex-row">
            <Button asChild size="lg" className="h-16 text-xl lg:px-8">
              <Link href="/crear">
                Crea tu club o grupo
                <ArrowRight className="size-6!" />
              </Link>
            </Button>
            {/* En el móvil, no: «Entrar» ya está arriba, y dos veces empujaba la muestra de la app fuera de la primera pantalla. */}
            <Button asChild variant="outline" size="lg" className="hidden lg:inline-flex lg:h-16">
              <Link href="/entrar">Ya soy de uno: entrar</Link>
            </Button>
          </div>
          {/* El precio, junto al botón: estaba 15 pantallas más abajo. Y una puerta para quien no tiene con quién salir. */}
          <p className="mt-4 lg:mt-5 lg:text-lg">
            <strong>{enAnioGratis() ? "Gratis hasta el 30 de abril de 2027" : "El primer mes, sin pagar"}</strong>, y hasta 15 personas, gratis siempre. Se entra con un enlace, sin instalar nada.
          </p>
          <p className="mt-2 lg:mt-3 lg:text-lg">
            ¿No tienes grupo?{" "}
            <Link href="/rutas" className="font-semibold text-primary underline underline-offset-4">
              Mira las rutas abiertas a todos
            </Link>
          </p>
          </div>
          {/* En el móvil, el mismo móvil de muestra, más pequeño, para que se vea cómo es antes de leer nada más. */}
          <div className="relative -mx-5 mt-5 h-[25rem] overflow-x-clip px-5 lg:hidden">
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

        {/* Cómo se empieza */}
        <section data-parte="empezar" id="como" className="scroll-mt-6">
          <TituloSeccion>Empezar es así de fácil</TituloSeccion>
          {/* Tres pasos con su número grande, sin iconos ni cajas: se leen de arriba abajo. */}
          <ol className="grid gap-6 lg:grid-cols-3 lg:gap-10">
            {PASOS.map(({ titulo, texto }, i) => (
              <li key={titulo} className="flex gap-4 border-t border-tono/10 pt-4">
                <span aria-hidden="true" className="titular w-10 shrink-0 text-5xl text-primary">
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-xl font-black">
                    <span className="sr-only">Paso {i + 1}: </span>
                    {titulo}
                  </p>
                  <p className="mt-1 text-foreground/85">{texto}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Frente a lo que usan hoy los clubes: grupos de WhatsApp, Telegram o Facebook */}
        <section data-parte="comparativa">
          <TituloSeccion>Frente a tu grupo de siempre</TituloSeccion>
          <p className="mb-4 text-lg text-foreground/85">
            WhatsApp, Telegram y Facebook están bien para charlar. Para llevar un club o un grupo de rutas, se quedan cortos.
          </p>
          {/* Una sola tabla: en el móvil, primero lo que más se nota y «ver la tabla entera» sin salir de aquí. */}
          <div className="mb-6">
            <TablaFrente grupos={TABLA} />
          </div>
          {/* El antes y el ahora: en el ordenador, debajo de la tabla (en el móvil la tabla ya lo dice). */}
          <ul className="hidden gap-3 lg:grid lg:grid-cols-2">
            {COMPARATIVA.map(({ antes, ahora }) => (
              <li key={antes} className="border-t border-tono/10">
                <p className="flex items-start gap-3 py-3 text-muted-foreground">
                  <X className="mt-0.5 size-5 shrink-0 text-destructive" />
                  <span className="line-through decoration-tono/25">{antes}</span>
                </p>
                <p className="flex items-start gap-3 pb-3 text-lg font-semibold">
                  <Check className="mt-0.5 size-6 shrink-0 text-exito" />
                  {ahora}
                </p>
              </li>
            ))}
          </ul>
        </section>

        {/* Lo que más diferencia: cuidar al grupo en la carretera (de los estudios de lo que necesitan los moteros). */}
        <section data-parte="carretera" id="ruta" className="scroll-mt-6 lg:grid lg:grid-cols-[1fr_0.9fr] lg:items-center lg:gap-14">
          <div>
            <p className="rotulo text-primary">En la carretera</p>
            <h2 className="titular mt-1 text-4xl lg:text-6xl">Que nadie se quede atrás</h2>
            <p className="mt-3 text-lg text-foreground/85">
              Organizar la salida es la mitad. La otra mitad es volver todos. Jauría acompaña al grupo desde la víspera hasta que el último dice «ya estoy en casa».
            </p>
            <div className="mt-5 border-t border-tono/10">
              <LoQueTrae funciones={RUTA} aLaVista={4} verTodo="Ver el resto" apiladas />
            </div>
          </div>
          <div className="mt-6 lg:mt-0">
            <GrupoDeMuestra />
          </div>
        </section>

        {/* el ranking: lo que engancha. Los rangos como en un videojuego. */}
        <section data-parte="ranking" id="manada" className="canto asfalto relative scroll-mt-6 overflow-hidden rounded-3xl p-5 lg:p-10">
          <div className="relative lg:grid lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-10">
            <div>
              <p className="rotulo text-primary">Ranking</p>
              <h2 className="titular mt-1 text-4xl lg:text-6xl">Cada salida suma</h2>
              <p className="mt-3 text-lg text-foreground/85">
                Puntos por ir, por los kilómetros, por organizar y por llegar a la hora. Siete rangos, de {aj.rangos[0]?.nombre} a {aj.rangos.at(-1)?.nombre} y una liga cada
                temporada.
              </p>
              <ul className="mt-4 flex flex-col gap-2 text-foreground/90">
                {["Retos cada mes y logros", "Clasificación de tu club o grupo", "Liga entre clubes y entre grupos por kilómetros"].map((x) => (
                  <li key={x} className="flex items-center gap-2">
                    <Check className="size-5 shrink-0 text-primary" />
                    {x}
                  </li>
                ))}
              </ul>
            </div>
            <ul className="mt-6 grid grid-cols-4 gap-x-2 gap-y-4 sm:grid-cols-7 lg:mt-0 lg:grid-cols-4 xl:grid-cols-7" aria-label="Los rangos del ranking">
              {aj.rangos.map((r) => (
                <li key={r.nivel} className="flex flex-col items-center gap-1 text-center">
                  <InsigniaRango rango={r} className="size-16 drop-shadow-[0_6px_14px_rgba(0,0,0,0.6)]" />
                  <span className="text-xs leading-tight font-bold" style={tinta(r.color)}>
                    {r.nombre}
                  </span>
                  <span className="text-[0.7rem] text-muted-foreground tabular-nums">{r.desde.toLocaleString("es-ES")}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Club o grupo */}
        <section data-parte="club o grupo">
          <TituloSeccion>Para los dos</TituloSeccion>
          <div className="grid gap-3 lg:grid-cols-2 lg:gap-5">
            {[
              {
                titulo: "Motoclubs",
                texto: "Presidente, junta, jefes de ruta y socios, cada uno con lo suyo. Cuotas, carné, noticias para socios y la web del club.",
                href: "/crear?tipo=club",
              },
              {
                titulo: "Grupos de amigos",
                texto: "Sin cargos ni cuotas: tenéis nombre y logo, y cualquiera propone una salida. Lo justo para quedar y rodar.",
                href: "/crear?tipo=grupo",
              },
            ].map(({ titulo, texto, href }) => (
              <Link key={titulo} href={href} className="canto group block rounded-xl p-5 transition-colors hover:border-primary/60">
                <span className="titular block text-3xl not-italic">{titulo}</span>
                <span className="mt-1 block text-foreground/85">{texto}</span>
                <span className="mt-3 inline-flex items-center gap-1 font-bold text-primary">
                  Lo quiero
                  <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Todo lo que trae */}
        <section data-parte="lo que trae">
          <TituloSeccion>Lo que trae</TituloSeccion>
          {/* Una lista para leer, no doce cajas con su icono. En el móvil, las seis primeras y el resto al tocar: lo de la
              carretera ya se ha contado más arriba. */}
          <LoQueTrae funciones={FUNCIONES} />
        </section>

        {/* Los clubes que ya están */}
        <section data-parte="clubes">
          <TituloSeccion id="clubes">Ya ruedan en Jauría</TituloSeccion>
          {rutaDeLaSemana ? (
            // Una de las rutas que ya se hicieron, distinta cada semana (idea de Family Bike, 15/12/2026): da ganas aunque
            // no haya ninguna salida abierta a la vista. Sin el punto de encuentro.
            <Link
              href={`/c/${rutaDeLaSemana.clubes.slug}/salida/${rutaDeLaSemana.id}`}
              className="mb-6 flex items-center gap-4 rounded-2xl border border-tono/10 p-4 transition-colors hover:border-primary/60"
              style={{ "--primary": rutaDeLaSemana.clubes.color } as React.CSSProperties}
            >
              <TrazadoRuta puntos={rutaDeLaSemana.forma!} className="h-20 w-28 shrink-0 rounded-lg bg-muted/60 text-primary" />
              <span className="min-w-0 flex-1">
                <span className="rotulo block text-primary">La ruta de la semana</span>
                <span className="block text-lg leading-tight font-black">{rutaDeLaSemana.titulo}</span>
                <span className="mt-1 block text-sm text-muted-foreground">
                  {Math.round(Number(rutaDeLaSemana.ruta_km))} km · {rutaDeLaSemana.clubes.nombre}
                  {rutaDeLaSemana.clubes.provincia ? ` · ${rutaDeLaSemana.clubes.provincia}` : ""}
                </span>
              </span>
            </Link>
          ) : null}
          {rutas.length ? (
            <div className="mb-6">
              <p className="mb-3 text-lg font-bold">Próximas rutas abiertas: puedes ir aunque no seas del club</p>
              <ul className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {rutas.map(({ salida, club, forma }) => (
                  <li key={salida.id} className="flex flex-col gap-1.5" style={{ "--primary": club.color } as React.CSSProperties}>
                    <span className="flex items-center gap-2 font-semibold text-foreground/85">
                      <span aria-hidden="true" className="size-2.5 rounded-full bg-primary" />
                      {club.nombre}
                    </span>
                    <TarjetaSalida salida={salida} href={`/c/${club.slug}/salida/${salida.id}`} forma={forma} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <ul className="mb-6 flex flex-col">
            {[
              { href: "/rutas", titulo: "Rutas abiertas", texto: "Las salidas de todos los clubes, en el mapa y por provincia, y las rutas que ya se hicieron, para sacar ideas o hacerlas con tu club. Y a tu calendario, las de tu provincia." },
              { href: "/rutas/cerca-de-ti", titulo: "Una ruta desde tu pueblo", texto: "Di cuántos kilómetros y hacia dónde, y te propongo una que vuelve al mismo sitio, evitando autovías. Sin cuenta." },
              { href: "/clubes", titulo: "Mapa de clubes", texto: "Busca los clubes y grupos de tu provincia." },
            ].map(({ href, titulo, texto }) => (
              <li key={href}>
                <Link href={href} className="group flex items-center gap-4 border-b border-tono/10 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-black group-hover:text-primary">{titulo}</span>
                    <span className="block text-muted-foreground">{texto}</span>
                  </span>
                  <ArrowRight className="size-5 shrink-0 text-primary" />
                </Link>
              </li>
            ))}
          </ul>

          {total >= CON_BUSCADOR_DESDE || q ? (
            <form action="/#clubes" className="mb-3 flex gap-2">
              <Input name="q" type="search" defaultValue={q} placeholder="Nombre o localidad" aria-label="Buscar club" />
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
                      className="siempre-oscuro aparece group relative isolate flex h-44 flex-col justify-end overflow-hidden rounded-2xl border border-tono/10 p-4 outline-none transition-transform hover:border-primary/70 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.99]"
                    >
                      {portada ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={portada} alt="" loading="lazy" className="absolute inset-0 -z-20 size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                      ) : (
                        <FondoGenerico className="absolute inset-0 -z-20 transition-transform duration-500 group-hover:scale-105" />
                      )}
                      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/60 to-transparent" />
                      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-primary" />
                      <span className="flex items-end gap-3">
                        {logo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={logo} alt="" loading="lazy" className="size-12 shrink-0 rounded-xl border border-tono/15 bg-background/70 object-contain p-0.5" />
                        ) : null}
                        <span className="min-w-0">
                          <span className="rotulo block text-foreground/85">{club.tipo === "grupo" ? "Grupo" : "Motoclub"}</span>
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

        {/* El muro de pegatinas: la de cada club que la ha mandado y la administración ha aceptado. */}
        {muro.length ? (
          <section>
            <TituloSeccion id="pegatinas">El muro de pegatinas</TituloSeccion>
            <p className="-mt-2 mb-4 text-lg text-foreground/85">
              La pegatina de cada club y grupo que rueda en Jauría. Toca una para ver su web.
            </p>
            <ul className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6">
              {muro.map((p, i) => (
                <li key={p.slug}>
                  <Link
                    href={`/c/${p.slug}`}
                    title={p.nombre}
                    className="block rounded-xl p-1 outline-none transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring"
                    style={{ rotate: `${[-4, 3, -2, 5, -3, 2][i % 6]}deg` }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={urlDeFoto(p.ruta, "pequena") ?? ""} alt={`Pegatina de ${p.nombre}`} loading="lazy" className="aspect-square w-full object-contain drop-shadow-md" />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-muted-foreground">¿Tu club tiene pegatina? Subidla desde «Web del club» y, cuando la revisemos, sale aquí.</p>
          </section>
        ) : null}

        {/* La Liga de clubes y la de grupos: cada uno compite con los suyos. Pica a los clubes y enseña que esto se usa. */}
        {(ligaClubes ?? []).length || (ligaGrupos ?? []).length ? (
          <section>
            <TituloSeccion>Las ligas de {mes}</TituloSeccion>
            <p className="-mt-2 mb-3 text-lg text-foreground/85">
              Clubes contra clubes y grupos contra grupos: los que más ruedan, por kilómetros por cabeza.
            </p>
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
              {[
                { titulo: "Liga de Clubes", filas: ligaClubes, falta: "Todavía no rueda ningún club este mes." },
                { titulo: "Liga de Grupos", filas: ligaGrupos, falta: "Todavía no rueda ningún grupo este mes." },
              ].map((l) => (
                <div key={l.titulo}>
                  <h3 className="rotulo mb-2">{l.titulo}</h3>
                  {(l.filas ?? []).length ? <LigaDeClubes clubes={(l.filas ?? []) as ClubDeLiga[]} /> : <p className="text-muted-foreground">{l.falta}</p>}
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* Precios: el año gratis y los planes, a la vista */}
        <section data-parte="precios" id="precios" className="scroll-mt-6">
          <TituloSeccion>Lo que cuesta</TituloSeccion>
          <Precios />
        </section>

        {/* Lo que pregunta todo el mundo */}
        <section data-parte="preguntas" id="preguntas" className="scroll-mt-6">
          <TituloSeccion>Preguntas de siempre</TituloSeccion>
          <dl className="grid lg:grid-cols-2 lg:gap-x-12">
            {preguntas().map(({ p, r }) => (
              <div key={p} className="border-b border-tono/10 py-4">
                <dt className="text-lg font-black">{p}</dt>
                <dd className="mt-1 text-foreground/85">{r}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Remate */}
        <section data-parte="final" id="remate" className="border-t-4 border-primary pt-8 lg:pt-12">
          <h2 className="titular text-4xl">¿Lo probáis en el club?</h2>
          <p className="mt-3 max-w-xl text-lg text-foreground/85">Dinos quiénes sois, confirma tu correo y entráis, sin esperar a nadie.</p>
          <div className="mt-5 flex flex-col gap-3 lg:flex-row">
            <Button asChild size="lg" className="lg:px-10">
              <Link href="/crear">Crea tu club o grupo</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/instalar">
                <Smartphone />
                Cómo se instala en el móvil
              </Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/instalar#apk">
                <Download />
                App para Android
              </Link>
            </Button>
          </div>
        </section>

        <footer className="mt-auto flex flex-col gap-2 pt-4 text-center text-muted-foreground">
          <span>Jauría · la app para rodar en grupo</span>
          {/* Las redes de Jauría: el mismo nombre en todas (docs/captacion/nombre.md). */}
          <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
            {REDES.map(([nombre, url]) => (
              <a key={nombre} href={url} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center font-semibold text-foreground/80 hover:text-primary">
                {nombre}
              </a>
            ))}
          </p>
          <Pie />
        </footer>
      </main>
      <LlamadaFija arriba="cta-principal" abajo="remate" />
      <MedirPortada />
    </div>
  );
}
