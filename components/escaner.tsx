"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { CircleAlert, CircleCheck, ScanBarcode, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDialogo } from "@/lib/dialogo";
import { intentar } from "@/lib/intentar";
import { vibrar } from "@/lib/vibrar";
import type { EstadoAccion } from "@/lib/tipos";

// Lector de códigos de barras con la cámara del móvil. Usa el que trae el navegador (Chrome en Android lo tiene;
// el iPhone, de momento, no): si no lo hay, el botón no sale y se sigue tocando la foto como siempre.

type Detector = { detect: (fuente: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type ConstructorDetector = new (opciones?: { formats?: string[] }) => Detector;

function detectorDelNavegador(): ConstructorDetector | null {
  if (typeof window === "undefined") return null;
  return ((window as unknown as { BarcodeDetector?: ConstructorDetector }).BarcodeDetector ?? null) as ConstructorDetector | null;
}

const FORMATOS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39"];

/** Abre la cámara y devuelve el primer código que lee. */
function Camara({ alLeer, alCerrar }: { alLeer: (codigo: string) => void; alCerrar: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const caja = useDialogo(alCerrar);
  const [fallo, setFallo] = useState<string | null>(null);
  // Por referencia: si la pantalla se repinta, la cámara no se apaga y se vuelve a encender.
  const leer = useRef(alLeer);
  leer.current = alLeer;

  useEffect(() => {
    let parar = false;
    let flujo: MediaStream | null = null;
    const Detector = detectorDelNavegador();
    if (!Detector) return;
    const detector = new Detector({ formats: FORMATOS });
    (async () => {
      try {
        flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        // Se ha cerrado mientras se abría la cámara: hay que apagarla aquí, que al cerrar aún no la había.
        if (!video.current || parar) return flujo.getTracks().forEach((t) => t.stop());
        video.current.srcObject = flujo;
        await video.current.play();
        while (!parar) {
          const leidos = await detector.detect(video.current).catch(() => []);
          const codigo = leidos[0]?.rawValue?.trim();
          if (codigo) {
            vibrar("hecho");
            leer.current(codigo);
            return;
          }
          await new Promise((r) => setTimeout(r, 250));
        }
      } catch {
        if (!parar) setFallo("No podemos abrir la cámara. Mira que la app tenga permiso para usarla.");
      }
    })();
    return () => {
      parar = true;
      flujo?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div ref={caja} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Leer un código de barras" className="siempre-oscuro outline-none fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black p-4">
      {fallo ? <p className="text-center text-lg text-white">{fallo}</p> : <video ref={video} playsInline muted className="max-h-[70vh] w-full max-w-md rounded-xl object-cover" />}
      {!fallo ? <p className="text-center text-lg text-white">Apunta al código de barras</p> : null}
      <Button type="button" variant="outline" size="lg" onClick={alCerrar} className="w-full max-w-md">
        <X /> Cerrar
      </Button>
    </div>
  );
}

/** «Escanear» en la nevera: lee el código y apunta ese producto (con la acción que se le pase). */
export function EscanerDeNevera({ accion }: { accion: (codigo: string) => Promise<EstadoAccion> }) {
  const [hay, setHay] = useState(false);
  const [abierta, setAbierta] = useState(false);
  const [estado, setEstado] = useState<EstadoAccion>({});
  const [enviando, empezar] = useTransition();
  useEffect(() => setHay(detectorDelNavegador() !== null && !!navigator.mediaDevices?.getUserMedia), []);
  if (!hay) return null;
  return (
    <div className="flex flex-col gap-2">
      <Button type="button" size="lg" variant="outline" disabled={enviando} onClick={() => setAbierta(true)} className="w-full">
        <ScanBarcode /> Escanear el código de barras
      </Button>
      {estado.ok || estado.error ? (
        <p role={estado.error ? "alert" : "status"} className={`flex items-start gap-1.5 text-sm ${estado.error ? "text-destructive" : "text-exito"}`}>
          {estado.error ? <CircleAlert className="mt-0.5 size-4 shrink-0" /> : <CircleCheck className="mt-0.5 size-4 shrink-0" />}
          {estado.ok ?? estado.error}
        </p>
      ) : null}
      {abierta ? (
        <Camara
          alCerrar={() => setAbierta(false)}
          alLeer={(codigo) => {
            setAbierta(false);
            empezar(async () => setEstado(await intentar(() => accion(codigo))));
          }}
        />
      ) : null}
    </div>
  );
}

/** El campo «Código de barras» del producto, con un botón para leerlo con la cámara en vez de teclearlo. */
export function CampoCodigo({ id, valor }: { id: string; valor?: string | null }) {
  const [hay, setHay] = useState(false);
  const [abierta, setAbierta] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => setHay(detectorDelNavegador() !== null && !!navigator.mediaDevices?.getUserMedia), []);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        Código de barras (si quieres)
      </label>
      <div className="flex gap-2">
        <input
          ref={campo}
          id={id}
          name="codigo"
          inputMode="numeric"
          maxLength={32}
          defaultValue={valor ?? ""}
          className="h-12 min-w-0 flex-1 rounded-xl border border-input bg-background px-3 text-base"
        />
        {hay ? (
          <Button type="button" variant="outline" size="lg" onClick={() => setAbierta(true)} aria-label="Leer el código con la cámara">
            <ScanBarcode />
          </Button>
        ) : null}
      </div>
      {abierta ? (
        <Camara
          alCerrar={() => setAbierta(false)}
          alLeer={(codigo) => {
            if (campo.current) campo.current.value = codigo;
            setAbierta(false);
          }}
        />
      ) : null}
    </div>
  );
}
