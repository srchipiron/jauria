"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardList, House, UserRound, Users } from "lucide-react";
import { cn } from "@/lib/utils";

/** Menú de abajo de las pantallas del socio: todo a un toque, nada escondido. */
export function BarraInferior({ slug, conPanel }: { slug: string; conPanel: boolean }) {
  const ruta = usePathname();
  const base = `/c/${slug}`;
  const enlaces = [
    { href: `${base}/inicio`, texto: "Inicio", Icono: House },
    { href: `${base}/salidas`, texto: "Salidas", Icono: CalendarDays },
    { href: `${base}/socios`, texto: "Socios", Icono: Users },
    ...(conPanel ? [{ href: `${base}/junta`, texto: "Junta", Icono: ClipboardList }] : []),
    { href: `${base}/perfil`, texto: "Perfil", Icono: UserRound },
  ];

  return (
    <nav aria-label="Menú del club" className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto flex max-w-xl">
        {enlaces.map(({ href, texto, Icono }) => {
          const activo = ruta.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={activo ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors",
                  activo ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icono className="size-6" />
                {texto}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
