"use client";

import { useState } from "react";
import { LocateFixed, MapPin, Trash2 } from "lucide-react";
import { Mapa } from "@/components/mapa";
import { PegarSitio } from "@/components/pegar-sitio";
import { Button } from "@/components/ui/button";
import type { Punto } from "@/lib/gpx";

type Props = {
  punto: Punto | null;
  /** Los campos ocultos se llaman `<prefijo>_lat` y `<prefijo>_lon`. */
  prefijo: string;
};

/**
 * Marcar un sitio en el mapa (la sede del club): tocando el mapa, con «Mi posición» o pegando coordenadas. Como el punto
 * de encuentro de «Editar salida»; lo elegido viaja en campos ocultos con el resto del formulario.
 */
export function ElegirPunto({ punto: inicial, prefijo }: Props) {
  const [punto, setPunto] = useState<Punto | null>(inicial);
  const [aviso, setAviso] = useState<string | null>(null);
  const [cerca, setCerca] = useState<Punto | null>(null);

  function usarMiPosicion() {
    setAviso(null);
    if (!navigator.geolocation) return setAviso("Este dispositivo no da la posición.");
    navigator.geolocation.getCurrentPosition(
      (p) => setPunto([Math.round(p.coords.latitude * 1e5) / 1e5, Math.round(p.coords.longitude * 1e5) / 1e5]),
      () => setAviso("No hemos podido saber dónde estás. Mira si has dado permiso de ubicación."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <input type="hidden" name={`${prefijo}_lat`} value={punto?.[0] ?? ""} />
      <input type="hidden" name={`${prefijo}_lon`} value={punto?.[1] ?? ""} />
      <Mapa key={cerca?.join()} punto={punto} alElegir={setPunto} inicio={cerca ? { punto: cerca, zoom: 14 } : undefined} className="lg:h-[26rem]" />
      <p data-testid="estado-sede" className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <MapPin className="size-4 shrink-0" />
        {punto ? `Marcado en ${punto[0]}, ${punto[1]}. Toca el mapa para cambiarlo.` : "Toca el mapa donde está el sitio."}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" size="sm" onClick={usarMiPosicion}>
          <LocateFixed />
          Mi posición
        </Button>
        {punto ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => setPunto(null)}>
            <Trash2 />
            Quitar punto
          </Button>
        ) : null}
      </div>
      <PegarSitio id={`${prefijo}_coordenadas`} punto={punto} alLeer={(p) => (setPunto(p), setAviso(null))} alAcercar={(p) => (setPunto(null), setCerca(p))} />
      {aviso ? (
        <p role="alert" className="border-l-4 border-destructive py-1.5 pl-3 text-sm text-destructive">
          {aviso}
        </p>
      ) : null}
    </div>
  );
}
