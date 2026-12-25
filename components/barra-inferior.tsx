"use client";

import { letraDelNombre } from "@/lib/formato";
import { BotonTema } from "@/components/elegir-tema";
import { EnlaceRapido as Link } from "@/components/enlace-rapido";
import { CambiarDeClub, type ClubParaCambiar } from "@/components/cambiar-de-club";
import { usePathname } from "next/navigation";
import {
  CupSoda,
  Package,
  Inbox,
  ScrollText,
  DoorOpen,
  CalendarDays,
  CalendarRange,
  CircleHelp,
  Map as IconoMapa,
  ClipboardList,
  House,
  IdCard,
  Wrench,
  LogOut,
  MessagesSquare,
  Trophy,
  Store,
  BarChart3,
  FileText,
  UserRound,
  Users,
  Vote,
  Wallet,
  Medal,
  TriangleAlert,
} from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Campana, Contador, useAvisos } from "@/components/avisos";
import { Simbolo } from "@/components/marca";
import { salir } from "@/lib/acciones";
import { cuantosDe, type Aviso } from "@/lib/avisos";
import { esClub, palabras, type TipoClub } from "@/lib/tipos";
import { cn } from "@/lib/utils";

type Enlace = { href: string; texto: string; Icono: typeof House; avisos?: Aviso["tipo"][] };

/** Lo principal del club, igual en el menú de abajo (móvil) que en el de la izquierda (ordenador). */
function principales(slug: string, conPanel: boolean, tipo: TipoClub, veoLoPrivado = true): Enlace[] {
  const p = palabras(tipo);
  const base = `/c/${slug}`;
  return [
    { href: `${base}/inicio`, texto: "Inicio", Icono: House, avisos: ["noticia", "comentarios"] },
    { href: `${base}/salidas`, texto: "Salidas", Icono: CalendarDays, avisos: ["salida", "salida_nueva", "cancelada", "sin_abrir", "cambiada", "visita_cancelada", "visita_cambiada", "va_sin_cuenta", "hueco", "abrir", "llegar"] },
    // El chat y la lista de socios son de quien ve lo privado (el simpatizante no): no se enseñan si no se pueden usar.
    ...(veoLoPrivado
      ? [
          { href: `${base}/chat`, texto: "Chat", Icono: MessagesSquare, avisos: ["general", "junta"] as Aviso["tipo"][] },
          { href: `${base}/socios`, texto: p.Socios, Icono: Users },
        ]
      : []),
    ...(conPanel ? [{ href: `${base}/junta`, texto: p.Junta, Icono: ClipboardList, avisos: ["solicitud", "altas"] as Aviso["tipo"][] }] : []),
    { href: `${base}/perfil`, texto: "Perfil", Icono: UserRound },
  ];
}

/** Menú de abajo de las pantallas del socio en el móvil: todo a un toque, nada escondido. Con el número de lo que hay sin ver. */
export function BarraInferior({
  slug,
  conPanel,
  tipo = "club",
  veoLoPrivado = true,
}: {
  slug: string;
  conPanel: boolean;
  tipo?: TipoClub;
  veoLoPrivado?: boolean;
}) {
  const ruta = usePathname();
  const avisos = useAvisos();

  return (
    <nav aria-label="Menú del club" className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(env(safe-area-inset-bottom),0.6rem)] lg:hidden">
      {/* Cristal: medio transparente y difuminado, deja ver pasar lo de debajo sin perder la lectura. */}
      <ul className="pointer-events-auto mx-auto flex max-w-xl gap-1 rounded-[1.4rem] border border-tono/10 bg-card/75 p-1.5 shadow-[0_12px_32px_-14px_rgba(0,0,0,0.55)] backdrop-blur-2xl backdrop-saturate-150">
        {principales(slug, conPanel, tipo, veoLoPrivado).map(({ href, texto, Icono, avisos: tipos }) => {
          const activo = ruta.startsWith(href);
          const sinVer = tipos ? cuantosDe(avisos, tipos) : 0;
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={activo ? "page" : undefined}
                // El nombre del enlace se queda en su texto (el número lo anuncia la campana de arriba).
                // La pestaña en la que estás, en el color del club sobre un fondo tenue (nueva cara, 5/12/2026): el bloque
                // macizo de antes pesaba más que los botones de verdad («Me apunto», «Proponer»).
                className={cn(
                  "flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-[0.72rem] font-bold transition-[color,background-color,transform] duration-150 active:scale-95",
                  activo ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-tono/5 hover:text-foreground",
                )}
              >
                <span className="relative">
                  <Icono className="size-[1.35rem]" />
                  <Contador n={sinVer} />
                </span>
                {texto}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * En el ordenador, el menú va a la izquierda y siempre a la vista: el club arriba, lo principal, y debajo lo que en el
 * móvil está a un toque más (el ranking, calendario, encuestas, carné, cuotas y ayuda), porque aquí sí cabe.
 * En pantallas bajas se aprieta para verse entero sin bajar: «Más» en dos columnas (hasta 1080 px de alto) y, en un
 * portátil de 768 px (al navegador le quedan unos 650), también lo principal.
 */
export function BarraLateral({
  slug,
  conPanel,
  tipo = "club",
  club,
  persona,
  veoLoPrivado = true,
  sinCuotas = false,
  conSede = false,
  conNevera = false,
  conMaterial = false,
  conNormas = false,
  conBuzon = false,
  paraCambiar = null,
}: {
  slug: string;
  conPanel: boolean;
  tipo?: TipoClub;
  veoLoPrivado?: boolean;
  /** El club ha apagado las cuotas. */
  sinCuotas?: boolean;
  /** El club usa «Sede» (abrir y cerrar el local). */
  conSede?: boolean;
  /** El club usa «Nevera» (lo que cada uno coge del local). */
  /** El club lleva su material (banderola, chalecos…). */
  conMaterial?: boolean;
  conNevera?: boolean;
  /** El club usa «Normas con puntos». */
  conNormas?: boolean;
  /** El club usa el buzón anónimo. */
  conBuzon?: boolean;
  club: { nombre: string; logo: string | null };
  persona: { nombre: string; foto: string | null; papel: string };
  /** Sus clubes y grupos, si tiene más de uno: el nombre de arriba deja cambiar de uno a otro. */
  paraCambiar?: ClubParaCambiar[] | null;
}) {
  const ruta = usePathname();
  const avisos = useAvisos();
  const base = `/c/${slug}`;
  const mas: Enlace[] = [
    ...(veoLoPrivado ? [{ href: `${base}/ranking`, texto: "Ranking", Icono: Trophy }] : []),
    ...(veoLoPrivado ? [{ href: `${base}/logros`, texto: "Mis logros", Icono: Medal }] : []),
    { href: `${base}/calendario`, texto: "Calendario", Icono: CalendarRange },
    ...(veoLoPrivado && conSede ? [{ href: `${base}/sede`, texto: "Sede", Icono: DoorOpen, avisos: ["sede"] as Aviso["tipo"][] }] : []),
    ...(veoLoPrivado && conNevera ? [{ href: `${base}/nevera`, texto: "Nevera", Icono: CupSoda }] : []),
    ...(veoLoPrivado && conMaterial ? [{ href: `${base}/material`, texto: "Material", Icono: Package }] : []),
    ...(veoLoPrivado && conNormas ? [{ href: `${base}/normas`, texto: "Normas", Icono: ScrollText, avisos: ["falta", "normas", "version"] as Aviso["tipo"][] }] : []),
    ...(conBuzon ? [{ href: `${base}/buzon`, texto: "Buzón", Icono: Inbox, avisos: ["buzon", "buzon_respuesta"] as Aviso["tipo"][] }] : []),
    ...(veoLoPrivado ? [{ href: `${base}/peligros`, texto: "Peligros", Icono: TriangleAlert }] : []),
    ...(veoLoPrivado ? [{ href: `${base}/encuestas`, texto: "Encuestas", Icono: Vote }] : []),
    { href: `${base}/carne`, texto: "Mi carné", Icono: IdCard },
    { href: `${base}/taller`, texto: "Mi taller", Icono: Wrench },
    // Cuotas, descuentos y documentos son cosa de clubes: un grupo de amigos no los tiene.
    ...(esClub(tipo)
      ? [
          ...(sinCuotas ? [] : [{ href: `${base}/cuotas`, texto: "Cuotas", Icono: Wallet }]),
          { href: `${base}/comercios`, texto: "Descuentos", Icono: Store },
          ...(veoLoPrivado ? [{ href: `${base}/documentos`, texto: "Documentos", Icono: FileText }] : []),
        ]
      : []),
    ...(veoLoPrivado ? [{ href: `${base}/resumen`, texto: "Resumen del año", Icono: BarChart3 }] : []),
    { href: "/rutas", texto: "Rutas abiertas", Icono: IconoMapa },
    { href: `${base}/ayuda`, texto: "Ayuda", Icono: CircleHelp },
  ];

  const fila = ({ href, texto, Icono, avisos: tipos }: Enlace, grande: boolean) => {
    const activo = ruta.startsWith(href);
    const sinVer = tipos ? cuantosDe(avisos, tipos) : 0;
    return (
      // En dos columnas, los nombres largos («Resumen del año», «Rutas abiertas») van a lo ancho: si no, se cortan.
      <li
        key={href}
        className={cn(
          !grande && texto.length > 12 && "[@media(max-height:1080px)]:col-span-2",
          // La ayuda ya está arriba, con su icono: en pantallas bajas no se repite.
          href.endsWith("/ayuda") && "[@media(max-height:1080px)]:hidden",
        )}
      >
        <Link
          href={href}
          aria-current={activo ? "page" : undefined}
          className={cn(
            "group flex items-center gap-3 rounded-xl px-3 font-bold transition-colors",
            grande ? "h-11 text-base [@media(max-height:1080px)]:h-10 [@media(max-height:780px)]:gap-2 [@media(max-height:780px)]:px-2" : "h-[2.15rem] text-[0.95rem] [@media(max-height:1080px)]:gap-2 [@media(max-height:1080px)]:px-2 [@media(max-height:1080px)]:text-sm",
            activo ? "bg-primary/15 text-primary" : "text-foreground/75 hover:bg-tono/5 hover:text-foreground",
          )}
        >
          <span className="relative">
            <Icono className={cn(grande ? "size-5" : "size-[1.1rem]", !activo && "text-muted-foreground transition-colors group-hover:text-foreground")} />
            <Contador n={sinVer} />
          </span>
          <span className="min-w-0 truncate">{texto}</span>
        </Link>
      </li>
    );
  };

  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-72 flex-col border-r border-tono/[0.07] bg-background/70 backdrop-blur-xl lg:flex">
      {/* El club arriba, con su logo (o el lobo en su color si aún no ha subido uno) y una franja de su color debajo. */}
      <div className="relative px-5 pt-5 pb-4 [@media(max-height:1080px)]:pt-3 [@media(max-height:1080px)]:pb-3">
        {/* Arriba el logo y los botones; debajo, el nombre a todo lo ancho, con la letra según lo largo que sea. */}
        <div className="flex items-center gap-1">
          <Link href={`${base}/inicio`} aria-hidden="true" tabIndex={-1} className="mr-auto shrink-0">
            {club.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={club.logo} alt="" className="size-14 rounded-xl border border-tono/10 bg-background/60 object-contain p-0.5 [@media(max-height:1080px)]:size-11" />
            ) : (
              <span className="flex size-14 items-center justify-center rounded-xl border border-primary/40 bg-primary/15 [@media(max-height:1080px)]:size-11">
                <Simbolo className="size-10 [@media(max-height:1080px)]:size-8" />
              </span>
            )}
          </Link>
          <BotonTema className="size-10" />
          <Link
            href={`${base}/ayuda`}
            aria-label="Ayuda"
            title="Ayuda"
            className="flex size-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-tono/5 hover:text-foreground"
          >
            <CircleHelp className="size-5" />
          </Link>
          <Campana slug={slug} />
        </div>
        {paraCambiar ? (
          <CambiarDeClub
            actual={slug}
            clubes={paraCambiar}
            className="mt-3 flex w-full items-start gap-2 rounded-lg outline-none hover:bg-tono/5 focus-visible:ring-2 focus-visible:ring-ring [&>svg]:mt-1"
          >
            <span
              className={cn("titular line-clamp-3 min-w-0 flex-1 leading-[1.05] text-balance [overflow-wrap:anywhere]", letraDelNombre(club.nombre, "lateral"))}
            >
              {club.nombre}
            </span>
          </CambiarDeClub>
        ) : (
          <Link
            href={`${base}/inicio`}
            title={club.nombre}
            className={cn(
              "titular mt-3 line-clamp-3 rounded-lg leading-[1.05] text-balance [overflow-wrap:anywhere] outline-none focus-visible:ring-2 focus-visible:ring-ring",
              letraDelNombre(club.nombre, "lateral"),
            )}
          >
            {club.nombre}
          </Link>
        )}
        <span aria-hidden="true" className="absolute inset-x-5 bottom-0 h-px bg-tono/10" />
      </div>

      <nav aria-label="Menú lateral del club" className="flex-1 overflow-y-auto px-3 pt-3 pb-3 [@media(max-height:1080px)]:pt-2 [@media(max-height:1080px)]:pb-2">
        <ul className="flex flex-col gap-0.5 [@media(max-height:780px)]:grid [@media(max-height:780px)]:grid-cols-2 [@media(max-height:780px)]:gap-x-1">{principales(slug, conPanel, tipo, veoLoPrivado).map((e) => fila(e, true))}</ul>
        <p className="mt-4 mb-1.5 [@media(max-height:1080px)]:mt-2 [@media(max-height:1080px)]:mb-1 flex items-center gap-2 px-3 text-xs font-bold tracking-[0.2em] text-muted-foreground uppercase">
          Más
          <span aria-hidden="true" className="h-px flex-1 bg-tono/[0.07]" />
        </p>
        <ul className="flex flex-col gap-0.5 [@media(max-height:1080px)]:grid [@media(max-height:1080px)]:grid-cols-2 [@media(max-height:1080px)]:gap-x-1">{mas.map((e) => fila(e, false))}</ul>
      </nav>

      <div className="flex items-center gap-3 border-t border-tono/[0.07] px-4 py-3">
        <Link href={`${base}/perfil`} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 hover:bg-tono/5">
          <Avatar nombre={persona.nombre} foto={persona.foto} className="size-10 text-sm" />
          <span className="min-w-0">
            <span className="block truncate font-bold">{persona.nombre}</span>
            <span className="block truncate text-sm text-muted-foreground">{persona.papel}</span>
          </span>
        </Link>
        <form action={salir}>
          <button
            type="submit"
            aria-label="Salir"
            title="Salir"
            className="flex size-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-tono/5 hover:text-foreground"
          >
            <LogOut className="size-5" />
          </button>
        </form>
      </div>
    </aside>
  );
}
