"use client";

import { useEffect, useRef, useState } from "react";
import { Flame } from "lucide-react";

const RALENTI = 1100;
const CORTE = 12500;
const ROJA = 11000;
const MARCHAS = 6;
// Km/h por cada 1.000 rpm en cada marcha (una moto deportiva cualquiera).
const DESARROLLO = [0, 9.5, 13.5, 17, 20, 22.5, 24.5];

type Particula = { x: number; y: number; vx: number; vy: number; vida: number; color: string; tam: number };

/**
 * El juego de «En boxes» para hacer tiempo: mantén «Dale gas» y la moto sube de vueltas, mete marchas sola (con su
 * bajón de vueltas, como de verdad), y en la zona roja escupe chispas y llamas por el escape. La rueda del caballete se
 * puede girar con el dedo y sigue con su inercia. Guarda en el móvil tu velocidad máxima.
 */
export function BoxesInteractivo() {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const rueda = useRef<SVGGElement>(null);
  const aguja = useRef<SVGGElement>(null);
  const escena = useRef<HTMLDivElement>(null);
  const gas = useRef(false);
  const estado = useRef({ rpm: RALENTI, marcha: 1, angulo: 0, giro: 0, arrastre: null as null | { a: number; t: number }, particulas: [] as Particula[], cambio: 0 });
  const [marcha, setMarcha] = useState(1);
  const [kmh, setKmh] = useState(0);
  const [record, setRecord] = useState(0);
  const [enRoja, setEnRoja] = useState(false);

  useEffect(() => {
    try {
      setRecord(Number(localStorage.getItem("jauria-boxes-record") ?? "0"));
    } catch {
      // Sin almacenamiento: no se recuerda el récord.
    }
    const ctx = lienzo.current?.getContext("2d");
    const e = estado.current;
    let antes = performance.now();
    let id = 0;
    let ultimoAviso = 0;
    let mejor = 0;

    const paso = (ahora: number) => {
      const dt = Math.min(0.05, (ahora - antes) / 1000);
      antes = ahora;

      // El motor: con gas sube (más despacio en marchas largas); sin gas, baja al ralentí y la moto se para.
      if (gas.current) {
        e.rpm += (CORTE - e.rpm) * dt * (2.6 - e.marcha * 0.28);
        if (e.rpm > CORTE - 250 && e.marcha < MARCHAS && ahora - e.cambio > 350) {
          e.marcha += 1;
          e.cambio = ahora;
          e.rpm *= 0.68;
          navigator.vibrate?.(25);
        }
      } else {
        e.rpm += (RALENTI - e.rpm) * dt * 1.8;
        if (e.rpm < 3000 && e.marcha > 1 && ahora - e.cambio > 300) {
          e.marcha -= 1;
          e.cambio = ahora;
        }
      }
      const velocidad = gas.current || e.rpm > RALENTI + 400 ? Math.round((e.rpm / 1000) * DESARROLLO[e.marcha]!) : 0;
      const roja = e.rpm > ROJA;
      if (roja && ahora - ultimoAviso > 220) {
        ultimoAviso = ahora;
        navigator.vibrate?.(12);
      }

      // La rueda: gira con la moto y con lo que le dé el dedo, que se va frenando poco a poco.
      if (!e.arrastre) e.giro *= Math.pow(0.35, dt);
      e.angulo += (e.giro + velocidad * 9) * dt;
      rueda.current?.setAttribute("transform", `rotate(${(e.angulo % 360).toFixed(1)} 100 92)`);
      // La aguja del cuentavueltas: de -120º (0 rpm) a +120º (13.000).
      aguja.current?.setAttribute("transform", `rotate(${(-120 + (e.rpm / 13000) * 240).toFixed(1)} 100 100)`);

      // Chispas y llamas por el escape en la zona roja (o al dar gas fuerte), y chispas si se gira la rueda muy rápido.
      const c = lienzo.current;
      if (ctx && c) {
        const ancho = c.width;
        const alto = c.height;
        if (gas.current && (roja || Math.random() < 0.3)) {
          for (let i = 0; i < (roja ? 7 : 2); i++) {
            e.particulas.push({
              x: ancho * 0.08,
              y: alto * 0.72,
              vx: -(120 + Math.random() * 260),
              vy: -40 + Math.random() * 80,
              vida: 1,
              color: Math.random() < 0.5 ? "#ffb03c" : roja ? "#ff3c3c" : "#ffd23f",
              tam: 2 + Math.random() * (roja ? 6 : 3),
            });
          }
        }
        if (Math.abs(e.giro) > 500) {
          for (let i = 0; i < 3; i++) {
            const a = Math.random() * Math.PI * 2;
            e.particulas.push({ x: ancho / 2, y: alto * 0.42, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240 - 60, vida: 0.7, color: "#fff3c4", tam: 1.5 + Math.random() * 2 });
          }
        }
        ctx.clearRect(0, 0, ancho, alto);
        ctx.globalCompositeOperation = "lighter";
        e.particulas = e.particulas.filter((p) => {
          p.vida -= dt * 1.6;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 260 * dt;
          if (p.vida <= 0) return false;
          ctx.globalAlpha = p.vida;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.tam * p.vida, 0, Math.PI * 2);
          ctx.fill();
          return true;
        });
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
      }

      escena.current?.style.setProperty("--temblor", roja ? `${(Math.random() - 0.5) * 3}px` : "0px");
      setMarcha(e.marcha);
      setKmh(velocidad);
      setEnRoja(roja);
      if (velocidad > mejor) {
        mejor = velocidad;
        setRecord((r) => {
          if (velocidad <= r) return r;
          try {
            localStorage.setItem("jauria-boxes-record", String(velocidad));
          } catch {
            // Sin almacenamiento.
          }
          return velocidad;
        });
      }
      id = requestAnimationFrame(paso);
    };
    id = requestAnimationFrame(paso);

    const ajustar = () => {
      const c = lienzo.current;
      if (c) {
        c.width = c.clientWidth;
        c.height = c.clientHeight;
      }
    };
    ajustar();
    window.addEventListener("resize", ajustar);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("resize", ajustar);
    };
  }, []);

  // Girar la rueda con el dedo: el ángulo del dedo respecto al centro, y al soltar sigue con la velocidad que llevaba.
  const anguloDe = (ev: React.PointerEvent<SVGSVGElement>) => {
    const r = ev.currentTarget.getBoundingClientRect();
    return (Math.atan2(ev.clientY - (r.top + r.height * 0.46), ev.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
  };

  const soltarGas = () => (gas.current = false);

  return (
    <div ref={escena} className="relative flex w-full max-w-md flex-col items-center" style={{ transform: "translateX(var(--temblor, 0px))" }}>
      <canvas ref={lienzo} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 size-full" />

      <div className="relative size-60">
        <div className={`absolute inset-0 rounded-full blur-3xl transition-colors duration-300 ${enRoja ? "bg-red-500/40" : "bg-primary/20"}`} />
        <svg
          viewBox="0 0 200 200"
          className="relative size-full touch-none select-none"
          role="img"
          aria-label="Rueda en el caballete: gírala con el dedo"
          onPointerDown={(ev) => {
            ev.currentTarget.setPointerCapture(ev.pointerId);
            estado.current.arrastre = { a: anguloDe(ev), t: performance.now() };
            estado.current.giro = 0;
          }}
          onPointerMove={(ev) => {
            const e = estado.current;
            if (!e.arrastre) return;
            const a = anguloDe(ev);
            let d = a - e.arrastre.a;
            if (d > 180) d -= 360;
            if (d < -180) d += 360;
            const ahora = performance.now();
            e.angulo += d;
            e.giro = (d / Math.max(8, ahora - e.arrastre.t)) * 1000;
            e.arrastre = { a, t: ahora };
          }}
          onPointerUp={() => (estado.current.arrastre = null)}
          onPointerCancel={() => (estado.current.arrastre = null)}
        >
          <g ref={rueda}>
            <circle cx="100" cy="92" r="74" fill="#1a1613" stroke="#2a2421" strokeWidth="14" />
            <circle cx="100" cy="92" r="74" fill="none" stroke="var(--primary)" strokeWidth="3" strokeDasharray="10 14" />
            <circle cx="100" cy="92" r="52" fill="none" stroke="#3a322d" strokeWidth="3" />
            {Array.from({ length: 6 }, (_, i) => (
              <line key={i} x1="100" y1="92" x2={100 + 50 * Math.cos((i * Math.PI) / 3)} y2={92 + 50 * Math.sin((i * Math.PI) / 3)} stroke="#cdc6bf" strokeWidth="6" strokeLinecap="round" />
            ))}
            <circle cx="100" cy="92" r="14" fill="var(--primary)" />
            <circle cx="100" cy="92" r="5" fill="#0b0908" />
          </g>
          <path d="M62 190 L90 150 M138 190 L110 150 M50 190 H150" stroke="#cdc6bf" strokeWidth="6" strokeLinecap="round" fill="none" />
        </svg>
      </div>

      {/* Cuentavueltas, marcha y velocidad */}
      <div className="relative -mt-4 flex items-center gap-4">
        <svg viewBox="0 0 200 130" className="w-52" aria-hidden="true">
          <path d="M30 100 A70 70 0 1 1 170 100" fill="none" stroke="#2a2421" strokeWidth="14" strokeLinecap="round" />
          <path d="M150.6 47 A70 70 0 0 1 170 100" fill="none" stroke="#ef4444" strokeWidth="14" strokeLinecap="round" />
          {Array.from({ length: 14 }, (_, i) => {
            const a = ((-120 + (i / 13) * 240 - 90) * Math.PI) / 180;
            return <line key={i} x1={100 + Math.cos(a) * 56} y1={100 + Math.sin(a) * 56} x2={100 + Math.cos(a) * 62} y2={100 + Math.sin(a) * 62} stroke={i >= 11 ? "#ef4444" : "#cdc6bf"} strokeWidth="2.5" />;
          })}
          <g ref={aguja}>
            <line x1="100" y1="100" x2="100" y2="40" stroke="var(--primary)" strokeWidth="4" strokeLinecap="round" />
          </g>
          <circle cx="100" cy="100" r="8" fill="#cdc6bf" />
          <text x="100" y="126" textAnchor="middle" fontSize="11" fill="#a8a29e" fontWeight="700">
            ×1000 rpm
          </text>
        </svg>
        <div className="text-left" aria-live="off">
          <p className="text-sm font-bold tracking-widest text-muted-foreground uppercase">Marcha</p>
          <p className={`titular text-6xl leading-none ${enRoja ? "text-red-400" : "text-primary"}`}>{marcha}</p>
          <p className="mt-1 text-2xl font-black tabular-nums">
            {kmh} <span className="text-base text-muted-foreground">km/h</span>
          </p>
        </div>
      </div>

      <button
        type="button"
        onPointerDown={(ev) => {
          ev.currentTarget.setPointerCapture(ev.pointerId);
          gas.current = true;
        }}
        onPointerUp={soltarGas}
        onPointerCancel={soltarGas}
        onKeyDown={(ev) => {
          if (ev.key === " " || ev.key === "Enter") gas.current = true;
        }}
        onKeyUp={soltarGas}
        onContextMenu={(ev) => ev.preventDefault()}
        className={`mt-5 flex h-20 w-full touch-none items-center justify-center gap-3 rounded-3xl text-2xl font-black uppercase select-none transition-colors ${
          enRoja ? "bg-red-500 text-white shadow-[0_0_50px_-5px_#ef4444]" : "bg-primary text-primary-foreground shadow-[0_0_40px_-10px_var(--primary)]"
        }`}
      >
        <Flame className="size-8" />
        Dale gas
      </button>
      <p className="mt-2 text-muted-foreground">Mantén pulsado para acelerar. Gira la rueda con el dedo.</p>
      {record ? (
        <p className="mt-1 font-semibold">
          Tu punta: <span className="text-primary">{record} km/h</span>
        </p>
      ) : null}
    </div>
  );
}
