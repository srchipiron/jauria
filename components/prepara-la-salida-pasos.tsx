"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Check, LocateFixed, Route } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { Mapa } from "@/components/mapa";
import { MapaDeLaSalida } from "@/components/mapa-de-la-salida";
import { Campo, Input } from "@/components/ui/input";
import { abrirSalida, guardarMapaDeSalida } from "@/lib/acciones";
import { leerCoordenadas, type Punto } from "@/lib/gpx";
import { cn } from "@/lib/utils";

type Props = {
  slug: string;
  salidaId: string;
  inicio: { punto: Punto; zoom: number } | null;
  punto: Punto | null;
  ruta: Punto[] | null;
  rutaNombre: string | null;
  rutaEnlace: string | null;
  /** `null`: ese paso no va (no le toca a quien mira, o no aplica a esta salida). */
  cartel: boolean | null;
  paradas: boolean;
  /** La inscripción: si ya está abierta y lo que sale en su paso (el paso a paso, o el aviso del plan). */
  inscripcion: { hecho: boolean; contenido: ReactNode } | null;
  repartir: { hecho: boolean } | null;
  /** Abrirla a todo el mundo (sale en «Rutas abiertas»); `null` si no se puede (una ruta libre de un club). */
  abrir: { hecho: boolean; club: string } | null;
  /** Se acaba de crear: la vista va a la lista (tras crearla, la página llega desplazada desde el formulario). */
  recienCreada: boolean;
};

type Paso = { id: string; titulo: string; frase: string; hecho: boolean; contenido: ReactNode };

/** Lo que se ha saltado y si se ha dicho «Ahora no», por salida y en este móvil. */
const clave = (id: string) => `jauria:preparar:${id}`;
type Guardado = { saltados: string[]; ahoraNo: boolean };

function leer(id: string): Guardado {
  try {
    const g = JSON.parse(localStorage.getItem(clave(id)) ?? "null") as Partial<Guardado> | null;
    return { saltados: Array.isArray(g?.saltados) ? g.saltados.map(String) : [], ahoraNo: g?.ahoraNo === true };
  } catch {
    return { saltados: [], ahoraNo: false };
  }
}

export function PasosParaPreparar(props: Props) {
  const { slug, salidaId } = props;
  const [guardado, setGuardado] = useState<Guardado | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const caja = useRef<HTMLElement>(null);

  useEffect(() => setGuardado(leer(salidaId)), [salidaId]);
  // El aviso «Tienes que abrir la ruta» enlaza aquí (#prepara-la-salida): aunque se escondiera con «Ahora no» o se
  // saltara el punto, la lista vuelve a salir abierta en el punto del mapa.
  useEffect(() => {
    const alPedir = () => {
      if (window.location.hash !== "#prepara-la-salida") return;
      const g = leer(salidaId);
      const nuevo = { ahoraNo: false, saltados: g.saltados.filter((x) => x !== "punto") };
      try {
        localStorage.setItem(clave(salidaId), JSON.stringify(nuevo));
      } catch {
        // Vale mientras no se cierre la pantalla.
      }
      setGuardado(nuevo);
      setElegido("punto");
      requestAnimationFrame(() => caja.current?.scrollIntoView({ block: "start" }));
    };
    alPedir();
    window.addEventListener("hashchange", alPedir);
    return () => window.removeEventListener("hashchange", alPedir);
  }, [salidaId]);
  const visible = guardado !== null && !guardado.ahoraNo;
  useEffect(() => {
    if (visible && props.recienCreada) caja.current?.scrollIntoView({ block: "start" });
    // Solo al aparecer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  function guardar(nuevo: Guardado) {
    setGuardado(nuevo);
    try {
      localStorage.setItem(clave(salidaId), JSON.stringify(nuevo));
    } catch {
      // Sin almacenamiento: vale mientras no se cierre la pantalla.
    }
  }

  const editar = `/c/${slug}/salidas/${salidaId}/editar`;
  const pasos: Paso[] = [
    {
      id: "punto",
      titulo: "Marca dónde quedáis",
      frase: "Así saben llegar y ven a cuánto están. Si no lo pones, será el sitio donde pulses «Estoy aquí» el día de la salida.",
      hecho: props.punto !== null,
      contenido: <PasoDelPunto {...props} />,
    },
    {
      id: "ruta",
      titulo: "Pon la ruta",
      frase: "Con la ruta en el mapa se ven los kilómetros, el tiempo por tramos, y quien se une por el camino también cuenta.",
      hecho: props.ruta !== null || Boolean(props.rutaEnlace),
      contenido: <PasoDeLaRuta {...props} />,
    },
    ...(props.repartir
      ? [
          {
            id: "papeles",
            titulo: "Quién abre y quién cierra",
            frase: "Entre los que van: quién guía, quién cierra el grupo (la escoba), quién lleva el botiquín y quién sabe de mecánica.",
            hecho: props.repartir.hecho,
            // Lleva al botón de siempre, más abajo en la salida (un solo botón en pantalla).
            contenido: <IrA href="#papeles">Repartir los papeles</IrA>,
          },
        ]
      : []),
    {
      id: "paradas",
      titulo: "Las paradas",
      frase: "Desayuno, café, repostaje y comida. Con ellas sale a qué hora pasáis por cada sitio y qué tiempo hará.",
      hecho: props.paradas,
      contenido: <IrA href={`${editar}#paradas`}>Poner las paradas</IrA>,
    },
    ...(props.cartel !== null
      ? [
          {
            id: "cartel",
            titulo: "El cartel",
            frase: "Una imagen de la salida: sale en grande aquí y de fondo en el inicio de todos.",
            hecho: props.cartel,
            contenido: <IrA href={`${editar}#cartel`}>Subir el cartel</IrA>,
          },
        ]
      : []),
    ...(props.abrir
      ? [
          {
            id: "abrir",
            titulo: "Ábrela a todo el mundo",
            frase: `Si quieres que venga más gente: saldrá en la web del ${props.abrir.club} y en «Rutas abiertas» de Jauría, y los moteros de fuera podrán pediros venir (os llega como solicitud) o inscribirse si abrís la inscripción. Quién va no se ve, solo cuántos sois.`,
            hecho: props.abrir.hecho,
            contenido: (
              <Formulario
                accion={abrirSalida.bind(null, slug, salidaId)}
                boton="Abrirla a todo el mundo"
                vaciar={false}
                confirmar="¿Abrir la salida? La verá cualquiera, con el punto de encuentro y la ruta. Quién va no se ve: solo cuántos sois."
              />
            ),
          },
        ]
      : []),
    ...(props.inscripcion
      ? [
          {
            id: "inscripcion",
            titulo: "Inscripción",
            frase: "Solo si es una concentración o una comida: precio, plazas, talla de camiseta y quién ha pagado.",
            hecho: props.inscripcion.hecho,
            contenido: props.inscripcion.contenido,
          },
        ]
      : []),
  ];

  if (!guardado || guardado.ahoraNo) return null;
  const saltado = (id: string) => guardado.saltados.includes(id);
  const pendientes = pasos.filter((p) => !p.hecho && !saltado(p.id));
  if (!pendientes.length) return null;
  const listos = pasos.filter((p) => p.hecho).length;
  const abierto = elegido && pasos.some((p) => p.id === elegido) ? elegido : pendientes[0]!.id;

  return (
    <section ref={caja} aria-labelledby="prepara-la-salida" className="flex scroll-mt-24 flex-col gap-3 rounded-xl border border-tono/15 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="prepara-la-salida" className="titular text-2xl">
            Prepara la salida
          </h2>
          <p className="text-sm text-muted-foreground">
            {listos} de {pasos.length} hecho{pasos.length === 1 ? "" : "s"}. Lo que no haga falta, te lo saltas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => guardar({ ...guardado, ahoraNo: true })}
          className="-mr-2 -mt-1 min-h-11 shrink-0 px-2 text-sm font-semibold text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          Ahora no
        </button>
      </div>
      <div className="flex gap-1" aria-hidden="true">
        {pasos.map((p) => (
          <span key={p.id} className={cn("h-1.5 flex-1 rounded-sm", p.hecho ? "bg-primary" : saltado(p.id) ? "bg-tono/30" : "bg-tono/15")} />
        ))}
      </div>

      <ol className="flex flex-col">
        {pasos.map((p, i) => {
          const abiertoEste = p.id === abierto;
          const estado = p.hecho ? "Hecho" : saltado(p.id) ? "Saltado" : null;
          return (
            <li key={p.id} data-paso-preparar={p.id} className="border-t border-tono/10 first:border-t-0">
              <button
                type="button"
                aria-expanded={abiertoEste}
                onClick={() => setElegido(abiertoEste ? (pendientes.find((x) => x.id !== p.id)?.id ?? null) : p.id)}
                className="flex min-h-14 w-full items-center gap-3 py-2 text-left"
              >
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-md font-black tabular-nums",
                    p.hecho ? "bg-primary text-primary-foreground" : "border border-tono/20 text-muted-foreground",
                  )}
                >
                  {p.hecho ? <Check className="size-5" aria-hidden="true" /> : i + 1}
                </span>
                <span className={cn("flex-1 font-bold", estado && !abiertoEste && "text-muted-foreground")}>{p.titulo}</span>
                {estado ? <span className="text-sm text-muted-foreground">{estado}</span> : null}
              </button>
              {abiertoEste ? (
                <div className="flex flex-col gap-3 pb-4 sm:pl-11">
                  <p className="text-foreground/85">{p.frase}</p>
                  {p.contenido}
                  {p.hecho ? null : saltado(p.id) ? (
                    <button
                      type="button"
                      onClick={() => guardar({ ...guardado, saltados: guardado.saltados.filter((s) => s !== p.id) })}
                      className="min-h-11 self-start text-sm font-semibold text-muted-foreground underline underline-offset-4"
                    >
                      Volver a ponerlo en la lista
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setElegido(null);
                        guardar({ ...guardado, saltados: [...guardado.saltados, p.id] });
                      }}
                      className="min-h-11 self-start text-sm font-semibold text-muted-foreground underline underline-offset-4"
                    >
                      Me lo salto
                    </button>
                  )}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function IrA({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="flex h-12 items-center justify-center rounded-xl border border-tono/20 font-bold hover:bg-tono/5">
      {children}
    </Link>
  );
}

/** El punto de encuentro: tocar el mapa, «Mi posición», el comienzo de la ruta o pegar las coordenadas. */
function PasoDelPunto({ slug, salidaId, inicio, punto: inicial, ruta }: Props) {
  const [punto, setPunto] = useState<Punto | null>(inicial);
  const [coordenadas, setCoordenadas] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);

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
    <Formulario accion={guardarMapaDeSalida.bind(null, slug, salidaId)} boton="Guardar el punto" tamano="lg" vaciar={false}>
      <input type="hidden" name="encuentro_lat" value={punto?.[0] ?? ""} />
      <input type="hidden" name="encuentro_lon" value={punto?.[1] ?? ""} />
      <div>
        <Mapa punto={punto} ruta={ruta} alElegir={setPunto} inicio={inicio} />
        <p data-testid="punto-preparar" className={cn("mt-1.5 text-sm", punto ? "text-muted-foreground" : "font-semibold")}>
          {punto ? "Marcado. Toca el mapa para moverlo." : "Toca el mapa donde quedáis."}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={usarMiPosicion} className="flex h-12 items-center justify-center gap-2 rounded-lg border border-tono/20 font-semibold hover:bg-tono/5">
          <LocateFixed className="size-5" />
          Mi posición
        </button>
        {ruta ? (
          <button type="button" onClick={() => setPunto(ruta[0]!)} className="flex h-12 items-center justify-center gap-2 rounded-lg border border-tono/20 font-semibold hover:bg-tono/5">
            <Route className="size-5" />
            Donde empieza la ruta
          </button>
        ) : null}
      </div>
      <Campo etiqueta="O pega las coordenadas" htmlFor={`coordenadas-${salidaId}`} ayuda="Como salen al mantener pulsado un sitio en Google Maps: 36.8381, -2.4597">
        <Input
          id={`coordenadas-${salidaId}`}
          inputMode="text"
          placeholder="36.8381, -2.4597"
          value={coordenadas}
          onChange={(e) => {
            setCoordenadas(e.target.value);
            const leidas = leerCoordenadas(e.target.value);
            if (leidas) setPunto(leidas);
          }}
        />
      </Campo>
      {aviso ? (
        <p role="alert" className="border-l-4 border-destructive pl-3 text-sm font-semibold">
          {aviso}
        </p>
      ) : null}
    </Formulario>
  );
}

/** La ruta: dibujada, de un enlace, de un fichero o propuesta, todo sobre el mismo mapa. */
function PasoDeLaRuta({ slug, salidaId, punto, inicio, ruta, rutaNombre, rutaEnlace }: Props) {
  return (
    <Formulario accion={guardarMapaDeSalida.bind(null, slug, salidaId)} boton="Guardar la ruta" tamano="lg" vaciar={false}>
      <MapaDeLaSalida soloRuta punto={punto} inicio={inicio} ruta={ruta} rutaNombre={rutaNombre} rutaEnlace={rutaEnlace} />
    </Formulario>
  );
}
