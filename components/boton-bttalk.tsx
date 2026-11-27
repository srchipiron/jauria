"use client";

import { useEffect, useState } from "react";
import { Headphones } from "lucide-react";
import { BTTALK_ABRIR_ANDROID, BTTALK_PLAY } from "@/lib/radio";

// Botón de la salida para la radio con BT Talk (Midland). En Android abre la app (o Google Play si no la tiene).
// En iPhone una web no puede abrir esa app de forma segura: se le dice que la abra él y en qué grupo entrar.
export function BotonBtTalk({ grupo, nota, club }: { grupo: string; nota: string | null; club: string }) {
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
