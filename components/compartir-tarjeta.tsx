"use client";

import { useEffect, useRef, useState } from "react";
import { Check, LoaderCircle, Share2 } from "lucide-react";

/**
 * Compartir una salida como imagen: la tarjeta vertical (la ruta, el club, la fecha y la web del club) lista para
 * WhatsApp o para subirla a historias. En el móvil se abre su menú de compartir con la imagen y el enlace; donde no se
 * puede (casi todos los ordenadores), se descarga la imagen y se copia el enlace.
 */
export function CompartirTarjeta({
  imagen,
  enlace,
  texto,
  fichero,
  rotulo,
  detalle,
}: {
  /** Dirección de la imagen (`…/tarjeta.png`). */
  imagen: string;
  /** El enlace que va con ella (la salida abierta o la web del club). */
  enlace: string;
  texto: string;
  /** Nombre del archivo, sin «.png». */
  fichero: string;
  rotulo: string;
  detalle: string;
}) {
  const [estado, setEstado] = useState<"quieto" | "preparando" | "descargada" | "error">("quieto");

  // La imagen se prepara antes de tocar, al acercarse a ella (no al abrir la salida, que gastaba datos a quien no la
  // comparte): el iPhone solo deja abrir su menú de compartir justo al tocar, no después de
  // esperar a que llegue la imagen.
  const archivo = useRef<Promise<File> | null>(null);
  function preparar() {
    archivo.current ??= fetch(imagen)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error("sin imagen"))))
      .then((b) => new File([b], `${fichero}.png`, { type: "image/png" }));
    archivo.current.catch(() => (archivo.current = null));
    return archivo.current;
  }
  const seccion = useRef<HTMLElement>(null);
  useEffect(() => {
    const caja = seccion.current;
    if (!caja) return;
    const vigia = new IntersectionObserver(
      ([visto]) => {
        if (!visto?.isIntersecting) return;
        vigia.disconnect();
        void preparar().catch(() => {});
      },
      { rootMargin: "200px" },
    );
    vigia.observe(caja);
    return () => vigia.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imagen]);

  async function compartir() {
    setEstado("preparando");
    try {
      const f = await preparar();
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [f] })) {
        try {
          // El enlace va en el texto: con una imagen, varias apps tiran el campo `url`.
          await navigator.share({ files: [f], text: `${texto}\n${enlace}` });
          setEstado("quieto");
          return;
        } catch (e) {
          // Cancelado: nada. Si el móvil no lo deja (p. ej. tardó en llegar la imagen), se descarga.
          if ((e as Error).name === "AbortError") return setEstado("quieto");
        }
      }
      const url = URL.createObjectURL(f);
      const a = document.createElement("a");
      a.href = url;
      a.download = f.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      await navigator.clipboard?.writeText(enlace).catch(() => {});
      setEstado("descargada");
    } catch {
      setEstado("error");
    }
  }

  return (
    <section ref={seccion} aria-label="Compartir como imagen" className="flex items-center gap-4 rounded-2xl border border-tono/10 p-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={imagen} alt="" loading="lazy" width={72} height={90} className="h-[90px] w-[72px] shrink-0 rounded-lg border border-tono/10 bg-muted object-cover" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="leading-snug">
          <span className="block font-bold">{rotulo}</span>
          <span className="text-sm text-muted-foreground">
            {estado === "descargada"
              ? "Imagen descargada y enlace copiado: pégalos donde quieras."
              : estado === "error"
                ? "No se ha podido preparar la imagen. Prueba otra vez."
                : detalle}
          </span>
        </p>
        <button
          type="button"
          onClick={compartir}
          disabled={estado === "preparando"}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 font-bold text-primary-foreground disabled:opacity-70"
        >
          {estado === "preparando" ? (
            <LoaderCircle className="size-5 animate-spin" />
          ) : estado === "descargada" ? (
            <Check className="size-5" />
          ) : (
            <Share2 className="size-5" />
          )}
          {estado === "preparando" ? "Preparando…" : "Compartir"}
        </button>
      </div>
    </section>
  );
}
