"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Campo, Input } from "@/components/ui/input";
import { trasElCodigo } from "@/lib/acciones";
import { crearClienteNavegador } from "@/lib/supabase/navegador";

type Fase = { tipo: "cargando" } | { tipo: "alta"; factorId: string; qr: string; secreto: string } | { tipo: "codigo"; factorId: string } | { tipo: "error"; mensaje: string };

/**
 * Segundo paso: un código de 6 cifras de una app del móvil (Google Authenticator, Microsoft Authenticator…). La primera
 * vez se da de alta escaneando un QR; después solo se escribe el código.
 * - `admin`: la administración, que lo tiene obligatorio (alta y código).
 * - `entrar`: quien lo activó en «Tu cuenta» y acaba de entrar con la contraseña (solo el código; luego, a `siguiente`).
 * - `activar`: activarlo desde «Tu cuenta» (solo el alta).
 */
export function VerificacionEnDosPasos({ para = "admin", siguiente = "", alActivar }: { para?: "admin" | "entrar" | "activar"; siguiente?: string; alActivar?: () => void }) {
  const supabase = useMemo(() => crearClienteNavegador(), []);
  const router = useRouter();
  const [fase, setFase] = useState<Fase>({ tipo: "cargando" });
  const [codigo, setCodigo] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vivo = true;
    void (async () => {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (!vivo) return;
      if (error) return setFase({ tipo: "error", mensaje: "No se ha podido preparar la verificación. Recarga la página." });
      const verificado = data.totp.find((f) => f.status === "verified");
      if (verificado && para !== "activar") return setFase({ tipo: "codigo", factorId: verificado.id });
      if (verificado) return alActivar?.();
      // Para entrar no se da de alta nada: si no hay código activado, a donde iba.
      if (para === "entrar") return void trasElCodigo(siguiente);
      // Altas a medias de otras veces: fuera, para empezar limpio.
      for (const f of data.all.filter((f) => f.status !== "verified")) await supabase.auth.mfa.unenroll({ factorId: f.id });
      const { data: alta, error: alDarDeAlta } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Jauría" });
      if (!vivo) return;
      if (alDarDeAlta || !alta) return setFase({ tipo: "error", mensaje: "No se ha podido preparar la verificación. Recarga la página." });
      setFase({ tipo: "alta", factorId: alta.id, qr: alta.totp.qr_code, secreto: alta.totp.secret });
    })();
    return () => {
      vivo = false;
    };
    // Solo al abrir la pantalla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase]);

  async function comprobar(evento: FormEvent) {
    evento.preventDefault();
    if (fase.tipo !== "alta" && fase.tipo !== "codigo") return;
    setEnviando(true);
    setAviso(null);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: fase.factorId, code: codigo.replace(/\s/g, "") });
    setEnviando(false);
    if (error) {
      setCodigo("");
      return setAviso("Ese código no vale. Mira el que sale ahora en la app (cambia cada 30 segundos) y vuelve a probar.");
    }
    if (para === "entrar") return void (await trasElCodigo(siguiente));
    if (para === "activar") alActivar?.();
    router.refresh();
  }

  return (
    <Card className="flex flex-col gap-4">
      {para !== "activar" ? (
        <p className="flex items-center gap-2 text-lg font-bold">
          <ShieldCheck className="size-6 text-primary" />
          Verificación en dos pasos
        </p>
      ) : null}

      {fase.tipo === "cargando" ? (
        <p className="flex items-center gap-2 text-muted-foreground">
          <LoaderCircle className="size-5 animate-spin" />
          Preparando…
        </p>
      ) : fase.tipo === "error" ? (
        <p role="alert" className="text-destructive">
          {fase.mensaje}
        </p>
      ) : (
        <>
          {fase.tipo === "alta" ? (
            <>
              <p className="text-muted-foreground">
                {para === "admin"
                  ? "La administración puede tocarlo todo, así que además de la contraseña pide un código del móvil. Se prepara una sola vez:"
                  : "Se prepara una sola vez:"}
              </p>
              <ol className="list-decimal space-y-1 pl-5 text-sm">
                <li>Instala en tu móvil una app de códigos: Google Authenticator o Microsoft Authenticator (gratis).</li>
                <li>En la app, añade una cuenta y escanea este código QR.</li>
                <li>Escribe abajo las 6 cifras que te salgan.</li>
              </ol>
              {/* El QR lo da Supabase Auth para esta cuenta: es una imagen, no se ejecuta nada. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={fase.qr} alt="Código QR para la app de códigos" className="mx-auto size-56 rounded-lg bg-white p-2" />
              <p className="text-sm text-muted-foreground">
                Si estás en el mismo móvil y no puedes escanear, añade la cuenta a mano con esta clave:{" "}
                <span data-testid="clave-dos-pasos" className="font-mono break-all text-foreground select-all">
                  {fase.secreto}
                </span>
              </p>
            </>
          ) : (
            <p className="text-muted-foreground">Abre tu app de códigos y escribe las 6 cifras de Jauría.</p>
          )}

          <form onSubmit={comprobar} className="flex flex-col gap-3">
            <Campo etiqueta="Código de 6 cifras" htmlFor="codigo-dos-pasos">
              <Input
                id="codigo-dos-pasos"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9 ]{6,7}"
                maxLength={7}
                required
                className="text-center font-mono text-2xl tracking-[0.4em]"
              />
            </Campo>
            {aviso ? (
              <p role="alert" className="border-l-4 border-destructive py-1.5 pl-3 text-sm text-destructive">
                {aviso}
              </p>
            ) : null}
            <Button type="submit" size="lg" disabled={enviando}>
              {enviando ? <LoaderCircle className="animate-spin" /> : null}
              {fase.tipo === "alta" ? (para === "activar" ? "Activar" : "Activar y entrar") : "Entrar"}
            </Button>
          </form>
        </>
      )}
    </Card>
  );
}
