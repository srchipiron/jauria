"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, LocateFixed, LocateOff, Lock } from "lucide-react";
import { SinLaApp } from "@/components/sin-la-app";
import { Button } from "@/components/ui/button";
import { intentar } from "@/lib/intentar";
import { dejarDeCompartirUbicacion, laAppComparte, paseDeUbicacion } from "@/lib/acciones";
import { APK, APK_CON_UBICACION, enlaceALaApp, numeroDeLaApp } from "@/lib/apk";
import { medir } from "@/lib/medir";

/** `alCambiar`: si la app la está mandando ahora (para que la pantalla esconda su propio «Compartir mi ubicación»). */
type Props = { slug: string; salidaId: string; alCambiar: (activa: boolean) => void };

/**
 * «Compartir mi ubicación» con el móvil bloqueado (v0.73.0). Solo dentro de la app de Android (ahí sustituye al botón
 * de la pantalla, que solo manda con ella encendida): la web pide un pase para esta
 * salida y abre la pantalla nativa de la app (`<id>://ubicacion`), que pide el permiso y arranca un servicio que manda la
 * posición cada 20 segundos con la pantalla apagada, con su aviso fijo y un botón «Parar». Se para solo al acabar la
 * salida o con «Ya estoy en casa». En el navegador no sale nada; con una app más vieja, «Actualizar».
 */
export function MovilBloqueado({ slug, salidaId, alCambiar }: Props) {
  const [app, setApp] = useState<number | null>(null);
  const [activa, setActiva] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const mirar = useCallback(async () => {
    const si = await laAppComparte(salidaId).catch(() => null);
    if (si === null) return;
    setActiva(si);
    alCambiar(si);
  }, [salidaId, alCambiar]);

  useEffect(() => {
    const numero = numeroDeLaApp();
    setApp(numero);
    if (numero === null || numero < APK_CON_UBICACION) return;
    void mirar();
    // Al volver a la app (por ejemplo, después de «Parar» en el aviso del móvil), se mira otra vez.
    const alVolver = () => document.visibilityState === "visible" && void mirar();
    document.addEventListener("visibilitychange", alVolver);
    // Y cada medio minuto: si Android la ha cerrado o se ha quedado sin permiso, que no siga diciendo que va.
    const cada = setInterval(alVolver, 30_000);
    return () => {
      clearInterval(cada);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [mirar]);

  // Fuera de la app: en un Android, lo que se pierde y cómo instalarla; en el iPhone, lo que vale allí.
  if (app === null) return <SinLaApp para="ubicacion" slug={slug} />;

  if (app < APK_CON_UBICACION) {
    // La app de antes no sabe: se ofrece la nueva (la de 0.65.2 en adelante se actualiza sola desde dentro).
    return (
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>
          Con la app nueva puedes seguir compartiendo aunque bloquees el móvil.{" "}
          <a href={app > 0 ? enlaceALaApp("actualizar") : APK} className="inline-flex items-center gap-1 font-semibold text-primary underline">
            <Download className="size-4" aria-hidden="true" />
            Actualizar la app
          </a>
        </span>
      </p>
    );
  }

  async function empezar() {
    setOcupado(true);
    setAviso(null);
    const { pase, error } = await paseDeUbicacion(salidaId).catch(() => ({ pase: undefined, error: "Sin conexión. Prueba otra vez." }));
    setOcupado(false);
    if (!pase) return setAviso(error ?? "No se ha podido preparar. Prueba otra vez.");
    medir("ubicacion_movil_bloqueado");
    setActiva(true);
    alCambiar(true);
    window.location.href = enlaceALaApp("ubicacion", { pase });
  }

  async function parar() {
    setOcupado(true);
    setAviso(null);
    const { error } = await intentar(() => dejarDeCompartirUbicacion(salidaId));
    setOcupado(false);
    // Si no se ha podido, la app la sigue mandando: que no diga que ha parado.
    if (error) return setAviso("No se ha podido parar: tu ubicación se sigue compartiendo. Pulsa «Parar» en el aviso de la app o prueba otra vez.");
    setActiva(false);
    alCambiar(false);
  }

  return (
    <div className="flex flex-col gap-2">
      {activa ? (
        <>
          <p role="status" className="border-l-4 border-exito py-1.5 pl-3 text-sm text-exito">
            La app sigue mandando tu ubicación aunque bloquees el móvil o cambies de app. Verás su aviso arriba, con «Parar». Se para sola al acabar la salida o con «Ya estoy en casa».
          </p>
          <Button type="button" variant="outline" disabled={ocupado} onClick={() => void parar()}>
            <LocateOff />
            Dejar de compartir mi ubicación
          </Button>
        </>
      ) : (
        <>
          <Button type="button" size="lg" disabled={ocupado} onClick={() => void empezar()}>
            <LocateFixed />
            Compartir mi ubicación
          </Button>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Lock className="size-4 shrink-0" aria-hidden="true" />
            Se sigue mandando aunque bloquees el móvil.
          </p>
          <p className="text-sm text-muted-foreground">Solo la ven quienes van a esta salida y quien la organiza. Se borra al dejar de compartir y, como mucho, a las 6 horas.</p>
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
