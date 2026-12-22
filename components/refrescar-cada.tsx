"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { refrescarConRed } from "@/lib/refrescar";

/** Vuelve a pedir los datos de la pantalla cada tanto, sin recargarla (para lo que cambia solo, como el grupo en ruta). */
export function RefrescarCada({ segundos }: { segundos: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => void refrescarConRed(router), segundos * 1000);
    return () => clearInterval(t);
  }, [router, segundos]);
  return null;
}
