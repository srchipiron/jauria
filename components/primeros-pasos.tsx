"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CircleCheck, Circle, X } from "lucide-react";

export type PasoInicial = { clave: string; texto: string; href: string; hecho: boolean };

const leida = (slug: string) => `jauria:ayuda-leida:${slug}`;

/** En la ayuda: la marca como leída para la lista de primeros pasos (en este móvil). */
export function MarcarAyudaLeida({ slug }: { slug: string }) {
  useEffect(() => {
    try {
      localStorage.setItem(leida(slug), "1");
    } catch {
      // Sin almacenamiento: el paso se queda sin marcar, no pasa nada.
    }
  }, [slug]);
  return null;
}

/**
 * Para quien acaba de entrar (sus primeras dos semanas): una lista corta de primeros pasos con su barra, cada uno con
 * su enlace. Los pasos hechos se tachan solos; leer la ayuda se apunta en el propio móvil. Al completarlos todos (o al
 * cerrarla con la ✕) no vuelve a salir en ese móvil.
 */
export function PrimerosPasos({ slug, pasos }: { slug: string; pasos: PasoInicial[] }) {
  const [cerrada, setCerrada] = useState(true);
  const [ayuda, setAyuda] = useState(false);
  const clave = `jauria:primeros-pasos:${slug}`;
  useEffect(() => {
    try {
      setCerrada(localStorage.getItem(clave) === "1");
      setAyuda(localStorage.getItem(leida(slug)) === "1");
    } catch {
      setCerrada(false);
    }
  }, [clave, slug]);

  const lista = pasos.map((p) => (p.clave === "ayuda" ? { ...p, hecho: p.hecho || ayuda } : p));
  const hechos = lista.filter((p) => p.hecho).length;
  if (cerrada || hechos === lista.length) return null;

  const cerrar = () => {
    setCerrada(true);
    try {
      localStorage.setItem(clave, "1");
    } catch {
      // Sin almacenamiento: vuelve a salir la próxima vez.
    }
  };
  return (
    <section aria-label="Primeros pasos" className="aparece relative border-l-4 border-primary py-2 pr-10 pl-4">
      <button type="button" onClick={cerrar} aria-label="Cerrar" className="absolute top-2 right-2 p-2 text-muted-foreground hover:text-foreground">
        <X className="size-5" />
      </button>
      <p className="pr-8 text-xl font-bold">Tus primeros pasos</p>
      <p className="mt-1 text-sm text-foreground/80">
        {hechos === 0 ? "Cinco minutos y ya sales a rodar." : `Llevas ${hechos} de ${lista.length}. ¡Vas muy bien!`}
      </p>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Primeros pasos hechos" aria-valuemin={0} aria-valuemax={lista.length} aria-valuenow={hechos}>
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.max(6, (hechos / lista.length) * 100)}%` }} />
      </div>
      <ol className="mt-3 flex flex-col gap-1">
        {lista.map((p) =>
          p.hecho ? (
            <li key={p.clave} className="flex min-h-11 items-center gap-3 px-1 text-muted-foreground line-through">
              <CircleCheck className="size-6 shrink-0 text-exito" />
              {p.texto}
            </li>
          ) : (
            <li key={p.clave}>
              <Link href={p.href} className="flex min-h-12 items-center gap-3 rounded-xl px-1 font-semibold hover:bg-primary/10">
                <Circle className="size-6 shrink-0 text-primary" />
                <span className="flex-1">{p.texto}</span>
                <span className="text-sm font-bold text-primary">Ir</span>
              </Link>
            </li>
          ),
        )}
      </ol>
    </section>
  );
}
