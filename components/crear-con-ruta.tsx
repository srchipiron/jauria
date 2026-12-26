"use client";

import { useEffect, useState } from "react";
import { FileUp } from "lucide-react";
import { ElegirFecha } from "@/components/elegir-fecha";
import { Formulario } from "@/components/formulario";
import { Mapa } from "@/components/mapa";
import { Campo, Input } from "@/components/ui/input";
import { crearSalidaConRuta } from "@/lib/acciones";
import { aligerar, kilometros, leerRuta, nombreDeGpx, puntosDeGpx, type Punto } from "@/lib/gpx";

/** Lo que deja `compartir-ruta/recibir` en la pestaña (o lo que sale de un GPX elegido aquí). */
type Compartido = { ruta?: Punto[]; nombre?: string | null; km?: number; enlace?: string | null; error?: string };
const CLAVE = "jauria:ruta-compartida";

type ClubDondeCrear = { slug: string; nombre: string; color: string; oficial: boolean };

/**
 * Crear una salida con una ruta que llega de otra app (Kurviger, Calimoto, Wikiloc…) al compartirla con Jauría, o con
 * un GPX elegido aquí mismo. Se ve el trazado, se elige el club o grupo, el día y el sitio, y la salida nace con su ruta.
 */
export function CrearConRuta({ clubes }: { clubes: ClubDondeCrear[] }) {
  const [compartido, setCompartido] = useState<Compartido | null | "nada">(null);
  const [club, setClub] = useState(clubes.length === 1 ? clubes[0]!.slug : "");

  useEffect(() => {
    let leido: Compartido | null = null;
    try {
      const guardado = sessionStorage.getItem(CLAVE);
      if (guardado) leido = JSON.parse(guardado) as Compartido;
    } catch {
      leido = null;
    }
    if (leido?.ruta && !leerRuta(leido.ruta)) leido = { error: "La ruta no se ha leído bien. Vuelve a compartirla." };
    setCompartido(leido ?? "nada");
  }, []);

  async function elegirFichero(fichero: File | undefined) {
    if (!fichero) return;
    const xml = await fichero.text();
    const puntos = puntosDeGpx(xml);
    if (puntos.length < 2) return setCompartido({ error: "Ese fichero no trae una ruta. Exporta la ruta como GPX y prueba otra vez." });
    const ruta = aligerar(puntos);
    const nuevo: Compartido = { ruta, nombre: nombreDeGpx(xml) ?? fichero.name.replace(/\.gpx$/i, "").replace(/[_-]+/g, " ").trim(), km: kilometros(ruta), enlace: null };
    try {
      sessionStorage.setItem(CLAVE, JSON.stringify(nuevo));
    } catch {
      // Sin almacenamiento sigue funcionando: solo no se recuerda al recargar.
    }
    setCompartido(nuevo);
  }

  const elegir = (
    <label className="flex h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-tono/25 font-bold hover:bg-tono/5">
      <FileUp className="size-5" />
      {compartido && compartido !== "nada" && compartido.ruta ? "Elegir otro GPX" : "Elegir un fichero GPX"}
      <input type="file" accept=".gpx,application/gpx+xml,application/xml,text/xml" className="sr-only" onChange={(e) => void elegirFichero(e.target.files?.[0])} />
    </label>
  );

  if (compartido === null) return <p className="text-muted-foreground">Abriendo la ruta…</p>;

  if (compartido === "nada" || compartido.error) {
    return (
      <div className="flex flex-col gap-4">
        {compartido !== "nada" ? (
          <p role="alert" className="border-l-4 border-destructive pl-3 font-semibold">
            {compartido.error}
          </p>
        ) : null}
        <p className="text-foreground/90">
          Desde <strong>Kurviger</strong>, <strong>Calimoto</strong> o cualquier app de rutas en Android: exporta o comparte la ruta como <strong>GPX</strong> y
          elige <strong>Jauría</strong> en la lista. Se abre aquí con la ruta dibujada. Hace falta tener Jauría instalada en el móvil.
        </p>
        {elegir}
      </div>
    );
  }

  if (!clubes.length) {
    return <p className="text-foreground/90">Para crear salidas tienes que ser de un club o grupo donde puedas proponerlas. Pídeselo a quien lo lleva.</p>;
  }

  const elegido = clubes.find((c) => c.slug === club);
  return (
    <div className="flex flex-col gap-6" style={elegido ? ({ "--primary": elegido.color } as React.CSSProperties) : undefined}>
      {compartido.ruta ? (
        <section aria-label="La ruta" className="flex flex-col gap-2">
          <Mapa ruta={compartido.ruta} className="-mx-5 h-56 w-auto rounded-none border-x-0 sm:mx-0 sm:rounded-xl sm:border-x" />
          <p>
            <strong>{compartido.nombre || "Ruta sin nombre"}</strong>
            <span className="text-muted-foreground"> · unos {Math.round(compartido.km ?? kilometros(compartido.ruta)).toLocaleString("es-ES")} km</span>
          </p>
        </section>
      ) : compartido.enlace ? (
        <p className="text-foreground/90">
          Ha llegado un enlace, no el fichero: la salida lo llevará como «enlace a la ruta». Para que se dibuje en el mapa, comparte la ruta como GPX.
        </p>
      ) : null}

      <Formulario accion={crearSalidaConRuta} boton="Crear la salida" tamano="lg">
        <input type="hidden" name="ruta_compartida" value={compartido.ruta ? JSON.stringify(compartido.ruta) : "null"} />
        <input type="hidden" name="ruta_nombre" value={compartido.nombre ?? ""} />
        <input type="hidden" name="ruta_enlace" value={compartido.enlace ?? ""} />
        {clubes.length === 1 ? (
          <input type="hidden" name="club" value={clubes[0]!.slug} />
        ) : (
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">¿En qué club o grupo?</legend>
            <div className="flex flex-col gap-2">
              {clubes.map((c) => (
                <label key={c.slug} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-input px-3 has-checked:border-primary has-checked:bg-primary/10">
                  <input type="radio" name="club" value={c.slug} required checked={club === c.slug} onChange={() => setClub(c.slug)} className="size-5 shrink-0 accent-(--primary)" />
                  <span className="font-semibold">{c.nombre}</span>
                  {c.oficial ? null : <span className="ml-auto text-sm text-muted-foreground">la propones</span>}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <Campo etiqueta="Nombre de la salida" htmlFor="ruta-titulo">
          <Input id="ruta-titulo" name="titulo" required maxLength={140} defaultValue={compartido.nombre ?? ""} placeholder="Ruta de los pueblos blancos" />
        </Campo>
        <Campo etiqueta="Día y hora" htmlFor="ruta-fecha">
          <ElegirFecha id="ruta-fecha" name="fecha" requerido />
        </Campo>
        <Campo
          etiqueta="Punto de encuentro"
          htmlFor="ruta-punto"
          ayuda={compartido.ruta ? "En el mapa se marca el comienzo de la ruta; si quedáis en otro sitio, lo mueves al editarla." : undefined}
        >
          <Input id="ruta-punto" name="punto_encuentro" required maxLength={200} placeholder="Gasolinera de la rotonda" />
        </Campo>
        <p className="text-sm text-muted-foreground">Después podrás poner las paradas, el cartel y los demás datos.</p>
      </Formulario>
      {elegir}
    </div>
  );
}
