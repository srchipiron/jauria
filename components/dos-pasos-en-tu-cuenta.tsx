"use client";

import { useEffect, useMemo, useState } from "react";
import { LoaderCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { VerificacionEnDosPasos } from "@/components/verificacion-en-dos-pasos";
import { crearClienteNavegador } from "@/lib/supabase/navegador";

type Estado = "cargando" | "apagada" | "activando" | "activada" | "error";

/**
 * «Tu cuenta»: activar o quitar la verificación en dos pasos. Con ella, para entrar hace falta, además de la contraseña,
 * el código de una app del móvil; y si alguien se hace con la contraseña, no ve nada (la base de datos lo frena: JAU157).
 */
export function DosPasosEnTuCuenta({ recomendada, que }: { recomendada: boolean; que: "club" | "grupo" }) {
  const supabase = useMemo(() => crearClienteNavegador(), []);
  const [estado, setEstado] = useState<Estado>("cargando");
  const [factor, setFactor] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [quitando, setQuitando] = useState(false);

  useEffect(() => {
    let vivo = true;
    void supabase.auth.mfa.listFactors().then(({ data, error }) => {
      if (!vivo) return;
      if (error) return setEstado("error");
      const activo = data.totp.find((f) => f.status === "verified");
      setFactor(activo?.id ?? null);
      setEstado(activo ? "activada" : "apagada");
    });
    return () => {
      vivo = false;
    };
  }, [supabase]);

  async function quitar() {
    if (!factor || !window.confirm("¿Quitar la verificación en dos pasos? Desde ahora se entrará solo con la contraseña.")) return;
    setQuitando(true);
    setAviso(null);
    const { error } = await supabase.auth.mfa.unenroll({ factorId: factor });
    setQuitando(false);
    if (error) return setAviso("No se ha podido quitar. Sal, vuelve a entrar con el código y prueba otra vez.");
    setFactor(null);
    setEstado("apagada");
  }

  if (estado === "cargando") {
    return (
      <p className="flex items-center gap-2 text-muted-foreground">
        <LoaderCircle className="size-5 animate-spin" />
        Mirando…
      </p>
    );
  }
  if (estado === "error") return <p className="text-muted-foreground">Ahora no se puede mirar. Prueba en un rato.</p>;

  if (estado === "activada") {
    return (
      <Card className="flex flex-col gap-3">
        <p className="flex items-center gap-2 font-semibold">
          <ShieldCheck className="size-5 text-primary" />
          Activada
        </p>
        <p className="text-sm text-muted-foreground">Para entrar te pedimos la contraseña y el código de tu app del móvil.</p>
        {aviso ? (
          <p role="alert" className="text-sm text-destructive">
            {aviso}
          </p>
        ) : null}
        <Button type="button" variant="outline" onClick={quitar} disabled={quitando} className="self-start">
          {quitando ? <LoaderCircle className="animate-spin" /> : null}
          Quitarla
        </Button>
      </Card>
    );
  }

  if (estado === "activando") {
    return (
      <VerificacionEnDosPasos
        para="activar"
        alActivar={() => {
          setEstado("cargando");
          void supabase.auth.mfa.listFactors().then(({ data }) => {
            const activo = data?.totp.find((f) => f.status === "verified");
            setFactor(activo?.id ?? null);
            setEstado(activo ? "activada" : "apagada");
          });
        }}
      />
    );
  }

  return (
    <Card className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Además de la contraseña, al entrar te pediremos un código de 6 cifras de una app del móvil (Google Authenticator o Microsoft Authenticator, gratis). Si
        alguien se hace con tu contraseña, sin tu móvil no ve nada.
        {recomendada ? ` Te lo recomendamos: llevas el ${que} y ves datos de todos.` : ""}
      </p>
      <Button type="button" variant="outline" onClick={() => setEstado("activando")} className="self-start">
        <ShieldCheck />
        Activarla
      </Button>
    </Card>
  );
}
