"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";

/**
 * En el móvil, cuando el botón principal de arriba ya no se ve, sube una barra abajo con «Crea tu club o grupo».
 * Se esconde otra vez cuando se ve el remate del final (que ya lleva su botón). En el ordenador no sale.
 */
export function LlamadaFija({ arriba, abajo }: { arriba: string; abajo: string }) {
  const [pasado, setPasado] = useState(false);
  const [alFinal, setAlFinal] = useState(false);

  useEffect(() => {
    const a = document.getElementById(arriba);
    const b = document.getElementById(abajo);
    const observador = new IntersectionObserver((entradas) => {
      for (const e of entradas) {
        if (e.target === a) setPasado(!e.isIntersecting && e.boundingClientRect.top < 0);
        if (e.target === b) setAlFinal(e.isIntersecting);
      }
    });
    if (a) observador.observe(a);
    if (b) observador.observe(b);
    return () => observador.disconnect();
  }, [arriba, abajo]);

  const ver = pasado && !alFinal;
  return (
    <div
      aria-hidden={!ver}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-background/90 p-3 backdrop-blur-xl transition-transform duration-300 lg:hidden ${ver ? "translate-y-0" : "translate-y-full"}`}
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      <Link
        href="/crear"
        tabIndex={ver ? 0 : -1}
        className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-xl font-black text-primary-foreground shadow-[0_0_30px_-8px_var(--primary)]"
      >
        Crea tu club o grupo
        <ArrowRight className="size-6" />
      </Link>
    </div>
  );
}
