"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, MapPinCheck } from "lucide-react";
import { festejar } from "@/components/celebracion";
import { intentar } from "@/lib/intentar";
import { refrescarConRed } from "@/lib/refrescar";
import { estoyAqui } from "@/lib/acciones";

/**
 * «Estoy aquí»: al llegar al punto de encuentro, un toque. El móvil da la posición, la base de datos mira que estés a
 * menos de 300 m y lo apunta (la posición no se guarda). Llegar antes de la hora da puntos de puntualidad.
 * Si la salida no tiene el punto en el mapa, lo pone quien la creó al pulsarlo allí (se le pregunta antes).
 */
/** Con peor precisión que esta (metros) no se guarda el punto: el móvil aún no sabe bien dónde está. */
const PRECISION_PARA_EL_PUNTO = 200;

export function EstoyAqui({
  slug,
  salidaId,
  abrir,
  conRuta,
  sinPunto,
  soyQuienLaCrea,
  grande,
  puntos,
}: {
  slug: string;
  salidaId: string;
  /** Quien la creó: así abre la ruta. */
  abrir?: boolean;
  /** Lleva la ruta cargada: se puede unir por el camino. */
  conRuta?: boolean;
  /** Falta el punto en el mapa: lo escrito en «Punto de encuentro». `null` si ya lo tiene. */
  sinPunto: string | null;
  soyQuienLaCrea: boolean;
  /** En el modo en ruta: botón enorme (para guantes) y la explicación en una línea. */
  grande?: boolean;
  /** Los que da llegar antes de la hora; `null` si esta salida no los da (o aún no se sabe). */
  puntos: number | null;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [enviando, empezar] = useTransition();

  const pongoElPunto = sinPunto !== null && soyQuienLaCrea;

  function marcar() {
    setError(null);
    // Queda guardado y lo ve quien ve la salida: que nadie marque su casa sin querer.
    if (pongoElPunto && !window.confirm(`¿Ya estás en «${sinPunto}»? El sitio donde estás ahora quedará como punto de encuentro en el mapa.`)) return;
    if (!("geolocation" in navigator)) return setError("Este móvil no da la ubicación.");
    setBuscando(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBuscando(false);
        if (pongoElPunto && pos.coords.accuracy > PRECISION_PARA_EL_PUNTO) {
          return setError("El móvil todavía no sabe bien dónde estás. Espera un momento al aire libre y púlsalo otra vez.");
        }
        empezar(async () => {
          const r = await intentar(() => estoyAqui(slug, salidaId, pos.coords.latitude, pos.coords.longitude));
          if (r.error) setError(r.error);
          else {
            festejar(
              abrir
                ? { emoji: "🏁", titulo: "¡Ruta abierta!", texto: "Ya pueden marcar su llegada los demás." }
                : { emoji: "📍", titulo: "¡Ya estás!", texto: "Tu llegada queda apuntada. ¡Buena ruta!" },
            );
            void refrescarConRed(router);
          }
        });
      },
      () => {
        setBuscando(false);
        setError("No hemos podido saber dónde estás. Mira que el móvil deje usar la ubicación a esta página.");
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: pongoElPunto ? 0 : 30_000 },
    );
  }

  const ocupado = buscando || enviando;
  const esperando = sinPunto !== null && !soyQuienLaCrea;
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={marcar}
        disabled={ocupado}
        className={
          grande
            ? "flex min-h-32 w-full items-center justify-center gap-4 rounded-3xl bg-primary px-4 text-3xl font-black text-primary-foreground disabled:opacity-70"
            : "brillo flex h-16 items-center justify-center gap-3 rounded-2xl bg-primary text-xl font-black text-primary-foreground disabled:opacity-70"
        }
      >
        {ocupado ? <LoaderCircle className={grande ? "size-10 animate-spin" : "size-6 animate-spin"} /> : <MapPinCheck className={grande ? "size-10 shrink-0" : "size-7"} />}
        {buscando ? "Mirando dónde estás…" : enviando ? "Apuntando…" : abrir ? "Estoy aquí: abrir la ruta" : "Estoy aquí"}
      </button>
      {error ? (
        <p role="alert" className={`text-center font-semibold text-destructive ${grande ? "text-lg" : ""}`}>
          {error}
        </p>
      ) : grande ? (
        <p className="text-center text-lg font-semibold">{esperando ? "Primero lo pulsa quien organiza, al llegar." : abrir ? "Al llegar al punto de encuentro: abre la ruta." : puntos ? `Antes de la hora: +${puntos} puntos.` : "Al llegar al punto de encuentro, un toque."}</p>
      ) : (
        <p className="text-center text-muted-foreground">
          {esperando
            ? "Primero lo pulsa quien organiza, al llegar; después, los demás. "
            : pongoElPunto
              ? `Púlsalo al llegar: el sitio donde estés quedará como punto de encuentro.${abrir ? " Si no lo pulsas, la salida se cancela sola." : ""} `
              : abrir
              ? "Púlsalo al llegar al punto de encuentro: si no, la salida se cancela sola. " : "Púlsalo al llegar al punto de encuentro. "}
          {puntos ? `Antes de la hora: +${puntos} puntos.` : ""}
          {conRuta && !abrir ? " ¿Te unes por el camino? Púlsalo cuando te juntes con el grupo." : ""}
        </p>
      )}
    </div>
  );
}
