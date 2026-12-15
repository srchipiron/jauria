"use client";

// «Continuar con Google» con el botón de la propia Google (Google Identity Services). Así la ventana de Google dice
// que vas a entrar en Jauría (pruebas.jauria.club) y no en la dirección rara de Supabase, que es lo que sale con el
// salto clásico. Google le da al navegador una prueba firmada de quién eres y `continuarConGoogle` abre la sesión (y,
// con una invitación o el enlace de un club, crea la cuenta si no la hay). Si el programa de Google no carga (sin red,
// un bloqueador…), sale lo que venga en `children` (en «Entrar», el botón de siempre, que va por Supabase).
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { continuarConGoogle, type DestinoGoogle } from "@/lib/acciones";

const PROGRAMA = "https://accounts.google.com/gsi/client?hl=es";

type GoogleId = {
  initialize: (opciones: Record<string, unknown>) => void;
  renderButton: (el: HTMLElement, opciones: Record<string, unknown>) => void;
};
declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleId } };
  }
}

function cargarPrograma(): Promise<void> {
  return new Promise((resolver, fallar) => {
    if (window.google?.accounts?.id) return resolver();
    let script = document.querySelector<HTMLScriptElement>(`script[src="${PROGRAMA}"]`);
    if (!script) {
      script = document.createElement("script");
      script.src = PROGRAMA;
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener("load", () => resolver());
    script.addEventListener("error", () => fallar(new Error("sin programa de Google")));
  });
}

/** Una palabra al azar (el «nonce»): Google la mete resumida en su prueba y Supabase comprueba que es la misma. */
async function nonceNuevo() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const nonce = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const resumen = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce));
  const resumido = Array.from(new Uint8Array(resumen), (b) => b.toString(16).padStart(2, "0")).join("");
  return { nonce, resumido };
}

type Props = {
  cliente: string;
  destino: DestinoGoogle;
  /** La línea de debajo del botón. */
  ayuda?: string;
  /** Lo que sale si el botón de Google no se puede enseñar. */
  children?: React.ReactNode;
};

export function BotonGoogle({ cliente, destino, ayuda, children }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [estado, setEstado] = useState<"cargando" | "listo" | "fallo">("cargando");
  const [error, setError] = useState<string | null>(null);
  const [entrando, empezar] = useTransition();
  const clave = JSON.stringify(destino);

  useEffect(() => {
    let vivo = true;
    // Si en 8 segundos no ha llegado, el de siempre.
    const espera = setTimeout(() => vivo && setEstado((e) => (e === "cargando" ? "fallo" : e)), 8000);
    (async () => {
      try {
        const [{ nonce, resumido }] = await Promise.all([nonceNuevo(), cargarPrograma()]);
        const id = window.google?.accounts?.id;
        if (!vivo || !caja.current || !id) throw new Error("sin Google");
        id.initialize({
          client_id: cliente,
          nonce: resumido,
          ux_mode: "popup",
          context: "signin",
          itp_support: true,
          use_fedcm_for_button: true,
          callback: ({ credential }: { credential?: string }) => {
            if (!credential) return;
            setError(null);
            empezar(async () => {
              // Si va bien, la acción lleva a donde toque; si no, se cuenta aquí y la pantalla se pone al día (puede
              // que ya haya entrado con su cuenta y ahora le toque otra cosa).
              const r = await continuarConGoogle(JSON.parse(clave) as DestinoGoogle, credential, nonce);
              if (r?.error) {
                setError(r.error);
                router.refresh();
              }
            });
          },
        });
        const claro = document.documentElement.hasAttribute("data-claro");
        id.renderButton(caja.current, {
          type: "standard",
          theme: claro ? "outline" : "filled_black",
          size: "large",
          text: "continue_with",
          shape: "rectangular",
          logo_alignment: "center",
          locale: "es",
          width: Math.min(400, Math.round(caja.current.getBoundingClientRect().width) || 320),
        });
        if (vivo) setEstado("listo");
      } catch {
        if (vivo) setEstado("fallo");
      }
    })();
    return () => {
      vivo = false;
      clearTimeout(espera);
    };
  }, [cliente, clave, router]);

  if (estado === "fallo") return <>{children ?? null}</>;
  return (
    <div className="flex flex-col gap-2">
      <div ref={caja} className="flex min-h-11 w-full justify-center" aria-busy={estado === "cargando" || entrando} />
      {error ? (
        <p role="alert" className="border-l-4 border-destructive py-1.5 pl-3 text-sm">
          {error}
        </p>
      ) : null}
      <p className="text-center text-sm text-muted-foreground" aria-live="polite">
        {entrando ? "Un momento…" : ayuda}
      </p>
    </div>
  );
}
