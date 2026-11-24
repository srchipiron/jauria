"use client";

import { useEffect, useRef, useState } from "react";
import { CircleAlert, CircleCheck, RotateCw, Sparkles } from "lucide-react";
import { InsigniaRango } from "@/components/insignia-rango";
import type { Rango } from "@/lib/manada";

type Props = {
  club: { nombre: string; color: string; logo: string | null; esGrupo: boolean };
  persona: { nombre: string; mote: string | null; foto: string | null; fotoMoto: string | null; moto: string | null; rol: string };
  desde: string;
  alDia: boolean;
  qr: string;
  rango: Rango;
};

// Lámina holográfica: cabezas de lobo en mosaico, como el sello de un carné oficial. Va de máscara sobre el arcoíris.
const MOSAICO = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  // Lobos pequeños y separados, con puntos entre medias: se ven al pasar la luz, no tapan la foto.
  '<svg xmlns="http://www.w3.org/2000/svg" width="46" height="46" viewBox="0 0 46 46"><g fill="black" transform="translate(8 8) scale(0.55)"><path d="M10 6l5 11 3-3z"/><path d="M26 6l-5 11-3-3z"/><path d="M12 16l6-3 6 3-2 8-4 5-4-5z"/></g><circle cx="36" cy="34" r="1.2" fill="black"/></svg>',
)}")`;

/**
 * El carné del socio, como uno de verdad: al mover el móvil el brillo y el holograma cambian (en el ordenador, con el
 * ratón). Por delante, la cara, la moto, el club y el rango; por detrás, el QR para que lo comprueben. Se le da la
 * vuelta tocándolo.
 */
export function CarneHolografico({ club, persona, desde, alDia, qr, rango }: Props) {
  const tarjeta = useRef<HTMLDivElement>(null);
  const [vuelta, setVuelta] = useState(false);
  const [pidePermiso, setPidePermiso] = useState(false);
  const [conMovimiento, setConMovimiento] = useState(false);
  const [quieto, setQuieto] = useState(true);

  // Coloca el brillo según la inclinación (x, y de 0 a 1). Mientras nadie lo mueve, el brillo pasea solo (`carne-solo`).
  const mover = (x: number, y: number, deVerdad = true) => {
    const t = tarjeta.current;
    if (!t) return;
    if (deVerdad) setQuieto(false);
    t.style.setProperty("--x", `${(x * 100).toFixed(1)}%`);
    t.style.setProperty("--y", `${(y * 100).toFixed(1)}%`);
    t.style.setProperty("--rx", `${((0.5 - y) * 14).toFixed(2)}deg`);
    t.style.setProperty("--ry", `${((x - 0.5) * 18).toFixed(2)}deg`);
  };

  // Móvil en la mano, algo inclinado hacia ti: beta ~ 45º es el centro.
  const alInclinar = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    setConMovimiento(true);
    mover(Math.min(1, Math.max(0, (e.gamma + 30) / 60)), Math.min(1, Math.max(0, (e.beta - 15) / 60)));
  };

  useEffect(() => {
    const DOE = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
    if (DOE && typeof DOE.requestPermission === "function") setPidePermiso(true);
    else window.addEventListener("deviceorientation", alInclinar);
    mover(0.5, 0.35, false);
    return () => window.removeEventListener("deviceorientation", alInclinar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // En el iPhone el móvil pide permiso para usar la inclinación, y solo se puede pedir con un toque.
  async function activarMovimiento() {
    const DOE = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    try {
      if ((await DOE.requestPermission?.()) === "granted") window.addEventListener("deviceorientation", alInclinar);
    } finally {
      setPidePermiso(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        className="carne-escena w-full max-w-sm"
        onPointerMove={(e) => {
          if (conMovimiento || e.pointerType === "touch") return;
          const r = e.currentTarget.getBoundingClientRect();
          mover((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
        }}
        onPointerLeave={() => !conMovimiento && mover(0.5, 0.35, false)}
      >
        <div
          ref={tarjeta}
          role="button"
          tabIndex={0}
          aria-label={vuelta ? "Carné por detrás, con el QR. Toca para ver la cara" : "Carné por delante. Toca para ver el QR"}
          onClick={() => setVuelta((v) => !v)}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setVuelta((v) => !v)}
          className={`carne ${quieto ? "carne-solo" : ""} ${vuelta ? "carne-vuelta" : ""}`}
          style={{ "--club": club.color, "--rango": rango.color } as React.CSSProperties}
        >
          {/* ---------- Cara ---------- */}
          <div className="carne-cara">
            {persona.fotoMoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={persona.fotoMoto} alt="" className="absolute inset-0 size-full object-cover opacity-55" />
            ) : null}
            <div className="absolute inset-0 bg-[linear-gradient(160deg,color-mix(in_oklab,var(--club)_70%,#0b0908)_0%,#0b0908cc_55%,#0b0908f2_100%)]" />
            <div className="carne-holo" style={{ WebkitMaskImage: MOSAICO, maskImage: MOSAICO }} />
            <div className="carne-holo carne-holo-suave" />
            <div className="carne-brillo" />

            <div className="relative flex h-full flex-col p-5">
              <header className="flex items-center gap-3">
                {club.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={club.logo} alt="" className="size-12 rounded-xl border border-white/25 bg-black/30 object-contain p-0.5" />
                ) : null}
                <div className="min-w-0 flex-1">
                  <p className="text-[0.7rem] font-bold tracking-[0.25em] text-white/75 uppercase">{club.esGrupo ? "Miembro de" : "Carné de socio"}</p>
                  <p className="titular truncate text-xl text-white">{club.nombre}</p>
                </div>
                <InsigniaRango rango={rango} className="size-14 shrink-0" />
              </header>

              <div className="mt-auto flex items-end gap-4">
                {persona.foto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={persona.foto} alt="" className="size-32 shrink-0 rounded-2xl border-2 border-white/40 object-cover shadow-xl" />
                ) : (
                  <span className="flex size-32 shrink-0 items-center justify-center rounded-2xl border-2 border-white/40 bg-black/40 text-6xl font-black text-white">
                    {persona.nombre.charAt(0)}
                  </span>
                )}
                <div className="min-w-0 pb-1 text-white">
                  <p className="text-2xl leading-tight font-black">{persona.nombre}</p>
                  {persona.mote ? <p className="text-lg text-white/85">«{persona.mote}»</p> : null}
                  <p className="mt-1.5 inline-block rounded-full bg-white/20 px-3 py-0.5 text-sm font-bold backdrop-blur">{persona.rol}</p>
                </div>
              </div>

              <footer className="mt-4 flex items-center justify-between gap-3 border-t border-white/15 pt-3 text-white">
                <span className="min-w-0">
                  <span className="block text-[0.7rem] font-bold tracking-widest text-white/70 uppercase">Rango</span>
                  <span className="block truncate font-black" style={{ color: rango.color }}>
                    {rango.nombre}
                  </span>
                </span>
                {persona.moto ? (
                  <span className="min-w-0 text-right">
                    <span className="block text-[0.7rem] font-bold tracking-widest text-white/70 uppercase">Moto</span>
                    <span className="block truncate font-bold">{persona.moto}</span>
                  </span>
                ) : null}
              </footer>
            </div>
          </div>

          {/* ---------- Dorso ---------- */}
          <div className="carne-cara carne-dorso">
            <div className="absolute inset-0 bg-[linear-gradient(200deg,color-mix(in_oklab,var(--club)_55%,#0b0908)_0%,#0b0908_70%)]" />
            <div className="carne-holo carne-holo-suave" />
            <div className="relative flex h-full flex-col items-center justify-center gap-4 p-5 text-center text-white">
              <p className="titular text-lg">{club.nombre}</p>
              <div className="w-48 rounded-2xl bg-white p-3 shadow-2xl" role="img" aria-label="Código QR del carné" dangerouslySetInnerHTML={{ __html: qr }} />
              <p className={`flex items-center gap-2 rounded-xl px-3 py-1.5 font-bold ${alDia ? "bg-exito/25 text-exito" : "bg-destructive/25 text-destructive"}`}>
                {alDia ? <CircleCheck className="size-5" /> : <CircleAlert className="size-5" />}
                {alDia ? "Al día con el club" : "Tiene cuotas pendientes"}
              </p>
              <p className="text-white/85">
                {club.esGrupo ? "Miembro" : "Socio"} desde el <strong className="text-white">{desde}</strong>
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setVuelta((v) => !v)}
          className="flex h-12 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-5 font-bold hover:bg-white/10"
        >
          <RotateCw className="size-5" />
          {vuelta ? "Ver la cara" : "Ver el QR"}
        </button>
        {pidePermiso ? (
          <button type="button" onClick={() => void activarMovimiento()} className="flex h-12 items-center gap-2 rounded-xl bg-primary px-5 font-bold text-primary-foreground">
            <Sparkles className="size-5" />
            Activar el holograma
          </button>
        ) : null}
      </div>
    </div>
  );
}
