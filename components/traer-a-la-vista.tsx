"use client";

import { useEffect, useRef } from "react";

/** Lleva la vista a lo que lo contiene al aparecer: tras un formulario, la página siguiente llega desplazada hasta abajo. */
export function TraerALaVista() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => ref.current?.parentElement?.scrollIntoView({ block: "start" }), []);
  return <span ref={ref} hidden />;
}
