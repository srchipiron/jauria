"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { FileUp, LocateFixed, Route, Trash2 } from "lucide-react";
import { Asistente, CLASE_FORMULARIO_ASISTENTE, FilaDeRepaso, type PasoDeAsistente } from "@/components/asistente";
import { ElegirFecha } from "@/components/elegir-fecha";
import { FormularioNuevaSalida } from "@/components/formulario-salida";
import { CasillasDeTiposDeMoto } from "@/components/icono-moto";
import { Formulario } from "@/components/formulario";
import { Mapa } from "@/components/mapa";
import { Card } from "@/components/ui/card";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { crearSalida } from "@/lib/acciones";
import { fechaLarga, fechaLocalAIso, hora } from "@/lib/formato";
import { aligerar, kilometros, leerCoordenadas, nombreDeGpx, puntosDeGpx, type Punto } from "@/lib/gpx";
import { TIPOS_DE_MOTO } from "@/lib/tipos";
import { cn } from "@/lib/utils";

/** Dónde se recuerda en el móvil si se prefiere el asistente o el formulario de una pantalla. */
export const CLAVE_MODO_CREAR_SALIDA = "jauria:crear-salida";
type Modo = "pasos" | "todo";

type Props = {
  slug: string;
  boton: string;
  sinAbierta: boolean;
  /** Nunca ha creado una salida: empieza en «Paso a paso». */
  primeraVez: boolean;
  /** `?modo=pasos` (la guía de crear una ruta lo abre así) o `?modo=todo`. */
  modoPedido: Modo | null;
  /** Dónde empieza el mapa: la zona del club. */
  inicio: { punto: Punto; zoom: number } | null;
};

/**
 * Crear una salida: «Paso a paso» (una pregunta por pantalla) o «Todo en una pantalla» (el formulario de siempre).
 * Se elige arriba y se recuerda en el móvil. Las dos usan la misma acción del servidor (`crearSalida`).
 */
export function CrearSalida({ slug, boton, sinAbierta, primeraVez, modoPedido, inicio }: Props) {
  const [modo, setModo] = useState<Modo | null>(modoPedido);

  useEffect(() => {
    if (modoPedido) return;
    let guardado: string | null = null;
    try {
      guardado = localStorage.getItem(CLAVE_MODO_CREAR_SALIDA);
    } catch {
      // Sin almacenamiento: lo de la primera vez.
    }
    setModo(guardado === "pasos" || guardado === "todo" ? guardado : primeraVez ? "pasos" : "todo");
  }, [modoPedido, primeraVez]);

  function elegir(m: Modo) {
    setModo(m);
    try {
      localStorage.setItem(CLAVE_MODO_CREAR_SALIDA, m);
    } catch {
      // Sin almacenamiento: vale para esta vez.
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="Cómo quieres crearla" className="grid grid-cols-2 gap-2">
        {(
          [
            { m: "pasos", texto: "Paso a paso" },
            { m: "todo", texto: "Todo en una pantalla" },
          ] as const
        ).map((o) => (
          <button
            key={o.m}
            type="button"
            role="tab"
            aria-selected={modo === o.m}
            onClick={() => elegir(o.m)}
            className={cn(
              "flex h-12 items-center justify-center rounded-lg border px-1 text-[15px] leading-tight font-semibold transition-colors",
              modo === o.m ? "border-foreground/40 bg-muted text-foreground" : "border-tono/10 text-muted-foreground hover:bg-muted",
            )}
          >
            {o.texto}
          </button>
        ))}
      </div>
      {/* Con la ruta ya hecha en Kurviger, Calimoto… se crea la salida desde el GPX y nace con el trazado. En el asistente
          no hace falta: la ruta es uno de sus pasos. */}
      {modo === "todo" ? (
        <Link href="/compartir-ruta" className="flex min-h-14 items-center gap-3 rounded-xl border border-tono/15 px-4 py-3 hover:bg-tono/5">
          <FileUp className="size-6 shrink-0 text-primary" />
          <span>
            <span className="block font-bold">¿Tienes la ruta en GPX?</span>
            <span className="text-sm text-muted-foreground">De Kurviger, Calimoto o Wikiloc: créala con la ruta ya dibujada.</span>
          </span>
        </Link>
      ) : null}
      <Card>
        {modo === "pasos" ? (
          <AsistenteDeSalida slug={slug} boton={boton} sinAbierta={sinAbierta} inicio={inicio} />
        ) : modo === "todo" ? (
          <FormularioNuevaSalida slug={slug} boton={boton} sinAbierta={sinAbierta} />
        ) : (
          <p className="text-muted-foreground">Un momento…</p>
        )}
      </Card>
    </div>
  );
}

type TipoDeRuta = "gpx" | "enlace" | "nada";

function AsistenteDeSalida({ slug, boton, sinAbierta, inicio }: Omit<Props, "primeraVez" | "modoPedido">) {
  const [punto, setPunto] = useState<Punto | null>(null);
  const [tipoRuta, setTipoRuta] = useState<TipoDeRuta>("nada");
  const [ruta, setRuta] = useState<Punto[] | null>(null);
  const [nombreRuta, setNombreRuta] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [coordenadas, setCoordenadas] = useState("");
  // El mapa se monta cuando se llega a su paso (Leaflet no se lleva bien con una caja escondida).
  const [pasoActual, setPasoActual] = useState(0);
  const fichero = useRef<HTMLInputElement>(null);

  async function alElegirFichero(evento: ChangeEvent<HTMLInputElement>) {
    const elegido = evento.target.files?.[0];
    if (!elegido) return;
    setAviso(null);
    if (elegido.size > 20 * 1024 * 1024) return setAviso("Ese fichero es demasiado grande (más de 20 MB).");
    const xml = await elegido.text();
    const puntos = puntosDeGpx(xml);
    if (puntos.length < 2) return setAviso("No hemos encontrado una ruta en ese fichero. Tiene que ser un GPX con una pista o una ruta.");
    const ligera = aligerar(puntos);
    setRuta(ligera);
    setNombreRuta((nombreDeGpx(xml) ?? elegido.name.replace(/\.gpx$/i, "").replace(/[_-]+/g, " ").trim()).slice(0, 120));
    // Lo normal es quedar donde empieza la ruta: se propone si aún no hay punto.
    if (!punto) setPunto(ligera[0]!);
  }

  function quitarRuta() {
    setRuta(null);
    setNombreRuta("");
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
    if (leidas) setPunto(leidas);
  }

  const rutaQueVa = tipoRuta === "gpx" ? ruta : null;
  const avisoDelMapa = aviso ? (
    <p role="alert" className="border-l-4 border-destructive pl-3 text-sm font-semibold">
      {aviso}
    </p>
  ) : null;

  const pasos: PasoDeAsistente[] = [
    {
      id: "nombre",
      titulo: "¿Qué salida es?",
      explicacion: "Ponle un nombre corto que diga a dónde vais. Es lo que se lee en la lista de salidas y en el aviso.",
      contenido: (
        <Campo etiqueta="Nombre de la salida" htmlFor="paso-titulo">
          <Input id="paso-titulo" name="titulo" required maxLength={140} placeholder="Ruta de los pueblos blancos" />
        </Campo>
      ),
    },
    {
      id: "cuando",
      titulo: "¿Qué día y a qué hora?",
      explicacion: "Toca el día en el calendario y la hora a la que quedáis en el punto de encuentro.",
      contenido: (
        <Campo etiqueta="Día y hora" htmlFor="paso-fecha">
          <ElegirFecha id="paso-fecha" name="fecha" requerido />
        </Campo>
      ),
    },
    {
      id: "donde",
      titulo: "¿Dónde quedáis?",
      explicacion: "Escríbelo como lo diríais en el chat y toca el mapa en ese sitio. El día de la salida, allí se pulsa «Estoy aquí»: sin el punto en el mapa no se puede abrir la ruta.",
      contenido: (
        <div className="flex flex-col gap-4">
          <Campo etiqueta="Punto de encuentro" htmlFor="paso-punto">
            <Input id="paso-punto" name="punto_encuentro" required maxLength={200} placeholder="Gasolinera de la rotonda" />
          </Campo>
          <div>
            <p className="mb-1.5 text-sm font-medium">Márcalo en el mapa</p>
            {pasoActual === 2 ? <Mapa punto={punto} ruta={rutaQueVa} alElegir={setPunto} inicio={inicio} /> : null}
            <p data-testid="estado-punto" className={cn("mt-1.5 text-sm", punto ? "text-muted-foreground" : "font-semibold")}>
              {punto ? "Marcado. Toca el mapa para moverlo." : "Aún sin marcar: toca el mapa donde quedáis."}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={usarMiPosicion} className="flex h-12 items-center justify-center gap-2 rounded-lg border border-tono/20 font-semibold hover:bg-tono/5">
              <LocateFixed className="size-5" />
              Estoy aquí
            </button>
            {punto ? (
              <button type="button" onClick={() => setPunto(null)} className="flex h-12 items-center justify-center gap-2 rounded-lg font-semibold text-muted-foreground hover:bg-tono/5">
                <Trash2 className="size-5" />
                Quitar punto
              </button>
            ) : null}
          </div>
          <Campo etiqueta="O pega las coordenadas" htmlFor="paso-coordenadas" ayuda="Como salen al mantener pulsado un sitio en Google Maps: 36.8381, -2.4597">
            <Input id="paso-coordenadas" inputMode="text" placeholder="36.8381, -2.4597" value={coordenadas} onChange={(e) => alEscribirCoordenadas(e.target.value)} />
          </Campo>
          {avisoDelMapa}
        </div>
      ),
    },
    {
      id: "ruta",
      titulo: "¿Tienes la ruta?",
      opcional: true,
      explicacion: "Con la ruta en el mapa se ven los kilómetros y quien se une por el camino también cuenta. Si aún no la tienes, la pones después.",
      contenido: (
        <div className="flex flex-col gap-4">
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">La ruta</legend>
            {(
              [
                { v: "gpx", texto: "Subir el fichero GPX", ayuda: "El que exportan Kurviger, Calimoto, Wikiloc o tu GPS." },
                { v: "enlace", texto: "Pegar un enlace", ayuda: "A la ruta en Google Maps, Calimoto, Kurviger…" },
                { v: "nada", texto: "Sin ruta por ahora", ayuda: "La puedes subir cuando la tengas, al editar la salida." },
              ] as const
            ).map((o) => (
              <label
                key={o.v}
                className="flex min-h-14 cursor-pointer items-start gap-3 rounded-lg border border-input px-3 py-3 has-checked:border-primary has-checked:bg-primary/10"
              >
                <input type="radio" name="paso_tipo_ruta" value={o.v} checked={tipoRuta === o.v} onChange={() => setTipoRuta(o.v)} className="mt-0.5 size-5 accent-(--primary)" />
                <span>
                  <span className="block font-semibold">{o.texto}</span>
                  <span className="text-sm text-muted-foreground">{o.ayuda}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <div hidden={tipoRuta !== "gpx"} className="flex flex-col gap-2">
            {ruta ? (
              <div className="flex items-center gap-3 border-l-4 border-primary py-1 pl-3">
                <Route className="size-5 shrink-0 text-primary" />
                <p data-testid="estado-ruta" className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{nombreRuta || "Ruta"}</span>
                  <span className="text-sm text-muted-foreground">Unos {Math.round(kilometros(ruta)).toLocaleString("es-ES")} km</span>
                </p>
                <button type="button" onClick={quitarRuta} className="flex h-11 items-center gap-1 px-2 text-sm font-semibold text-muted-foreground">
                  <Trash2 className="size-4" />
                  Quitar
                </button>
              </div>
            ) : null}
            {pasoActual === 3 && ruta ? <Mapa punto={punto} ruta={ruta} className="h-52" /> : null}
            <label className="flex h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-tono/25 font-bold hover:bg-tono/5">
              <FileUp className="size-5" />
              {ruta ? "Cambiar por otro GPX" : "Elegir el fichero GPX"}
              <input ref={fichero} type="file" accept=".gpx,application/gpx+xml,application/xml,text/xml" className="sr-only" onChange={alElegirFichero} aria-label="Fichero GPX de la ruta" />
            </label>
          </div>

          <div hidden={tipoRuta !== "enlace"}>
            <Campo etiqueta="Enlace a la ruta" htmlFor="paso-enlace" ayuda="Tiene que empezar por https://">
              <Input
                id="paso-enlace"
                name={tipoRuta === "enlace" ? "ruta_enlace" : undefined}
                type="url"
                inputMode="url"
                pattern="https://.+"
                placeholder="https://…"
                maxLength={500}
              />
            </Campo>
          </div>
          {avisoDelMapa}
        </div>
      ),
      comprobar: () => (tipoRuta === "gpx" && !ruta ? "Elige el fichero GPX, o marca «Sin ruta por ahora»." : null),
    },
    {
      id: "mas",
      titulo: "¿Algo más?",
      opcional: true,
      explicacion: "Todo esto se puede dejar como está. Si hay pocas plazas, si es solo para un tipo de moto o si quieres contar algo, ponlo aquí.",
      contenido: (
        <div className="flex flex-col gap-4">
          <Campo etiqueta="Plazas" htmlFor="paso-plazas" ayuda="Déjalo vacío si no hay límite.">
            <Input id="paso-plazas" name="plazas" type="number" inputMode="numeric" min={1} step={1} />
          </Campo>
          <CasillasDeTiposDeMoto />
          <Campo etiqueta="Detalles (opcional)" htmlFor="paso-descripcion" ayuda="El plan del día, dónde se come, qué llevar…">
            <Textarea id="paso-descripcion" name="descripcion" maxLength={10000} />
          </Campo>
          {sinAbierta ? (
            <p className="text-sm text-muted-foreground">Una ruta libre solo la ve la gente del club: no sale en la web pública.</p>
          ) : (
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
              <input type="checkbox" name="abierta" className="mt-1 size-5 accent-(--primary)" />
              <span>
                <span className="block font-semibold">Salida abierta</span>
                <span className="text-sm text-muted-foreground">
                  La ve cualquiera: sale en la web y, si es oficial, en «Rutas abiertas» para que se apunten moteros de otros sitios. Si no la marcas, solo la ve vuestra gente.
                </span>
              </span>
            </label>
          )}
        </div>
      ),
    },
    {
      id: "repaso",
      titulo: "Repásalo y publícala",
      explicacion: "Así quedará. Si algo no está bien, toca «Cambiar».",
      contenido: (datos, irA) => {
        const fecha = String(datos.get("fecha") ?? "");
        const cuando = fecha ? fechaLocalAIso(fecha) : null;
        const plazas = String(datos.get("plazas") ?? "");
        const motos = datos
          .getAll("tipos_moto")
          .map((t) => TIPOS_DE_MOTO.find((x) => x.tipo === t)?.nombre)
          .filter(Boolean)
          .join(", ");
        const enlace = String(datos.get("ruta_enlace") ?? "");
        return (
          <div className="flex flex-col gap-4">
            <dl>
              <FilaDeRepaso que="Salida" valor={String(datos.get("titulo") ?? "")} cambiar={() => irA("nombre")} />
              <FilaDeRepaso que="Cuándo" valor={cuando ? `${fechaLarga(cuando)}, a las ${hora(cuando)}` : ""} cambiar={() => irA("cuando")} />
              <FilaDeRepaso
                que="Dónde"
                valor={
                  <>
                    {String(datos.get("punto_encuentro") ?? "")}
                    <span className={cn("block text-sm", punto ? "text-muted-foreground" : "font-semibold text-destructive")}>
                      {punto ? "Marcado en el mapa" : "Sin marcar en el mapa: no se podrá abrir la ruta"}
                    </span>
                  </>
                }
                cambiar={() => irA("donde")}
              />
              <FilaDeRepaso
                que="Ruta"
                valor={rutaQueVa ? `${nombreRuta || "Ruta"} · unos ${Math.round(kilometros(rutaQueVa)).toLocaleString("es-ES")} km` : tipoRuta === "enlace" && enlace ? enlace : ""}
                vacio="Sin ruta por ahora"
                cambiar={() => irA("ruta")}
              />
              <FilaDeRepaso que="Plazas" valor={plazas ? plazas : ""} vacio="Sin límite" cambiar={() => irA("mas")} />
              <FilaDeRepaso que="Motos" valor={motos} vacio="Cualquiera" cambiar={() => irA("mas")} />
              {sinAbierta ? null : <FilaDeRepaso que="Quién la ve" valor={datos.get("abierta") === "on" ? "Cualquiera (abierta)" : "Solo vuestra gente"} cambiar={() => irA("mas")} />}
            </dl>
            <p className="border-l-4 border-primary pl-3 text-sm">
              <strong>Tú abres la ruta:</strong> vas en la lista desde el principio y, el día de la salida, en el punto de encuentro, pulsas «Estoy aquí». Si no la
              abres, o si solo vas tú, se cancela sola.
            </p>
          </div>
        );
      },
    },
  ];

  return (
    <Formulario accion={crearSalida.bind(null, slug)} boton={boton} tamano="lg" className={CLASE_FORMULARIO_ASISTENTE}>
      <input type="hidden" name="con_mapa" value="1" />
      <input type="hidden" name="despues" value="salida" />
      <input type="hidden" name="encuentro_lat" value={punto?.[0] ?? ""} />
      <input type="hidden" name="encuentro_lon" value={punto?.[1] ?? ""} />
      <input type="hidden" name="ruta" value={rutaQueVa ? JSON.stringify(rutaQueVa) : ""} />
      <input type="hidden" name="ruta_nombre" value={rutaQueVa ? nombreRuta : ""} />
      <Asistente pasos={pasos} alCambiarDePaso={setPasoActual} />
    </Formulario>
  );
}

