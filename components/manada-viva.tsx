"use client";

import { useEffect, useRef, useState } from "react";
import { TrendingDown, TrendingUp, X } from "lucide-react";

/** Los puntos suben contando al abrir la pantalla (salvo con «movimiento reducido»). */
export function ContadorDePuntos({ valor, className }: { valor: number; className?: string }) {
  const [visto, setVisto] = useState(valor);
  const hecho = useRef(false);
  useEffect(() => {
    if (hecho.current) return setVisto(valor);
    hecho.current = true;
    if (valor <= 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setVisto(valor);
    const inicio = performance.now();
    const dura = Math.min(1400, 400 + valor / 4);
    let marco = 0;
    const paso = (t: number) => {
      const x = Math.min(1, (t - inicio) / dura);
      setVisto(Math.round(valor * (1 - Math.pow(1 - x, 3))));
      if (x < 1) marco = requestAnimationFrame(paso);
    };
    setVisto(0);
    marco = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(marco);
  }, [valor]);
  return <span className={className}>{visto.toLocaleString("es-ES")}</span>;
}

type Delante = { id: string; nombre: string; puntos: number };

/**
 * Cómo te has movido en la liga desde la última vez que la miraste (en este móvil): a quién has adelantado o quién te
 * ha adelantado a ti. Se guarda en el propio móvil: no hace falta guardar nada en la base de datos.
 */
export function MovimientoEnLaLiga({
  clave,
  puesto,
  delante,
  misPuntos,
  enlace,
}: {
  /** Club y temporada: la liga empieza de cero cada año. */
  clave: string;
  puesto: number;
  /** Quienes van por delante de ti ahora. */
  delante: Delante[];
  misPuntos: number;
  /** A dónde lleva el aviso (el ranking), si no se está ya en ella. */
  enlace?: string;
}) {
  const [aviso, setAviso] = useState<{ sube: boolean; texto: string } | null>(null);
  useEffect(() => {
    const k = `jauria:liga:${clave}`;
    let antes: { puesto: number; delante: string[] } | null = null;
    try {
      antes = JSON.parse(localStorage.getItem(k) ?? "null");
    } catch {
      antes = null;
    }
    try {
      localStorage.setItem(k, JSON.stringify({ puesto, delante: delante.map((d) => d.id) }));
    } catch {
      // Sin almacenamiento (modo privado): no hay con qué comparar la próxima vez.
    }
    if (!antes || antes.puesto === puesto) return;
    const ahoraDelante = new Set(delante.map((d) => d.id));
    if (puesto < antes.puesto) {
      const adelantados = antes.delante.filter((id) => !ahoraDelante.has(id));
      setAviso({
        sube: true,
        texto: `¡Has subido al ${puesto}º puesto!${adelantados.length ? ` Has adelantado a ${adelantados.length === 1 ? "uno" : adelantados.length} de la manada.` : ""}`,
      });
    } else {
      const nuevo = delante.find((d) => !antes!.delante.includes(d.id));
      setAviso({
        sube: false,
        texto: nuevo
          ? // La diferencia de verdad (antes sumaba 1 de más) y sin «¡A por él!», que no sabe si es él o ella (auditoría del 17/12/2026).
            `${nuevo.nombre} te ha adelantado${nuevo.puntos - misPuntos > 0 ? `: te saca ${nuevo.puntos - misPuntos === 1 ? "1 punto" : `${(nuevo.puntos - misPuntos).toLocaleString("es-ES")} puntos`}` : ""}. Bajas al ${puesto}º. ¡A recuperar el puesto!`
          : `Has bajado al ${puesto}º puesto. ¡Una salida y lo recuperas!`,
      });
    }
    // Solo al entrar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!aviso) return null;
  const Icono = aviso.sube ? TrendingUp : TrendingDown;
  const contenido = (
    <>
      <Icono className={aviso.sube ? "size-6 shrink-0 text-exito" : "size-6 shrink-0 text-destructive"} />
      <span className="min-w-0 flex-1 font-semibold">{aviso.texto}</span>
    </>
  );
  return (
    <div
      role="status"
      className={`aparece flex items-center gap-3 border-l-4 bg-card py-3 pr-3 pl-4 ${aviso.sube ? "border-exito" : "border-destructive"}`}
    >
      {enlace ? (
        <a href={enlace} className="flex min-w-0 flex-1 items-center gap-3">
          {contenido}
        </a>
      ) : (
        contenido
      )}
      <button type="button" onClick={() => setAviso(null)} aria-label="Cerrar" className="-m-2 p-2 text-muted-foreground">
        <X className="size-4" />
      </button>
    </div>
  );
}
