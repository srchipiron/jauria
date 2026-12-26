"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

/** Pantallas a las que se llega desde varios sitios (Inicio, Perfil, Junta…) y que no llevan su propio «Volver». */
const SIN_EL_SUYO = /^\/c\/[^/]+\/(avisos|guias|normas|material|comercios|con-otros-clubes|documentos|nevera|cuentas|taller|peligros|sede|buzon|cuotas|actas|carne|encuestas)$/;

/**
 * «Volver» de las pantallas de segundo nivel, en el móvil: en un iPhone con la app instalada no hay botón de atrás.
 * Vuelve a la pantalla de la app de la que se viene; si se ha abierto de primeras (un aviso, un enlace), al inicio. En el
 * ordenador está el menú de la izquierda.
 *
 * No usa el «atrás» del navegador: de Material a «Cambiar» y de vuelta, daba vueltas entre las dos sin llegar a Perfil.
 * Lleva su propio camino: al volver a una pantalla ya pisada se olvida lo de después, así que siempre se acerca al principio.
 */
export function Volver({ slug }: { slug: string }) {
  const ruta = usePathname();
  const router = useRouter();
  const camino = useRef<string[]>([]);
  useEffect(() => {
    const ya = camino.current.indexOf(ruta);
    camino.current = ya >= 0 ? camino.current.slice(0, ya + 1) : [...camino.current, ruta];
  }, [ruta]);
  if (!SIN_EL_SUYO.test(ruta)) return null;
  return (
    <Link
      href={`/c/${slug}/inicio`}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        // Ni ella misma ni una de dentro suyo (si se abrió la de dentro de primeras).
        const anterior = camino.current.findLast((r) => r !== ruta && !r.startsWith(`${ruta}/`));
        if (!anterior) return;
        e.preventDefault();
        router.push(anterior);
      }}
      className="-mb-6 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground lg:hidden print:hidden"
    >
      <ArrowLeft className="size-4" />
      Volver
    </Link>
  );
}
