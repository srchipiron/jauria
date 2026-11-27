"use client";

import { useEffect, useState } from "react";
import { Headphones } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { marcarBtTalk } from "@/lib/acciones-radio";
import { BTTALK_ABRIR_ANDROID, BTTALK_PLAY } from "@/lib/radio";

// Botón de la salida para la radio con BT Talk (Midland). En Android abre la app (o Google Play si no la tiene).
// En iPhone una web no puede abrir esa app de forma segura: se le dice que la abra él y en qué grupo entrar.
export function BotonBtTalk({ slug, grupo, nota, club, tengo }: { slug: string; grupo: string; nota: string | null; club: string; tengo: boolean }) {
  const [sistema, setSistema] = useState<"android" | "iphone" | "otro">("otro");
  useEffect(() => {
    const ua = navigator.userAgent;
    setSistema(/Android/i.test(ua) ? "android" : /iPhone|iPad|iPod/i.test(ua) ? "iphone" : "otro");
  }, []);

  return (
    <div className="mb-4 flex flex-col gap-2">
      {sistema === "android" ? (
        <a
          href={BTTALK_ABRIR_ANDROID}
          className="flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-exito px-4 text-lg font-black text-black hover:opacity-90"
        >
          <Headphones className="size-6 shrink-0" />
          Abrir BT Talk
        </a>
      ) : (
        <div className="flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-exito px-4 text-center text-lg font-black text-black">
          <Headphones className="size-6 shrink-0" />
          Abre BT Talk en tu móvil
        </div>
      )}
      <p className="rounded-xl border p-3">
        Grupo del {club} en BT Talk: <strong className="break-words">{grupo}</strong>
        {nota ? <span className="mt-1 block text-sm text-muted-foreground">{nota}</span> : null}
      </p>
      {tengo ? (
        <p className="text-sm font-semibold text-exito">
          ✓ Tienes BT Talk. Si todavía no te ha llegado el aviso para entrar en el grupo, díselo a quien lleva la radio.
        </p>
      ) : (
        <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 text-sm">
          <p className="mb-2">
            ¿Ya tienes BT Talk, registrada con el teléfono que tienes en Jauría? Márcalo para que quien lleva la radio te meta en el grupo.
          </p>
          <Formulario accion={marcarBtTalk.bind(null, slug)} boton="Ya tengo BT Talk" variante="outline" vaciar={false}>
            <input type="hidden" name="bttalk" value="si" />
          </Formulario>
        </div>
      )}
      <p className="text-sm text-muted-foreground">
        BT Talk sigue con el móvil bloqueado y suena por el intercomunicador del casco.{" "}
        {sistema === "iphone" ? (
          "¿No la tienes? Búscala en la App Store como «BT Talk» de Midland."
        ) : (
          <>
            ¿No la tienes?{" "}
            <a href={BTTALK_PLAY} target="_blank" rel="noreferrer" className="underline">
              Instálala desde Google Play
            </a>
            {sistema === "otro" ? " (en iPhone, búscala en la App Store como «BT Talk» de Midland)." : "."}
          </>
        )}
      </p>
    </div>
  );
}
