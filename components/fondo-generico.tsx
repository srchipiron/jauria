import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Portada genérica para los clubes que todavía no han subido su foto: un atardecer en carretera de montaña,
 * dibujado con el color del club. Es un dibujo (no pesa ni hay que guardarlo) y se adapta a cualquier tamaño.
 */
export function FondoGenerico({ className }: { className?: string }) {
  // Identificadores propios de cada dibujo: en una misma pantalla puede haber varios, cada uno con el color de su club.
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg
      viewBox="0 120 800 400"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={cn("size-full", className)}
    >
      <defs>
        <linearGradient id={`cielo-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b0908" />
          <stop offset="0.45" stopColor="color-mix(in oklab, var(--primary) 55%, #0b0908)" />
          <stop offset="1" stopColor="color-mix(in oklab, var(--primary) 85%, #ffe9c9)" />
        </linearGradient>
        <radialGradient id={`sol-${id}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff4dc" />
          <stop offset="0.55" stopColor="color-mix(in oklab, var(--primary) 70%, #fff4dc)" />
          <stop offset="1" stopColor="color-mix(in oklab, var(--primary) 70%, #fff4dc)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`asfalto-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2421" />
          <stop offset="1" stopColor="#100d0c" />
        </linearGradient>
      </defs>

      <rect width="800" height="520" fill={`url(#cielo-${id})`} />
      <circle cx="400" cy="246" r="170" fill={`url(#sol-${id})`} />
      <circle cx="400" cy="246" r="50" fill="#fff4dc" opacity="0.95" />

      {/* Sierras, de la más lejana a la más cercana. */}
      <path d="M0 330 L90 268 L170 312 L270 236 L360 300 L450 252 L540 310 L640 262 L730 304 L800 280 L800 520 L0 520Z" fill="color-mix(in oklab, var(--primary) 34%, #1a1513)" />
      <path d="M0 372 L120 316 L210 356 L330 296 L430 352 L520 322 L620 366 L710 330 L800 360 L800 520 L0 520Z" fill="color-mix(in oklab, var(--primary) 16%, #15110f)" />
      <path d="M0 420 L140 376 L260 408 L380 372 L520 414 L660 384 L800 412 L800 520 L0 520Z" fill="#0f0c0b" />

      {/* La carretera, que sube serpenteando hacia el sol. */}
      <path d="M330 520 C350 470 470 462 462 430 C455 404 372 404 384 380 C392 364 440 362 452 350 L462 350 C452 364 410 368 404 382 C396 402 492 404 500 432 C510 468 430 474 470 520Z" fill={`url(#asfalto-${id})`} />
      <path d="M400 520 C410 474 486 466 481 431 C476 404 388 404 394 381 C399 366 446 364 457 350" fill="none" stroke="#fff4dc" strokeOpacity="0.75" strokeWidth="3" strokeDasharray="14 12" strokeLinecap="round" />

      {/* Velo abajo para que el texto que va encima se lea. */}
      <rect y="300" width="800" height="220" fill={`url(#cielo-${id})`} opacity="0" />
    </svg>
  );
}
