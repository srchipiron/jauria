"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardList, House, MessagesSquare, UserRound, Users } from "lucide-react";
import { Contador, useAvisos } from "@/components/avisos";
import { cuantosDe, type Aviso } from "@/lib/avisos";
import { palabras, type TipoClub } from "@/lib/tipos";
import { cn } from "@/lib/utils";

/** Menú de abajo de las pantallas del socio: todo a un toque, nada escondido. Con el número de lo que hay sin ver. */
export function BarraInferior({ slug, conPanel, tipo = "club" }: { slug: string; conPanel: boolean; tipo?: TipoClub }) {
  const ruta = usePathname();
  const p = palabras(tipo);
  const avisos = useAvisos();
  const base = `/c/${slug}`;
  const enlaces: { href: string; texto: string; Icono: typeof House; avisos?: Aviso["tipo"][] }[] = [
    { href: `${base}/inicio`, texto: "Inicio", Icono: House, avisos: ["noticia", "comentarios"] },
    { href: `${base}/salidas`, texto: "Salidas", Icono: CalendarDays, avisos: ["salida"] },
    { href: `${base}/chat`, texto: "Chat", Icono: MessagesSquare, avisos: ["general", "junta"] },
    { href: `${base}/socios`, texto: p.Socios, Icono: Users },
    ...(conPanel ? [{ href: `${base}/junta`, texto: p.Junta, Icono: ClipboardList }] : []),
    { href: `${base}/perfil`, texto: "Perfil", Icono: UserRound },
  ];

  return (
    <nav aria-label="Menú del club" className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(env(safe-area-inset-bottom),0.6rem)]">
      <ul className="pointer-events-auto mx-auto flex max-w-xl gap-1 rounded-2xl border border-white/10 bg-card/85 p-1.5 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.9)] backdrop-blur-xl">
        {enlaces.map(({ href, texto, Icono, avisos: tipos }) => {
          const activo = ruta.startsWith(href);
          const sinVer = tipos ? cuantosDe(avisos, tipos) : 0;
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={activo ? "page" : undefined}
                // El nombre del enlace se queda en su texto (el número lo anuncia la campana de arriba).
                className={cn(
                  "flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-[0.7rem] font-bold transition-colors",
                  activo ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-white/5 hover:text-foreground",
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
