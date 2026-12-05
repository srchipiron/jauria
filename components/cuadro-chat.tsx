"use client";

import Link from "next/link";
import { useAvisos } from "@/components/avisos";
import { cuantosDe } from "@/lib/avisos";

/**
 * El cuadro del chat en Inicio: cuántos mensajes hay sin leer (los mismos avisos que el número del menú, que se
 * ponen al día solos cada 30 segundos) y el último que se escribió en el chat general.
 */
export function CuadroChat({ href, ultimo, className }: { href: string; ultimo: string | null; className?: string }) {
  const sinLeer = cuantosDe(useAvisos(), ["general", "junta"]);
  return (
    <Link href={href} className={className}>
      <span className="text-sm text-muted-foreground">Chat</span>
      {sinLeer ? (
        <span className="text-3xl leading-tight font-extrabold tabular-nums">
          {sinLeer} <span className="text-base font-semibold">sin leer</span>
        </span>
      ) : (
        <span className="text-3xl leading-tight font-extrabold">Al día</span>
      )}
      <span className="line-clamp-2 text-sm text-muted-foreground">{ultimo ?? "Todavía no ha escrito nadie."}</span>
    </Link>
  );
}
