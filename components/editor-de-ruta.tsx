"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { ClipboardPaste, FileUp, History, LocateFixed, MapPin, PenLine, Route, Trash2 } from "lucide-react";
import { DibujarRuta } from "@/components/dibujar-ruta";
import { EditarParadas } from "@/components/editar-paradas";
import { Mapa } from "@/components/mapa";
import { Button } from "@/components/ui/button";
import { Campo, Input } from "@/components/ui/input";
import { aligerar, kilometros, leerCoordenadas, puntosDeGpx, type Punto } from "@/lib/gpx";
import { fechaCorta } from "@/lib/formato";
import { rutaGuardada, type RutaGuardada } from "@/lib/ruta-guardada";
import type { ParadaDeSiempre, PuntoHabitual, RutaDeAntes } from "@/lib/inicio-mapa";
import type { Parada } from "@/lib/tiempo-ruta";

type Props = {
  /** Lo que va entre el punto de encuentro y la ruta (al crear, un botón para acabar ya). */
  trasElPunto?: ReactNode;
  punto: Punto | null;
  ruta: Punto[] | null;
  rutaNombre: string | null;
  rutaEnlace: string | null;
  /** Dónde empieza el mapa si la salida aún no tiene punto: la zona del club. */
  inicio?: { punto: Punto; zoom: number } | null;
  /** El nombre del punto de encuentro («Gasolinera de la rotonda»): va en el mismo bloque que el mapa. */
  lugar: string;
  /** Donde más ha quedado el club: se eligen con un toque (nombre y punto a la vez). */
  habituales?: PuntoHabitual[];
  /** Rutas que el club ya hizo: se repite una con un toque (su trazado se descarga entonces). */
  rutasDeAntes?: RutaDeAntes[];
  /** El club, para descargar el trazado de una ruta de antes. */
  slug?: string;
  /** Las paradas, aquí para que sepan los km de la ruta en cuanto se importa el GPX. */
  /** `deSiempre`: los sitios donde el club ya ha parado, para elegirlos con un toque. */
  paradas: { inicial: Parada[]; salidaIso: string | null; vuelta: string | null; deSiempre?: ParadaDeSiempre[] };
};

/**
 * Bloque del formulario de una salida (al crearla y al editarla) con todo lo que va sobre el mapa: el punto de
 * encuentro (nombre y sitio, o uno de los de siempre con un toque), la ruta desde un GPX o un enlace, y las paradas.
 * Lo elegido viaja en campos ocultos con el resto del formulario.
 */
export function EditorDeRuta({ punto: puntoInicial, ruta: rutaInicial, rutaNombre, rutaEnlace, inicio, lugar: lugarInicial, habituales = [], rutasDeAntes = [], slug, paradas, trasElPunto }: Props) {
  const [punto, setPunto] = useState<Punto | null>(puntoInicial);
  const [lugar, setLugar] = useState(lugarInicial);
  const [pegar, setPegar] = useState(false);
  const [ruta, setRuta] = useState<Punto[] | null>(rutaInicial);
  const [nombre, setNombre] = useState(rutaNombre ?? "");
  // Una ruta trae hasta 1.500 puntos: que no se cuente otra vez con cada letra que se escribe.
  const km = useMemo(() => (ruta ? kilometros(ruta) : null), [ruta]);
  const rutaEnTexto = useMemo(() => (ruta ? JSON.stringify(ruta) : ""), [ruta]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [coordenadas, setCoordenadas] = useState("");
  const [dibujando, setDibujando] = useState(false);
  const [cargando, setCargando] = useState<string | null>(null);
  const fichero = useRef<HTMLInputElement>(null);
  // La que se hizo en «Rutas cerca de ti» con este móvil: se ofrece, no se pone sola.
  const [hecha, setHecha] = useState<RutaGuardada | null>(null);
  useEffect(() => setHecha(rutaGuardada()), []);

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

  // Repetir una ruta que el club ya hizo: se baja su GPX (la base de datos decide si se puede ver) y se usa tal cual.
  async function usarRutaDeAntes(r: RutaDeAntes) {
    if (!slug || cargando) return;
    setAviso(null);
    setCargando(r.id);
    try {
      const respuesta = await fetch(`/c/${slug}/salidas/${r.id}/ruta.gpx`, { cache: "no-store" });
      const puntos = respuesta.ok ? puntosDeGpx(await respuesta.text()) : [];
      if (puntos.length < 2) return setAviso("No hemos podido traer esa ruta. Prueba otra vez en un momento.");
      setRuta(puntos);
      setNombre(r.nombre);
      setDibujando(false);
      if (fichero.current) fichero.current.value = "";
      if (!punto) setPunto(puntos[0]!);
    } catch {
      setAviso("No hemos podido traer esa ruta. Mira si tienes conexión.");
    } finally {
      setCargando(null);
    }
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
    <div className="flex min-w-0 flex-col gap-6">
      <input type="hidden" name="con_mapa" value="1" />
      <input type="hidden" name="encuentro_lat" value={punto?.[0] ?? ""} />
      <input type="hidden" name="encuentro_lon" value={punto?.[1] ?? ""} />
      <input type="hidden" name="ruta" value={rutaEnTexto} />
      <input type="hidden" name="ruta_nombre" value={ruta ? nombre : ""} />

      <fieldset className="flex min-w-0 flex-col gap-3">
        <legend className="sr-only">Dónde quedáis</legend>
        <Campo etiqueta="Punto de encuentro" htmlFor="punto">
          <Input id="punto" name="punto_encuentro" required maxLength={200} placeholder="Gasolinera de la rotonda" value={lugar} onChange={(e) => setLugar(e.target.value)} />
        </Campo>
        {habituales.length ? (
          <div>
            <p className="mb-1.5 text-sm text-muted-foreground">Donde soléis quedar:</p>
            <div className="flex flex-wrap gap-2">
              {habituales.map((h) => {
                const elegido = lugar.trim() === h.nombre && punto?.[0] === h.punto[0] && punto?.[1] === h.punto[1];
                return (
                  <button
                    key={h.nombre}
                    type="button"
                    aria-pressed={elegido}
                    onClick={() => {
                      setLugar(h.nombre);
                      setPunto(h.punto);
                    }}
                    className="flex min-h-11 max-w-full items-center gap-1.5 rounded-lg border border-tono/15 px-3 text-left text-sm font-semibold hover:bg-tono/5 aria-pressed:border-primary aria-pressed:bg-primary/10"
                  >
                    <MapPin className="size-4 shrink-0 text-primary" />
                    <span className="truncate">{h.nombre}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
        <div>
          {/* En el ordenador, más alto: se apunta con el ratón y hay sitio. */}
          <Mapa punto={punto} ruta={ruta} alElegir={setPunto} inicio={inicio} className="lg:h-[26rem]" />
          <p data-testid="estado-punto" className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
            <MapPin className="size-4 shrink-0" />
            {punto ? `Marcado en ${punto[0]}, ${punto[1]}. Toca en otro sitio para moverlo.` : "Toca el mapa donde quedáis, para que sepan llegar. Si no, será donde pulses «Estoy aquí» al llegar."}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" size="sm" className="h-11" onClick={usarMiPosicion}>
            <LocateFixed />
            Mi posición
          </Button>
          {ruta ? (
            <Button type="button" variant="outline" size="sm" className="h-11 px-2" onClick={() => setPunto(ruta[0]!)}>
              <Route />
              Inicio de ruta
            </Button>
          ) : null}
          <Button type="button" variant="ghost" size="sm" className="h-11 px-2" aria-expanded={pegar} onClick={() => setPegar((v) => !v)}>
            <ClipboardPaste />
            Coordenadas
          </Button>
          {punto ? (
            <Button type="button" variant="ghost" size="sm" className="h-11 px-2" onClick={() => setPunto(null)}>
              <Trash2 />
              Quitar punto
            </Button>
          ) : null}
        </div>
        {pegar ? (
          <Campo etiqueta="Pega las coordenadas" htmlFor="coordenadas" ayuda="Como salen al mantener pulsado un sitio en Google Maps: 36.8381, -2.4597">
            <Input id="coordenadas" inputMode="text" placeholder="36.8381, -2.4597" value={coordenadas} onChange={(e) => alEscribirCoordenadas(e.target.value)} autoFocus />
          </Campo>
        ) : null}
      </fieldset>

      {trasElPunto}

      <div>
        <p className="mb-1.5 font-semibold">La ruta (opcional)</p>
        {ruta ? (
          <div className="flex items-center gap-3 border-l-4 border-primary py-1.5 pl-3">
            <Route className="size-5 shrink-0 text-primary" />
            <p data-testid="estado-ruta" className="min-w-0 flex-1 text-sm">
              <span className="block truncate font-semibold">{nombre || "Ruta"}</span>
              <span className="text-muted-foreground">Unos {(km ?? 0).toLocaleString("es-ES")} km</span>
            </p>
            <Button type="button" variant="ghost" size="sm" onClick={quitarRuta}>
              <Trash2 />
              Quitar
            </Button>
          </div>
        ) : null}
        {hecha && !ruta && !dibujando ? (
          <Button
            type="button"
            className="h-auto min-h-12 w-full whitespace-normal py-2"
            onClick={() => {
              setRuta(aligerar(hecha.ruta));
              setNombre(hecha.nombre);
              if (!punto) setPunto(hecha.ruta[0]!);
            }}
          >
            <Route />
            Poner la que te hiciste: {hecha.nombre}
          </Button>
        ) : null}
        {dibujando ? (
          <div className="mt-2">
            <DibujarRuta
              desde={punto}
              inicio={inicio}
              alCancelar={() => setDibujando(false)}
              alTerminar={(puntos) => {
                setRuta(puntos);
                setNombre("Ruta dibujada en Jauría");
                if (fichero.current) fichero.current.value = "";
                if (!punto) setPunto(puntos[0]!);
                setDibujando(false);
              }}
            />
          </div>
        ) : (
          <Button type="button" variant="outline" className="mt-2 h-12 w-full font-semibold" onClick={() => setDibujando(true)}>
            <PenLine className="size-5" />
            {ruta ? "Dibujar otra en el mapa" : "Dibujarla en el mapa"}
          </Button>
        )}
        <label className="mt-2 flex h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-input font-semibold hover:bg-muted">
          <FileUp className="size-5" />
          {ruta ? "Cambiar por otro GPX" : "Importar GPX"}
          <input ref={fichero} type="file" accept=".gpx,application/gpx+xml,application/xml,text/xml" className="sr-only" onChange={alElegirFichero} aria-label="Fichero GPX de la ruta" />
        </label>
        <p className="mt-1.5 text-sm text-muted-foreground">El que exportan Calimoto, Kurviger, Wikiloc, Google My Maps o tu GPS.</p>
        {slug && rutasDeAntes.length ? (
          <div className="mt-4">
            <p className="mb-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
              <History className="size-4 shrink-0" />
              O repite una que ya hicisteis:
            </p>
            <ul className="flex flex-col divide-y divide-tono/10 rounded-lg border border-tono/15" data-testid="rutas-de-antes">
              {rutasDeAntes.map((r) => {
                const elegida = !!ruta && nombre === r.nombre && Math.abs((km ?? 0) - r.km) < 2;
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      aria-pressed={elegida}
                      disabled={!!cargando}
                      onClick={() => usarRutaDeAntes(r)}
                      className="flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left hover:bg-tono/5 disabled:opacity-60 aria-pressed:bg-primary/10"
                    >
                      <Route className="size-4 shrink-0 text-primary" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{r.titulo}</span>
                        <span className="text-sm text-muted-foreground">
                          {Math.round(r.km).toLocaleString("es-ES")} km · {cargando === r.id ? "trayéndola…" : fechaCorta(r.fecha)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </div>

      {aviso ? (
        <p role="alert" className="border-l-4 border-destructive py-1.5 pl-3 text-sm text-destructive">
          {aviso}
        </p>
      ) : null}

      <Campo etiqueta="Enlace a la ruta en otra app (opcional)" htmlFor="ruta_enlace" ayuda="Si la tienes en Calimoto, Kurviger, Google Maps, Wikiloc… pega aquí su enlace.">
        <Input id="ruta_enlace" name="ruta_enlace" type="url" inputMode="url" placeholder="https://…" maxLength={500} defaultValue={rutaEnlace ?? undefined} />
      </Campo>

      <EditarParadas inicial={paradas.inicial} salidaIso={paradas.salidaIso} km={km} vuelta={paradas.vuelta} deSiempre={paradas.deSiempre ?? []} />
    </div>
  );
}
