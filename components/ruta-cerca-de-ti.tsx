"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Download, LocateFixed, Navigation, PenLine } from "lucide-react";
import { CopiarEnlace } from "@/components/copiar-enlace";
import { DibujarRuta } from "@/components/dibujar-ruta";
import { ElegirLocalidad } from "@/components/elegir-localidad";
import { TrazadoRuta } from "@/components/trazado-ruta";
import { Button } from "@/components/ui/button";
import { curvasDe } from "@/lib/curvas";
import { aGpx, aligerar, kilometros, navegarLaRuta, type Punto } from "@/lib/gpx";
import { guardarRuta, marcasDeTexto, marcasEnTexto } from "@/lib/ruta-guardada";

type Como = { marcas: Punto[]; sinAutovias: boolean; sinRepetir: boolean };

/** La ruta de `/rutas/cerca-de-ti`: de dónde sales → la propuesta en el mapa → llevársela. */
export function RutaCercaDeTi({ grupos, sitio }: { grupos: { slug: string; nombre: string }[]; sitio: string }) {
  const [salida, setSalida] = useState<{ punto: Punto; nombre: string | null } | null>(null);
  const [empezada, setEmpezada] = useState<Como | null>(null);
  const [hecha, setHecha] = useState<{ ruta: Punto[]; como: Como } | null>(null);
  const [aviso, setAviso] = useState("");
  const resultado = useRef<HTMLElement>(null);

  // Un enlace que le han pasado: lleva las marcas detrás de `#`.
  useEffect(() => {
    const leer = () => {
      const v = marcasDeTexto(location.hash);
      if (!v) return;
      setEmpezada(v);
      setHecha(null);
      setSalida({ punto: v.marcas[0]!, nombre: null });
    };
    leer();
    window.addEventListener("hashchange", leer);
    return () => window.removeEventListener("hashchange", leer);
  }, []);

  useEffect(() => {
    if (hecha) resultado.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [hecha]);

  const salirDe = (punto: Punto, nombre: string | null) => {
    setAviso("");
    setEmpezada(null);
    setHecha(null);
    setSalida({ punto, nombre });
  };

  const miSitio = () => {
    setAviso("");
    if (!navigator.geolocation) return setAviso("Este móvil no da la posición. Escribe tu pueblo.");
    navigator.geolocation.getCurrentPosition(
      // Redondeada a un kilómetro: el enlace se comparte y no tiene que decir dónde vive nadie.
      (p) => salirDe([Math.round(p.coords.latitude * 100) / 100, Math.round(p.coords.longitude * 100) / 100], null),
      () => setAviso("No hemos podido saber dónde estás. Escribe tu pueblo."),
      { timeout: 10000, maximumAge: 600000 },
    );
  };

  const datos = useMemo(() => {
    if (!hecha) return null;
    const km = Math.round(kilometros(hecha.ruta));
    return {
      km,
      curvas: curvasDe(hecha.ruta),
      nombre: `Ruta de ${km} km${salida?.nombre ? ` desde ${salida.nombre}` : ""}`,
      enlace: `${sitio}/rutas/cerca-de-ti#${marcasEnTexto(hecha.como.marcas, hecha.como.sinAutovias, hecha.como.sinRepetir)}`,
      maps: navegarLaRuta(hecha.ruta),
    };
  }, [hecha, salida, sitio]);

  const bajarGpx = () => {
    if (!hecha || !datos) return;
    const url = URL.createObjectURL(new Blob([aGpx(datos.nombre, hecha.ruta)], { type: "application/gpx+xml" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${datos.nombre.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-")}.gpx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  if (hecha && datos)
    return (
      <section ref={resultado} aria-labelledby="tu-ruta" data-testid="ruta-lista" className="flex scroll-mt-6 flex-col gap-5">
        <TrazadoRuta puntos={aligerar(hecha.ruta, 200)} className="mx-auto max-w-md text-primary" />
        <div>
          <h2 id="tu-ruta" className="titular text-3xl">{datos.nombre}</h2>
          {datos.curvas ? (
            <p className="mt-1 text-lg">
              Tiene {datos.curvas.nombre}
              {datos.curvas.mejor ? `; lo más revirado, del km ${datos.curvas.mejor.desde} al ${datos.curvas.mejor.hasta}` : ""}.
            </p>
          ) : null}
          <p className="mt-1 text-muted-foreground">Mírala antes de salir: no sabemos si una carretera está cortada o en mal estado.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Button type="button" variant="outline" className="h-12" onClick={bajarGpx}>
            <Download />
            Descargar el GPX
          </Button>
          {datos.maps ? (
            <Button asChild variant="outline" className="h-12">
              <a href={datos.maps} target="_blank" rel="noreferrer">
                <Navigation />
                Abrirla en Google Maps
              </a>
            </Button>
          ) : null}
        </div>
        <div className="border-l-4 border-primary pl-4">
          <h3 className="text-xl font-black">¿Quién se viene?</h3>
          <p className="mb-3 mt-1">
            {grupos.length
              ? "Monta la salida con esta ruta: pones el día y dónde quedáis, y cada uno dice si va."
              : "Pásala por WhatsApp. O monta la salida en Jauría: pones el día y dónde quedáis, y cada uno dice si va. Hasta 15 personas es gratis siempre."}
          </p>
          <div className="flex flex-col gap-3">
            {/* Al crear la salida, el editor la ofrece (se queda en este móvil). */}
            {grupos.length ? (
              grupos.map((g) => (
                <Button key={g.slug} asChild className="h-12">
                  <Link href={`/c/${g.slug}/salidas/nueva`} onClick={() => guardarRuta({ nombre: datos.nombre, ruta: hecha.ruta })}>
                    Hacerla con {g.nombre}
                  </Link>
                </Button>
              ))
            ) : (
              <Button asChild className="h-12">
                <Link href="/crear" onClick={() => guardarRuta({ nombre: datos.nombre, ruta: hecha.ruta })}>
                  Montar la salida con mi grupo
                </Link>
              </Button>
            )}
            <CopiarEnlace enlace={datos.enlace} texto={`${datos.nombre}${datos.curvas ? `, con ${datos.curvas.nombre}` : ""}. ¿Quién se viene?`} secundario />
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          className="h-12"
          onClick={() => {
            setEmpezada(hecha.como);
            setHecha(null);
          }}
        >
          <PenLine />
          Cambiarla
        </Button>
      </section>
    );

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <section>
        <label htmlFor="desde" className="mb-1.5 block font-bold">
          ¿De dónde sales?
        </label>
        <ElegirLocalidad id="desde" alElegir={(l) => salirDe([l.lat, l.lon], l.nombre)} />
        <Button type="button" variant="outline" className="mt-2 h-12 w-full" onClick={miSitio}>
          <LocateFixed />
          Desde donde estoy
        </Button>
        {aviso ? <p role="alert" className="mt-2 text-destructive">{aviso}</p> : null}
      </section>
      {empezada && salida && !salida.nombre ? <p className="text-lg font-bold">Esta es la ruta. Cámbiala si quieres, o toca «Usar esta ruta» para llevártela.</p> : null}
      {salida ? (
        <DibujarRuta
          key={`${salida.punto.join()}|${empezada ? marcasEnTexto(empezada.marcas, empezada.sinAutovias, empezada.sinRepetir) : ""}`}
          desde={salida.punto}
          empezada={empezada}
          alTerminar={(ruta, como) => setHecha({ ruta, como })}
        />
      ) : null}
    </div>
  );
}
