"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Lock, RadioTower } from "lucide-react";
import { Button } from "@/components/ui/button";
import { intentar } from "@/lib/intentar";
import { apagarLaRadioDeLaApp, laAppLlevaLaRadio, paseDeRadio } from "@/lib/acciones";
import { APK, APK_CON_RADIO, enlaceALaApp, numeroDeLaApp } from "@/lib/apk";
import { medir } from "@/lib/medir";

/**
 * La radio de la ruta con el móvil bloqueado (v0.75.0). Solo dentro de la app de Android: la web pide un pase para esta
 * salida y abre la pantalla nativa (`<id>://radio`), que pide el micrófono y arranca un servicio que oye las voces de los
 * demás y graba las tuyas con la pantalla apagada: con «Hablar» en el aviso del móvil o con el botón del casco
 * (el de pausa). Se apaga sola al acabar la salida o con «Ya estoy en casa». En el navegador no sale nada.
 */
export function RadioEnLaApp({ salidaId }: { salidaId: string }) {
  const [app, setApp] = useState<number | null>(null);
  const [activa, setActiva] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const mirar = useCallback(async () => {
    const si = await laAppLlevaLaRadio(salidaId).catch(() => null);
    if (si !== null) setActiva(si);
  }, [salidaId]);

  useEffect(() => {
    const numero = numeroDeLaApp();
    setApp(numero);
    if (numero === null || numero < APK_CON_RADIO) return;
    void mirar();
    const alVolver = () => document.visibilityState === "visible" && void mirar();
    document.addEventListener("visibilitychange", alVolver);
    // Y cada medio minuto: si Android la ha cerrado o se ha quedado sin permiso, que no siga diciendo que va.
    const cada = setInterval(alVolver, 30_000);
    return () => {
      clearInterval(cada);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [mirar]);

  if (app === null) return null;

  if (app < APK_CON_RADIO) {
    return (
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>
          Con la app nueva, la radio sigue sonando y puedes hablar con el móvil bloqueado (también con el botón del casco).{" "}
          <a href={app > 0 ? enlaceALaApp("actualizar") : APK} className="inline-flex items-center gap-1 font-semibold text-primary underline">
            <Download className="size-4" aria-hidden="true" />
            Actualizar la app
          </a>
        </span>
      </p>
    );
  }

  async function encender() {
    setOcupado(true);
    setAviso(null);
    const { pase, error } = await paseDeRadio(salidaId).catch(() => ({ pase: undefined, error: "Sin conexión. Prueba otra vez." }));
    setOcupado(false);
    if (!pase) return setAviso(error ?? "No se ha podido preparar. Prueba otra vez.");
    medir("radio_movil_bloqueado");
    setActiva(true);
    window.location.href = enlaceALaApp("radio", { pase });
  }

  async function apagar() {
    setOcupado(true);
    setAviso(null);
    const { error } = await intentar(() => apagarLaRadioDeLaApp(salidaId));
    setOcupado(false);
    if (error) return setAviso("No se ha podido apagar. Pulsa «Apagar» en el aviso de la app o prueba otra vez.");
    setActiva(false);
  }

  return (
    <div className="flex flex-col gap-2">
      {activa ? (
        <>
          <p role="status" className="border-l-4 border-exito py-1.5 pl-3 text-sm text-exito">
            La radio va en la app: ya puedes bloquear el móvil. Para hablar, pulsa «Hablar» en su aviso o el botón de pausa del casco; otra vez para mandar.
            Suena un pitido al empezar y otro al mandar.
          </p>
          <Button type="button" variant="outline" disabled={ocupado} onClick={() => void apagar()}>
            Apagar la radio de la app
          </Button>
        </>
      ) : (
        <>
          <Button type="button" size="lg" className="h-14" disabled={ocupado} onClick={() => void encender()}>
            <RadioTower />
            Radio con el móvil bloqueado
          </Button>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Lock className="size-4 shrink-0" aria-hidden="true" />
            Oyes a los demás y hablas con el botón del casco, sin mirar la pantalla.
          </p>
        </>
      )}
      {aviso ? (
        <p role="alert" className="border-l-4 border-destructive py-1.5 pl-3 text-sm text-destructive">
          {aviso}
        </p>
      ) : null}
    </div>
  );
}
