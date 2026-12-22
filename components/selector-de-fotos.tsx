"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ImagePlus, LoaderCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  /** Nombre del campo con las fotos nuevas. Las que se conservan viajan en `<nombre>_conservar`. */
  nombre: string;
  /** Cuántas caben en total. Con 1, elegir otra sustituye a la que hubiera. */
  maximo: number;
  /** Las que ya están guardadas. */
  actuales?: { ruta: string; url: string }[];
  /** Texto del botón de elegir. */
  etiqueta: string;
  /** Lado mayor, en píxeles, al que se reducen antes de subir. */
  lado?: number;
  /** `image/jpeg` para fotos; `image/webp` para logos (conserva el fondo transparente). */
  formato?: "image/jpeg" | "image/webp";
  /** Forma de la miniatura. */
  forma?: "cuadrada" | "apaisada";
};

/**
 * Reduce la foto en el propio móvil: las de cámara pesan varios megas y así suben en un momento. Se queda con la mejor
 * calidad que quepa en `tope` bytes (el envío entero no puede pasar de 4 MB): primero baja la compresión y, si aún no
 * cabe, el tamaño.
 */
async function reducir(fichero: File, lado: number, formato: string, tope: number): Promise<File> {
  try {
    const imagen = await createImageBitmap(fichero, { imageOrientation: "from-image" });
    const lienzo = document.createElement("canvas");
    const pintor = lienzo.getContext("2d");
    if (!pintor) return fichero;
    pintor.imageSmoothingQuality = "high";
    let datos: Blob | null = null;
    for (const [achique, calidad] of [[1, 0.9], [1, 0.84], [1, 0.78], [0.85, 0.78], [0.7, 0.76], [0.6, 0.72]] as const) {
      const escala = Math.min(1, (lado * achique) / Math.max(imagen.width, imagen.height));
      lienzo.width = Math.round(imagen.width * escala);
      lienzo.height = Math.round(imagen.height * escala);
      pintor.imageSmoothingQuality = "high";
      pintor.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
      datos = await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, formato, calidad));
      if (datos && datos.size <= tope) break;
    }
    imagen.close();
    if (!datos) return fichero;
    const extension = datos.type === "image/webp" ? "webp" : datos.type === "image/png" ? "png" : "jpg";
    return new File([datos], `${fichero.name.replace(/\.[^.]+$/, "")}.${extension}`, { type: datos.type });
  } catch {
    return fichero; // Si el navegador no sabe abrirla, sube tal cual y decide el servidor.
  }
}

/**
 * Si se pulsa «Guardar» mientras el móvil aún prepara una foto, el envío espera y sale solo cuando está lista. Antes
 * salía sin la foto y sin avisar (lo pilló la prueba de recorrido en GitHub; le pasaría igual a un móvil lento).
 * Por formulario: cuántos selectores están preparando y el botón con el que se quiso enviar.
 */
const enEspera = new WeakMap<HTMLFormElement, HTMLElement | null>();

/** Lo que puede pesar el envío entero (el servidor admite 4 MB por formulario; se deja sitio para los textos). */
const TOPE_DEL_ENVIO = 3.5 * 1024 * 1024;

/** Elegir fotos para un formulario: las reduce, enseña miniaturas y deja quitar las nuevas y las ya guardadas. */
export function SelectorDeFotos({ nombre, maximo, actuales = [], etiqueta, lado = 1920, formato = "image/jpeg", forma = "cuadrada" }: Props) {
  const [conservadas, setConservadas] = useState(actuales);
  const [nuevas, setNuevas] = useState<{ fichero: File; vista: string }[]>([]);
  const [trabajando, setTrabajando] = useState(false);
  // Si se eligen más de las que caben, se dice cuántas se han quedado fuera (antes se quedaban sin avisar).
  const [fuera, setFuera] = useState(0);
  const campo = useRef<HTMLInputElement>(null);
  const selector = useRef<HTMLInputElement>(null);
  const unica = maximo === 1;
  const hueco = maximo - conservadas.length - nuevas.length;

  // Lo elegido viaja en un campo de ficheros oculto, con el resto del formulario.
  useEffect(() => {
    if (!campo.current) return;
    const bandeja = new DataTransfer();
    for (const { fichero } of nuevas) bandeja.items.add(fichero);
    campo.current.files = bandeja.files;
  }, [nuevas]);

  // Mientras se prepara una foto, el envío del formulario se guarda para después (ver `enEspera`).
  useEffect(() => {
    const formulario = campo.current?.form;
    if (!formulario) return;
    const alEnviar = (evento: SubmitEvent) => {
      if (Number(formulario.dataset.preparando ?? 0) <= 0) return;
      evento.preventDefault();
      evento.stopImmediatePropagation();
      enEspera.set(formulario, evento.submitter);
    };
    formulario.addEventListener("submit", alEnviar, true);
    return () => formulario.removeEventListener("submit", alEnviar, true);
  }, []);
  useEffect(() => {
    const formulario = campo.current?.form;
    if (!formulario || !trabajando) return;
    formulario.dataset.preparando = String(Number(formulario.dataset.preparando ?? 0) + 1);
    return () => {
      const quedan = Math.max(0, Number(formulario.dataset.preparando ?? 1) - 1);
      formulario.dataset.preparando = String(quedan);
      if (quedan === 0 && enEspera.has(formulario)) {
        const boton = enEspera.get(formulario) ?? null;
        enEspera.delete(formulario);
        // Después de que las fotos preparadas hayan pasado al campo oculto.
        setTimeout(() => formulario.requestSubmit(boton));
      }
    };
  }, [trabajando]);

  // Cuando el formulario se vacía (tras guardar), se vacía también esto.
  useEffect(() => {
    const formulario = campo.current?.form;
    if (!formulario) return;
    const alVaciar = () => setNuevas((antes) => (antes.forEach((n) => URL.revokeObjectURL(n.vista)), []));
    formulario.addEventListener("reset", alVaciar);
    return () => formulario.removeEventListener("reset", alVaciar);
  }, []);

  async function alElegir(evento: ChangeEvent<HTMLInputElement>) {
    const todas = Array.from(evento.target.files ?? []);
    const elegidas = todas.slice(0, unica ? 1 : Math.max(0, hueco));
    setFuera(unica ? 0 : todas.length - elegidas.length);
    evento.target.value = "";
    if (!elegidas.length) return;
    setTrabajando(true);
    // El peso se reparte entre todas las que caben en este formulario: con una sola, toda la calidad.
    // Las sueltas (logo, portada, cara, moto) comparten formulario con otra: como mucho 1,2 MB cada una.
    const tope = unica ? 1.2 * 1024 * 1024 : Math.floor(TOPE_DEL_ENVIO / Math.max(1, maximo));
    const listas = await Promise.all(elegidas.map((f) => reducir(f, lado, formato, tope)));
    const preparadas = listas.map((fichero) => ({ fichero, vista: URL.createObjectURL(fichero) }));
    // Quien quiera enterarse (el color del club, que se saca del logo) lo oye en el formulario.
    campo.current?.form?.dispatchEvent(new CustomEvent("fotos-elegidas", { detail: { nombre, ficheros: listas } }));
    if (unica) {
      setConservadas([]);
      setNuevas((antes) => (antes.forEach((n) => URL.revokeObjectURL(n.vista)), preparadas));
    } else {
      setNuevas((antes) => [...antes, ...preparadas]);
    }
    setTrabajando(false);
  }

  const miniatura = cn("relative overflow-hidden rounded-lg border bg-muted", forma === "apaisada" ? "aspect-video" : "aspect-square");

  return (
    <div className="flex flex-col gap-2">
      <input ref={campo} type="file" name={nombre} multiple={!unica} className="hidden" tabIndex={-1} aria-hidden="true" />
      {conservadas.map(({ ruta }) => (
        <input key={ruta} type="hidden" name={`${nombre}_conservar`} value={ruta} />
      ))}

      {conservadas.length + nuevas.length ? (
        <ul className={cn("grid gap-2", unica ? "grid-cols-1 sm:max-w-xs" : "grid-cols-3")}>
          {conservadas.map(({ ruta, url }) => (
            <li key={ruta} className={miniatura}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt="" className="size-full object-cover" />
              <button type="button" aria-label="Quitar foto" onClick={() => setConservadas((antes) => antes.filter((c) => c.ruta !== ruta))} className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-background/85 text-foreground">
                <X className="size-4" />
              </button>
            </li>
          ))}
          {nuevas.map(({ vista }, i) => (
            <li key={vista} className={miniatura}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={vista} alt="" className="size-full object-cover" />
              <button type="button" aria-label="Quitar foto" onClick={() => setNuevas((antes) => antes.filter((_, j) => j !== i))} className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-background/85 text-foreground">
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {unica || hueco > 0 ? (
        <label className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-input font-semibold hover:bg-muted">
          {trabajando ? <LoaderCircle className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
          {unica && conservadas.length + nuevas.length ? "Cambiar por otra" : etiqueta}
          <input ref={selector} type="file" accept="image/jpeg,image/png,image/webp" multiple={!unica} className="sr-only" disabled={trabajando} onChange={alElegir} aria-label={etiqueta} />
        </label>
      ) : null}
      {fuera > 0 ? (
        <p role="status" className="text-sm font-medium text-amber-400">
          {fuera === 1 ? "1 foto se ha quedado fuera" : `${fuera} fotos se han quedado fuera`}: caben {maximo} como mucho. Quita alguna para poner otras.
        </p>
      ) : null}
      {unica ? null : <p className="text-sm text-muted-foreground">Hasta {maximo} fotos. La primera es la que sale en grande.</p>}
    </div>
  );
}
