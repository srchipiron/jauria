"use client";

import { intentar } from "@/lib/intentar";
import { vibrar } from "@/lib/vibrar";
import { createContext, useActionState, useContext, useEffect, useId, useRef, useState, startTransition, type FormEvent, type ReactNode, type RefObject } from "react";
import { Ban, CircleAlert, CircleCheck, LoaderCircle, LogOut, Trash2, Undo2, UserCheck, X } from "lucide-react";
import { Button, type buttonVariants } from "@/components/ui/button";
import type { VariantProps } from "class-variance-authority";
import type { EstadoAccion } from "@/lib/tipos";
import { medir, normalizarRuta } from "@/lib/medir";
import { cn } from "@/lib/utils";

type Props = {
  accion: (previo: EstadoAccion, datos: FormData) => Promise<EstadoAccion>;
  boton: string;
  children?: ReactNode;
  className?: string;
  variante?: VariantProps<typeof buttonVariants>["variant"];
  /** Icono delante del texto del botón. En los botones sin borde, si no se pone, se elige por su texto. */
  icono?: ReactNode;
  tamano?: VariantProps<typeof buttonVariants>["size"];
  /**
   * En formularios largos para corregir algo: en cuanto hay un cambio sin guardar, el botón se queda pegado abajo, a la
   * vista. Para tocar solo la hora de una salida había que bajar seis pantallas, y quien no bajaba lo perdía.
   */
  guardarALaVista?: boolean;
  /** Vaciar los campos cuando ha ido bien (por defecto, sí). */
  vaciar?: boolean;
  /** Pregunta antes de enviar (para lo que avisa a gente o cuesta deshacer). */
  confirmar?: string;
  /** Pregunta solo si un campo vale (o deja de valer) algo: p. ej. al cambiar de club a grupo o al nombrar presidente. */
  confirmarSi?: { campo: string; igualA?: string; distintoDe?: string; texto: string };
};

/**
 * Formulario que llama a una acción del servidor y enseña su respuesta (error o «hecho»).
 * Si hay error, lo escrito no se pierde.
 */
/**
 * El icono de un botón sin borde (`ghost`): sin él, «Quitar» o «Ya no está» parecían texto suelto y no un botón (lo
 * vio el dueño el 8/12/2026 en «Peligros»). Se elige por lo que dice el botón; con `icono` se puede poner otro.
 */
function iconoDeBotonSinBorde(texto: string) {
  const t = texto.toLowerCase();
  if (/^ya no está/.test(t) && !/quitar/.test(t)) return <X />;
  if (/^(quitar|borrar|retirar|ya no está: quitarlo)/.test(t)) return <Trash2 />;
  if (/^(deshacer|★ te interesa)/.test(t)) return <Undo2 />;
  if (/^salir/.test(t)) return <LogOut />;
  if (/^descartar/.test(t)) return <X />;
  if (/^desbloquear/.test(t)) return <UserCheck />;
  if (/^bloquear/.test(t)) return <Ban />;
  return null;
}

const Envio = createContext<{ enviando: boolean; error?: string }>({ enviando: false });

/**
 * Otro botón de enviar a mitad de un formulario largo, donde ya está lo imprescindible. Enseña ahí mismo el error, que
 * al pie no se vería.
 */
export function EnviarYa({ boton, texto, className }: { boton: string; texto: string; className?: string }) {
  const { enviando, error } = useContext(Envio);
  return (
    <div className={cn("flex flex-col gap-3 border-y border-tono/10 py-5", className)}>
      <p className="text-foreground/85">{texto}</p>
      {error ? <p className="border-l-4 border-destructive py-1.5 pl-3 text-sm text-destructive">{error}</p> : null}
      <Button type="submit" size="lg" disabled={enviando} className="w-full">
        {enviando ? <LoaderCircle className="animate-spin" /> : null}
        {boton}
      </Button>
    </div>
  );
}

/** Lo que se mandaría ahora mismo, en texto, para saber si ha cambiado algo. */
function retrato(formulario: HTMLFormElement) {
  return JSON.stringify([...new FormData(formulario)].map(([k, v]) => [k, v instanceof File ? `${v.name}:${v.size}` : v]));
}

/** ¿Hay cambios sin guardar? Tras guardar (o fallar), sigue un momento para que se lea la respuesta. */
function useSinGuardar(formulario: RefObject<HTMLFormElement | null>, estado: EstadoAccion, activo: boolean) {
  const [sucio, setSucio] = useState(false);
  const [reciente, setReciente] = useState(false);
  const deAntes = useRef<string | null>(null);
  useEffect(() => {
    const f = formulario.current;
    if (!activo || !f) return;
    deAntes.current ??= retrato(f);
    let espera: ReturnType<typeof setTimeout> | undefined;
    const mirar = () => {
      clearTimeout(espera);
      espera = setTimeout(() => setSucio(retrato(f) !== deAntes.current), 120);
    };
    f.addEventListener("input", mirar);
    f.addEventListener("change", mirar);
    // El mapa, la fecha y las fotos guardan lo suyo en campos escondidos, que no avisan al cambiar.
    const vigia = new MutationObserver(mirar);
    vigia.observe(f, { subtree: true, childList: true, attributes: true, attributeFilter: ["value"] });
    return () => {
      clearTimeout(espera);
      f.removeEventListener("input", mirar);
      f.removeEventListener("change", mirar);
      vigia.disconnect();
    };
  }, [formulario, activo]);
  useEffect(() => {
    if (!activo || !estado.ok || !formulario.current) return;
    deAntes.current = retrato(formulario.current);
    setSucio(false);
    setReciente(true);
    const luego = setTimeout(() => setReciente(false), 5000);
    return () => clearTimeout(luego);
  }, [estado, formulario, activo]);
  return activo && (sucio || reciente);
}

export function Formulario({ accion, boton, children, className, variante, tamano, vaciar = true, confirmar, confirmarSi, icono, guardarALaVista = false }: Props) {
  const [estado, enviar, enviando] = useActionState((previo: EstadoAccion, datos: FormData) => intentar(() => accion(previo, datos)), {});
  const formulario = useRef<HTMLFormElement>(null);
  const pegado = useSinGuardar(formulario, estado, guardarALaVista);
  // Lo que se ve antes de llegar al servidor (por ejemplo, ficheros que no caben en el envío).
  const [pesado, setPesado] = useState<string | null>(null);
  // El «hecho» de un formulario se quita cuando se envía otro de la misma pantalla: si no, se quedaba pegado y
  // parecía que lo nuevo también se había guardado.
  const yo = useId();
  const [hechoVisto, setHechoVisto] = useState<EstadoAccion | null>(null);
  useEffect(() => {
    const alEnviarOtro = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== yo) setHechoVisto(estado);
    };
    window.addEventListener("jauria:formulario", alEnviarOtro);
    return () => window.removeEventListener("jauria:formulario", alEnviarOtro);
  }, [yo, estado]);

  useEffect(() => {
    if (estado.ok && vaciar) formulario.current?.reset();
  }, [estado, vaciar]);

  // Se nota en la mano que ha ido bien (o mal), sin tener que buscar el mensaje.
  useEffect(() => {
    if (estado.ok) vibrar("hecho");
    else if (estado.error) vibrar("error");
  }, [estado]);

  // Para saber qué formularios dan problemas: la pantalla y el texto del error (un mensaje genérico, sin datos de nadie).
  useEffect(() => {
    if (estado.error) medir("formulario_error", `${normalizarRuta(window.location.pathname).ruta} · ${estado.error}`);
  }, [estado]);

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    // Con dos botones o un toque doble, que no salga dos veces.
    if (enviando) return;
    const datos = new FormData(evento.currentTarget);
    // El servidor no admite envíos de más de 4 MB: mejor decirlo aquí que dejar que falle sin explicación.
    let peso = 0;
    for (const valor of datos.values()) if (valor instanceof File) peso += valor.size;
    if (peso > 4 * 1024 * 1024) {
      setPesado(`Lo que quieres subir pesa ${(peso / 1024 / 1024).toFixed(1).replace(".", ",")} MB y el tope es 4 MB. Prueba con un fichero más pequeño (un PDF escaneado, con menos calidad).`);
      return;
    }
    setPesado(null);
    if (confirmar && !window.confirm(confirmar)) return;
    if (confirmarSi) {
      const valor = String(datos.get(confirmarSi.campo) ?? "");
      const toca = (confirmarSi.igualA !== undefined && valor === confirmarSi.igualA) || (confirmarSi.distintoDe !== undefined && valor !== confirmarSi.distintoDe);
      if (toca && !window.confirm(confirmarSi.texto)) return;
    }
    window.dispatchEvent(new CustomEvent("jauria:formulario", { detail: yo }));
    startTransition(() => enviar(datos));
  }

  const respuestaYBoton = (
    <>
      {pesado || estado.error ? (
        <p role="alert" className="flex items-start gap-2 border-l-4 border-destructive py-1.5 pl-3 text-sm text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          {pesado ?? estado.error}
        </p>
      ) : null}
      {estado.ok && !pesado && hechoVisto !== estado ? (
        <p role="status" className="flex items-start gap-2 border-l-4 border-exito py-1.5 pl-3 text-sm text-exito">
          <CircleCheck className="mt-0.5 size-4 shrink-0" />
          {estado.ok}
        </p>
      ) : null}
      <Button type="submit" variant={variante} size={tamano} disabled={enviando} className="w-full">
        {enviando ? <LoaderCircle className="animate-spin" /> : (icono ?? (variante === "ghost" ? iconoDeBotonSinBorde(boton) : null))}
        {/* Un nombre largo dentro del botón («Dar de baja a …») pasa a dos líneas y luego se corta con «…», en vez de
            ensanchar la pantalla. Con una sola se quedaba «Abrir la entrada con un enl…». */}
        <span className="line-clamp-2 min-w-0 leading-tight whitespace-normal [overflow-wrap:anywhere]">{boton}</span>
      </Button>
    </>
  );

  return (
    <form ref={formulario} onSubmit={alEnviar} className={cn("flex flex-col gap-4", className)}>
      <Envio.Provider value={{ enviando, error: pesado ?? estado.error }}>{children}</Envio.Provider>
      {/* Sin caja en los demás: los «paso a paso» y administración colocan el botón como hijo directo del formulario. */}
      {guardarALaVista ? (
        <div
          data-guardar-pegado={pegado || undefined}
          className={cn(
            "flex flex-col gap-4",
            // Por encima del menú de abajo en el móvil, como la caja del chat.
            pegado && "sticky bottom-24 z-10 gap-2 rounded-2xl border border-tono/15 bg-card p-2 shadow-lg lg:bottom-6",
          )}
        >
          {respuestaYBoton}
        </div>
      ) : (
        respuestaYBoton
      )}
    </form>
  );
}
