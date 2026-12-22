"use client";

import { useEffect, useState } from "react";
import { CloudOff } from "lucide-react";

/** Donde guarda el móvil las hojas de ruta (la misma que usa `public/sw.js`). */
const HOJAS = "jauria-hojas";

/**
 * Guarda en el móvil la hoja de ruta de la salida (`…/salidas/[id]/hoja`) para ir sin cobertura (v0.64.17). Se hace
 * sola al abrir la salida desde el día antes; si no hay red en la ruta, la app enseña esa hoja. Borra de paso las de
 * salidas que ya pasaron. Con `callada`, lo hace sin decir nada (en el modo en ruta, para tenerla al día).
 */
export function GuardarSinCobertura({ hoja, callada = false }: { hoja: string; callada?: boolean }) {
  const [estado, setEstado] = useState<"guardando" | "guardada" | "no">("guardando");

  useEffect(() => {
    if (!("caches" in window)) return setEstado("no");
    let vivo = true;
    (async () => {
      try {
        const cache = await caches.open(HOJAS);
        for (const peticion of await cache.keys()) {
          const hasta = (await cache.match(peticion))?.headers.get("X-Jauria-Hasta");
          if (!hasta || new Date(hasta).getTime() < Date.now()) await cache.delete(peticion);
        }
        const respuesta = await fetch(hoja, { cache: "no-store" });
        // (Con la sesión caducada contesta la pantalla de «Entrar»: esa no se guarda encima de la buena.)
        if (respuesta.ok && !respuesta.redirected) await cache.put(hoja, respuesta);
        // Sin red ahora mismo: vale la que ya hubiera guardada.
        const hay = await cache.match(hoja);
        if (vivo) setEstado(hay ? "guardada" : "no");
      } catch {
        if (vivo) setEstado((await caches.match(hoja).catch(() => undefined)) ? "guardada" : "no");
      }
    })();
    return () => {
      vivo = false;
    };
  }, [hoja]);

  if (callada || estado !== "guardada") return null;
  return (
    <p className="flex items-start gap-2 text-sm text-muted-foreground" role="status">
      <CloudOff className="mt-0.5 size-4 shrink-0 text-primary" />
      <span>
        Guardada en este móvil para ir sin cobertura: si no hay red en la ruta, la app te enseña la hora, las paradas, la ruta y a quién llamar.{" "}
        <a href={hoja} className="font-semibold text-primary underline-offset-2 hover:underline">
          Verla
        </a>
      </span>
    </p>
  );
}
