import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Bell,
  CalendarDays,
  Camera,
  Check,
  Globe,
  IdCard,
  LocateFixed,
  MapPin,
  MessagesSquare,
  Route,
  Search,
  ShieldCheck,
  Smartphone,
  Trophy,
  Users,
  Vote,
  Wallet,
  X,
} from "lucide-react";
import { FondoGenerico } from "@/components/fondo-generico";
import { Marca } from "@/components/marca";
import { LigaDeClubes } from "@/components/manada-piezas";
import { MovilDeMuestra } from "@/components/movil-de-muestra";
import type { ClubDeLiga } from "@/lib/manada";
import { Pie } from "@/components/pie";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { urlDeFoto } from "@/lib/fotos";
import { estadoAdmin, misClubes } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import type { Club } from "@/lib/tipos";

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
  const [{ data, count }, { data: liga }] = await Promise.all([consulta, supabase.rpc("liga_clubes", { p_mes: null })]);
  const mes = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", month: "long" }).format(new Date());
  const clubes = (data ?? []) as ClubDeLista[];
  const total = count ?? clubes.length;

  return (
    <div className="fondo-club">
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-14 px-5 py-6 lg:max-w-6xl lg:gap-24 lg:px-10">
        <header className="flex items-center justify-between">
          <Marca />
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
          <div className="mt-7 flex flex-col gap-3 lg:flex-row">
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
          <div className="hidden lg:block">
            <MovilDeMuestra />
          </div>
        </section>

        {/* Frente a lo que usan hoy los clubes: grupos de WhatsApp, Telegram o Facebook */}
        <section>
          <TituloSeccion>Frente a tu grupo de siempre</TituloSeccion>
          <p className="mb-4 text-lg text-foreground/85">
            WhatsApp, Telegram y Facebook están bien para charlar. Para llevar un club o un grupo de rutas, se quedan cortos.
          </p>
          {/* En el móvil, una tarjeta por cosa: lo que es, a lo ancho, y debajo cómo lo hace cada uno. */}
          <table className="mb-6 hidden w-full overflow-hidden rounded-2xl text-lg lg:table">
            <thead>
              <tr className="text-left text-muted-foreground">
                <th className="py-3 pl-5 font-bold">Qué necesita un club o un grupo</th>
                {["WhatsApp", "Telegram", "Facebook"].map((app) => (
                  <th key={app} className="w-36 py-3 text-center font-bold">
                    {app}
                  </th>
                ))}
                <th className="w-36 rounded-t-2xl bg-primary/15 py-3 text-center font-black text-primary">Jauría</th>
              </tr>
            </thead>
            <tbody>
              {TABLA.map(({ que, wa, tg, fb }) => (
                <tr key={que} className="border-t border-white/[0.06] odd:bg-white/[0.02]">
                  <td className="py-3 pl-5 font-semibold">{que}</td>
                  {[wa, tg, fb].map((v, i) => (
                    <td key={i} className="py-3 text-center">
                      <Marca3 v={v} />
                    </td>
                  ))}
                  <td className="bg-primary/10 py-3 text-center">
                    <Marca3 v="si" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="mb-6 flex flex-col gap-2 lg:hidden" aria-label="Qué tiene cada uno">
            {TABLA.map(({ que, wa, tg, fb }) => (
              <li key={que} className="canto rounded-2xl p-3">
                <p className="text-lg leading-snug font-bold">{que}</p>
                <dl className="mt-2 grid grid-cols-4 gap-1 text-center text-xs">
                  {[
                    { app: "WhatsApp", v: wa },
                    { app: "Telegram", v: tg },
                    { app: "Facebook", v: fb },
                    { app: "Jauría", v: "si" as Valor },
                  ].map(({ app, v }) => (
                    <div key={app} className={`flex flex-col items-center gap-0.5 rounded-lg py-1.5 ${app === "Jauría" ? "bg-primary/15" : "bg-background/40"}`}>
                      <dt className={app === "Jauría" ? "font-black text-primary" : "text-muted-foreground"}>{app}</dt>
                      <dd className="flex h-6 items-center">
                        <Marca3 v={v} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
          <p className="-mt-4 mb-6 text-sm text-muted-foreground">
            <Check className="inline size-4 text-exito" /> sí · <span className="font-bold text-amber-400">~</span> a medias · <X className="inline size-4 text-destructive" /> no
          </p>
          <ul className="flex flex-col gap-3 lg:grid lg:grid-cols-2">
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
                const portada = urlDeFoto(club.portada_ruta);
                const logo = urlDeFoto(club.logo_ruta);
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

        {/* Remate */}
        <section className="canto asfalto rounded-3xl p-6 text-center lg:p-14">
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
    </div>
  );
}
