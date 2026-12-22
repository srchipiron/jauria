"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";

// El email que se escribió en «Entrar» pasa a «¿Se te ha olvidado la contraseña?» para no tener que escribirlo otra
// vez (auditoría del 22/12/2026: quien entra una vez al mes falla la contraseña y luego tiene que repetir el email).
// Se guarda solo en esta pestaña del móvil (sessionStorage), nunca en la dirección: no queda en historiales ni registros.
const CLAVE = "jauria:email-para-recuperar";

/** El enlace de «Entrar»: antes de irse, se apunta el email escrito. */
export function EnlaceARecuperar({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <Link
      href="/recuperar"
      className={className}
      onClick={() => {
        const email = (document.getElementById("email") as HTMLInputElement | null)?.value.trim() ?? "";
        try {
          if (email) sessionStorage.setItem(CLAVE, email.slice(0, 160));
          else sessionStorage.removeItem(CLAVE);
        } catch {}
      }}
    >
      {children}
    </Link>
  );
}

/** El campo de «¿Se te ha olvidado la contraseña?»: sale ya con el email de «Entrar», si lo había. */
export function EmailParaRecuperar() {
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    try {
      const email = sessionStorage.getItem(CLAVE);
      if (email && campo.current && !campo.current.value) campo.current.value = email;
    } catch {}
  }, []);
  return <Input ref={campo} id="email" name="email" type="email" required autoComplete="email" inputMode="email" maxLength={160} />;
}
