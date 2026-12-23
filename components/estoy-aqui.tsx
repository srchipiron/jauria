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
 */
export function EstoyAqui({
  slug,
  salidaId,
  abrir,
  conRuta,
  grande,
  puntos,
}: {
  slug: string;
  salidaId: string;
  /** Quien la creó: así abre la ruta. */
  abrir?: boolean;
  /** Lleva la ruta cargada: se puede unir por el camino. */
  conRuta?: boolean;
  /** En el modo en ruta: botón enorme (para guantes) y la explicación en una línea. */
  grande?: boolean;
  /** Los que da llegar antes de la hora; `null` si esta salida no los da (o aún no se sabe). */
  puntos: number | null;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [enviando, empezar] = useTransition();

  function marcar() {
    setError(null);
    if (!("geolocation" in navigator)) return setError("Este móvil no da la ubicación.");
    setBuscando(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBuscando(false);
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
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 30_000 },
    );
  }

  const ocupado = buscando || enviando;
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
        <p className="text-center text-lg font-semibold">{abrir ? "Al llegar al punto de encuentro: abre la ruta." : puntos ? `Antes de la hora: +${puntos} puntos.` : "Al llegar al punto de encuentro, un toque."}</p>
      ) : (
        <p className="text-center text-muted-foreground">
          {abrir ? "Púlsalo al llegar al punto de encuentro: si no, la salida se cancela sola. " : "Púlsalo al llegar al punto de encuentro. "}
          {puntos ? `Antes de la hora: +${puntos} puntos.` : ""}
          {conRuta && !abrir ? " ¿Te unes por el camino? Púlsalo cuando te juntes con el grupo." : ""}
        </p>
      )}
    </div>
  );
}
