"use client";

import { useState } from "react";
import { LocateFixed, MapPin, Trash2 } from "lucide-react";
import { Mapa } from "@/components/mapa";
import { Button } from "@/components/ui/button";
import { Campo, Input } from "@/components/ui/input";
import { leerCoordenadas, type Punto } from "@/lib/gpx";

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
  const [coordenadas, setCoordenadas] = useState("");

  function usarMiPosicion() {
    setAviso(null);
    if (!navigator.geolocation) return setAviso("Este dispositivo no da la posición.");
    navigator.geolocation.getCurrentPosition(
      (p) => setPunto([Math.round(p.coords.latitude * 1e5) / 1e5, Math.round(p.coords.longitude * 1e5) / 1e5]),
      () => setAviso("No hemos podido saber dónde estás. Mira si has dado permiso de ubicación."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function alEscribir(texto: string) {
    setCoordenadas(texto);
    const leidas = leerCoordenadas(texto);
    if (leidas) {
      setPunto(leidas);
      setAviso(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <input type="hidden" name={`${prefijo}_lat`} value={punto?.[0] ?? ""} />
      <input type="hidden" name={`${prefijo}_lon`} value={punto?.[1] ?? ""} />
      <Mapa punto={punto} alElegir={setPunto} className="lg:h-[26rem]" />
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
      <Campo etiqueta="O pega las coordenadas" htmlFor={`${prefijo}_coordenadas`} ayuda="Como salen al mantener pulsado un sitio en Google Maps: 36.8381, -2.4597">
        <Input id={`${prefijo}_coordenadas`} inputMode="text" placeholder="36.8381, -2.4597" value={coordenadas} onChange={(e) => alEscribir(e.target.value)} />
      </Campo>
      {aviso ? (
        <p role="alert" className="border-l-4 border-destructive py-1.5 pl-3 text-sm text-destructive">
          {aviso}
        </p>
      ) : null}
    </div>
  );
}
