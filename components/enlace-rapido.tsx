"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";

/**
 * Un enlace del menú que empieza a pedir su pantalla en cuanto se pone el dedo (o el ratón) encima, sin esperar a
 * soltarlo: se gana el rato entre tocar y levantar el dedo, y en el ordenador el de acercar el ratón. No se piden por
 * adelantado todas las pantallas del menú al cargar: costaría cinco veces más servidor por cada pantalla vista.
 */
export function EnlaceRapido({ href, onPointerDown, onMouseEnter, ...resto }: ComponentProps<typeof Link> & { href: string }) {
  const router = useRouter();
  const adelantar = () => {
    try {
      router.prefetch(href);
    } catch {
      // Si no se puede, se pide al tocar, como siempre.
    }
  };
  return (
    <Link
      href={href}
      onPointerDown={(e) => {
        adelantar();
        onPointerDown?.(e);
      }}
      onMouseEnter={(e) => {
        adelantar();
        onMouseEnter?.(e);
      }}
      {...resto}
    />
  );
}
