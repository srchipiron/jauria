"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, GraduationCap, X } from "lucide-react";

/**
 * Para quien acaba de entrar (sus primeras dos semanas): una invitación grande a leer la ayuda y la guía antes de
 * ponerse a usar la app. Se cierra con la ✕ y no vuelve a salir en ese móvil.
 */
export function PrimerosPasos({ slug }: { slug: string }) {
  const [ver, setVer] = useState(false);
  const clave = `jauria:primeros-pasos:${slug}`;
  useEffect(() => {
    try {
      setVer(localStorage.getItem(clave) !== "1");
    } catch {
      setVer(true);
    }
  }, [clave]);
  if (!ver) return null;
  const cerrar = () => {
    setVer(false);
    try {
      localStorage.setItem(clave, "1");
    } catch {
      // Sin almacenamiento: vuelve a salir la próxima vez.
    }
  };
  return (
    <section aria-label="Primeros pasos" className="aparece relative rounded-2xl border border-primary/50 bg-primary/10 p-5">
      <button type="button" onClick={cerrar} aria-label="Cerrar" className="absolute top-2 right-2 p-2 text-muted-foreground hover:text-foreground">
        <X className="size-5" />
      </button>
      <p className="pr-8 text-xl font-bold">¿Es tu primera vez en Jauría?</p>
      <p className="mt-1 text-foreground/85">Antes de empezar, dedica dos minutos a la ayuda: ahí está cómo apuntarte, cómo va el día de la salida y cómo se ganan los puntos.</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Link href={`/c/${slug}/ayuda`} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary font-bold text-primary-foreground">
          <BookOpen className="size-5" /> Leer la ayuda
        </Link>
        <Link href={`/c/${slug}/guias`} className="flex h-12 items-center justify-center gap-2 rounded-xl border border-primary/50 font-bold">
          <GraduationCap className="size-5" /> Guía paso a paso
        </Link>
      </div>
    </section>
  );
}
