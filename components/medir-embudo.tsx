"use client";

import { useEffect } from "react";
import { anotar, vaciarCola } from "@/lib/medir";

/**
 * Hasta dónde se baja en la portada: la última parte que se ha llegado a ver (`portada_hasta`, con su nombre), una vez
 * por visita. En diciembre, de 250 visitas solo 45 abrieron «Crea tu club» y no se sabía si leían o se iban arriba.
 */
export function MedirPortada() {
  useEffect(() => {
    const partes = [...document.querySelectorAll<HTMLElement>("main [data-parte]")];
    let hasta = -1;
    let mandado = false;
    const observador = new IntersectionObserver((vistas) => {
      for (const v of vistas) if (v.isIntersecting) hasta = Math.max(hasta, partes.indexOf(v.target as HTMLElement));
    });
    partes.forEach((p) => observador.observe(p));
    const apuntar = () => {
      if (mandado || hasta < 0) return;
      mandado = true;
      anotar({ tipo: "accion", nombre: "portada_hasta", detalle: `${hasta + 1} de ${partes.length} · ${partes[hasta]!.dataset.parte}` });
    };
    const alEsconder = () => {
      if (document.visibilityState !== "hidden") return;
      apuntar();
      vaciarCola();
    };
    document.addEventListener("visibilitychange", alEsconder);
    return () => {
      document.removeEventListener("visibilitychange", alEsconder);
      observador.disconnect();
      // Se manda ya, con la página viva: lo que se deja para cuando se cierra, el navegador a veces lo tira.
      apuntar();
      vaciarCola();
    };
  }, []);
  return null;
}

/** Quien empieza a rellenar «Crea tu club o grupo» (`crear_empieza`), para saber si se va antes o a mitad. Nunca lo escrito. */
export function MedirQueEmpieza({ formulario }: { formulario: string }) {
  useEffect(() => {
    const caja = document.getElementById(formulario);
    const alEscribir = () => {
      anotar({ tipo: "accion", nombre: "crear_empieza" });
      vaciarCola();
    };
    caja?.addEventListener("input", alEscribir, { once: true });
    return () => caja?.removeEventListener("input", alEscribir);
  }, [formulario]);
  return null;
}
