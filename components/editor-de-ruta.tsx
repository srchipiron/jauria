"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { FileUp, LocateFixed, MapPin, Route, Trash2 } from "lucide-react";
import { Mapa } from "@/components/mapa";
import { Button } from "@/components/ui/button";
import { Campo, Input } from "@/components/ui/input";
import { aligerar, kilometros, leerCoordenadas, puntosDeGpx, type Punto } from "@/lib/gpx";

type Props = {
  punto: Punto | null;
  ruta: Punto[] | null;
  rutaNombre: string | null;
  rutaEnlace: string | null;
  /** Dónde empieza el mapa si la salida aún no tiene punto: la zona del club. */
  inicio?: { punto: Punto; zoom: number } | null;
};

/**
 * Bloque del formulario de una salida para el mapa: punto de encuentro, ruta desde un GPX y enlace a otra app.
 * Lo elegido viaja en campos ocultos con el resto del formulario.
 */
export function EditorDeRuta({ punto: puntoInicial, ruta: rutaInicial, rutaNombre, rutaEnlace, inicio }: Props) {
  const [punto, setPunto] = useState<Punto | null>(puntoInicial);
  const [ruta, setRuta] = useState<Punto[] | null>(rutaInicial);
  const [nombre, setNombre] = useState(rutaNombre ?? "");
  const [aviso, setAviso] = useState<string | null>(null);
  const [coordenadas, setCoordenadas] = useState("");
  const fichero = useRef<HTMLInputElement>(null);

  async function alElegirFichero(evento: ChangeEvent<HTMLInputElement>) {
    const elegido = evento.target.files?.[0];
    if (!elegido) return;
    setAviso(null);
    if (elegido.size > 20 * 1024 * 1024) return setAviso("Ese fichero es demasiado grande (más de 20 MB).");
    const puntos = puntosDeGpx(await elegido.text());
    if (puntos.length < 2) return setAviso("No hemos encontrado una ruta en ese fichero. Tiene que ser un GPX con una pista o una ruta.");
    setRuta(aligerar(puntos));
    setNombre(elegido.name.slice(0, 120));
    // Lo normal es quedar donde empieza la ruta: se propone si aún no hay punto.
    if (!punto) setPunto(aligerar([puntos[0]!, puntos[1]!])[0]!);
  }

  function quitarRuta() {
    setRuta(null);
    setNombre("");
    if (fichero.current) fichero.current.value = "";
  }

  function usarMiPosicion() {
    setAviso(null);
    if (!navigator.geolocation) return setAviso("Este dispositivo no da la posición.");
    navigator.geolocation.getCurrentPosition(
      (p) => setPunto([Math.round(p.coords.latitude * 1e5) / 1e5, Math.round(p.coords.longitude * 1e5) / 1e5]),
      () => setAviso("No hemos podido saber dónde estás. Mira si has dado permiso de ubicación."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function alEscribirCoordenadas(texto: string) {
    setCoordenadas(texto);
    const leidas = leerCoordenadas(texto);
    if (leidas) {
      setPunto(leidas);
      setAviso(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <input type="hidden" name="con_mapa" value="1" />
      <input type="hidden" name="encuentro_lat" value={punto?.[0] ?? ""} />
      <input type="hidden" name="encuentro_lon" value={punto?.[1] ?? ""} />
      <input type="hidden" name="ruta" value={ruta ? JSON.stringify(ruta) : ""} />
      <input type="hidden" name="ruta_nombre" value={ruta ? nombre : ""} />

      <div>
        <p className="mb-1.5 text-sm font-medium">Punto de encuentro en el mapa</p>
        <Mapa punto={punto} ruta={ruta} alElegir={setPunto} inicio={inicio} />
        <p data-testid="estado-punto" className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
          <MapPin className="size-4 shrink-0" />
          {punto ? `Marcado en ${punto[0]}, ${punto[1]}. Toca el mapa para cambiarlo.` : "Toca el mapa donde quedáis."}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" size="sm" className="h-11" onClick={usarMiPosicion}>
          <LocateFixed />
          Estoy aquí
        </Button>
        {ruta ? (
          <Button type="button" variant="outline" size="sm" className="h-11" onClick={() => setPunto(ruta[0]!)}>
            <Route />
            Inicio de la ruta
          </Button>
        ) : null}
        {punto ? (
          <Button type="button" variant="ghost" size="sm" className="h-11" onClick={() => setPunto(null)}>
            <Trash2 />
            Quitar punto
          </Button>
        ) : null}
      </div>

      <Campo etiqueta="O pega las coordenadas" htmlFor="coordenadas" ayuda="Como salen al mantener pulsado un sitio en Google Maps: 36.8381, -2.4597">
        <Input id="coordenadas" inputMode="text" placeholder="36.8381, -2.4597" value={coordenadas} onChange={(e) => alEscribirCoordenadas(e.target.value)} />
      </Campo>

      <div>
        <p className="mb-1.5 text-sm font-medium">Ruta (fichero GPX)</p>
        {ruta ? (
          <div className="flex items-center gap-3 rounded-lg border border-primary/50 bg-primary/10 p-3">
            <Route className="size-5 shrink-0 text-primary" />
            <p data-testid="estado-ruta" className="min-w-0 flex-1 text-sm">
              <span className="block truncate font-semibold">{nombre || "Ruta"}</span>
              <span className="text-muted-foreground">Unos {kilometros(ruta).toLocaleString("es-ES")} km</span>
            </p>
            <Button type="button" variant="ghost" size="sm" onClick={quitarRuta}>
              <Trash2 />
              Quitar
            </Button>
          </div>
        ) : null}
        <label className="mt-2 flex h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-input font-semibold hover:bg-muted">
          <FileUp className="size-5" />
          {ruta ? "Cambiar por otro GPX" : "Importar GPX"}
          <input ref={fichero} type="file" accept=".gpx,application/gpx+xml,application/xml,text/xml" className="sr-only" onChange={alElegirFichero} aria-label="Fichero GPX de la ruta" />
        </label>
        <p className="mt-1.5 text-sm text-muted-foreground">El que exportan Calimoto, Kurviger, Wikiloc, Google My Maps o tu GPS.</p>
      </div>

      {aviso ? (
        <p role="alert" className="border-l-4 border-destructive py-1.5 pl-3 text-sm text-destructive">
          {aviso}
        </p>
      ) : null}

      <Campo etiqueta="Enlace a la ruta en otra app (opcional)" htmlFor="ruta_enlace" ayuda="Si la tienes en Calimoto, Kurviger, Google Maps, Wikiloc… pega aquí su enlace.">
        <Input id="ruta_enlace" name="ruta_enlace" type="url" inputMode="url" placeholder="https://…" maxLength={500} defaultValue={rutaEnlace ?? undefined} />
      </Campo>
    </div>
  );
}
