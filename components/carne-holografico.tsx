"use client";

import { useEffect, useRef, useState } from "react";
import { CircleAlert, CircleCheck, Hand, RotateCw, Smartphone } from "lucide-react";
import { InsigniaRango } from "@/components/insignia-rango";
import type { Rango } from "@/lib/manada";
import { medir } from "@/lib/medir";
import { tinta } from "@/lib/utils";
import { inicial } from "@/lib/formato";

type Props = {
  club: { nombre: string; color: string; logo: string | null; esGrupo: boolean; /** Sin cuotas (un grupo, o un club que no las lleva): no se dice «al día». */ sinCuotas?: boolean };
  persona: { nombre: string; mote: string | null; foto: string | null; fotoMoto: string | null; moto: string | null; rol: string; genero?: "m" | "f" | null };
  desde: string;
  alDia: boolean;
  qr: string;
  rango: Rango;
};

// La cabeza de lobo de Jauría (en un cuadro de 36), la misma del escudo.
const LOBO = '<path d="M10 6l5 11 3-3z"/><path d="M26 6l-5 11-3-3z"/><path d="M12 16l6-3 6 3-2 8-4 5-4-5z"/>';
const svg = (contenido: string) => `url("data:image/svg+xml;utf8,${encodeURIComponent(contenido)}")`;

// Lámina holográfica: lobos pequeños en mosaico. Solo se ven donde cae la luz, como el sello de un carné oficial.
const MOSAICO = svg(
  `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 34 34"><g fill="black" transform="translate(5 5) scale(0.6)">${LOBO}</g><circle cx="28" cy="28" r="1.3" fill="black"/></svg>`,
);
// Sello redondo con el lobo, que cambia de color al inclinar (como el del DNI).
const SELLO = svg(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="none" stroke="black" stroke-width="3"/><circle cx="24" cy="24" r="17.5" fill="none" stroke="black" stroke-width="1.2" stroke-dasharray="2 2.2"/><g fill="black" transform="translate(6 7)">${LOBO}</g></svg>`,
);

const limitar = (n: number) => Math.min(1, Math.max(0, n));
const GRADOS = 180 / Math.PI;
/** Grados de inclinación que llevan la luz del centro al borde. Poco: con mover la muñeca basta. */
const RECORRIDO = 14;

/**
 * El carné del socio, como uno de verdad: al inclinar el móvil la luz cruza la tarjeta, la lámina de lobos se enciende
 * en arcoíris donde cae y el sello y el escudo cambian de color. También brilla pasando el dedo por encima (o el ratón)
 * y, si nadie lo toca, la luz pasea sola. Por detrás, el QR. Se le da la vuelta con un toque.
 *
 * Todo el movimiento va en un solo bucle de pantalla (`requestAnimationFrame`) que suaviza el gesto, así que se ve fluido
 * en cualquier móvil; React no se entera de cada movimiento.
 */
export function CarneHolografico({ club, persona, desde, alDia, qr, rango }: Props) {
  const tarjeta = useRef<HTMLDivElement>(null);
  const [vuelta, setVuelta] = useState(false);
  const [conSensor, setConSensor] = useState(false);
  const activar = useRef<() => void>(() => {});
  // Fuerza de los ojos del lobo según el rango: un brillo tenue en Cachorro y a tope en Leyenda.
  const fuerzaOjos = useRef(0.18 + (0.82 * (rango.nivel - 1)) / 6);
  fuerzaOjos.current = 0.18 + (0.82 * (rango.nivel - 1)) / 6;
  // `ultimo` empieza «hace mucho»: la luz pasea desde el primer momento, hasta que alguien mueva el móvil o la toque.
  const gesto = useRef({ objetivo: { x: 0.5, y: 0.4 }, ultimo: -1e9, arrastre: null as null | { x: number; y: number; movido: boolean } });

  useEffect(() => {
    const t = tarjeta.current;
    if (!t) return;
    const g = gesto.current;
    const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let base: { a: number; b: number } | null = null;
    let anterior = { a: 0, b: 0 };
    let ultimaOrientacion = 0;
    let avisado = false;

    // Inclinación del móvil (a: a los lados, b: hacia delante o atrás). Se mide respecto a cómo lo sostiene cada uno, y
    // esa postura de partida se ajusta despacio: da igual que lo tenga tumbado o de pie.
    const inclinar = (a: number, b: number) => {
      // Un dato raro del sensor (vacío o «no es un número») dejaría la luz congelada para siempre: se ignora.
      if (!Number.isFinite(a) || !Number.isFinite(b)) return;
      const giro = window.screen.orientation?.angle ?? 0;
      const [ga, gb] = giro === 90 ? [b, -a] : giro === 270 ? [-b, a] : giro === 180 ? [-a, -b] : [a, b];
      if (!base || Math.abs(ga - base.a) > 45 || Math.abs(gb - base.b) > 45) base = { a: ga, b: gb };
      base.a += (ga - base.a) * 0.004;
      base.b += (gb - base.b) * 0.004;
      if (Math.abs(ga - anterior.a) + Math.abs(gb - anterior.b) > 0.35) g.ultimo = performance.now();
      anterior = { a: ga, b: gb };
      g.objetivo = { x: limitar(0.5 + (ga - base.a) / (2 * RECORRIDO)), y: limitar(0.45 + (gb - base.b) / (2 * RECORRIDO)) };
      if (!avisado) {
        avisado = true;
        setConSensor(true);
        medir("carne_sensor", performance.now() - ultimaOrientacion < 50 ? "orientacion" : "aceleracion");
      }
    };
    const alOrientar = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      ultimaOrientacion = performance.now();
      inclinar(e.gamma, e.beta);
    };
    // De reserva, si el móvil no da la inclinación: el acelerómetro (la gravedad dice hacia dónde está inclinado).
    const alAcelerar = (e: DeviceMotionEvent) => {
      if (performance.now() - ultimaOrientacion < 800) return;
      const gr = e.accelerationIncludingGravity;
      if (gr?.x == null || gr?.y == null) return;
      const seno = (n: number) => Math.asin(Math.max(-1, Math.min(1, n / 9.81))) * GRADOS;
      inclinar(-seno(gr.x), seno(gr.y));
    };
    // Añadir el mismo oyente dos veces no lo duplica: se puede llamar otra vez tras el permiso del iPhone.
    activar.current = () => {
      window.addEventListener("deviceorientation", alOrientar);
      window.addEventListener("devicemotion", alAcelerar);
    };

    // Se escucha siempre desde el principio, sin botones: donde el móvil manda el movimiento sin más, brilla al moverlo
    // directamente. El iPhone solo da permiso desde un toque: se pide con el primer toque en cualquier sitio de la
    // pantalla (sale su aviso de «permitir»). Si no hay sensor o se niega, brilla con el dedo y con la luz que pasea sola.
    activar.current();
    const DOE = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
    const DME = window.DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
    const quitarPrimerToque = () => {
      document.removeEventListener("click", alPrimerToque, true);
      document.removeEventListener("touchend", alPrimerToque, true);
    };
    function alPrimerToque() {
      quitarPrimerToque();
      if (avisado || typeof DOE?.requestPermission !== "function") return;
      Promise.all([DOE.requestPermission(), DME?.requestPermission?.().catch(() => null)])
        .then(([orientacion]) => orientacion === "granted" && activar.current())
        .catch(() => undefined);
    }
    if (typeof DOE?.requestPermission === "function") {
      document.addEventListener("click", alPrimerToque, true);
      document.addEventListener("touchend", alPrimerToque, true);
    }

    // El bucle: lleva la luz hacia donde apunta el gesto con suavidad y, tras 3 s sin gesto, la deja pasear sola.
    const actual = { x: 0.5, y: 0.4 };
    let paseo = 0;
    let antes = performance.now();
    let pintado = "";
    let id = 0;
    const paso = (ahora: number) => {
      const dt = Math.min(0.05, (ahora - antes) / 1000);
      antes = ahora;
      let { x, y } = g.objetivo;
      if (!sinMovimiento) {
        const ocioso = ahora - g.ultimo > 3000;
        paseo += ((ocioso ? 1 : 0) - paseo) * (1 - Math.exp(-dt * (ocioso ? 0.8 : 10)));
        const s = ahora / 1000;
        x += (0.5 + 0.4 * Math.sin(s * 0.6) - x) * paseo;
        y += (0.45 + 0.32 * Math.sin(s * 0.9 + 1.3) - y) * paseo;
      }
      const k = 1 - Math.exp(-dt * 9);
      actual.x += (x - actual.x) * k;
      actual.y += (y - actual.y) * k;
      // Si algo se hubiera colado como «no es un número», se vuelve al centro en vez de quedarse quieto.
      if (!Number.isFinite(actual.x) || !Number.isFinite(actual.y)) {
        actual.x = 0.5;
        actual.y = 0.4;
        g.objetivo = { x: 0.5, y: 0.4 };
        base = null;
      }

      const clave = `${actual.x.toFixed(3)}${actual.y.toFixed(3)}`;
      if (clave !== pintado) {
        pintado = clave;
        const { x: px, y: py } = actual;
        const s = t.style;
        s.setProperty("--x", `${(px * 100).toFixed(2)}%`);
        s.setProperty("--y", `${(py * 100).toFixed(2)}%`);
        s.setProperty("--rx", `${((0.5 - py) * 20).toFixed(2)}deg`);
        s.setProperty("--ry", `${((px - 0.5) * 26).toFixed(2)}deg`);
        s.setProperty("--h", `${((px - py) * 220).toFixed(1)}deg`);
        s.setProperty("--hs", `${((px - 0.5) * 90).toFixed(1)}deg`);
        // Cuánto se ha inclinado (0 en el centro, 1 en el borde): el reflejo es más fuerte cuanto más se ladea.
        s.setProperty("--luz", Math.min(1, Math.hypot(px - 0.5, py - 0.45) * 2.4).toFixed(3));
        s.setProperty("--ang", `${(112 + (py - 0.45) * 40).toFixed(1)}deg`);
        // Los ojos del escudo (arriba a la derecha) solo se encienden cuando la luz pasa por encima.
        const cerca = Math.max(0, 1 - Math.hypot(px - 0.86, (py - 0.1) * 0.8) / 0.42);
        s.setProperty("--ojos", (fuerzaOjos.current * cerca * cerca * (3 - 2 * cerca)).toFixed(3));
        s.setProperty("--sx", `${((0.5 - px) * 36).toFixed(1)}px`);
        s.setProperty("--sy", `${(26 + (0.5 - py) * 24).toFixed(1)}px`);
      }
      id = requestAnimationFrame(paso);
    };
    id = requestAnimationFrame(paso);

    return () => {
      quitarPrimerToque();
      cancelAnimationFrame(id);
      window.removeEventListener("deviceorientation", alOrientar);
      window.removeEventListener("devicemotion", alAcelerar);
    };
  }, []);

  function darLaVuelta() {
    setVuelta((v) => !v);
    navigator.vibrate?.(12);
  }

  // Dónde está el dedo o el ratón sobre la tarjeta, de 0 a 1.
  function apuntar(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    gesto.current.objetivo = { x: limitar((e.clientX - r.left) / r.width), y: limitar((e.clientY - r.top) / r.height) };
    gesto.current.ultimo = performance.now();
  }

  const capas = (conLobos: boolean) => (
    <>
      <div className="carne-foco">
        <div className="carne-lamina" style={conLobos ? { WebkitMaskImage: MOSAICO, maskImage: MOSAICO } : { opacity: 0.45 }} />
        <div className="carne-lamina carne-lamina-suave" />
      </div>
      <div className="carne-grano" />
      <div className="carne-franja" />
      <div className="carne-brillo" />
      <div className="carne-canto" />
    </>
  );

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="siempre-oscuro carne-escena w-full max-w-[min(24rem,calc(66svh*54/86))]">
        <div
          ref={tarjeta}
          role="button"
          tabIndex={0}
          aria-label={vuelta ? "Carné por detrás, con el QR. Toca para ver la cara" : "Carné por delante. Toca para ver el QR"}
          // Tocar le da la vuelta (en el iPhone, el primer toque pide permiso para el movimiento); arrastrar el dedo
          // mueve la luz. Más de 8 píxeles es arrastrar, no tocar.
          onPointerDown={(e) => {
            gesto.current.arrastre = { x: e.clientX, y: e.clientY, movido: false };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const a = gesto.current.arrastre;
            if (a) {
              if (!a.movido && Math.hypot(e.clientX - a.x, e.clientY - a.y) > 8) a.movido = true;
              if (a.movido) apuntar(e);
            } else if (e.pointerType === "mouse") apuntar(e);
          }}
          onPointerUp={() => {
            const a = gesto.current.arrastre;
            gesto.current.arrastre = null;
            if (a && !a.movido) darLaVuelta();
          }}
          onPointerCancel={() => (gesto.current.arrastre = null)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              darLaVuelta();
            }
          }}
          className="carne"
          style={{ "--club": club.color, "--rango": rango.color } as React.CSSProperties}
        >
          <div className={`carne-giro ${vuelta ? "carne-vuelta" : ""}`}>
            {/* ---------- Cara ---------- */}
            <div className="carne-cara">
              {persona.fotoMoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={persona.fotoMoto} alt="" draggable={false} className="absolute inset-0 size-full object-cover opacity-60" />
              ) : null}
              <div className="absolute inset-0 bg-[linear-gradient(160deg,color-mix(in_oklab,var(--club)_70%,#0b0908)_0%,#0b0908bb_55%,#0b0908f2_100%)]" />
              {capas(true)}

              <div className="@container relative flex h-full flex-col p-5">
                <header className="flex items-center gap-3">
                  {club.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={club.logo} alt="" draggable={false} className="size-12 rounded-xl border border-white/25 bg-black/30 object-contain p-0.5" />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.7rem] font-bold tracking-[0.25em] text-white/75 uppercase">{club.esGrupo ? "Miembro de" : `Carné de ${/^(simpatizante|aspirante)$/i.test(persona.rol) ? persona.rol.toLowerCase() : persona.genero === "f" ? "socia" : "socio"}`}</p>
                    <p className="titular line-clamp-2 text-lg leading-tight text-white @[18rem]:text-xl">{club.nombre}</p>
                  </div>
                  <span className="carne-escudo shrink-0">
                    <InsigniaRango rango={rango} className="size-14" ojosVivos />
                  </span>
                </header>

                {/* En un móvil la tarjeta mide unos 275 px: la foto se encoge para que el nombre no se parta en cuatro líneas. */}
                <div className="mt-auto flex items-end gap-4">
                  <span className="relative shrink-0">
                    {persona.foto ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={persona.foto} alt="" draggable={false} className="size-24 rounded-2xl border-2 border-white/40 object-cover shadow-xl @[18rem]:size-32" />
                    ) : (
                      <span className="flex size-24 items-center justify-center rounded-2xl border-2 border-white/40 bg-black/40 text-5xl font-black text-white @[18rem]:size-32 @[18rem]:text-6xl">
                        {inicial(persona.nombre)}
                      </span>
                    )}
                    <span aria-hidden="true" className="carne-sello absolute -right-3 -bottom-3 size-11 @[18rem]:-right-4 @[18rem]:-bottom-4 @[18rem]:size-14" style={{ WebkitMaskImage: SELLO, maskImage: SELLO }} />
                  </span>
                  <div className="min-w-0 pb-1 text-white">
                    <p className="text-xl leading-tight font-black [overflow-wrap:anywhere] @[18rem]:text-2xl">{persona.nombre}</p>
                    {persona.mote ? <p className="text-lg text-white/85">«{persona.mote}»</p> : null}
                    <p className="mt-1.5 inline-block rounded-full bg-white/20 px-3 py-0.5 text-sm font-bold backdrop-blur">{persona.rol}</p>
                  </div>
                </div>

                <footer className="mt-5 flex items-center justify-between gap-3 border-t border-white/15 pt-3 text-white">
                  <span className="min-w-0">
                    <span className="block text-[0.7rem] font-bold tracking-widest text-white/70 uppercase">Rango</span>
                    <span className="block truncate font-black" style={tinta(rango.color)}>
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
              {capas(false)}
              <div className="relative flex h-full flex-col items-center justify-center gap-4 p-5 text-center text-white">
                <p className="titular text-lg">{club.nombre}</p>
                <div className="w-48 rounded-2xl bg-white p-3 shadow-2xl" role="img" aria-label="Código QR del carné" dangerouslySetInnerHTML={{ __html: qr }} />
                {/* En un grupo de amigos no hay cuotas: «al día» no viene a cuento. */}
                {club.esGrupo || club.sinCuotas ? null : (
                  <p className={`flex items-center gap-2 rounded-xl px-3 py-1.5 font-bold ${alDia ? "bg-exito/25 text-exito" : "bg-destructive/25 text-destructive"}`}>
                    {alDia ? <CircleCheck className="size-5" /> : <CircleAlert className="size-5" />}
                    {alDia ? "Al día con el club" : "Tiene cuotas pendientes"}
                  </p>
                )}
                <p className="text-white/85">
                  {club.esGrupo ? "Miembro" : /^(simpatizante|aspirante)$/i.test(persona.rol) ? persona.rol : persona.genero === "f" ? "Socia" : "Socio"} desde el <strong className="text-white">{desde}</strong>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <p className="flex items-center gap-2 text-center text-muted-foreground">
        {conSensor ? <Smartphone className="size-5 shrink-0" /> : <Hand className="size-5 shrink-0" />}
        {conSensor ? "Inclina el móvil y mira cómo brilla" : "Pasa el dedo por el carné y mira cómo brilla"}
      </p>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={darLaVuelta}
          className="flex h-12 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-5 font-bold hover:bg-white/10"
        >
          <RotateCw className="size-5" />
          {vuelta ? "Ver la cara" : "Ver el QR"}
        </button>
      </div>
    </div>
  );
}
