"use client";

import { useEffect } from "react";
import { marcarInvitacionAbierta } from "@/lib/acciones";

/**
 * Al abrir la invitación en el móvil, le dice a la junta que ya está «Abierta». Va aquí, en la pantalla, y no al pedir la
 * página, para que la vista previa que saca WhatsApp al mandar el enlace no cuente (no ejecuta nada de la pantalla).
 */
export function InvitacionAbierta({ token }: { token: string }) {
  useEffect(() => {
    void marcarInvitacionAbierta(token).catch(() => {});
  }, [token]);
  return null;
}
