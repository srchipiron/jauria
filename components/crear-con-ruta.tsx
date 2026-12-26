"use client";

import { useEffect, useRef, useState } from "react";
import { ElegirFecha } from "@/components/elegir-fecha";
import { Formulario } from "@/components/formulario";
import { MapaDeLaSalida, NOMBRES_DE_RELLENO } from "@/components/mapa-de-la-salida";
import { Campo, Input } from "@/components/ui/input";
import { crearSalidaConRuta } from "@/lib/acciones";
import { leerRuta, type Punto } from "@/lib/gpx";

/** Lo que deja `compartir-ruta/recibir` en la pestaña. */
type Compartido = { ruta?: Punto[]; nombre?: string | null; km?: number; enlace?: string | null; error?: string };
const CLAVE = "jauria:ruta-compartida";

type ClubDondeCrear = { slug: string; nombre: string; color: string; oficial: boolean };

/**
 * Crear una salida con una ruta que llega de otra app (Kurviger, Calimoto, Wikiloc…) al compartirla con Jauría, o puesta
 * aquí mismo con su enlace o su GPX. Se ve en el mapa, se elige el club o grupo, el día y el sitio, y la salida nace con ella.
 */
export function CrearConRuta({ clubes }: { clubes: ClubDondeCrear[] }) {
  const [compartido, setCompartido] = useState<Compartido | null>(null);
  const [club, setClub] = useState(clubes.length === 1 ? clubes[0]!.slug : "");
  const [titulo, setTitulo] = useState("");
  // El nombre de la ruta se propone para la salida hasta que alguien escribe el suyo.
  const escrito = useRef(false);

  useEffect(() => {
    let leido: Compartido = {};
    try {
      leido = (JSON.parse(sessionStorage.getItem(CLAVE) ?? "null") as Compartido | null) ?? {};
    } catch {
      leido = {};
    }
    if (leido.ruta && !leerRuta(leido.ruta)) leido = { error: "La ruta no se ha leído bien. Vuelve a compartirla." };
    if (leido.nombre) setTitulo(leido.nombre);
    setCompartido(leido);
  }, []);

  if (compartido === null) return <p className="text-muted-foreground">Abriendo la ruta…</p>;
  if (!clubes.length) {
    return <p className="text-foreground/90">Para crear salidas tienes que ser de un club o grupo donde puedas proponerlas. Pídeselo a quien lo lleva.</p>;
  }

  const elegido = clubes.find((c) => c.slug === club);
  return (
    <div
      className="flex flex-col gap-6"
      style={elegido ? ({ "--primary": elegido.color } as React.CSSProperties) : undefined}
      // Ya se ha usado: la próxima vez que se entre, limpio.
      onSubmit={() => {
        try {
          sessionStorage.removeItem(CLAVE);
        } catch {
          // Sin almacenamiento no había nada que quitar.
        }
      }}
    >
      {compartido.error ? (
        <p role="alert" className="border-l-4 border-destructive pl-3 font-semibold">
          {compartido.error}
        </p>
      ) : null}
      {!compartido.ruta && !compartido.enlace ? (
        <p className="text-foreground/90">
          Pega el enlace de <strong>Kurviger</strong> o de <strong>Google Maps</strong>, o elige un <strong>GPX</strong>. En Android, con Jauría instalada, también puedes compartir la ruta desde la app que uses y
          elegir <strong>Jauría</strong> en la lista.
        </p>
      ) : null}

      <Formulario accion={crearSalidaConRuta} boton="Crear la salida" tamano="lg" vaciar={false}>
        <MapaDeLaSalida
          punto={null}
          ruta={compartido.ruta ?? null}
          rutaNombre={compartido.nombre ?? null}
          rutaEnlace={null}
          enlaceNuevo={compartido.enlace}
          empezarEnLaRuta
          alCambiarRuta={(r) => {
            if (r && !escrito.current && !compartido.nombre && !NOMBRES_DE_RELLENO.includes(r.nombre)) setTitulo(r.nombre.slice(0, 140));
          }}
        />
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
          <Input
            id="ruta-titulo"
            name="titulo"
            required
            maxLength={140}
            value={titulo}
            onChange={(e) => {
              escrito.current = true;
              setTitulo(e.target.value);
            }}
            placeholder="Ruta de los pueblos blancos"
          />
        </Campo>
        <Campo etiqueta="Día y hora" htmlFor="ruta-fecha">
          <ElegirFecha id="ruta-fecha" name="fecha" requerido />
        </Campo>
        <p className="text-sm text-muted-foreground">Después podrás poner las paradas, el cartel y los demás datos.</p>
      </Formulario>
    </div>
  );
}
