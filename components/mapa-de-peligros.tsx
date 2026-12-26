"use client";

import { useMemo, useState } from "react";
import { LocateFixed } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { Mapa } from "@/components/mapa";
import { SelectorDeFotos } from "@/components/selector-de-fotos";
import { TituloSeccion } from "@/components/tarjetas";
import { Campo, Input } from "@/components/ui/input";
import { ponerPeligro } from "@/lib/acciones-peligros";
import type { Punto } from "@/lib/gpx";
import { HORAS_DE_PELIGRO, NOMBRE_DE_PELIGRO, TIPOS_DE_PELIGRO, type AvisoEnMapa } from "@/lib/peligros";

/**
 * El mapa de los peligros del club y, debajo, lo justo para poner uno: tocar el mapa (o «Donde estoy»), qué hay, una
 * nota, cuánto dura y, si se quiere, una foto. Al tocar un aviso del mapa se baja a su tarjeta en la lista.
 */
export function MapaDePeligros({
  slug,
  avisos,
  inicio,
}: {
  slug: string;
  avisos: AvisoEnMapa[];
  inicio: { punto: Punto; zoom: number } | null;
}) {
  const [punto, setPunto] = useState<Punto | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [sinUbicacion, setSinUbicacion] = useState("");
  const [vista, setVista] = useState<{ puntos: Punto[]; ts: number } | null>(() =>
    avisos.length ? { puntos: avisos.map((a) => [a.lat, a.lon] as Punto), ts: 1 } : null,
  );
  const accion = useMemo(() => ponerPeligro.bind(null, slug), [slug]);

  function dondeEstoy() {
    if (!navigator.geolocation) {
      setSinUbicacion("Este móvil no da la ubicación: toca el mapa donde está.");
      return;
    }
    setBuscando(true);
    setSinUbicacion("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBuscando(false);
        const p: Punto = [Math.round(pos.coords.latitude * 1e5) / 1e5, Math.round(pos.coords.longitude * 1e5) / 1e5];
        setPunto(p);
        setVista({ puntos: [p], ts: Date.now() });
      },
      () => {
        setBuscando(false);
        setSinUbicacion("No hemos podido saber dónde estás: toca el mapa donde está el peligro.");
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  }

  return (
    // En el ordenador, el mapa y el formulario entran en la rejilla de la página (`xl:contents`): mapa a lo ancho,
    // y debajo, el formulario a la izquierda y los avisos a la derecha.
    <div className="flex flex-col gap-4 xl:contents">
      <Mapa
        punto={punto}
        rotulo="Aquí está el peligro"
        avisos={avisos}
        alElegir={setPunto}
        alTocarAviso={(id) => document.getElementById(`peligro-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" })}
        etiqueta="Mapa de los peligros: toca para marcar dónde está uno nuevo"
        vista={vista}
        inicio={inicio}
        className="-mx-5 h-80 w-auto rounded-none border-x-0 lg:mx-0 lg:h-[28rem] lg:rounded-xl lg:border-x xl:col-span-2 xl:h-[min(calc(100dvh-16rem),36rem)]"
      />

      <section aria-labelledby="poner-peligro" className="xl:col-start-1">
        <TituloSeccion id="poner-peligro">Avisar de un peligro</TituloSeccion>
        <Formulario accion={accion} boton="Poner el aviso" tamano="lg">
          <div className="flex flex-col gap-2">
            <p className="font-semibold">1. ¿Dónde está?</p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={dondeEstoy}
                disabled={buscando}
                className="inline-flex h-12 items-center gap-2 rounded-xl border px-4 font-semibold hover:bg-muted disabled:opacity-60"
              >
                <LocateFixed className="size-5" />
                {buscando ? "Buscando…" : "Donde estoy"}
              </button>
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {punto ? "Marcado en el mapa. Si no es ahí, toca el sitio exacto." : "O toca el mapa en el sitio exacto."}
              </p>
            </div>
            {sinUbicacion ? <p className="text-sm text-destructive">{sinUbicacion}</p> : null}
            <input type="hidden" name="lat" value={punto?.[0] ?? ""} />
            <input type="hidden" name="lon" value={punto?.[1] ?? ""} />
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 font-semibold">2. ¿Qué hay?</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {TIPOS_DE_PELIGRO.map((t) => (
                <label
                  key={t}
                  className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-input px-2.5 leading-tight font-semibold has-checked:border-primary has-checked:bg-primary/10"
                >
                  <input type="radio" name="tipo" value={t} required className="size-5 shrink-0 accent-(--primary)" />
                  {NOMBRE_DE_PELIGRO[t]}
                </label>
              ))}
            </div>
          </fieldset>

          <Campo etiqueta="3. Una nota (opcional)" htmlFor="nota-peligro" ayuda="Por ejemplo: «en la salida de la curva, por la derecha».">
            <Input id="nota-peligro" name="nota" maxLength={140} placeholder="Carretera, curva, sentido…" />
          </Campo>

          <fieldset>
            <legend className="mb-2 font-semibold">4. ¿Cuánto dura el aviso?</legend>
            <div className="grid grid-cols-3 gap-2">
              {HORAS_DE_PELIGRO.map((h) => (
                <label
                  key={h}
                  className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-input px-3 font-semibold has-checked:border-primary has-checked:bg-primary/10"
                >
                  <input type="radio" name="horas" value={h} defaultChecked={h === 48} className="size-5 shrink-0 accent-(--primary)" />
                  {h} h
                </label>
              ))}
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground">Pasado ese tiempo se quita solo. Si alguien dice «Sigue ahí», dura más.</p>
          </fieldset>

          <SelectorDeFotos nombre="foto" maximo={1} etiqueta="Añadir una foto (opcional)" forma="apaisada" />
        </Formulario>
      </section>
    </div>
  );
}
