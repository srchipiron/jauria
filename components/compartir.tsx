"use client";

import { useEffect, useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";

/** El logo de Facebook, para que se reconozca de un vistazo. */
function LogoFacebook({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07Z" />
    </svg>
  );
}

function LogoWhatsApp({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35ZM12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.32l-.34-.2-3.57.94.95-3.48-.22-.36a9.43 9.43 0 1 1 8 4.42Zm8.02-17.45A11.32 11.32 0 0 0 12.05.72C5.8.72.72 5.8.72 12.05c0 2 .52 3.95 1.52 5.67L.62 23.6l6.03-1.58a11.3 11.3 0 0 0 5.4 1.37h.01c6.25 0 11.33-5.08 11.33-11.33 0-3.03-1.18-5.87-3.32-8.01Z" />
    </svg>
  );
}

function LogoTelegram({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M21.94 4.3 18.7 19.6c-.24 1.07-.88 1.34-1.78.83l-4.92-3.62-2.37 2.28c-.26.26-.48.48-.99.48l.35-5.02 9.13-8.25c.4-.35-.09-.55-.62-.2L6.21 13.21 1.35 11.69c-1.06-.33-1.08-1.06.22-1.57L20.6 2.78c.88-.33 1.65.2 1.34 1.52Z" />
    </svg>
  );
}

/**
 * Compartir un enlace donde está la gente: Facebook, WhatsApp, Telegram, copiarlo, o el menú de compartir del
 * propio móvil. El enlace lleva una vista previa con imagen (la pone cada página con su `opengraph-image`).
 */
export function Compartir({ url, texto, titulo = "Compártelo" }: { url: string; texto: string; titulo?: string }) {
  const [copiado, setCopiado] = useState(false);
  const [nativo, setNativo] = useState(false);
  useEffect(() => setNativo(typeof navigator !== "undefined" && "share" in navigator), []);

  // Tres botones en una fila: el logo encima y el nombre debajo, para que quepan en un móvil sin cortar.
  const boton = "flex h-16 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-sm font-bold text-white transition-transform active:scale-[0.98]";
  return (
    <section aria-label={titulo} className="flex flex-col gap-2">
      <p className="font-bold">{titulo}</p>
      <div className="flex gap-2">
        <a
          href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
          target="_blank"
          rel="noreferrer"
          className={`${boton} bg-[#1465d1]`}
        >
          <LogoFacebook className="size-6" />
          Facebook
        </a>
        <a href={`https://wa.me/?text=${encodeURIComponent(`${texto}\n${url}`)}`} target="_blank" rel="noreferrer" className={`${boton} bg-[#168043]`}>
          <LogoWhatsApp className="size-6" />
          WhatsApp
        </a>
        <a
          href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(texto)}`}
          target="_blank"
          rel="noreferrer"
          className={`${boton} bg-[#177aac]`}
        >
          <LogoTelegram className="size-6" />
          Telegram
        </a>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              setCopiado(true);
              setTimeout(() => setCopiado(false), 2500);
            } catch {
              // Sin permiso para el portapapeles: se enseña para copiarlo a mano.
              window.prompt("Copia el enlace:", url);
            }
          }}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-tono/15 bg-tono/[0.04] font-bold hover:bg-tono/10"
        >
          {copiado ? <Check className="size-5 text-exito" /> : <Link2 className="size-5" />}
          {copiado ? "¡Copiado!" : "Copiar enlace"}
        </button>
        {nativo ? (
          <button
            type="button"
            onClick={() => void navigator.share({ title: texto, url }).catch(() => {})}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-tono/15 bg-tono/[0.04] font-bold hover:bg-tono/10"
          >
            <Share2 className="size-5" />
            Más…
          </button>
        ) : null}
      </div>
    </section>
  );
}
