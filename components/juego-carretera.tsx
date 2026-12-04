"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Volume2, VolumeX } from "lucide-react";
import { SonidoMoto } from "@/lib/juego-sonido";

/**
 * «La carretera»: el juego de «En boxes». Una carretera en falsa perspectiva (curvas, cuestas, tráfico y controles que
 * dan tiempo) por cuatro etapas de Almería, con una moto vista desde atrás. Todo se dibuja en un lienzo con figuras
 * sencillas, sin imágenes ni nada de fuera. La moto acelera sola; se tuerce con las flechas (o los botones de la
 * pantalla) y se frena con la flecha de abajo. El récord se guarda en el propio móvil.
 */

// ---------------------------------------------------------------- Medidas de la carretera
const SEG = 200; // largo de cada tramo
const BANDA = 3; // tramos por cada franja del bordillo
const ANCHO = 2000; // media anchura de la carretera
const CARRILES = 3;
const ALTURA_CAMARA = 1000;
const PROFUNDIDAD = 1 / Math.tan(((100 / 2) * Math.PI) / 180); // campo de visión de 100º
const VISTA = 240; // tramos que se dibujan hacia delante
const JUGADOR_Z = ALTURA_CAMARA * PROFUNDIDAD;
const MAXIMA = SEG * 60; // velocidad punta: un tramo por fotograma a 60 fps
const ACELERA = MAXIMA / 5.5;
const FRENA = -MAXIMA * 0.9;
const SUELTA = -MAXIMA / 4;
const FUERA_FRENA = -MAXIMA / 1.8;
const FUERA_LIMITE = MAXIMA / 4;
const CENTRIFUGA = 0.32;
const KMH_PUNTA = 262;
const TIEMPO_INICIAL = 55;
const TIEMPO_CONTROL = 35;
const CUENTA_ATRAS = 3;
const KM_POR_UNIDAD = 1 / (SEG * 100); // cada tramo son 10 m
const CAMBIOS = [0, 0.16, 0.31, 0.47, 0.63, 0.81, 1.001]; // dónde empieza cada marcha (fracción de la punta)
const CLAVE_RECORD = "jauria:carretera:mejor";

type Punto = { x: number; y: number; z: number; sx: number; sy: number; sw: number; escala: number };
type TipoAdorno = "palmera" | "chumbera" | "pita" | "casa" | "casas" | "roca" | "cartel" | "indalo" | "faro" | "molino" | "pino" | "oeste" | "cupula" | "flecha";
type Adorno = { tipo: TipoAdorno; lado: number; giro?: number };
type Coche = { lado: number; z: number; v: number; tipo: "coche" | "furgo" | "moto" | "caravana"; color: string; tramo: number };
type Tramo = { i: number; p1: Punto; p2: Punto; curva: number; adornos: Adorno[]; coches: Coche[]; claro: boolean; tope: number; control?: string };
type Polvo = { x: number; y: number; vx: number; vy: number; vida: number; tam: number; color: string };

// ---------------------------------------------------------------- Etapas
type Etapa = {
  nombre: string;
  cielo: [string, string, string];
  sol: string;
  arena: [string, string];
  sierraLejos: string;
  sierraCerca: string;
  mar: number; // 0 sin mar, 1 con mar
  pitacos: number; // cuántos pitacos se recortan en el horizonte (0 a 1)
  asfalto: [string, string];
  adornos: [TipoAdorno, number][]; // tipo y peso
  especial?: TipoAdorno; // uno o dos por etapa, lejos
};
const ETAPAS: Etapa[] = [
  {
    nombre: "Cabo de Gata",
    cielo: ["#1d2b53", "#e0684b", "#ffc078"],
    sol: "#fff1c9",
    arena: ["#d8b17a", "#cfa76f"],
    sierraLejos: "#7a4a5e",
    sierraCerca: "#4e3346",
    mar: 1,
    pitacos: 1,
    asfalto: ["#55514d", "#4d4945"],
    adornos: [["pita", 7], ["palmera", 2], ["roca", 3], ["casa", 2], ["cartel", 1]],
    especial: "faro",
  },
  {
    nombre: "Desierto de Tabernas",
    cielo: ["#3b1d2a", "#cf5a1e", "#ffcf5c"],
    sol: "#fff5d6",
    arena: ["#cf9157", "#c4864d"],
    sierraLejos: "#a05a3c",
    sierraCerca: "#6e3a2a",
    mar: 0,
    pitacos: 0.7,
    asfalto: ["#5a524b", "#524a43"],
    adornos: [["chumbera", 4], ["roca", 4], ["pita", 4], ["cartel", 1]],
    especial: "oeste",
  },
  {
    nombre: "Mojácar",
    cielo: ["#24204f", "#b8487a", "#ffb385"],
    sol: "#fff0f0",
    arena: ["#d4b484", "#c9a979"],
    sierraLejos: "#6f4f7d",
    sierraCerca: "#45375a",
    mar: 1,
    pitacos: 0.45,
    asfalto: ["#55514d", "#4d4945"],
    adornos: [["casas", 3], ["casa", 3], ["palmera", 3], ["pita", 2], ["indalo", 1]],
  },
  {
    nombre: "Sierra de los Filabres",
    cielo: ["#0d1530", "#3b3f6b", "#f2a65a"],
    sol: "#ffe3b0",
    arena: ["#93845a", "#887a51"],
    sierraLejos: "#4b4a6a",
    sierraCerca: "#2f2f45",
    mar: 0,
    pitacos: 0,
    asfalto: ["#4f4c4a", "#484543"],
    adornos: [["pino", 6], ["roca", 3], ["pita", 1], ["molino", 2]],
    especial: "cupula",
  },
];

// ---------------------------------------------------------------- Ayudas
const nuevoPunto = (z: number, y = 0): Punto => ({ x: 0, y, z, sx: 0, sy: 0, sw: 0, escala: 0 });
const suave = (a: number, b: number, p: number) => a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5);
const entre = (a: number, b: number, p: number) => a + (b - a) * p;
function hex(c: string) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
}
function mezcla(a: string, b: string, t: number) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const x = hex(a);
  const y = hex(b);
  return `rgb(${Math.round(entre(x[0], y[0], t))},${Math.round(entre(x[1], y[1], t))},${Math.round(entre(x[2], y[2], t))})`;
}
function poligono(ctx: CanvasRenderingContext2D, color: string, ...p: number[]) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(p[0]!, p[1]!);
  for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i]!, p[i + 1]!);
  ctx.closePath();
  ctx.fill();
}
const fmtKm = (km: number) => km.toFixed(1).replace(".", ",");

// ---------------------------------------------------------------- La carretera
function construirCarretera() {
  const tramos: Tramo[] = [];
  const ultimaY = () => (tramos.length ? tramos[tramos.length - 1]!.p2.y : 0);
  const pon = (curva: number, y: number) => {
    const i = tramos.length;
    tramos.push({ i, p1: nuevoPunto(i * SEG, ultimaY()), p2: nuevoPunto((i + 1) * SEG, y), curva, adornos: [], coches: [], claro: Math.floor(i / BANDA) % 2 === 0, tope: 0 });
  };
  const trozo = (entra: number, dura: number, sale: number, curva: number, alto: number) => {
    const y0 = ultimaY();
    const y1 = y0 + alto * SEG;
    const total = entra + dura + sale;
    for (let n = 0; n < entra; n++) pon(suave(0, curva, n / entra), suave(y0, y1, n / total));
    for (let n = 0; n < dura; n++) pon(curva, suave(y0, y1, (entra + n) / total));
    for (let n = 0; n < sale; n++) pon(suave(curva, 0, n / sale), suave(y0, y1, (entra + dura + n) / total));
  };
  const curvas = (n: number, curva: number) => {
    for (let k = 0; k < n; k++) trozo(20, 25, 20, k % 2 ? -curva : curva, k % 2 ? 6 : -6);
  };

  // Cada etapa con su carácter: la costa de curvas suaves, el desierto con rectas y lomas, Mojácar de curvas
  // enlazadas y la sierra con subidas y horquillas.
  const inicioEtapa: number[] = [];
  inicioEtapa.push(tramos.length);
  trozo(30, 60, 30, 0, 0);
  trozo(40, 60, 40, 3, 10);
  trozo(30, 30, 30, -2, -10);
  trozo(40, 50, 40, -4, 0);
  trozo(30, 80, 30, 0, 15);
  trozo(30, 40, 30, 3, -15);
  trozo(30, 50, 30, 0, 0);

  inicioEtapa.push(tramos.length);
  trozo(50, 120, 50, 0, 25);
  trozo(25, 25, 25, 0, -25);
  trozo(40, 40, 40, 2, 20);
  trozo(25, 25, 25, 0, -20);
  trozo(40, 60, 40, -5, 0);
  trozo(50, 100, 50, 0, 30);
  trozo(40, 40, 40, 0, -30);

  inicioEtapa.push(tramos.length);
  trozo(30, 30, 30, 0, 0);
  curvas(6, 4);
  trozo(30, 40, 30, 0, 10);
  curvas(4, 5);
  trozo(30, 60, 30, 0, -10);

  inicioEtapa.push(tramos.length);
  trozo(40, 40, 40, 0, 40);
  trozo(20, 30, 20, 6, 20);
  trozo(20, 30, 20, -6, 20);
  trozo(30, 30, 30, 0, -20);
  trozo(20, 40, 20, 5, 30);
  trozo(20, 40, 20, -5, -30);
  trozo(30, 30, 30, 3, -40);
  trozo(40, 60, 40, 0, -20);
  trozo(30, 40, 30, 0, 0);

  const largo = tramos.length * SEG;

  // Semilla fija: la carretera es siempre la misma.
  let semilla = 11;
  const azar = () => ((semilla = (semilla * 16807) % 2147483647) - 1) / 2147483646;
  const elegir = (lista: [TipoAdorno, number][]) => {
    const total = lista.reduce((s, [, p]) => s + p, 0);
    let r = azar() * total;
    for (const [t, p] of lista) if ((r -= p) <= 0) return t;
    return lista[0]![0];
  };

  for (let e = 0; e < ETAPAS.length; e++) {
    const desde = inicioEtapa[e]!;
    const hasta = e + 1 < ETAPAS.length ? inicioEtapa[e + 1]! : tramos.length;
    const etapa = ETAPAS[e]!;
    for (let i = desde + 8; i < hasta - 12; i += 5 + Math.floor(azar() * 9)) {
      const t = elegir(etapa.adornos);
      const lado = (azar() < 0.5 ? -1 : 1) * (1.35 + azar() * (t === "casas" || t === "molino" ? 3 : 1.8));
      tramos[i]!.adornos.push({ tipo: t, lado, giro: azar() });
      // Las pitas van en hilera, como las lindes de los cortijos y las plantaciones viejas de Níjar.
      if (t === "pita" && azar() < 0.55) {
        const cuantas = 2 + Math.floor(azar() * 4);
        for (let n = 1; n <= cuantas && i + n * 2 < hasta - 12; n++)
          tramos[i + n * 2]!.adornos.push({ tipo: "pita", lado: lado + Math.sign(lado) * (azar() - 0.5) * 0.25, giro: azar() });
      }
      if (azar() < 0.3) tramos[i]!.adornos.push({ tipo: elegir(etapa.adornos), lado: -Math.sign(lado) * (1.4 + azar() * 1.6), giro: azar() });
    }
    if (etapa.especial) {
      const medio = desde + Math.floor((hasta - desde) * 0.45);
      tramos[medio]!.adornos.push({ tipo: etapa.especial, lado: azar() < 0.5 ? -2.4 : 2.4 });
    }
    // Flechas de curva por fuera de las curvas cerradas.
    for (let i = desde; i < hasta; i++) {
      const c = tramos[i]!.curva;
      if (Math.abs(c) >= 3.5 && i % 7 === 0) tramos[i]!.adornos.push({ tipo: "flecha", lado: c > 0 ? -1.2 : 1.2, giro: Math.sign(c) });
    }
    // El control, al final de la etapa (el de la última abre la siguiente vuelta).
    tramos[hasta - 8]!.control = ETAPAS[(e + 1) % ETAPAS.length]!.nombre;
  }

  // Tráfico: coches, furgonetas, autocaravanas y alguna moto, más despacio que la punta.
  const coches: Coche[] = [];
  const colores = ["#e11d48", "#2563eb", "#f5f5f4", "#16a34a", "#facc15", "#1f2937", "#a855f7", "#0ea5e9"];
  for (let n = 0; n < 70; n++) {
    const z = Math.floor(azar() * tramos.length) * SEG;
    if (z < 60 * SEG) continue;
    const r = azar();
    const tipo = r < 0.14 ? "furgo" : r < 0.24 ? "caravana" : r < 0.36 ? "moto" : "coche";
    const lenta = tipo === "caravana" || tipo === "furgo";
    const coche: Coche = { lado: (Math.floor(azar() * CARRILES) - 1) * 0.66, z, v: MAXIMA * (lenta ? 0.22 + azar() * 0.12 : 0.3 + azar() * 0.3), tipo, color: colores[Math.floor(azar() * colores.length)]!, tramo: 0 };
    coche.tramo = Math.floor(z / SEG) % tramos.length;
    tramos[coche.tramo]!.coches.push(coche);
    coches.push(coche);
  }
  return { tramos, largo, coches, inicioEtapa };
}

function proyectar(p: Punto, camX: number, camY: number, camZ: number, ancho: number, alto: number) {
  const cz = p.z - camZ;
  p.escala = PROFUNDIDAD / cz;
  p.sx = Math.round(ancho / 2 + p.escala * (p.x - camX) * (ancho / 2));
  p.sy = Math.round(alto / 2 - p.escala * (p.y - camY) * (alto / 2));
  p.sw = Math.round(p.escala * ANCHO * (ancho / 2));
  return cz;
}

// ---------------------------------------------------------------- Dibujos del paisaje
/** Medio ancho (en unidades del mundo) de cada adorno, para los choques. */
const ANCHO_ADORNO: Partial<Record<TipoAdorno, number>> = { casa: 0.5, casas: 0.9, roca: 0.35, oeste: 0.9, cupula: 0.6, faro: 0.15, molino: 0.1, palmera: 0.12, pino: 0.2, chumbera: 0.2, pita: 0.15, cartel: 0.3, indalo: 0.3, flecha: 0.12 };

function dibujarAdorno(ctx: CanvasRenderingContext2D, a: Adorno, x: number, y: number, u: number, ahora: number, fuente: string) {
  const k = u * 160; // 1 = 160 unidades del mundo
  if (k < 0.08) return;
  ctx.save();
  ctx.translate(x, y);
  switch (a.tipo) {
    case "palmera": {
      const inclina = ((a.giro ?? 0.5) - 0.5) * 3;
      ctx.strokeStyle = "#7a5a33";
      ctx.lineWidth = Math.max(1, 0.8 * k);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(inclina * k, -8 * k, inclina * 1.6 * k, -16 * k);
      ctx.stroke();
      const cx = inclina * 1.6 * k;
      const cy = -16 * k;
      for (let h = 0; h < 8; h++) {
        const ang = (h / 8) * Math.PI * 2 + 0.2;
        ctx.strokeStyle = h % 2 ? "#2f7a46" : "#1f5c36";
        ctx.lineWidth = Math.max(1, 1.1 * k);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.quadraticCurveTo(cx + Math.cos(ang) * 3 * k, cy + Math.sin(ang) * 1.2 * k - 1.5 * k, cx + Math.cos(ang) * 5.5 * k, cy + Math.abs(Math.sin(ang)) * 2 * k + 1.5 * k);
        ctx.stroke();
      }
      ctx.fillStyle = "#5c4426";
      ctx.beginPath();
      ctx.arc(cx, cy + 0.6 * k, 0.9 * k, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "pino": {
      ctx.fillStyle = "#5a4127";
      ctx.fillRect(-0.4 * k, -4 * k, 0.8 * k, 4 * k);
      poligono(ctx, "#2d4d33", -4 * k, -3.5 * k, 4 * k, -3.5 * k, 0, -10 * k);
      poligono(ctx, "#355b3c", -3.2 * k, -7 * k, 3.2 * k, -7 * k, 0, -13 * k);
      poligono(ctx, "#3d6a45", -2.2 * k, -10.5 * k, 2.2 * k, -10.5 * k, 0, -15.5 * k);
      break;
    }
    case "chumbera": {
      const pala = (cx: number, cy: number, rx: number, ry: number, r = 0, c = "#4f7d3a") => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.ellipse(cx * k, cy * k, rx * k, ry * k, r, 0, Math.PI * 2);
        ctx.fill();
      };
      pala(0, -2.6, 1.9, 2.6);
      pala(-2.1, -6, 1.6, 2.2, -0.5, "#5a8a42");
      pala(2, -6.4, 1.6, 2.3, 0.5, "#46733a");
      pala(0.2, -8.8, 1.3, 1.9, 0, "#5a8a42");
      for (const [px, py] of [[-2.9, -7.9], [2.7, -8.5], [0.6, -10.6], [-0.9, -10.3]]) pala(px!, py!, 0.4, 0.45, 0, "#d9365b");
      break;
    }
    case "pita": {
      // La pita de Almería (Agave americana): hojas gruesas azuladas con la púa negra en la punta, y muchas con su pitaco,
      // el tallo de flores de seis u ocho metros que sale una vez en la vida: verde y tierno, en flor (candelabro de
      // ramilletes amarillos) o seco y gris, que es como se ve casi siempre en el Cabo de Gata.
      const g = a.giro ?? 0.5;
      const s = 0.8 + ((g * 7.3) % 1) * 0.5; // tamaño
      const seca = g > 0.82;
      const hojas = seca ? ["#8d8a6c", "#a19d7d", "#b5ad89"] : g > 0.4 && g < 0.47 ? ["#5f8a63", "#7aa477", "#93b88a"] : ["#56807f", "#7aa3a0", "#9cc0b8"];
      const borde = !seca && g > 0.3 && g < 0.4; // la de borde amarillo de los cortijos
      const hoja = (ang: number, largo: number, gordo: number, color: string, cae: number) => {
        const L = largo * s * k;
        const w = gordo * s * k;
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        const px = -dy * w;
        const py = dx * w;
        const tx = dx * L;
        const ty = dy * L + cae * L; // las grandes se doblan hacia abajo por la punta
        const cx = dx * L * 0.55;
        const cy = dy * L * 0.55;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(cx + px * 0.9, cy + py * 0.9, tx, ty);
        ctx.quadraticCurveTo(cx - px * 0.9, cy - py * 0.9, -px, -py);
        ctx.closePath();
        ctx.fill();
        if (borde && k > 0.35) {
          ctx.strokeStyle = "#d8c35a";
          ctx.lineWidth = Math.max(0.6, w * 0.18);
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.quadraticCurveTo(cx + px * 0.9, cy + py * 0.9, tx, ty);
          ctx.stroke();
        }
        if (k > 0.25) {
          ctx.strokeStyle = "#1c1a16";
          ctx.lineWidth = Math.max(0.6, 0.12 * k);
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx + dx * 0.5 * s * k, ty + (dy + cae) * 0.5 * s * k);
          ctx.stroke();
        }
      };
      ctx.fillStyle = "rgba(0,0,0,.18)";
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.2 * s * k, 0.7 * s * k, 0, 0, Math.PI * 2);
      ctx.fill();
      // Detrás, las hojas tiesas y oscuras; delante, las grandes y abiertas.
      for (const [ang, largo] of [[-1.25, 4.6], [-1.9, 4.4], [-1.57, 5.2]] as const) hoja(ang, largo, 0.5, hojas[0]!, 0.05);
      for (const [ang, largo, c, cae] of [
        [-0.45, 5.0, 1, 0.35],
        [-2.69, 5.0, 1, 0.35],
        [-0.85, 5.4, 1, 0.12],
        [-2.29, 5.4, 1, 0.12],
        [-0.1, 4.2, 2, 0.5],
        [-3.04, 4.2, 2, 0.5],
      ] as const)
        hoja(ang, largo, 0.62, hojas[c]!, cae);
      hoja(-1.42, 3.4, 0.55, hojas[2]!, 0);
      hoja(-1.72, 3.2, 0.55, hojas[1]!, 0);
      if (g > 0.47) {
        // El pitaco, que se mece un poco con el levante.
        const viento = Math.sin(ahora / 1100 + g * 40) * 0.35 * k;
        const H = (17 + ((g * 13.7) % 1) * 9) * s * k;
        const tierno = g < 0.6;
        const colorTallo = seca ? "#6e6656" : tierno ? "#6d8f47" : "#7c7a3e";
        const arriba = tierno ? H * 0.55 : H;
        const x = (f: number) => viento * f * f;
        ctx.fillStyle = colorTallo;
        ctx.beginPath();
        ctx.moveTo(-0.45 * s * k, -1.5 * s * k);
        ctx.quadraticCurveTo(x(0.5) - 0.3 * s * k, -arriba * 0.5, x(1) - 0.08 * s * k, -arriba);
        ctx.lineTo(x(1) + 0.08 * s * k, -arriba);
        ctx.quadraticCurveTo(x(0.5) + 0.3 * s * k, -arriba * 0.5, 0.45 * s * k, -1.5 * s * k);
        ctx.closePath();
        ctx.fill();
        if (tierno) {
          // Como un espárrago gigante
          ctx.fillStyle = "#86a85a";
          ctx.beginPath();
          ctx.ellipse(x(1), -arriba, 0.35 * s * k, 0.9 * s * k, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // El candelabro: ramas cada vez más cortas hacia arriba, con su ramillete en la punta.
          for (let r = 0; r < 9; r++) {
            const f = 0.5 + (r / 9) * 0.48;
            const y0 = -H * f;
            const x0 = x(f);
            const lado = r % 2 ? 1 : -1;
            const largo = (3.2 - r * 0.27) * s * k;
            const x1 = x0 + lado * largo;
            const y1 = y0 - largo * 0.45;
            ctx.strokeStyle = colorTallo;
            ctx.lineWidth = Math.max(0.6, 0.18 * s * k);
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.quadraticCurveTo(x0 + lado * largo * 0.6, y0, x1, y1);
            ctx.stroke();
            if (seca) {
              ctx.fillStyle = "#3f3528";
              for (let b = 0; b < 3; b++) {
                ctx.beginPath();
                ctx.ellipse(x1 + (b - 1) * 0.35 * s * k, y1 + (b === 1 ? -0.2 : 0.1) * s * k, 0.25 * s * k, 0.4 * s * k, 0, 0, Math.PI * 2);
                ctx.fill();
              }
            } else {
              ctx.fillStyle = "#c9a53a";
              ctx.beginPath();
              ctx.ellipse(x1, y1 - 0.15 * s * k, 0.95 * s * k, 0.6 * s * k, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#f2d35a";
              ctx.beginPath();
              ctx.ellipse(x1 - 0.15 * s * k, y1 - 0.35 * s * k, 0.6 * s * k, 0.4 * s * k, 0, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.fillStyle = seca ? "#3f3528" : "#f2d35a";
          ctx.beginPath();
          ctx.ellipse(x(1), -H - 0.3 * s * k, 0.45 * s * k, 0.7 * s * k, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case "casa":
    case "casas": {
      const casa = (dx: number, w: number, h: number, puerta: string) => {
        poligono(ctx, "#f7f3ea", (dx - w) * k, 0, (dx + w) * k, 0, (dx + w) * k, -h * k, (dx - w) * k, -h * k);
        poligono(ctx, "#dcd3c1", (dx + w) * k, 0, (dx + w + 1.6) * k, -0.5 * k, (dx + w + 1.6) * k, -(h + 0.4) * k, (dx + w) * k, -h * k);
        ctx.fillStyle = "#e9e2d2";
        ctx.fillRect((dx - w - 0.2) * k, -(h + 0.5) * k, (2 * w + 0.4) * k, 0.5 * k);
        ctx.fillStyle = "#24499b";
        ctx.fillRect((dx - w * 0.65) * k, -(h * 0.68) * k, 1.1 * k, 1.1 * k);
        ctx.fillRect((dx + w * 0.3) * k, -(h * 0.68) * k, 1.1 * k, 1.1 * k);
        ctx.fillStyle = puerta;
        ctx.fillRect((dx - 0.55) * k, -2.3 * k, 1.1 * k, 2.3 * k);
      };
      if (a.tipo === "casas") {
        casa(-5, 3, 4.5, "#2f5d3a");
        casa(1.5, 3.4, 6.5, "#7c2d12");
        casa(7.5, 2.6, 3.8, "#24499b");
      } else casa(0, 3.6, 4.8, (a.giro ?? 0) > 0.5 ? "#7c2d12" : "#2f5d3a");
      break;
    }
    case "roca": {
      const g = 0.7 + (a.giro ?? 0.5) * 0.6;
      poligono(ctx, "#7a6650", -4 * g * k, 0, -3 * g * k, -3 * g * k, -0.6 * g * k, -4.6 * g * k, 2.6 * g * k, -3.6 * g * k, 4 * g * k, 0);
      poligono(ctx, "#9c876c", -3 * g * k, -3 * g * k, -0.6 * g * k, -4.6 * g * k, 0.6 * g * k, -2.2 * g * k, -1.6 * g * k, -1.4 * g * k);
      break;
    }
    case "cartel":
    case "indalo": {
      ctx.fillStyle = "#57534e";
      ctx.fillRect(-3.3 * k, -5 * k, 0.45 * k, 5 * k);
      ctx.fillRect(2.85 * k, -5 * k, 0.45 * k, 5 * k);
      ctx.fillStyle = a.tipo === "indalo" ? "#f7f3ea" : "#f97316";
      ctx.fillRect(-4.2 * k, -9.4 * k, 8.4 * k, 4.4 * k);
      ctx.fillStyle = "rgba(0,0,0,.25)";
      ctx.fillRect(-4.2 * k, -5.4 * k, 8.4 * k, 0.4 * k);
      if (k > 1.2) {
        if (a.tipo === "indalo") {
          // El indalo: el hombrecillo con el arco.
          ctx.strokeStyle = "#b91c1c";
          ctx.lineWidth = Math.max(1, 0.32 * k);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.arc(0, -7.2 * k, 1.6 * k, Math.PI, 0);
          ctx.moveTo(0, -8.4 * k);
          ctx.lineTo(0, -6.3 * k);
          ctx.moveTo(0, -6.3 * k);
          ctx.lineTo(-0.8 * k, -5.5 * k);
          ctx.moveTo(0, -6.3 * k);
          ctx.lineTo(0.8 * k, -5.5 * k);
          ctx.stroke();
          ctx.fillStyle = "#b91c1c";
          ctx.beginPath();
          ctx.arc(0, -8.9 * k, 0.45 * k, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = "#111";
          ctx.font = `900 italic ${Math.round(2.4 * k)}px ${fuente}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("JAURÍA", 0, -7.2 * k);
        }
      }
      break;
    }
    case "flecha": {
      ctx.fillStyle = "#3f3f46";
      ctx.fillRect(-0.15 * k, -2.2 * k, 0.3 * k, 2.2 * k);
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(-1.6 * k, -4.4 * k, 3.2 * k, 2.2 * k);
      if (k > 0.6) {
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = Math.max(1, 0.4 * k);
        ctx.beginPath();
        const d = a.giro ?? 1;
        for (const off of [-0.6, 0.5]) {
          ctx.moveTo((off - 0.35 * d) * k, -4 * k);
          ctx.lineTo((off + 0.35 * d) * k, -3.3 * k);
          ctx.lineTo((off - 0.35 * d) * k, -2.6 * k);
        }
        ctx.stroke();
      }
      break;
    }
    case "faro": {
      poligono(ctx, "#f5f5f4", -1.8 * k, 0, 1.8 * k, 0, 1.1 * k, -20 * k, -1.1 * k, -20 * k);
      ctx.fillStyle = "#c81e1e";
      for (const yy of [-5, -10.5, -16]) ctx.fillRect(-1.7 * k, yy * k, 3.4 * k, 2.2 * k);
      ctx.fillStyle = "#1c1917";
      ctx.fillRect(-1.6 * k, -23.5 * k, 3.2 * k, 3.5 * k);
      ctx.fillStyle = "#fde68a";
      ctx.fillRect(-1.1 * k, -23 * k, 2.2 * k, 2.4 * k);
      const haz = (ahora / 1200) % (Math.PI * 2);
      ctx.fillStyle = "rgba(255,240,180,.18)";
      ctx.beginPath();
      ctx.moveTo(0, -21.8 * k);
      ctx.lineTo(Math.cos(haz) * 30 * k, -23.5 * k);
      ctx.lineTo(Math.cos(haz) * 30 * k, -20 * k);
      ctx.fill();
      break;
    }
    case "molino": {
      ctx.fillStyle = "#e7e5e4";
      poligono(ctx, "#e7e5e4", -0.5 * k, 0, 0.5 * k, 0, 0.25 * k, -24 * k, -0.25 * k, -24 * k);
      ctx.save();
      ctx.translate(0, -24 * k);
      ctx.rotate(ahora / 700 + (a.giro ?? 0) * 6);
      for (let p = 0; p < 3; p++) {
        ctx.rotate((2 * Math.PI) / 3);
        poligono(ctx, "#f5f5f4", 0, 0, -0.5 * k, -1.6 * k, 0, -10 * k, 0.45 * k, -1.6 * k);
      }
      ctx.restore();
      ctx.fillStyle = "#d6d3d1";
      ctx.beginPath();
      ctx.arc(0, -24 * k, 0.6 * k, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "oeste": {
      // Un poblado de película del oeste: fachadas de madera.
      const fachada = (dx: number, w: number, h: number, c: string) => {
        poligono(ctx, c, (dx - w) * k, 0, (dx + w) * k, 0, (dx + w) * k, -h * k, (dx + w * 0.6) * k, -h * k, (dx + w * 0.6) * k, -(h + 1.4) * k, (dx - w * 0.6) * k, -(h + 1.4) * k, (dx - w * 0.6) * k, -h * k, (dx - w) * k, -h * k);
        ctx.fillStyle = "rgba(0,0,0,.35)";
        for (let l = 1; l < 6; l++) ctx.fillRect((dx - w) * k, -((h * l) / 6) * k, 2 * w * k, Math.max(1, 0.1 * k));
        ctx.fillStyle = "#2b1d12";
        ctx.fillRect((dx - 0.8) * k, -2.6 * k, 1.6 * k, 2.6 * k);
        ctx.fillRect((dx - w + 0.6) * k, -(h - 1.4) * k, 1.2 * k, 1.2 * k);
        ctx.fillRect((dx + w - 1.8) * k, -(h - 1.4) * k, 1.2 * k, 1.2 * k);
        ctx.fillStyle = "#5a3d22";
        ctx.fillRect((dx - w - 0.3) * k, -3.2 * k, (2 * w + 0.6) * k, 0.5 * k);
      };
      fachada(-6, 3, 6, "#8a5a32");
      fachada(0.5, 3.4, 7.5, "#a06a3a");
      fachada(7, 2.8, 5.5, "#7a4e2c");
      if (k > 0.9) {
        ctx.fillStyle = "#f5e6c8";
        ctx.font = `900 ${Math.round(1.1 * k)}px ${fuente}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("SALOON", 0.5 * k, -8.1 * k);
      }
      break;
    }
    case "cupula": {
      // El observatorio de la sierra: cúpulas blancas.
      const cup = (dx: number, r: number) => {
        ctx.fillStyle = "#e7e5e4";
        ctx.fillRect((dx - r) * k, -r * 0.9 * k, 2 * r * k, r * 0.9 * k);
        ctx.fillStyle = "#f5f5f4";
        ctx.beginPath();
        ctx.arc(dx * k, -r * 0.9 * k, r * k, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = "#1c1917";
        ctx.fillRect((dx - 0.25) * k, -(r * 1.9) * k, 0.5 * k, r * k);
      };
      cup(-3, 3);
      cup(3.5, 4.2);
      break;
    }
  }
  ctx.restore();
}

function dibujarControl(ctx: CanvasRenderingContext2D, tr: Tramo, u: number, color: string, fuente: string) {
  const w = tr.p1.sw;
  const xL = tr.p1.sx - w * 1.2;
  const xR = tr.p1.sx + w * 1.2;
  const poste = 90 * u;
  const arriba = tr.p1.sy - 3000 * u;
  const banda = 650 * u;
  ctx.fillStyle = "#27272a";
  ctx.fillRect(xL - poste / 2, arriba, poste, tr.p1.sy - arriba);
  ctx.fillRect(xR - poste / 2, arriba, poste, tr.p1.sy - arriba);
  ctx.fillStyle = color;
  ctx.fillRect(xL - poste / 2, arriba, xR - xL + poste, banda);
  // Cuadros de meta abajo del cartel
  const cuadro = Math.max(2, banda / 4);
  for (let cx = xL - poste / 2, n = 0; cx < xR + poste / 2; cx += cuadro, n++) {
    ctx.fillStyle = n % 2 ? "#111" : "#fff";
    ctx.fillRect(cx, arriba + banda, cuadro, cuadro);
    ctx.fillStyle = n % 2 ? "#fff" : "#111";
    ctx.fillRect(cx, arriba + banda + cuadro, cuadro, cuadro);
  }
  if (banda > 8) {
    ctx.fillStyle = "#111";
    ctx.font = `900 italic ${Math.round(banda * 0.7)}px ${fuente}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("CONTROL", tr.p1.sx, arriba + banda * 0.52);
  }
}

function dibujarCoche(ctx: CanvasRenderingContext2D, c: Coche, x: number, y: number, u: number) {
  // Los coches ocupan unos dos tercios de un carril (antes, carril y medio); la moto, su tamaño de moto.
  const k = u * 160 * (c.tipo === "moto" ? 1 : c.tipo === "coche" ? 0.6 : 0.66);
  if (k < 0.08) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.beginPath();
  ctx.ellipse(0, 0, (c.tipo === "moto" ? 1.4 : 5.4) * k, 0.7 * k, 0, 0, Math.PI * 2);
  ctx.fill();
  if (c.tipo === "moto") {
    ctx.fillStyle = "#111";
    ctx.fillRect(-0.6 * k, -2.4 * k, 1.2 * k, 2.4 * k);
    ctx.fillStyle = c.color;
    poligono(ctx, c.color, -1.4 * k, -2.6 * k, 1.4 * k, -2.6 * k, 1 * k, -3.6 * k, -1 * k, -3.6 * k);
    ctx.fillStyle = "#262626";
    ctx.beginPath();
    ctx.roundRect(-1.6 * k, -6.4 * k, 3.2 * k, 3.2 * k, 0.8 * k);
    ctx.fill();
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(0, -7.2 * k, 1.1 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(-0.6 * k, -3 * k, 1.2 * k, 0.4 * k);
  } else {
    const ancho = c.tipo === "caravana" ? 5.4 : c.tipo === "furgo" ? 5 : 4.8;
    const alto = c.tipo === "caravana" ? 8.5 : c.tipo === "furgo" ? 6.6 : 3.6;
    const cuerpo = c.tipo === "caravana" ? "#f5f5f4" : c.color;
    ctx.fillStyle = "#111";
    ctx.fillRect(-ancho * k + 0.4 * k, -1.2 * k, 1.4 * k, 1.2 * k);
    ctx.fillRect(ancho * k - 1.8 * k, -1.2 * k, 1.4 * k, 1.2 * k);
    ctx.fillStyle = cuerpo;
    ctx.beginPath();
    ctx.roundRect(-ancho * k, -alto * k, 2 * ancho * k, (alto - 0.8) * k, 0.6 * k);
    ctx.fill();
    if (c.tipo === "coche") {
      poligono(ctx, cuerpo, -3.8 * k, -(alto - 0.1) * k, 3.8 * k, -(alto - 0.1) * k, 2.9 * k, -(alto + 2.1) * k, -2.9 * k, -(alto + 2.1) * k);
      poligono(ctx, "rgba(20,28,44,.9)", -3.2 * k, -(alto + 0.2) * k, 3.2 * k, -(alto + 0.2) * k, 2.5 * k, -(alto + 1.8) * k, -2.5 * k, -(alto + 1.8) * k);
    } else {
      ctx.fillStyle = "rgba(20,28,44,.9)";
      ctx.fillRect(-(ancho - 0.8) * k, -(alto - 0.6) * k, 2 * (ancho - 0.8) * k, 1.8 * k);
      if (c.tipo === "caravana") {
        ctx.fillStyle = c.color;
        ctx.fillRect(-ancho * k, -3.4 * k, 2 * ancho * k, 0.6 * k);
        ctx.fillStyle = "#444";
        ctx.fillRect(-1.2 * k, -(alto + 0.8) * k, 2.4 * k, 0.8 * k);
      }
    }
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(-ancho * k + 0.3 * k, -(alto * 0.55) * k, 1.2 * k, 0.7 * k);
    ctx.fillRect(ancho * k - 1.5 * k, -(alto * 0.55) * k, 1.2 * k, 0.7 * k);
    ctx.fillStyle = "#f5f5f4";
    ctx.fillRect(-1.2 * k, -1.9 * k, 2.4 * k, 0.7 * k);
    ctx.fillStyle = "rgba(0,0,0,.25)";
    ctx.fillRect(-ancho * k, -1.4 * k, 2 * ancho * k, 0.5 * k);
  }
  ctx.restore();
}

/** La moto del jugador, vista desde atrás e inclinada según tuerce. `t` es su alto en píxeles. */
function dibujarMoto(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, inclina: number, color: string, frenando: boolean, petardeo: number, fuente: string) {
  const k = t / 62;
  ctx.save();
  ctx.translate(x, y);
  // Sombra (no se inclina)
  ctx.fillStyle = "rgba(0,0,0,.4)";
  ctx.beginPath();
  ctx.ellipse(-inclina * 6 * k, 0, 16 * k, 3.2 * k, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(inclina * 0.42);

  // Rueda trasera con su dibujo
  ctx.fillStyle = "#0b0a09";
  ctx.beginPath();
  ctx.roundRect(-5.5 * k, -19 * k, 11 * k, 19 * k, 5 * k);
  ctx.fill();
  ctx.fillStyle = "#1f1c1a";
  for (let r = 0; r < 5; r++) ctx.fillRect(-3.5 * k, (-16.5 + r * 3.4) * k, 7 * k, 1.2 * k);
  // Basculante y tapabarro
  ctx.fillStyle = "#3f3a36";
  ctx.fillRect(-7.5 * k, -20 * k, 2 * k, 6 * k);
  ctx.fillRect(5.5 * k, -20 * k, 2 * k, 6 * k);
  poligono(ctx, "#1c1917", -6 * k, -19 * k, 6 * k, -19 * k, 4.5 * k, -23 * k, -4.5 * k, -23 * k);
  // Matrícula
  ctx.fillStyle = "#f5f5f4";
  ctx.fillRect(-4.2 * k, -26.5 * k, 8.4 * k, 3.4 * k);
  ctx.fillStyle = "#1d4ed8";
  ctx.fillRect(-4.2 * k, -26.5 * k, 1.1 * k, 3.4 * k);
  // Escapes bajo el colín
  for (const lado of [-1, 1]) {
    ctx.fillStyle = "#a8a29e";
    ctx.beginPath();
    ctx.roundRect(lado * 6.2 * k - 2.4 * k, -31 * k, 4.8 * k, 6.5 * k, 2 * k);
    ctx.fill();
    ctx.fillStyle = "#1c1917";
    ctx.beginPath();
    ctx.ellipse(lado * 6.2 * k, -27.6 * k, 1.5 * k, 2 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    if (petardeo > 0) {
      const g = ctx.createRadialGradient(lado * 6.2 * k, -27.6 * k, 0, lado * 6.2 * k, -27.6 * k, 5 * k * petardeo);
      g.addColorStop(0, "rgba(255,240,180,1)");
      g.addColorStop(0.4, "rgba(255,140,40,.9)");
      g.addColorStop(1, "rgba(255,60,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lado * 6.2 * k, -27.6 * k, 5 * k * petardeo, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Colín con el color del club y el piloto de freno
  poligono(ctx, color, -10 * k, -31 * k, 10 * k, -31 * k, 7 * k, -38 * k, -7 * k, -38 * k);
  poligono(ctx, "rgba(255,255,255,.28)", -7 * k, -38 * k, 7 * k, -38 * k, 6.4 * k, -36.8 * k, -6.4 * k, -36.8 * k);
  poligono(ctx, "rgba(0,0,0,.25)", -10 * k, -31 * k, 10 * k, -31 * k, 9.4 * k, -32.4 * k, -9.4 * k, -32.4 * k);
  ctx.save();
  ctx.fillStyle = frenando ? "#ff4040" : "#8b1c1c";
  if (frenando) {
    ctx.shadowColor = "#ff2020";
    ctx.shadowBlur = 16 * k;
  }
  ctx.beginPath();
  ctx.roundRect(-5.5 * k, -34.2 * k, 11 * k, 1.8 * k, 0.9 * k);
  ctx.fill();
  ctx.restore();

  // Piernas con las rodillas abiertas y las botas en los estribos
  ctx.fillStyle = "#1a1a1a";
  for (const lado of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(lado * 7 * k, -38 * k);
    ctx.quadraticCurveTo(lado * 15 * k, -36 * k, lado * 14 * k, -28 * k);
    ctx.lineTo(lado * 11 * k, -22 * k);
    ctx.lineTo(lado * 8.5 * k, -23 * k);
    ctx.lineTo(lado * 10 * k, -30 * k);
    ctx.lineTo(lado * 5 * k, -34 * k);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(lado * 14.3 * k, -30 * k, 1.1 * k, 2.2 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e7e5e4";
    ctx.fillRect(lado * 10.6 * k - 1.4 * k, -23.5 * k, 2.8 * k, 2.6 * k);
    ctx.fillStyle = "#1a1a1a";
  }
  // Espalda (chaqueta de cuero), con la joroba del color del club
  ctx.fillStyle = "#1f1f1f";
  ctx.beginPath();
  ctx.moveTo(-8 * k, -37 * k);
  ctx.quadraticCurveTo(-13.5 * k, -46 * k, -11.5 * k, -52 * k);
  ctx.quadraticCurveTo(0, -57 * k, 11.5 * k, -52 * k);
  ctx.quadraticCurveTo(13.5 * k, -46 * k, 8 * k, -37 * k);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-6 * k, -40 * k);
  ctx.quadraticCurveTo(0, -42 * k, 6 * k, -40 * k);
  ctx.lineTo(4.5 * k, -51 * k);
  ctx.quadraticCurveTo(0, -53 * k, -4.5 * k, -51 * k);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.85)";
  ctx.fillRect(-11 * k, -47 * k, 2 * k, 6 * k);
  ctx.fillRect(9 * k, -47 * k, 2 * k, 6 * k);
  if (k > 1.6) {
    ctx.fillStyle = "#111";
    ctx.font = `900 italic ${Math.round(2.6 * k)}px ${fuente}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("JAURÍA", 0, -45.5 * k);
  }
  // Brazos a los puños y guantes; retrovisores
  ctx.fillStyle = "#1f1f1f";
  for (const lado of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(lado * 10 * k, -52 * k);
    ctx.quadraticCurveTo(lado * 16 * k, -52 * k, lado * 17.5 * k, -46 * k);
    ctx.lineTo(lado * 15 * k, -45 * k);
    ctx.quadraticCurveTo(lado * 13 * k, -48 * k, lado * 9 * k, -48 * k);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#2a2a2a";
    ctx.beginPath();
    ctx.arc(lado * 16.8 * k, -45 * k, 1.8 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#111";
    ctx.fillRect(lado * 18 * k - 0.4 * k, -53 * k, 0.8 * k, 6 * k);
    ctx.beginPath();
    ctx.ellipse(lado * 18.4 * k, -54 * k, 2.2 * k, 1.3 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1f1f1f";
  }
  // Casco
  ctx.fillStyle = "#0f0f10";
  ctx.beginPath();
  ctx.ellipse(0, -59 * k, 7 * k, 7.4 * k, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-1.6 * k, -66.2 * k);
  ctx.lineTo(1.6 * k, -66.2 * k);
  ctx.lineTo(2.4 * k, -52 * k);
  ctx.lineTo(-2.4 * k, -52 * k);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.22)";
  ctx.beginPath();
  ctx.ellipse(-3 * k, -62.5 * k, 2.2 * k, 1.4 * k, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// El sonido (motor, viento y efectos) está en lib/juego-sonido.ts.

// ---------------------------------------------------------------- El juego
type Fase = "espera" | "rodando" | "fin";
type Resultado = { km: number; controles: number; etapa: string; record: boolean };

export function JuegoCarretera() {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const teclas = useRef({ izq: false, der: false, freno: false });
  const [fase, setFase] = useState<Fase>("espera");
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [mejor, setMejor] = useState<number | null>(null);
  const [sonido, setSonido] = useState(true);
  const motor = useRef<SonidoMoto | null>(null);
  const faseRef = useRef<Fase>("espera");
  const sonidoRef = useRef(true);
  const reiniciar = useRef<() => void>(() => {});
  faseRef.current = fase;
  sonidoRef.current = sonido;

  useEffect(() => {
    try {
      const m = Number(localStorage.getItem(CLAVE_RECORD));
      if (m > 0) setMejor(m);
    } catch {
      // Sin almacenamiento: sin récord guardado.
    }
  }, []);

  useEffect(() => {
    const canvas = lienzo.current!;
    const ctx = canvas.getContext("2d", { alpha: false })!;
    const { tramos, largo, coches, inicioEtapa } = construirCarretera();
    const estilo = getComputedStyle(canvas);
    const color = estilo.getPropertyValue("--primary").trim() || "#f97316";
    const fuente = estilo.getPropertyValue("--font-titular").trim() || "system-ui, sans-serif";
    const fuenteTexto = estilo.getPropertyValue("--font-sans").trim() || "system-ui, sans-serif";

    const j = {
      pos: 0,
      x: 0,
      v: 0,
      tiempo: TIEMPO_INICIAL,
      recorrido: 0,
      controles: 0,
      cielo: 0,
      montes: 0,
      inclina: 0,
      marcha: 1,
      petardeo: 0,
      cuenta: 0, // segundos de cuenta atrás que quedan
      aviso: null as null | { texto: string; sub: string; desde: number; hasta: number },
      choque: 0,
      polvo: [] as Polvo[],
    };
    // Para el sonido de adelantar: dónde estaba cada coche respecto a la moto en el fotograma anterior.
    const relPrevio = new Float64Array(coches.length).fill(NaN);
    reiniciar.current = () => {
      j.pos = 0;
      j.x = 0;
      j.v = 0;
      j.tiempo = TIEMPO_INICIAL;
      j.recorrido = 0;
      j.controles = 0;
      j.marcha = 1;
      j.cuenta = CUENTA_ATRAS + 0.6;
      j.aviso = null;
      j.polvo = [];
      relPrevio.fill(NaN);
      // Que nadie espere parado delante en la salida.
      for (const c of coches) {
        if (c.z < 70 * SEG || c.z > largo - 10 * SEG) {
          const lista = tramos[c.tramo]!.coches;
          lista.splice(lista.indexOf(c), 1);
          c.z = (c.z + 90 * SEG) % largo;
          c.tramo = Math.floor(c.z / SEG) % tramos.length;
          tramos[c.tramo]!.coches.push(c);
        }
      }
    };

    let ancho = 0;
    let alto = 0;
    const medir = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      ancho = Math.max(1, Math.round(r.width * dpr));
      alto = Math.max(1, Math.round(r.height * dpr));
      canvas.width = ancho;
      canvas.height = alto;
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(canvas);

    const tramoDe = (z: number) => tramos[Math.floor(z / SEG) % tramos.length]!;
    const etapaDe = (i: number) => {
      let e = 0;
      for (let n = 0; n < inicioEtapa.length; n++) if (i >= inicioEtapa[n]!) e = n;
      return e;
    };
    // Paleta del momento: al acercarse al final de una etapa se funde con la siguiente.
    const paleta = (i: number) => {
      const e = etapaDe(i);
      const fin = e + 1 < inicioEtapa.length ? inicioEtapa[e + 1]! : tramos.length;
      const t = Math.max(0, Math.min(1, (i - (fin - 90)) / 90));
      const A = ETAPAS[e]!;
      const B = ETAPAS[(e + 1) % ETAPAS.length]!;
      return {
        e,
        cielo: [0, 1, 2].map((n) => mezcla(A.cielo[n]!, B.cielo[n]!, t)),
        sol: mezcla(A.sol, B.sol, t),
        arena: [mezcla(A.arena[0], B.arena[0], t), mezcla(A.arena[1], B.arena[1], t)],
        asfalto: [mezcla(A.asfalto[0], B.asfalto[0], t), mezcla(A.asfalto[1], B.asfalto[1], t)],
        lejos: mezcla(A.sierraLejos, B.sierraLejos, t),
        cerca: mezcla(A.sierraCerca, B.sierraCerca, t),
        mar: entre(A.mar, B.mar, t),
        pitacos: entre(A.pitacos, B.pitacos, t),
      };
    };
    const avisar = (texto: string, sub: string, dura = 2600) => {
      const ahora = performance.now();
      j.aviso = { texto, sub, desde: ahora, hasta: ahora + dura };
    };
    const terminar = () => {
      const km = j.recorrido * KM_POR_UNIDAD;
      let record = false;
      try {
        const antes = Number(localStorage.getItem(CLAVE_RECORD)) || 0;
        if (km > antes) {
          localStorage.setItem(CLAVE_RECORD, km.toFixed(2));
          record = true;
        }
      } catch {
        // Sin almacenamiento: no se guarda.
      }
      if (record) setMejor(km);
      motor.current?.fin();
      setResultado({ km, controles: j.controles, etapa: ETAPAS[etapaDe(tramoDe(j.pos + JUGADOR_Z).i)]!.nombre, record });
      faseRef.current = "fin";
      setFase("fin");
    };

    const actualizar = (dt: number, ahora: number) => {
      const rodando = faseRef.current === "rodando";
      const t = teclas.current;
      if (rodando && j.cuenta > -1) {
        const antes = j.cuenta;
        const num = Math.ceil(j.cuenta - 0.6);
        j.cuenta -= dt;
        if (antes > 0 && j.cuenta <= 0) {
          avisar(ETAPAS[0]!.nombre, "¡Dale gas!", 2200);
          motor.current?.pitido(true);
        } else if (j.cuenta > 0 && Math.ceil(j.cuenta - 0.6) !== num) {
          j.petardeo = 0.6;
          if (num > 1) motor.current?.pitido(false);
        }
      }
      const enMarcha = rodando && j.cuenta <= 0;
      const anterior = tramoDe(j.pos + JUGADOR_Z);
      const pct = j.v / MAXIMA;
      const dx = dt * 2.1 * pct;

      // Tráfico: avanza y cambia de tramo.
      for (const c of coches) {
        const antes = c.tramo;
        c.z = (c.z + dt * c.v) % largo;
        c.tramo = Math.floor(c.z / SEG) % tramos.length;
        if (antes !== c.tramo) {
          const lista = tramos[antes]!.coches;
          lista.splice(lista.indexOf(c), 1);
          tramos[c.tramo]!.coches.push(c);
        }
      }

      j.pos = (j.pos + dt * j.v) % largo;
      if (enMarcha) j.recorrido += dt * j.v;
      const giro = enMarcha ? (t.izq ? -1 : 0) + (t.der ? 1 : 0) : 0;
      j.x += giro * dx;
      j.x -= dx * pct * anterior.curva * CENTRIFUGA;
      const objetivo = giro * Math.min(1, pct * 1.8) + anterior.curva * pct * 0.08;
      j.inclina += (objetivo - j.inclina) * Math.min(1, dt * 7);

      if (enMarcha) j.v += (t.freno ? FRENA : ACELERA * (1 - pct * 0.35)) * dt;
      else j.v += SUELTA * 2 * dt;

      const fuera = j.x < -1 || j.x > 1;
      if (fuera) {
        if (j.v > FUERA_LIMITE) j.v += FUERA_FRENA * dt;
        for (const a of anterior.adornos) {
          const w = ANCHO_ADORNO[a.tipo] ?? 0.3;
          if (Math.abs(j.x - a.lado) < w + 0.12) {
            j.v = MAXIMA / 7;
            j.pos = (anterior.p1.z - JUGADOR_Z + largo) % largo;
            j.choque = ahora;
            motor.current?.choque();
            avisar("¡Uy!", "Mejor por el asfalto", 1200);
            break;
          }
        }
        // Polvo al ir por el campo
        if (j.v > MAXIMA * 0.1 && Math.random() < 0.6) {
          j.polvo.push({ x: ancho / 2 + (Math.random() - 0.5) * alto * 0.05, y: alto * 0.96, vx: (Math.random() - 0.5) * alto * 0.4, vy: -alto * (0.1 + Math.random() * 0.25), vida: 0.7, tam: alto * (0.015 + Math.random() * 0.025), color: paleta(anterior.i).arena[0]! });
        }
      }
      for (const c of anterior.coches) {
        if (j.v > c.v && Math.abs(j.x - c.lado) < (c.tipo === "moto" ? 0.2 : c.tipo === "coche" ? 0.34 : 0.36)) {
          j.v = c.v * (c.v / j.v) * 0.8;
          j.pos = (c.z - JUGADOR_Z - 20 + largo) % largo;
          j.choque = ahora;
          motor.current?.choque();
          avisar("¡Cuidado!", "Adelanta con espacio", 1200);
          break;
        }
      }
      j.x = Math.max(-2.6, Math.min(2.6, j.x));
      j.v = Math.max(0, Math.min(MAXIMA, j.v));

      // Marchas: al subir, bajan las vueltas; al reducir, petardea.
      const p2 = j.v / MAXIMA;
      let marcha = 1;
      for (let m = 1; m < CAMBIOS.length - 1; m++) if (p2 >= CAMBIOS[m]!) marcha = m + 1;
      if (marcha < j.marcha && enMarcha) j.petardeo = 1;
      j.marcha = marcha;
      j.petardeo = Math.max(0, j.petardeo - dt * 4);
      const lo = CAMBIOS[marcha - 1]!;
      const hi = CAMBIOS[marcha]!;
      const rpm = enMarcha || j.v > 0 ? 0.28 + 0.72 * Math.min(1, (p2 - lo) / (hi - lo)) : 0.18;

      // Controles: tiempo extra al pasar por debajo.
      const ahoraT = tramoDe(j.pos + JUGADOR_Z);
      if (enMarcha && ahoraT.i !== anterior.i) {
        for (let i = (anterior.i + 1) % tramos.length; ; i = (i + 1) % tramos.length) {
          const tr = tramos[i]!;
          if (tr.control) {
            j.tiempo += TIEMPO_CONTROL;
            j.controles += 1;
            avisar(tr.control, `Control superado · +${TIEMPO_CONTROL} segundos`, 3000);
            motor.current?.control();
          }
          if (i === ahoraT.i) break;
        }
      }

      j.cielo = (j.cielo + 0.0012 * anterior.curva * pct * dt * 60) % 1;
      j.montes = (j.montes + 0.0024 * anterior.curva * pct * dt * 60) % 1;
      for (const p of j.polvo) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vida -= dt;
      }
      j.polvo = j.polvo.filter((p) => p.vida > 0);

      if (enMarcha) {
        j.tiempo -= dt;
        if (j.tiempo <= 0) {
          j.tiempo = 0;
          terminar();
        }
      }
      // Sonido: un coche que pasa a nuestra altura (en un sentido u otro) suena al cruzarse, por su lado.
      if (motor.current) {
        const jz = j.pos + JUGADOR_Z;
        for (let n = 0; n < coches.length; n++) {
          const c = coches[n]!;
          let rel = (c.z - jz) % largo;
          if (rel > largo / 2) rel -= largo;
          else if (rel < -largo / 2) rel += largo;
          const previo = relPrevio[n]!;
          relPrevio[n] = rel;
          if (!enMarcha || Number.isNaN(previo) || ahora - j.choque < 600 || Math.abs(rel - previo) > SEG * 3) continue;
          const lado = c.lado - j.x;
          if ((previo > SEG * 2) !== (rel > SEG * 2) && Math.abs(lado) < 1.3) motor.current.adelantar(lado * 0.9, c.tipo === "furgo" || c.tipo === "caravana");
        }
        motor.current.poner({ rpm, marcha, enMarcha, rodando, frena: t.freno && j.v > 0, velocidad: p2, fuera: fuera && rodando, aceleron: j.petardeo, activo: sonidoRef.current });
      }
      return rpm;
    };

    const fondo = (pal: ReturnType<typeof paleta>) => {
      const horizonte = alto * 0.56;
      const g = ctx.createLinearGradient(0, 0, 0, horizonte);
      g.addColorStop(0, pal.cielo[0]!);
      g.addColorStop(0.62, pal.cielo[1]!);
      g.addColorStop(1, pal.cielo[2]!);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, ancho, alto);
      // El sol, grande y bajo, con su halo
      const sx = ancho * (0.62 - j.cielo * 2.5);
      const sy = horizonte - alto * 0.09;
      const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, alto * 0.42);
      halo.addColorStop(0, "rgba(255,236,200,.55)");
      halo.addColorStop(1, "rgba(255,200,140,0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, ancho, horizonte + 2);
      ctx.fillStyle = pal.sol;
      ctx.beginPath();
      ctx.arc(sx, sy, alto * 0.085, 0, Math.PI * 2);
      ctx.fill();
      // Rayas del sol (cortadas por el horizonte, como en los carteles de los ochenta... a nuestra manera)
      ctx.fillStyle = pal.cielo[2]!;
      for (let r = 0; r < 4; r++) ctx.fillRect(sx - alto * 0.1, sy + alto * (0.012 + r * 0.02), alto * 0.2, alto * (0.004 + r * 0.002));
      // Sierras
      const sierra = (desplaza: number, base: number, altura: number, colorS: string, picos: number, semilla: number) => {
        ctx.fillStyle = colorS;
        ctx.beginPath();
        ctx.moveTo(0, alto);
        const paso = ancho / picos;
        const corr = desplaza * ancho * 4;
        const n0 = Math.floor(corr / paso);
        const d = corr - n0 * paso;
        ctx.lineTo(-paso, base);
        for (let i = -1; i <= picos + 1; i++) {
          const n = n0 + i;
          const h = altura * (0.45 + 0.55 * Math.abs(Math.sin(n * 2.3 + semilla)));
          const h2 = altura * (0.25 + 0.4 * Math.abs(Math.sin(n * 3.1 + semilla * 2)));
          ctx.lineTo(i * paso - d, base - h);
          ctx.lineTo(i * paso - d + paso * 0.55, base - h2);
        }
        ctx.lineTo(ancho + paso, base);
        ctx.lineTo(ancho, alto);
        ctx.closePath();
        ctx.fill();
      };
      sierra(j.cielo, horizonte, alto * 0.17, pal.lejos, 4, 1);
      if (pal.mar > 0.01) {
        ctx.globalAlpha = pal.mar;
        const m = ctx.createLinearGradient(0, horizonte - alto * 0.03, 0, horizonte + alto * 0.05);
        m.addColorStop(0, "#2a6f9e");
        m.addColorStop(1, "#123f63");
        ctx.fillStyle = m;
        ctx.fillRect(0, horizonte - alto * 0.025, ancho, alto * 0.1);
        ctx.fillStyle = "rgba(255,230,190,.5)";
        for (let r = 0; r < 5; r++) ctx.fillRect(sx - alto * (0.07 - r * 0.012), horizonte - alto * 0.02 + r * alto * 0.009, alto * (0.14 - r * 0.024), Math.max(1, alto * 0.003));
        ctx.globalAlpha = 1;
      }
      sierra(j.montes, horizonte + 1, alto * 0.07 * (1 - pal.mar * 0.6), pal.cerca, 7, 4);
      // Pitacos secos recortados contra el cielo, en las lomas de delante.
      if (pal.pitacos > 0.05) {
        const paso = ancho / 9;
        const corr = j.montes * ancho * 4.6;
        const n0 = Math.floor(corr / paso);
        ctx.strokeStyle = pal.cerca;
        ctx.fillStyle = pal.cerca;
        ctx.lineWidth = Math.max(1, alto * 0.0035);
        for (let i = -1; i <= 10; i++) {
          const n = n0 + i;
          const r = Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;
          if (r > pal.pitacos * 0.75) continue;
          const px = i * paso - (corr - n0 * paso) + r * paso * 0.6;
          const h = alto * (0.07 + r * 0.06);
          const b = horizonte + 1;
          const punta = (m: number) => {
            const f = 0.52 + m * 0.08;
            const lado = m % 2 ? 1 : -1;
            const x0 = px + h * 0.05 * f * f;
            return [x0, b - h * f, x0 + lado * h * (0.16 - m * 0.018), b - h * f - h * 0.06] as const;
          };
          ctx.beginPath();
          ctx.moveTo(px, b);
          ctx.quadraticCurveTo(px + h * 0.03, b - h * 0.5, px + h * 0.05, b - h);
          for (let m = 0; m < 6; m++) {
            const [x0, y0, x1, y1] = punta(m);
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
          }
          ctx.stroke();
          for (let m = 0; m < 6; m++) {
            const [, , x1, y1] = punta(m);
            ctx.beginPath();
            ctx.arc(x1, y1 - h * 0.005, Math.max(1, h * 0.022), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.beginPath();
          ctx.ellipse(px, b, h * 0.12, h * 0.05, 0, Math.PI, 0);
          ctx.fill();
        }
      }
    };

    const pintar = (ahora: number, rpm: number) => {
      const base = tramoDe(j.pos);
      const pal = paleta(base.i);
      fondo(pal);
      const basePct = (j.pos % SEG) / SEG;
      const jugTramo = tramoDe(j.pos + JUGADOR_Z);
      const jugPct = ((j.pos + JUGADOR_Z) % SEG) / SEG;
      const jugY = entre(jugTramo.p1.y, jugTramo.p2.y, jugPct);
      let maxY = alto;
      let x = 0;
      let dx = -(base.curva * basePct);
      const temblor = (j.x < -1 || j.x > 1) && j.v > 0 ? (Math.random() - 0.5) * alto * 0.006 : 0;

      for (let n = 0; n < VISTA; n++) {
        const tr = tramos[(base.i + n) % tramos.length]!;
        const vuelta = tr.i < base.i;
        const camZ = j.pos - (vuelta ? largo : 0);
        const cz = proyectar(tr.p1, j.x * ANCHO - x, jugY + ALTURA_CAMARA, camZ, ancho, alto);
        proyectar(tr.p2, j.x * ANCHO - x - dx, jugY + ALTURA_CAMARA, camZ, ancho, alto);
        tr.p1.sy += temblor;
        tr.p2.sy += temblor;
        x += dx;
        dx += tr.curva;
        tr.tope = maxY;
        if (cz <= PROFUNDIDAD || tr.p2.sy >= tr.p1.sy || tr.p2.sy >= maxY) continue;
        const { sx: x1, sy: y1, sw: w1 } = tr.p1;
        const { sx: x2, sy: y2, sw: w2 } = tr.p2;
        ctx.fillStyle = tr.claro ? pal.arena[0]! : pal.arena[1]!;
        ctx.fillRect(0, y2, ancho, y1 - y2);
        const b1 = w1 / 8;
        const b2 = w2 / 8;
        const bordillo = tr.claro ? "#f4f1ea" : "#c8361b";
        poligono(ctx, bordillo, x1 - w1 - b1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - b2, y2);
        poligono(ctx, bordillo, x1 + w1 + b1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + b2, y2);
        poligono(ctx, tr.claro ? pal.asfalto[0]! : pal.asfalto[1]!, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2);
        // Línea continua de los bordes y discontinua entre carriles
        const l1 = w1 / 40;
        const l2 = w2 / 40;
        poligono(ctx, "#ece8df", x1 - w1 + l1, y1, x1 - w1 + 2 * l1, y1, x2 - w2 + 2 * l2, y2, x2 - w2 + l2, y2);
        poligono(ctx, "#ece8df", x1 + w1 - l1, y1, x1 + w1 - 2 * l1, y1, x2 + w2 - 2 * l2, y2, x2 + w2 - l2, y2);
        if (tr.claro) {
          for (let c = 1; c < CARRILES; c++) {
            const cx1 = x1 - w1 + ((2 * w1) / CARRILES) * c;
            const cx2 = x2 - w2 + ((2 * w2) / CARRILES) * c;
            poligono(ctx, "#ece8df", cx1 - l1 / 2, y1, cx1 + l1 / 2, y1, cx2 + l2 / 2, y2, cx2 - l2 / 2, y2);
          }
        }
        // Bruma: lo lejano se funde con el horizonte.
        const bruma = Math.min(1, n / VISTA) ** 1.6;
        if (bruma > 0.02) {
          ctx.globalAlpha = bruma * 0.9;
          ctx.fillStyle = pal.cielo[2]!;
          ctx.fillRect(0, y2, ancho, y1 - y2);
          ctx.globalAlpha = 1;
        }
        maxY = y2;
      }

      // Adornos, tráfico y controles, de lejos a cerca, cortados por las cuestas.
      for (let n = VISTA - 1; n > 0; n--) {
        const tr = tramos[(base.i + n) % tramos.length]!;
        if (tr.p1.escala <= 0 || tr.tope <= 0) continue;
        const u = tr.p1.escala * (ancho / 2);
        const bruma = Math.min(1, n / VISTA) ** 1.6;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, ancho, tr.tope);
        ctx.clip();
        ctx.globalAlpha = 1 - bruma * 0.85;
        if (tr.control) dibujarControl(ctx, tr, u, color, fuente);
        for (const a of tr.adornos) dibujarAdorno(ctx, a, tr.p1.sx + tr.p1.escala * a.lado * ANCHO * (ancho / 2), tr.p1.sy, u, ahora, fuente);
        for (const c of tr.coches) {
          const p = (c.z % SEG) / SEG;
          const esc = entre(tr.p1.escala, tr.p2.escala, p);
          dibujarCoche(ctx, c, entre(tr.p1.sx, tr.p2.sx, p) + esc * c.lado * ANCHO * (ancho / 2), entre(tr.p1.sy, tr.p2.sy, p), esc * (ancho / 2));
        }
        ctx.restore();
      }

      // Polvo del campo
      for (const p of j.polvo) {
        ctx.globalAlpha = Math.max(0, p.vida / 0.7) * 0.6;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.tam * (1.6 - p.vida), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Sensación de velocidad: rayas a los lados y bordes más oscuros.
      const pct = j.v / MAXIMA;
      if (pct > 0.6) {
        const fuerza = (pct - 0.6) / 0.4;
        ctx.strokeStyle = `rgba(255,255,255,${0.22 * fuerza})`;
        ctx.lineWidth = Math.max(1, alto * 0.003);
        ctx.beginPath();
        for (let r = 0; r < 10; r++) {
          const ang = Math.random() * Math.PI * 2;
          const r0 = alto * (0.45 + Math.random() * 0.2);
          const cx = ancho / 2;
          const cy = alto * 0.55;
          ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0 * 0.6);
          ctx.lineTo(cx + Math.cos(ang) * (r0 + alto * 0.18 * fuerza), cy + Math.sin(ang) * (r0 + alto * 0.18 * fuerza) * 0.6);
        }
        ctx.stroke();
      }
      const vin = ctx.createRadialGradient(ancho / 2, alto * 0.55, alto * 0.35, ancho / 2, alto * 0.55, Math.max(ancho, alto) * 0.8);
      vin.addColorStop(0, "rgba(0,0,0,0)");
      vin.addColorStop(1, `rgba(0,0,0,${0.35 + pct * 0.25})`);
      ctx.fillStyle = vin;
      ctx.fillRect(0, 0, ancho, alto);

      // La moto
      const golpe = ahora - j.choque < 350 ? (Math.random() - 0.5) * alto * 0.02 : 0;
      const vibra = (Math.random() - 0.5) * pct * alto * 0.002;
      dibujarMoto(ctx, ancho / 2 + golpe, alto * 0.965 + vibra, Math.min(alto * 0.27, ancho * 0.3), j.inclina, color, (teclas.current.freno && j.v > 0) || faseRef.current !== "rodando" || j.cuenta > 0, j.petardeo, fuente);

      // Marcadores
      const r = Math.max(13, Math.round(Math.min(alto, ancho * 0.8) * 0.042));
      const sombra = (fn: () => void) => {
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,.55)";
        ctx.shadowBlur = r * 0.4;
        ctx.shadowOffsetY = r * 0.08;
        fn();
        ctx.restore();
      };
      sombra(() => {
        ctx.textBaseline = "top";
        ctx.fillStyle = "rgba(255,255,255,.75)";
        ctx.font = `800 ${Math.round(r * 0.55)}px ${fuenteTexto}`;
        ctx.textAlign = "left";
        ctx.fillText("TIEMPO", r * 0.8, r * 0.7);
        ctx.textAlign = "right";
        ctx.fillText("KM/H", ancho - r * 0.8, r * 0.7);
        ctx.textAlign = "center";
        ctx.fillText(ETAPAS[pal.e]!.nombre.toUpperCase(), ancho / 2, r * 0.7);
        ctx.font = `900 italic ${Math.round(r * 2.1)}px ${fuente}`;
        ctx.textAlign = "left";
        const poco = j.tiempo < 10 && faseRef.current === "rodando" && j.cuenta <= 0;
        ctx.fillStyle = poco && Math.floor(ahora / 250) % 2 === 0 ? "#ff4d4d" : "#fff";
        ctx.fillText(String(Math.ceil(j.tiempo)), r * 0.8, r * 1.25);
        ctx.textAlign = "right";
        ctx.fillStyle = "#fff";
        ctx.fillText(String(Math.round(pct * KMH_PUNTA)), ancho - r * 0.8, r * 1.25);
        ctx.textAlign = "center";
        ctx.font = `900 italic ${Math.round(r * 1.2)}px ${fuente}`;
        ctx.fillText(`${fmtKm(j.recorrido * KM_POR_UNIDAD)} km`, ancho / 2, r * 1.35);
      });
      // Cuentavueltas y marcha, bajo la velocidad
      const barraW = r * 4.6;
      const bx = ancho - r * 0.8 - barraW;
      const by = r * 3.6;
      ctx.fillStyle = "rgba(0,0,0,.45)";
      ctx.fillRect(bx - r * 1.6, by - r * 0.2, barraW + r * 1.8, r * 0.95);
      const n = 12;
      for (let s = 0; s < n; s++) {
        const lleno = s / n < rpm;
        ctx.fillStyle = lleno ? (s >= n - 2 ? "#ef4444" : s >= n - 4 ? "#f59e0b" : "#22c55e") : "rgba(255,255,255,.15)";
        ctx.fillRect(bx + (barraW / n) * s, by, barraW / n - Math.max(1, r * 0.08), r * 0.55);
      }
      ctx.fillStyle = "#fff";
      ctx.font = `900 italic ${Math.round(r * 0.85)}px ${fuente}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`${j.marcha}ª`, bx - r * 1.4, by - r * 0.12);

      // Cuenta atrás con semáforo
      if (faseRef.current === "rodando" && j.cuenta > -0.45) {
        const num = Math.ceil(j.cuenta - 0.6);
        const cx = ancho / 2;
        const cy = alto * 0.36;
        const lr = r * 0.9;
        ctx.fillStyle = "rgba(10,10,10,.85)";
        ctx.beginPath();
        ctx.roundRect(cx - lr * 4.2, cy - lr * 1.5, lr * 8.4, lr * 3, lr * 0.6);
        ctx.fill();
        for (let l = 0; l < 3; l++) {
          const encendida = j.cuenta > 0 ? 3 - num >= l || num <= 0 : true;
          const verde = j.cuenta <= 0;
          ctx.fillStyle = encendida ? (verde ? "#22c55e" : "#ef4444") : "#3f3f46";
          if (encendida) {
            ctx.shadowColor = ctx.fillStyle;
            ctx.shadowBlur = lr;
          }
          ctx.beginPath();
          ctx.arc(cx + (l - 1) * lr * 2.6, cy, lr, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
        if (num > 0) {
          sombra(() => {
            ctx.fillStyle = "#fff";
            ctx.font = `900 italic ${Math.round(r * 3.6)}px ${fuente}`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(String(num), cx, cy + lr * 4.2);
          });
        }
      }

      if (j.aviso && ahora < j.aviso.hasta && !(faseRef.current === "rodando" && j.cuenta > -0.45)) {
        const vida = (ahora - j.aviso.desde) / (j.aviso.hasta - j.aviso.desde);
        const entra = Math.min(1, (ahora - j.aviso.desde) / 180);
        const sale = Math.min(1, (j.aviso.hasta - ahora) / 300);
        ctx.globalAlpha = Math.min(entra, sale);
        const cy = alto * 0.3 - (1 - entra) * r;
        sombra(() => {
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.font = `900 italic ${Math.round(r * 2.3)}px ${fuente}`;
          ctx.fillStyle = "#fde68a";
          ctx.fillText(j.aviso!.texto.toUpperCase(), ancho / 2, cy);
          ctx.font = `800 ${Math.round(r * 0.75)}px ${fuenteTexto}`;
          ctx.fillStyle = "#fff";
          ctx.fillText(j.aviso!.sub, ancho / 2, cy + r * 1.7);
        });
        ctx.globalAlpha = 1;
        void vida;
      }
    };

    let ultimo = performance.now();
    let pedido = 0;
    const bucle = (ahora: number) => {
      const dt = Math.min(0.05, (ahora - ultimo) / 1000);
      ultimo = ahora;
      const rpm = actualizar(dt, ahora);
      pintar(ahora, rpm);
      pedido = requestAnimationFrame(bucle);
    };
    pedido = requestAnimationFrame(bucle);

    // Teclado: flechas o A/D para torcer, abajo o S para frenar; Espacio o Intro para arrancar.
    const tecla = (ev: KeyboardEvent, abajo: boolean) => {
      const t = teclas.current;
      const k = ev.key.toLowerCase();
      let usada = true;
      if (k === "arrowleft" || k === "a") t.izq = abajo;
      else if (k === "arrowright" || k === "d") t.der = abajo;
      else if (k === "arrowdown" || k === "s") t.freno = abajo;
      else if (k === "arrowup" || k === "w") usada = true;
      else if ((k === " " || k === "enter") && abajo && faseRef.current !== "rodando") {
        const destino = ev.target as HTMLElement | null;
        if (destino && destino !== document.body && destino.closest("button, a, input, textarea")) return;
        ev.preventDefault();
        empezarRef.current();
        return;
      } else usada = false;
      if (usada && faseRef.current === "rodando") ev.preventDefault();
    };
    const baja = (ev: KeyboardEvent) => tecla(ev, true);
    const sube = (ev: KeyboardEvent) => tecla(ev, false);
    const suelta = () => (teclas.current = { izq: false, der: false, freno: false });
    const oculta = () => {
      if (document.hidden) {
        suelta();
        motor.current?.pausar();
      } else motor.current?.reanudar();
    };
    window.addEventListener("keydown", baja);
    window.addEventListener("keyup", sube);
    window.addEventListener("blur", suelta);
    document.addEventListener("visibilitychange", oculta);

    return () => {
      cancelAnimationFrame(pedido);
      ro.disconnect();
      window.removeEventListener("keydown", baja);
      window.removeEventListener("keyup", sube);
      window.removeEventListener("blur", suelta);
      document.removeEventListener("visibilitychange", oculta);
      motor.current?.cerrar();
      motor.current = null;
    };
  }, []);

  const empezar = () => {
    try {
      if (!motor.current) motor.current = new SonidoMoto();
      motor.current.reanudar();
      if (sonidoRef.current) motor.current.pitido(false);
    } catch {
      // Sin sonido en este navegador: se juega igual.
    }
    reiniciar.current();
    setResultado(null);
    faseRef.current = "rodando";
    setFase("rodando");
  };
  const empezarRef = useRef(empezar);
  empezarRef.current = empezar;

  // Botones de la pantalla: mantener pulsado.
  const boton = (que: "izq" | "der" | "freno") => ({
    onPointerDown: (ev: React.PointerEvent<HTMLButtonElement>) => {
      ev.preventDefault();
      try {
        ev.currentTarget.setPointerCapture(ev.pointerId);
      } catch {
        // Se sigue igual.
      }
      teclas.current[que] = true;
    },
    onPointerUp: () => (teclas.current[que] = false),
    onPointerCancel: () => (teclas.current[que] = false),
    onLostPointerCapture: () => (teclas.current[que] = false),
    onContextMenu: (ev: React.MouseEvent) => ev.preventDefault(),
  });
  const mando = "flex h-[4.5rem] touch-none items-center justify-center rounded-2xl border-2 border-white/10 bg-white/[0.05] text-lg font-bold select-none active:border-primary active:bg-primary/20";

  return (
    <div className="flex w-full flex-col gap-3 select-none [-webkit-touch-callout:none] [-webkit-tap-highlight-color:transparent]" onContextMenu={(ev) => ev.preventDefault()}>
      <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-black shadow-[0_30px_80px_-30px_rgba(0,0,0,.9)]">
        <canvas
          ref={lienzo}
          className="block aspect-[4/5] w-full touch-none sm:aspect-[16/10] lg:aspect-auto lg:h-[clamp(24rem,calc(100dvh-19rem),46rem)]"
          role="img"
          aria-label="La carretera: una moto por las carreteras de Almería"
        />
        <button
          type="button"
          onClick={() => setSonido((s) => !s)}
          aria-label={sonido ? "Quitar el sonido" : "Poner el sonido"}
          className="absolute bottom-3 left-3 z-20 flex size-11 items-center justify-center rounded-full border border-white/15 bg-black/55 backdrop-blur-sm"
        >
          {sonido ? <Volume2 className="size-6 text-primary" /> : <VolumeX className="size-6 text-muted-foreground" />}
        </button>

        {fase !== "rodando" ? (
          <div className="aparece absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/60 px-6 text-center backdrop-blur-[3px]">
            {fase === "fin" && resultado ? (
              <>
                <p className="rotulo text-primary">Se acabó el tiempo · {resultado.etapa}</p>
                <p className="titular text-6xl leading-none sm:text-7xl">{fmtKm(resultado.km)} km</p>
                <p className="text-lg text-white/85">
                  {resultado.controles === 0 ? "Ningún control esta vez." : resultado.controles === 1 ? "Un control superado." : `${resultado.controles} controles superados.`}
                  {resultado.record ? <strong className="text-primary"> ¡Tu mejor marca!</strong> : null}
                </p>
              </>
            ) : (
              <>
                <p className="rotulo text-primary">Cabo de Gata · Tabernas · Mojácar · Los Filabres</p>
                <p className="titular text-5xl leading-none sm:text-7xl">La carretera</p>
                <p className="max-w-md text-lg text-white/85">Cuatro etapas por Almería. Pasa por cada control antes de que se acabe el tiempo y ojo con el tráfico.</p>
              </>
            )}
            <button type="button" onClick={empezar} className="mt-2 flex h-16 items-center justify-center rounded-2xl bg-primary px-12 text-primary-foreground">
              <span className="titular text-3xl">{fase === "fin" ? "Otra vez" : "Arrancar"}</span>
            </button>
            <p className="hidden text-sm text-white/70 [@media(pointer:fine)]:block">Flechas para torcer, la de abajo para frenar. Espacio para arrancar.</p>
            {mejor ? <p className="text-sm text-white/70">Tu mejor marca: {fmtKm(mejor)} km</p> : null}
          </div>
        ) : null}
      </div>

      {/* Mandos para el dedo: en pantallas táctiles. */}
      <div className="grid grid-cols-3 gap-2 [@media(pointer:fine)]:hidden">
        <button type="button" {...boton("izq")} aria-label="Torcer a la izquierda" className={mando}>
          <ChevronLeft className="size-12" />
        </button>
        <button type="button" {...boton("freno")} className={mando}>
          Frenar
        </button>
        <button type="button" {...boton("der")} aria-label="Torcer a la derecha" className={mando}>
          <ChevronRight className="size-12" />
        </button>
      </div>
      <p className="text-muted-foreground [@media(pointer:fine)]:hidden">La moto acelera sola. Mantén pulsadas las flechas para torcer y «Frenar» antes de las curvas cerradas.</p>
    </div>
  );
}
