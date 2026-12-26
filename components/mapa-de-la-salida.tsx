"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { ClipboardPaste, FileUp, Flag, History, Link2, LocateFixed, MapPin, RotateCcw, Route, Trash2, Undo2, Wand2 } from "lucide-react";
import { meterMarca, mismoSitio, moverMarca } from "@/components/dibujar-ruta";
import { LienzoDeRuta, type Encuadre } from "@/components/lienzo-de-ruta";
import { PegarSitio, SOLO_CERCA } from "@/components/pegar-sitio";
import { ProponerVuelta } from "@/components/proponer-vuelta";
import { Button } from "@/components/ui/button";
import { Campo, Input } from "@/components/ui/input";
import { curvasDe } from "@/lib/curvas";
import { appDelEnlace, enlaceParaGuardar, enlaceQueSeTrae, esDeCalimoto, type RutaDeEnlace, type SitioCerca, type SitioDeEnlace } from "@/lib/enlace-de-ruta";
import { fechaCorta } from "@/lib/formato";
import { aligerar, kilometros, nombreDeGpx, puntosDeGpx, type Punto } from "@/lib/gpx";
import type { PuntoHabitual, RutaDeAntes } from "@/lib/inicio-mapa";
import { rutaGuardada, type RutaGuardada } from "@/lib/ruta-guardada";
import { MAXIMO_DE_MARCAS } from "@/lib/ruta-por-carretera";
import { useCamino } from "@/lib/usar-camino";
import { cn } from "@/lib/utils";

export type PropsDelMapa = {
  punto: Punto | null;
  ruta: Punto[] | null;
  rutaNombre: string | null;
  rutaEnlace: string | null;
  /** Dónde empieza el mapa si aún no hay punto: la zona del club. */
  inicio?: { punto: Punto; zoom: number } | null;
  /** El nombre del punto de encuentro («Gasolinera de la rotonda»). */
  lugar?: string;
  /** Donde más ha quedado el club: se eligen con un toque (nombre y punto a la vez). */
  habituales?: PuntoHabitual[];
  /** Rutas que el club ya hizo: se repite una con un toque (su trazado se descarga entonces). */
  rutasDeAntes?: RutaDeAntes[];
  /** El club, para descargar el trazado de una ruta de antes. */
  slug?: string;
  /** Solo la ruta: el punto ya está puesto en otro paso («Prepara la salida»). */
  soloRuta?: boolean;
  /** Abrirlo ya en la ruta (se llega con una de otra app). */
  empezarEnLaRuta?: boolean;
  /** Un enlace que acaba de llegar (compartido desde otra app): si es de Kurviger o de Google Maps, se trae solo. */
  enlaceNuevo?: string | null;
  /** Cada vez que cambia la ruta, con sus km y su nombre. */
  alCambiarRuta?: (r: { km: number; nombre: string } | null) => void;
};

type Panel = "vuelta" | "enlace" | "antes" | null;
const DIBUJADA = "Ruta dibujada en Jauría";
const sinNombre = (app: string) => `Ruta de ${app}`;
/** Nombres que pone la app cuando la ruta no trae el suyo: no sirven para llamar así a la salida. */
export const NOMBRES_DE_RELLENO = [DIBUJADA, sinNombre("Kurviger"), sinNombre("Google Maps")];

/**
 * Un solo mapa para todo (Javi, 26/12/2026: «¿puedes hacer que se haga todo desde un mismo mapa?»; antes había uno para
 * el punto y otro para dibujar, y hasta «Usar esta ruta» no se veían juntos). Arriba se elige qué se está poniendo, «Dónde
 * quedáis» o «La ruta», y lo que se toca se pinta ahí al momento, venga del dedo, de un enlace, de un fichero o de una
 * ruta de antes. Lo elegido viaja en campos ocultos con el resto del formulario.
 */
export function MapaDeLaSalida({
  punto: puntoInicial,
  ruta: rutaInicial,
  rutaNombre,
  rutaEnlace,
  inicio,
  lugar: lugarInicial = "",
  habituales = [],
  rutasDeAntes = [],
  slug,
  soloRuta = false,
  empezarEnLaRuta = false,
  enlaceNuevo,
  alCambiarRuta,
}: PropsDelMapa) {
  const [modo, setModo] = useState<"punto" | "ruta">(soloRuta || empezarEnLaRuta ? "ruta" : "punto");
  const deLaRuta = !puntoInicial && empezarEnLaRuta ? (rutaInicial?.[0] ?? null) : null;
  const [punto, setPunto] = useState<Punto | null>(puntoInicial ?? deLaRuta);
  /**
   * El punto tal como está ahora mismo (lo que se trae tarda, y mientras se ha podido marcar otro) y si lo puso la ruta:
   * entonces cambia y se va con ella.
   */
  const elPunto = useRef<{ donde: Punto | null; propuesto: boolean }>({ donde: puntoInicial ?? deLaRuta, propuesto: !!deLaRuta });
  function fijarPunto(donde: Punto | null, propuesto = false) {
    elPunto.current = { donde, propuesto: propuesto && !!donde };
    setPunto(donde);
  }
  function proponerPunto(donde: Punto | null) {
    if (!elPunto.current.donde || elPunto.current.propuesto) fijarPunto(donde, true);
  }
  const [lugar, setLugar] = useState(lugarInicial);
  // La ruta es de un fichero o de antes (`fija`: solo el trazado), o hecha con marcas (y el camino se calcula).
  const [fija, setFija] = useState<{ ruta: Punto[]; nombre: string } | null>(rutaInicial ? { ruta: rutaInicial, nombre: rutaNombre ?? "" } : null);
  const [marcas, setMarcas] = useState<Punto[]>([]);
  const [nombreDibujo, setNombreDibujo] = useState(DIBUJADA);
  const [sinAutovias, setSinAutovias] = useState(false);
  const [sinRepetir, setSinRepetir] = useState(false);
  /** La ruta empezó en el punto de encuentro al dibujarla: si uno se mueve, el otro va detrás. */
  const [atada, setAtada] = useState(false);
  const [encuadre, setEncuadre] = useState<Encuadre | null>(() =>
    rutaInicial ? { puntos: puntoInicial ? [...rutaInicial, puntoInicial] : rutaInicial } : puntoInicial ? { puntos: [puntoInicial] } : null,
  );
  /** Recién puesta de una vez (enlace o propuesta): al llegar el camino, se enseña entero, que las marcas no dicen por dónde va. */
  const porEncuadrar = useRef(false);
  /** Los sitios metidos en medio de una vuelta, para que «Quitar el último» quite ese y no el final. */
  const [metidos, setMetidos] = useState<Punto[]>([]);
  const [panel, setPanel] = useState<Panel>(enlaceNuevo ? "enlace" : null);
  const [enlace, setEnlace] = useState(enlaceNuevo ?? rutaEnlace ?? "");
  /** `null`: aún no se ha abierto. */
  const [pegar, setPegar] = useState<boolean | null>(null);
  const [mirandoSitio, setMirandoSitio] = useState(false);
  /** El nombre que ha puesto la app con el punto: cambia con él. El que escribe la persona no se toca. */
  const lugarPuesto = useRef<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [nota, setNota] = useState<string | null>(null);
  const [cargando, setCargando] = useState<string | null>(null);
  /** Se está buscando una vuelta. Cada cambio en la ruta o en el punto sube `turno`, y la que llegue de antes no se pone. */
  const [proponiendo, setProponiendo] = useState(false);
  const turno = useRef(0);
  const turnoPedido = useRef(-1);
  function otroTurno() {
    turno.current++;
    setProponiendo(false);
  }
  const trayendo = useRef<AbortController | null>(null);
  /** Lo que falta para ir a por el enlace recién pegado. */
  const porTraer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const caja = useRef<HTMLDivElement>(null);
  const espera = useRef<HTMLInputElement>(null);
  // La que se hizo en «Rutas cerca de ti» con este móvil: se ofrece, no se pone sola.
  const [hecha, setHecha] = useState<RutaGuardada | null>(null);
  useEffect(() => setHecha(rutaGuardada()), []);

  const { camino, rectas, ojo, buscando } = useCamino(marcas, sinAutovias, sinRepetir);
  const ruta = useMemo(() => (marcas.length > 1 ? (camino ? aligerar(camino) : null) : (fija?.ruta ?? null)), [marcas.length, camino, fija]);
  const nombre = marcas.length > 1 ? nombreDibujo : (fija?.nombre ?? "");
  // Una ruta trae hasta 1.500 puntos: que no se cuente otra vez con cada letra que se escribe.
  const km = useMemo(() => (ruta ? kilometros(ruta) : null), [ruta]);
  const rutaEnTexto = useMemo(() => (ruta ? JSON.stringify(ruta) : ""), [ruta]);
  const curvas = useMemo(() => (marcas.length > 1 && ruta && !rectas ? curvasDe(ruta) : null), [marcas.length, ruta, rectas]);
  const dibujando = marcas.length > 0;
  const ahora = useRef({ marcas, atada, ruta, enlace });
  ahora.current = { marcas, atada, ruta, enlace };

  const alCambiar = useRef(alCambiarRuta);
  alCambiar.current = alCambiarRuta;
  useEffect(() => alCambiar.current?.(km === null ? null : { km, nombre }), [km, nombre]);

  useEffect(() => {
    if (!porEncuadrar.current || buscando || !ruta) return;
    porEncuadrar.current = false;
    setEncuadre({ puntos: ruta });
  }, [ruta, buscando]);

  // Mientras se busca el camino no se guarda: se iría la ruta de antes, o ninguna.
  const ocupado = mirandoSitio ? "Espera un momento: estamos mirando dónde está ese sitio." : cargando === "enlace" ? "Espera un momento: estamos trayendo la ruta." : cargando ? "Espera un momento: estamos trayendo esa ruta." : proponiendo ? "Espera un momento: estamos buscando una vuelta." : buscando ? "Espera un momento: estamos buscando el camino." : "";
  useEffect(() => espera.current?.setCustomValidity(ocupado), [ocupado]);
  useEffect(() => () => trayendo.current?.abort(), []);

  /** Antes de poner cualquier otra ruta: lo que se estuviera trayendo ya no se quiere. */
  function parar() {
    otroTurno();
    clearTimeout(porTraer.current);
    trayendo.current?.abort();
    trayendo.current = null;
    setCargando(null);
    setAviso(null);
    setNota(null);
  }

  /** El enlace de otra ruta (el que trajo la que se quita) ya no vale; uno puesto a mano para esta, sí. */
  function soltarEnlace() {
    const { enlace: e } = ahora.current;
    if (enlaceQueSeTrae(e) || (rutaInicial && e && e === rutaEnlace)) setEnlace("");
  }

  /** Con mala cobertura, que no se quede esperando para siempre. */
  function conTope(mio: AbortController) {
    return setTimeout(() => {
      if (trayendo.current !== mio) return;
      parar();
      setAviso("Tarda demasiado. Prueba otra vez cuando tengas mejor cobertura.");
    }, 25_000);
  }

  function ponerFija(nueva: Punto[], suNombre: string) {
    setFija({ ruta: nueva, nombre: suNombre.slice(0, 120) });
    setMarcas([]);
    setAtada(false);
    setModo("ruta");
    setEncuadre({ puntos: nueva });
    // Lo normal es quedar donde empieza la ruta: se propone si aún no hay punto.
    proponerPunto(nueva[0]!);
    soltarEnlace();
    caja.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function ponerMarcas(nuevas: Punto[], como: { nombre: string; sinAutovias: boolean; sinRepetir: boolean; atada: boolean }) {
    setFija(null);
    setMarcas(nuevas);
    setMetidos([]);
    porEncuadrar.current = true;
    setNombreDibujo(como.nombre);
    setSinAutovias(como.sinAutovias);
    setSinRepetir(como.sinRepetir);
    setAtada(como.atada);
    setModo("ruta");
    setEncuadre({ puntos: nuevas });
    proponerPunto(nuevas[0]!);
    caja.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function quitarRuta() {
    parar();
    setFija(null);
    setMarcas([]);
    setAtada(false);
    setNombreDibujo(DIBUJADA);
    soltarEnlace();
    if (elPunto.current.propuesto) fijarPunto(null);
  }

  function moverPunto(p: Punto | null, acercar = false) {
    setAviso(null);
    otroTurno();
    // Lo de ahora mismo, que la posición del móvil tarda en llegar.
    const { marcas: hay, atada: van, ruta: r } = ahora.current;
    if (p && van && hay.length) setMarcas(moverMarca(hay, 0, p));
    if (!p) setAtada(false);
    fijarPunto(p);
    if (p && acercar) setEncuadre({ puntos: r ? [...r, p] : [p] });
  }

  function alTocar(p: Punto) {
    if (modo === "punto") return moverPunto(p);
    // Encima de una ruta de fichero no se dibuja: se perdería con un roce.
    if (fija || marcas.length >= MAXIMO_DE_MARCAS || cargando || proponiendo) return;
    setAviso(null);
    if (marcas.length) {
      const nuevas = meterMarca(marcas, p);
      if (nuevas[nuevas.length - 1] !== p) setMetidos([...metidos, p]);
      return setMarcas(nuevas);
    }
    // La primera: si ya se sabe dónde se queda, sale de ahí.
    setNombreDibujo(DIBUJADA);
    setAtada(true);
    if (punto) return setMarcas([punto, p]);
    setMarcas([p]);
    fijarPunto(p, true);
  }

  function alMoverMarca(i: number, p: Punto) {
    otroTurno();
    if (i === 0 && (elPunto.current.propuesto || (atada && !(soloRuta && puntoInicial)))) fijarPunto(p, elPunto.current.propuesto);
    const antes = marcas[i];
    if (antes) setMetidos((v) => v.map((m) => (mismoSitio(m, antes) ? p : m)));
    setMarcas((v) => moverMarca(v, i, p));
  }

  function quitarElUltimo() {
    otroTurno();
    if (marcas.length === 1 && elPunto.current.propuesto) fijarPunto(null);
    const metido = metidos[metidos.length - 1];
    const donde = metido ? marcas.findIndex((m) => mismoSitio(m, metido)) : -1;
    setMetidos(metidos.slice(0, -1));
    setMarcas(donde > 0 ? marcas.filter((_, i) => i !== donde) : marcas.slice(0, -1));
  }

  function pasarALaRuta() {
    setModo("ruta");
    // El punto se pone viendo las calles; la ruta, viendo los pueblos de alrededor.
    if (punto && !ruta && !dibujando) setEncuadre({ puntos: [punto], zoom: 11 });
  }

  function ponerSitio(p: Punto, suNombre: string | null) {
    moverPunto(p, true);
    ponerLugar(suNombre);
  }

  function acercarA(p: Punto, suNombre: string | null) {
    // El que hubiera puesto la app era de otro sitio.
    if (lugarPuesto.current && lugar === lugarPuesto.current) moverPunto(null);
    ponerLugar(suNombre);
    setEncuadre({ puntos: [p], zoom: 14 });
  }

  function ponerLugar(suNombre: string | null) {
    const deLaApp = lugarPuesto.current;
    if (suNombre) lugarPuesto.current = suNombre;
    setLugar((l) => (!l.trim() || l === deLaApp ? (suNombre ?? "") : l));
  }

  async function traerElEnlace(de: string) {
    parar();
    const mio = new AbortController();
    trayendo.current = mio;
    const tope = conTope(mio);
    setCargando("enlace");
    try {
      const r = await fetch(`/api/enlace-de-ruta?enlace=${encodeURIComponent(de)}`, { signal: mio.signal });
      const leido = (await r.json()) as (RutaDeEnlace | SitioDeEnlace | SitioCerca) & { error?: string };
      if (mio.signal.aborted) return;
      setCargando(null);
      if (!r.ok) return setAviso(leido.error ?? "No hemos podido traer la ruta.");
      if ("sitio" in leido || "cerca" in leido) {
        // «Quedamos aquí»: no es una ruta, pero dice dónde.
        setEnlace("");
        if (soloRuta || (elPunto.current.donde && !elPunto.current.propuesto)) return setAviso("Ese enlace es de un sitio, no de una ruta.");
        if ("sitio" in leido) ponerSitio(leido.sitio, leido.nombre);
        else {
          acercarA(leido.cerca, leido.nombre);
          setAviso(SOLO_CERCA);
        }
        setModo("punto");
        return setPanel(null);
      }
      const app = appDelEnlace(de) ?? "Kurviger";
      // Desde «Mi ubicación» no se sabe de dónde: si ya se sabe dónde se queda, de ahí.
      const { donde, propuesto } = elPunto.current;
      const deDondeQuedais = leido.sinPrincipio && donde && !propuesto ? donde : null;
      const ojos = [
        leido.sinPrincipio ? (deDondeQuedais ? "Sale de donde quedáis, porque el enlace no dice desde dónde." : "El enlace no dice desde dónde se sale: la ruta empieza en la primera parada.") : "",
        leido.faltan?.length ? `El enlace no dice dónde está ${leido.faltan.map((n) => `«${n}»`).join(", ")}: la ruta va sin pasar por ahí.` : "",
      ].filter(Boolean);
      ponerMarcas(deDondeQuedais ? [deDondeQuedais, ...leido.marcas] : leido.marcas, { nombre: leido.nombre ?? sinNombre(app), sinAutovias: leido.sinAutovias, sinRepetir: leido.sinRepetir, atada: !!deDondeQuedais });
      const guardado = enlaceParaGuardar(de);
      traido.current = enlaceQueSeTrae(guardado);
      setEnlace(guardado);
      setNota(
        `${ojos.map((o) => `${o} `).join("")}El enlace de ${app} trae los sitios por los que pasa y el camino lo calculamos nosotros: mira que va por donde quieres y, si no, arrastra una marca o toca otro sitio.${app === "Kurviger" ? " Para llevarla clavada, súbela en GPX." : ""}${guardado ? "" : " El enlace es demasiado largo para guardarlo en la salida; la ruta sí se queda."}`,
      );
    } catch {
      if (mio.signal.aborted) return;
      setCargando(null);
      setAviso("No hemos podido traer la ruta. Mira si tienes conexión.");
    } finally {
      clearTimeout(tope);
    }
  }

  // Al pegarlo (o si acaba de llegar) se trae solo. El que ya estaba guardado, con el botón.
  // Si llega con el trazado (Android comparte a veces el GPX y el enlace), manda el trazado.
  const traido = useRef<string | null>(rutaInicial && enlaceNuevo ? enlaceQueSeTrae(enlaceNuevo) : null);
  const seTrae = enlaceQueSeTrae(enlace);
  useEffect(() => {
    if (!seTrae) {
      traido.current = null;
      return;
    }
    if (traido.current === seTrae || enlace === (rutaEnlace ?? "")) return;
    // Desde ya: si se guardara en este medio segundo, la salida nacería sin la ruta.
    setCargando("enlace");
    porTraer.current = setTimeout(() => {
      traido.current = seTrae;
      void traerElEnlace(seTrae);
    }, 500);
    return () => clearTimeout(porTraer.current);
    // Solo al cambiar el enlace: quitar la ruta no la trae otra vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seTrae]);

  function alEscribirEnlace(texto: string) {
    // El de antes ya no se quiere, aunque estuviera de camino.
    if (cargando === "enlace" && enlaceQueSeTrae(texto) !== seTrae) parar();
    setAviso(null);
    setEnlace(texto);
  }

  async function alElegirFichero(evento: ChangeEvent<HTMLInputElement>) {
    const campo = evento.target;
    const elegido = campo.files?.[0];
    if (!elegido) return;
    parar();
    if (elegido.size > 20 * 1024 * 1024) return setAviso("Ese fichero es demasiado grande (más de 20 MB).");
    const xml = await elegido.text();
    // Para poder elegir otra vez el mismo.
    campo.value = "";
    const puntos = puntosDeGpx(xml);
    if (puntos.length < 2) return setAviso("No hemos encontrado una ruta en ese fichero. Tiene que ser un GPX con una pista o una ruta.");
    ponerFija(aligerar(puntos), nombreDeGpx(xml) ?? elegido.name.replace(/\.gpx$/i, "").replace(/[_-]+/g, " ").trim());
    setPanel(null);
  }

  // Repetir una ruta que el club ya hizo: se baja su GPX (la base de datos decide si se puede ver) y se usa tal cual.
  async function usarRutaDeAntes(r: RutaDeAntes) {
    if (!slug) return;
    parar();
    const mio = new AbortController();
    trayendo.current = mio;
    const tope = conTope(mio);
    setCargando(r.id);
    try {
      const respuesta = await fetch(`/c/${slug}/salidas/${r.id}/ruta.gpx`, { cache: "no-store", signal: mio.signal });
      const puntos = respuesta.ok ? puntosDeGpx(await respuesta.text()) : [];
      if (mio.signal.aborted) return;
      setCargando(null);
      if (puntos.length < 2) return setAviso("No hemos podido traer esa ruta. Prueba otra vez en un momento.");
      ponerFija(puntos, r.nombre);
    } catch {
      if (mio.signal.aborted) return;
      setCargando(null);
      setAviso("No hemos podido traer esa ruta. Mira si tienes conexión.");
    } finally {
      clearTimeout(tope);
    }
  }

  function usarMiPosicion() {
    setAviso(null);
    if (!navigator.geolocation) return setAviso("Este dispositivo no da la posición.");
    navigator.geolocation.getCurrentPosition(
      (p) => moverPunto([Math.round(p.coords.latitude * 1e5) / 1e5, Math.round(p.coords.longitude * 1e5) / 1e5], true),
      () => setAviso("No hemos podido saber dónde estás. Mira si has dado permiso de ubicación."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  const abrir = (p: Panel) => setPanel((v) => (v === p ? null : p));
  const lleno = marcas.length >= MAXIMO_DE_MARCAS;
  const enRuta = modo === "ruta";

  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="sr-only">{soloRuta ? "La ruta" : "Dónde quedáis y la ruta"}</legend>
      {soloRuta ? null : (
        <>
          <input type="hidden" name="con_mapa" value="1" />
          <Campo etiqueta="Punto de encuentro" htmlFor="punto">
            <Input id="punto" name="punto_encuentro" required maxLength={200} placeholder="Gasolinera de la rotonda" value={lugar} onChange={(e) => setLugar(e.target.value)} />
          </Campo>
        </>
      )}
      {/* En «Prepara la salida» el punto solo se manda si no lo había: se queda donde empieza la ruta. */}
      {!soloRuta || (!puntoInicial && punto) ? (
        <>
          <input type="hidden" name="encuentro_lat" value={punto?.[0] ?? ""} />
          <input type="hidden" name="encuentro_lon" value={punto?.[1] ?? ""} />
        </>
      ) : null}
      <input type="hidden" name="ruta" value={rutaEnTexto} />
      <input type="hidden" name="ruta_nombre" value={ruta ? nombre : ""} />
      <input type="hidden" name="ruta_enlace" value={(seTrae && (enlaceParaGuardar(seTrae) || (ruta ? "" : seTrae))) ?? enlace.trim()} />
      {/* Para que quitarla aquí la quite de verdad: sin esto, venir vacía es «no se ha puesto». */}
      {soloRuta && (rutaInicial || rutaEnlace) ? <input type="hidden" name="habia_ruta" value="1" /> : null}
      {/* El navegador no deja enviar el formulario mientras esto tenga un aviso. */}
      <input ref={espera} tabIndex={-1} aria-label="La ruta del mapa" className="sr-only" />

      <div ref={caja} className="flex scroll-mt-20 flex-col gap-2">
        {soloRuta ? null : (
          <div role="group" aria-label="Qué estás poniendo en el mapa" className="grid grid-cols-[1.25fr_1fr] gap-1 rounded-xl border border-tono/15 bg-muted p-1">
            {(
              [
                { v: "punto", texto: "Dónde quedáis", Icono: Flag, puesto: !!punto },
                { v: "ruta", texto: "La ruta", Icono: Route, puesto: !!ruta },
              ] as const
            ).map(({ v, texto, Icono, puesto }) => (
              <button
                key={v}
                type="button"
                aria-pressed={modo === v}
                onClick={() => (v === "ruta" ? pasarALaRuta() : setModo("punto"))}
                className="flex min-h-12 items-center justify-center gap-1.5 rounded-lg px-1 font-semibold whitespace-nowrap text-muted-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm"
              >
                <Icono className={cn("size-5 shrink-0", puesto && "text-primary")} />
                {texto}
              </button>
            ))}
          </div>
        )}
        <LienzoDeRuta
          etiqueta={enRuta ? "Mapa para dibujar la ruta: toca para añadir un paso" : "Mapa: toca para marcar el punto de encuentro"}
          punto={punto}
          linea={marcas.length > 1 ? (camino ?? marcas) : (fija?.ruta ?? null)}
          marcas={marcas}
          rectas={rectas}
          buscando={buscando}
          alTocar={alTocar}
          alMoverMarca={enRuta ? alMoverMarca : undefined}
          alMoverPunto={enRuta ? undefined : (p) => moverPunto(p)}
          inicio={inicio}
          encuadre={encuadre}
          className="h-96 lg:h-[30rem]"
        />

        {enRuta ? (
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1 text-sm" aria-live="polite">
              {ruta ? (
                <p data-testid="estado-ruta" className="flex flex-wrap gap-x-1.5">
                  <span className="max-w-full truncate font-semibold">{nombre || "Ruta"}</span>
                  <span className="text-muted-foreground">Unos {(km ?? 0).toLocaleString("es-ES")} km</span>
                </p>
              ) : null}
              <p data-testid="estado-dibujo" className="text-muted-foreground">
                {cargando === "enlace"
                  ? "Trayendo la ruta…"
                  : fija
                    ? "Para dibujar otra en el mapa, quita antes esta."
                    : marcas.length === 0
                      ? punto
                        ? "Sale de donde quedáis: toca los sitios por donde vais a pasar, en orden."
                        : "Toca donde empieza la ruta."
                      : marcas.length === 1
                        ? "Ahora toca el siguiente sitio por el que pasáis."
                        : buscando
                          ? "Buscando el camino por carretera…"
                          : rectas
                            ? "Ahora mismo no podemos seguir las carreteras: va en línea recta. Puedes seguir o probar en un rato."
                            : `${marcas.length} pasos${curvas ? ` · ${curvas.nombre}` : ""}${lleno ? " · no caben más" : ""}. ${ojo || "Arrastra una marca para cambiarla."}`}
              </p>
            </div>
            {ruta || dibujando ? (
              <Button type="button" variant="ghost" size="sm" className="-mr-2 h-11 shrink-0 px-2" onClick={quitarRuta}>
                <Trash2 />
                Quitar
              </Button>
            ) : null}
          </div>
        ) : (
          <p data-testid="estado-punto" className="flex items-start gap-1.5 text-sm text-muted-foreground">
            <MapPin className="mt-0.5 size-4 shrink-0" />
            {punto
              ? `Marcado en ${punto[0]}, ${punto[1]}. Toca en otro sitio, o arrástralo, para moverlo.`
              : "Toca el mapa donde quedáis, para que sepan llegar. Si no, será donde pulses «Estoy aquí» al llegar."}
          </p>
        )}
      </div>

      {aviso ? (
        <p role="alert" className="border-l-4 border-destructive py-1.5 pl-3 text-sm font-semibold">
          {aviso}
        </p>
      ) : null}
      {hecha && !ruta && !dibujando ? (
        <Button type="button" className="h-auto min-h-12 w-full py-2 whitespace-normal" onClick={() => (parar(), ponerFija(aligerar(hecha.ruta), hecha.nombre))}>
          <Route />
          Poner la que te hiciste: {hecha.nombre}
        </Button>
      ) : null}
      {enRuta && nota ? <p className="border-l-4 border-primary py-1 pl-3 text-sm">{nota}</p> : null}

      {enRuta ? (
        <div className="flex min-w-0 flex-col gap-3">
          {dibujando ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" variant="outline" className="h-11 gap-1 px-1 text-sm [&_svg]:size-4" onClick={quitarElUltimo}>
                  <Undo2 />
                  Quitar el último
                </Button>
                <Button type="button" variant="outline" className="h-11 gap-1 px-1 text-sm [&_svg]:size-4" disabled={marcas.length < 2 || lleno} onClick={() => setMarcas([...marcas, marcas[0]!])}>
                  <RotateCcw />
                  Volver a la salida
                </Button>
              </div>
              <div className="flex flex-col">
                {(
                  [
                    { texto: "Sin autovías", valor: sinAutovias, poner: setSinAutovias },
                    { texto: "Volver por otra carretera, si la hay", valor: sinRepetir, poner: setSinRepetir },
                  ] as const
                ).map(({ texto, valor, poner }) => (
                  <label key={texto} className="flex min-h-11 items-center gap-3 font-semibold">
                    <input type="checkbox" checked={valor} onChange={(e) => poner(e.target.checked)} className="size-6 shrink-0 accent-primary" />
                    {texto}
                  </label>
                ))}
              </div>
            </>
          ) : null}
          <div role="group" aria-label="Otras formas de poner la ruta" className="flex flex-col gap-2">
            <p className="text-sm font-semibold">{ruta || dibujando ? "O cámbiala por otra:" : "¿La tienes ya, o no sabéis por dónde?"}</p>
            <div className="grid grid-cols-2 gap-2">
              <BotonDePanel abierto={panel === "enlace"} onClick={() => abrir("enlace")} icono={<Link2 />}>
                Pegar enlace
              </BotonDePanel>
              <label className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border border-tono/20 font-semibold hover:bg-tono/5 has-focus-visible:ring-2 has-focus-visible:ring-ring">
                <FileUp className="size-5 text-primary" />
                Fichero GPX
                <input type="file" accept=".gpx,application/gpx+xml,application/xml,text/xml" className="sr-only" onChange={(e) => void alElegirFichero(e)} aria-label="Fichero GPX de la ruta" />
              </label>
              <BotonDePanel abierto={panel === "vuelta"} onClick={() => abrir("vuelta")} icono={<Wand2 />}>
                Proponme una
              </BotonDePanel>
              {slug && rutasDeAntes.length ? (
                <BotonDePanel abierto={panel === "antes"} onClick={() => abrir("antes")} icono={<History />}>
                  Una de antes
                </BotonDePanel>
              ) : null}
            </div>
          </div>
          {panel !== "enlace" && enlace.trim() ? (
            <p className="flex items-start gap-1.5 text-sm break-all text-muted-foreground">
              <Link2 className="mt-0.5 size-4 shrink-0" />
              Con enlace: {enlace.trim().replace(/^https?:\/\//, "").slice(0, 60)}
            </p>
          ) : null}
          {panel === "enlace" ? (
            <div className="flex flex-col gap-2">
              <Campo
                etiqueta="Enlace a la ruta en otra app"
                htmlFor="enlace-de-la-ruta"
                ayuda="El de Kurviger y el de Google Maps se dibujan solos en el mapa. Los demás quedan en la salida para abrirlos en su app."
              >
                {/* Uno largo de Kurviger pasa de las 500 letras que se guardan: si se cortara al pegarlo, perdería puntos. */}
                <Input id="enlace-de-la-ruta" type="url" inputMode="url" placeholder="https://…" maxLength={8000} value={enlace} onChange={(e) => alEscribirEnlace(e.target.value)} />
              </Campo>
              {esDeCalimoto(enlace) && !ruta ? (
                <p role="status" className="border-l-4 border-primary py-1 pl-3 text-sm">
                  Calimoto solo deja sacar la ruta con su GPX. Para verla en este mapa: en Calimoto, abre la ruta, toca los tres puntos y «Exportar GPX»; luego elígelo
                  aquí en «Fichero GPX» o, en Android, compártelo con Jauría. El enlace se queda en la salida igualmente.
                </p>
              ) : null}
              {seTrae && !cargando ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-12"
                  onClick={() => {
                    traido.current = seTrae;
                    void traerElEnlace(seTrae);
                  }}
                >
                  <Route />
                  Traerla de {appDelEnlace(seTrae)}
                </Button>
              ) : null}
            </div>
          ) : null}
          {/* Escondido y no quitado: al cerrarlo no olvida los km ni las que ya ha propuesto. */}
          <div hidden={panel !== "vuelta"}>
            <ProponerVuelta
              marcas={marcas.length ? marcas : punto ? [punto] : []}
              sinAutovias={sinAutovias}
              alEmpezar={() => {
                turnoPedido.current = turno.current;
                setProponiendo(true);
              }}
              alAcabar={() => setProponiendo(false)}
              alProponer={(nuevas, sin) => {
                if (turnoPedido.current !== turno.current) return false;
                parar();
                soltarEnlace();
                const donde = elPunto.current.donde;
                ponerMarcas(nuevas, { nombre: DIBUJADA, sinAutovias: sin, sinRepetir, atada: !!donde && mismoSitio(nuevas[0]!, donde) });
              }}
            />
          </div>
          {panel === "antes" ? (
            <ul className="flex flex-col divide-y divide-tono/10 rounded-lg border border-tono/15" data-testid="rutas-de-antes">
              {rutasDeAntes.map((r) => {
                const elegida = !!fija && fija.nombre === r.nombre && Math.abs((km ?? 0) - r.km) < 2;
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      aria-pressed={elegida}
                      disabled={!!cargando}
                      onClick={() => void usarRutaDeAntes(r)}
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
          ) : null}
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-3">
          {habituales.length ? (
            <div>
              <p className="mb-1.5 text-sm text-muted-foreground">Donde soléis quedar:</p>
              <div className="flex flex-wrap gap-2">
                {habituales.map((h) => (
                  <button
                    key={h.nombre}
                    type="button"
                    aria-pressed={lugar.trim() === h.nombre && punto?.[0] === h.punto[0] && punto?.[1] === h.punto[1]}
                    onClick={() => {
                      setLugar(h.nombre);
                      lugarPuesto.current = h.nombre;
                      moverPunto(h.punto, true);
                    }}
                    className="flex min-h-11 max-w-full items-center gap-1.5 rounded-lg border border-tono/15 px-3 text-left text-sm font-semibold hover:bg-tono/5 aria-pressed:border-primary aria-pressed:bg-primary/10"
                  >
                    <MapPin className="size-4 shrink-0 text-primary" />
                    <span className="truncate">{h.nombre}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" size="sm" className="h-11" onClick={usarMiPosicion}>
              <LocateFixed />
              Mi posición
            </Button>
            {ruta ? (
              <Button type="button" variant="outline" size="sm" className="h-11 px-2" onClick={() => moverPunto(ruta[0]!)}>
                <Route />
                Inicio de ruta
              </Button>
            ) : null}
            <Button type="button" variant="ghost" size="sm" className="h-11 px-2" aria-expanded={!!pegar} onClick={() => setPegar((v) => !v)}>
              <ClipboardPaste />
              Pegar sitio
            </Button>
            {punto ? (
              <Button type="button" variant="ghost" size="sm" className="h-11 px-2" onClick={() => moverPunto(null)}>
                <Trash2 />
                Quitar punto
              </Button>
            ) : null}
          </div>
          {punto && !ruta ? (
            <Button type="button" variant="outline" className="h-12 font-semibold" onClick={pasarALaRuta}>
              <Route />
              Seguir con la ruta
            </Button>
          ) : null}
        </div>
      )}
      {/* Aquí fuera y escondido: si se pasa a «La ruta» mientras se mira el enlace, el sitio llega igual. */}
      {pegar !== null ? (
        <div hidden={enRuta || !pegar}>
          <PegarSitio id="coordenadas" etiqueta="Pega las coordenadas o un enlace" autoFocus punto={punto} alLeer={ponerSitio} alAcercar={acercarA} alMirar={setMirandoSitio} />
        </div>
      ) : null}
    </fieldset>
  );
}

function BotonDePanel({ abierto, onClick, icono, children }: { abierto: boolean; onClick: () => void; icono: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-expanded={abierto}
      onClick={onClick}
      className="flex h-12 items-center justify-center gap-1.5 rounded-lg border border-tono/20 px-1 font-semibold whitespace-nowrap hover:bg-tono/5 aria-expanded:border-primary aria-expanded:bg-primary/10 [&_svg]:size-5 [&_svg]:text-primary"
    >
      {icono}
      {children}
    </button>
  );
}
