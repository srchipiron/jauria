"use client";

import { useEffect, useRef, useState } from "react";
import { Flame, Volume2, VolumeX } from "lucide-react";
import { IconoMoto } from "@/components/icono-moto";

type Tipo = "deportiva" | "naked" | "trail" | "custom" | "turismo" | "scooter" | "enduro" | "clasica";

/** Cómo suena cada motor. Todo se sintetiza en el propio móvil (Web Audio): no hay ficheros de sonido. */
type Timbre = {
  /** Ángulos de cigüeñal (grados) en que explota cada cilindro, dentro de un ciclo (720º en 4T, 360º en 2T). */
  disparos: number[];
  pesos?: number[];
  tiempos: 2 | 4;
  /** Ancho de cada golpe de escape, como fracción del ciclo: más ancho, más grave y redondo. */
  anchura: number;
  /** Cuánto «repiquetea» cada golpe (válvulas, metal). */
  anillo: number;
  /** Filtro que se abre al dar gas (Hz). */
  lp: number;
  /** Resonancias fijas del escape y del bloque (Hz). */
  res: number;
  res2: number;
  /** Refuerzo de graves (dB). */
  graves: number;
  distorsion: number;
  ruido: number;
  ruidoMult: number;
  admision: number;
  zumbido: number;
  zumbidoMult: number;
  /** El zumbido sigue a la velocidad (correa del variador) en vez de a las vueltas. */
  zumbidoVel?: boolean;
  traqueteo: number;
  petardeo: number;
  /** Irregularidad al ralentí (el «potato-potato»). */
  irregular: number;
  volumen: number;
};

type Vibra = { gas: number[]; cambio: number[]; roja: number[]; rojaCada: number };

type Moto = {
  nombre: string;
  motor: string;
  ralenti: number;
  roja: number;
  corte: number;
  /** Km/h por cada 1.000 rpm en cada marcha (la 1.ª en la posición 0). Vacío con variador. */
  desarrollo: number[];
  cvt?: { banda: number; embrague: number; corto: number; largo: number };
  punta: number;
  /** Aceleración (km/h por segundo) en 1.ª con el par máximo. */
  empuje: number;
  /** Vueltas a las que patina el embrague al salir parado. */
  arranque: number;
  /** Retención del motor al soltar gas (km/h/s en 1.ª, al corte). */
  freno: number;
  /** Curva de par: [vueltas / corte, par relativo]. */
  par: [number, number][];
  timbre: Timbre;
  vibra: Vibra;
};

const MOTOS: Record<Tipo, Moto> = {
  deportiva: {
    nombre: "Deportiva",
    motor: "4 cilindros en línea",
    ralenti: 1300,
    roja: 12500,
    corte: 14000,
    desarrollo: [10.5, 13.6, 16.2, 18.4, 20, 21.2],
    punta: 299,
    empuje: 34,
    arranque: 4500,
    freno: 7,
    par: [[0, 0.45], [0.3, 0.6], [0.55, 0.85], [0.75, 1], [0.9, 0.95], [1, 0.8]],
    timbre: { disparos: [0, 180, 360, 540], pesos: [1, 0.96, 1.03, 0.98], tiempos: 4, anchura: 0.022, anillo: 0.25, lp: 6500, res: 1400, res2: 3200, graves: 2, distorsion: 2.2, ruido: 0.35, ruidoMult: 3, admision: 0.4, zumbido: 0.05, zumbidoMult: 8, traqueteo: 0, petardeo: 0.7, irregular: 0.01, volumen: 0.5 },
    vibra: { gas: [20], cambio: [18], roja: [8], rojaCada: 150 },
  },
  naked: {
    nombre: "Naked",
    motor: "3 cilindros",
    ralenti: 1200,
    roja: 10000,
    corte: 11000,
    desarrollo: [11.5, 15.5, 19, 22, 24.2, 25.6],
    punta: 240,
    empuje: 32,
    arranque: 3500,
    freno: 8,
    par: [[0, 0.6], [0.25, 0.85], [0.55, 1], [0.8, 0.92], [1, 0.78]],
    timbre: { disparos: [0, 240, 480], pesos: [1, 0.95, 1.04], tiempos: 4, anchura: 0.03, anillo: 0.3, lp: 5000, res: 900, res2: 2400, graves: 3, distorsion: 2.6, ruido: 0.35, ruidoMult: 3, admision: 0.5, zumbido: 0.03, zumbidoMult: 6, traqueteo: 0, petardeo: 0.8, irregular: 0.015, volumen: 0.5 },
    vibra: { gas: [25], cambio: [25], roja: [10], rojaCada: 170 },
  },
  trail: {
    nombre: "Trail",
    motor: "bicilíndrico en paralelo",
    ralenti: 1250,
    roja: 8500,
    corte: 9500,
    desarrollo: [9.5, 13.5, 17, 20.5, 23.5, 25.5],
    punta: 205,
    empuje: 24,
    arranque: 3000,
    freno: 9,
    par: [[0, 0.65], [0.3, 0.9], [0.6, 1], [0.85, 0.88], [1, 0.75]],
    timbre: { disparos: [0, 270], pesos: [1, 0.94], tiempos: 4, anchura: 0.045, anillo: 0.3, lp: 3800, res: 600, res2: 1800, graves: 4, distorsion: 2.4, ruido: 0.3, ruidoMult: 2.5, admision: 0.3, zumbido: 0.02, zumbidoMult: 6, traqueteo: 0.05, petardeo: 0.5, irregular: 0.025, volumen: 0.55 },
    vibra: { gas: [30], cambio: [30], roja: [14], rojaCada: 200 },
  },
  custom: {
    nombre: "Custom",
    motor: "V2 de cilindrada grande",
    ralenti: 900,
    roja: 5000,
    corte: 5500,
    desarrollo: [18, 26, 33, 39, 44],
    punta: 175,
    empuje: 20,
    arranque: 1800,
    freno: 10,
    par: [[0, 0.8], [0.3, 1], [0.6, 0.95], [1, 0.7]],
    timbre: { disparos: [0, 405], pesos: [1, 0.9], tiempos: 4, anchura: 0.06, anillo: 0.15, lp: 2200, res: 220, res2: 900, graves: 7, distorsion: 3, ruido: 0.4, ruidoMult: 2, admision: 0.15, zumbido: 0, zumbidoMult: 4, traqueteo: 0.1, petardeo: 0.6, irregular: 0.07, volumen: 0.6 },
    vibra: { gas: [40, 60, 25, 90], cambio: [45], roja: [30, 40, 30], rojaCada: 300 },
  },
  turismo: {
    nombre: "Turismo",
    motor: "bóxer de 2 cilindros",
    ralenti: 1050,
    roja: 7800,
    corte: 8500,
    desarrollo: [13, 18, 23, 27, 30.5, 33],
    punta: 225,
    empuje: 22,
    arranque: 2600,
    freno: 8,
    par: [[0, 0.7], [0.3, 0.92], [0.6, 1], [0.85, 0.9], [1, 0.8]],
    timbre: { disparos: [0, 360], pesos: [1, 0.93], tiempos: 4, anchura: 0.05, anillo: 0.12, lp: 2800, res: 400, res2: 1200, graves: 5, distorsion: 1.6, ruido: 0.22, ruidoMult: 2.5, admision: 0.2, zumbido: 0.02, zumbidoMult: 5, traqueteo: 0, petardeo: 0.25, irregular: 0.015, volumen: 0.55 },
    vibra: { gas: [15], cambio: [20], roja: [10], rojaCada: 220 },
  },
  scooter: {
    nombre: "Scooter",
    motor: "monocilíndrico con variador",
    ralenti: 1700,
    roja: 8500,
    corte: 9000,
    desarrollo: [],
    cvt: { banda: 7000, embrague: 3200, corto: 4, largo: 14.5 },
    punta: 120,
    empuje: 14,
    arranque: 3200,
    freno: 4,
    par: [[0, 0.5], [0.4, 0.8], [0.75, 1], [1, 0.85]],
    timbre: { disparos: [0], tiempos: 4, anchura: 0.05, anillo: 0.5, lp: 3500, res: 1100, res2: 2600, graves: -2, distorsion: 2, ruido: 0.35, ruidoMult: 3, admision: 0.25, zumbido: 0.12, zumbidoMult: 1, zumbidoVel: true, traqueteo: 0.15, petardeo: 0.05, irregular: 0.02, volumen: 0.5 },
    vibra: { gas: [10, 20, 10], cambio: [], roja: [6], rojaCada: 90 },
  },
  enduro: {
    nombre: "Enduro",
    motor: "monocilíndrico de 2 tiempos",
    ralenti: 1500,
    roja: 10000,
    corte: 11000,
    desarrollo: [7.5, 10, 12.5, 15, 17.5, 19.5],
    punta: 150,
    empuje: 28,
    arranque: 4000,
    freno: 5,
    par: [[0, 0.3], [0.4, 0.45], [0.6, 0.9], [0.8, 1], [1, 0.7]],
    timbre: { disparos: [0], tiempos: 2, anchura: 0.06, anillo: 0.6, lp: 5500, res: 1600, res2: 3400, graves: -1, distorsion: 3.5, ruido: 0.5, ruidoMult: 4, admision: 0.2, zumbido: 0, zumbidoMult: 4, traqueteo: 0.35, petardeo: 0.3, irregular: 0.03, volumen: 0.45 },
    vibra: { gas: [20, 20, 20], cambio: [25], roja: [12, 15, 12], rojaCada: 140 },
  },
  clasica: {
    nombre: "Clásica",
    motor: "monocilíndrico de 4 tiempos",
    ralenti: 1000,
    roja: 5800,
    corte: 6500,
    desarrollo: [11, 16, 21, 26, 30],
    punta: 145,
    empuje: 16,
    arranque: 2200,
    freno: 9,
    par: [[0, 0.75], [0.3, 1], [0.6, 0.92], [1, 0.7]],
    timbre: { disparos: [0], tiempos: 4, anchura: 0.08, anillo: 0.2, lp: 1800, res: 180, res2: 700, graves: 6, distorsion: 2.2, ruido: 0.35, ruidoMult: 2, admision: 0.1, zumbido: 0, zumbidoMult: 4, traqueteo: 0.2, petardeo: 0.45, irregular: 0.035, volumen: 0.6 },
    vibra: { gas: [40, 80, 40], cambio: [40], roja: [25, 35], rojaCada: 260 },
  },
};

const ORDEN: Tipo[] = ["deportiva", "naked", "trail", "custom", "turismo", "scooter", "enduro", "clasica"];
const ROCE = 0.8; // km/h/s de rodadura
const CORTE_CAMBIO_MS = 70; // lo que dura sin empuje un cambio de marcha (como con un cambio rápido)
const CLAVE_MOTO = "jauria-boxes-moto";
const CLAVE_SONIDO = "jauria-boxes-sonido";
const claveRecord = (t: Tipo) => `jauria-boxes-record-${t}`;

function parDe(m: Moto, rpm: number) {
  const f = rpm / m.corte;
  const p = m.par;
  if (f <= p[0]![0]) return p[0]![1];
  for (let i = 1; i < p.length; i++) {
    const [x1, y1] = p[i]!;
    const [x0, y0] = p[i - 1]!;
    if (f <= x1) return y0 + ((y1 - y0) * (f - x0)) / (x1 - x0);
  }
  return p[p.length - 1]![1];
}

/** Resistencia del aire: la justa para que la moto se quede en su punta con gas a fondo en la marcha más larga. */
function arrastreDe(m: Moto) {
  const largo = m.cvt ? m.cvt.largo : m.desarrollo[m.desarrollo.length - 1]!;
  const corto = m.cvt ? m.cvt.corto : m.desarrollo[0]!;
  const rpm = Math.min((m.punta / largo) * 1000, m.corte);
  const fuerza = m.empuje * parDe(m, rpm) * (corto / largo);
  return Math.max(0, fuerza - ROCE) / (m.punta * m.punta);
}

function vibrar(patron: number[]) {
  if (!patron.length) return;
  try {
    navigator.vibrate?.(patron);
  } catch {
    // Sin vibración (iPhone, por ejemplo).
  }
}

/** Una onda con un ciclo completo del motor (los golpes de escape de todos los cilindros) y su envolvente. */
function ondasDe(t: Timbre) {
  const N = 2048;
  const H = 200;
  const ciclo = t.tiempos === 4 ? 720 : 360;
  const forma = new Float32Array(N);
  const envolvente = new Float32Array(N);
  const g = (x: number) => (x <= 0 ? 0 : x * Math.exp(1 - x));
  t.disparos.forEach((ang, i) => {
    const amp = t.pesos?.[i] ?? 1;
    const pos = ang / ciclo;
    for (let j = 0; j < N; j++) {
      const x = ((j / N - pos + 1) % 1) / t.anchura;
      forma[j]! += amp * (g(x) - 0.55 * g((x - 1.1) / 2.4) + t.anillo * Math.exp(-x / 5) * Math.sin(x * 2.2));
      envolvente[j]! += amp * g(x / 1.6);
    }
  });
  const cosT = new Float32Array(N);
  const senT = new Float32Array(N);
  for (let j = 0; j < N; j++) {
    cosT[j] = Math.cos((2 * Math.PI * j) / N);
    senT[j] = Math.sin((2 * Math.PI * j) / N);
  }
  const fourier = (s: Float32Array) => {
    const real = new Float32Array(H);
    const imag = new Float32Array(H);
    for (let k = 1; k < H; k++) {
      let a = 0;
      let b = 0;
      for (let j = 0; j < N; j++) {
        const idx = (k * j) % N;
        a += s[j]! * cosT[idx]!;
        b += s[j]! * senT[idx]!;
      }
      real[k] = (2 * a) / N;
      imag[k] = (2 * b) / N;
    }
    return { real, imag };
  };
  return { forma: fourier(forma), envolvente: fourier(envolvente) };
}

/**
 * El motor sintetizado. Un oscilador con la forma de un ciclo entero del motor (así un V2 suena desigual, «potato»,
 * y un 4 en línea, liso) a la frecuencia que sale de las vueltas; ruido de escape que late con cada explosión;
 * un poco de distorsión; un filtro que se abre con el gas; resonancias fijas del escape; ruido de admisión,
 * traqueteo mecánico, zumbido de transmisión y petardeos al cortar gas.
 */
class MotorSonoro {
  readonly ctx: AudioContext;
  private osc: OscillatorNode;
  private mod: OscillatorNode;
  private zumbido: OscillatorNode;
  private ruido: AudioBufferSourceNode;
  private pre: GainNode;
  private shaper: WaveShaperNode;
  private graves: BiquadFilterNode;
  private res1: BiquadFilterNode;
  private res2: BiquadFilterNode;
  private lp: BiquadFilterNode;
  private motor: GainNode;
  private ruidoBp: BiquadFilterNode;
  private ruidoAm: GainNode;
  private modProf: GainNode;
  private admBp: BiquadFilterNode;
  private admGain: GainNode;
  private traqAm: GainNode;
  private traqProf: GainNode;
  private zumbGain: GainNode;
  private comp: DynamicsCompressorNode;
  private salida: GainNode;
  private chasquido: AudioBuffer;
  private t: Timbre = MOTOS.deportiva.timbre;
  private deriva = 0;
  private pops = 0;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    const c = ctx;
    const ruidoBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = ruidoBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const largo = Math.floor(c.sampleRate * 0.09);
    this.chasquido = c.createBuffer(1, largo, c.sampleRate);
    const p = this.chasquido.getChannelData(0);
    for (let i = 0; i < largo; i++) {
      const s = i / c.sampleRate;
      p[i] = (Math.random() * 2 - 1) * Math.exp(-s / 0.012) + 0.7 * Math.sin(2 * Math.PI * 90 * s) * Math.exp(-s / 0.03);
    }

    this.osc = c.createOscillator();
    this.mod = c.createOscillator();
    this.zumbido = c.createOscillator();
    this.zumbido.type = "triangle";
    this.ruido = c.createBufferSource();
    this.ruido.buffer = ruidoBuf;
    this.ruido.loop = true;

    this.pre = c.createGain();
    this.shaper = c.createWaveShaper();
    this.shaper.oversample = "2x";
    this.graves = c.createBiquadFilter();
    this.graves.type = "lowshelf";
    this.graves.frequency.value = 140;
    this.res1 = c.createBiquadFilter();
    this.res1.type = "peaking";
    this.res1.Q.value = 1.8;
    this.res1.gain.value = 7;
    this.res2 = c.createBiquadFilter();
    this.res2.type = "peaking";
    this.res2.Q.value = 1.2;
    this.res2.gain.value = 4;
    this.lp = c.createBiquadFilter();
    this.lp.type = "lowpass";
    this.lp.Q.value = 0.8;
    this.motor = c.createGain();
    this.motor.gain.value = 0;

    this.ruidoBp = c.createBiquadFilter();
    this.ruidoBp.type = "bandpass";
    this.ruidoBp.Q.value = 0.9;
    this.ruidoAm = c.createGain();
    this.ruidoAm.gain.value = 0.08;
    this.modProf = c.createGain();

    this.admBp = c.createBiquadFilter();
    this.admBp.type = "bandpass";
    this.admBp.Q.value = 1.2;
    this.admGain = c.createGain();
    this.admGain.gain.value = 0;

    const traqHp = c.createBiquadFilter();
    traqHp.type = "highpass";
    traqHp.frequency.value = 3500;
    this.traqAm = c.createGain();
    this.traqAm.gain.value = 0;
    this.traqProf = c.createGain();

    this.zumbGain = c.createGain();
    this.zumbGain.gain.value = 0;

    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -10;
    this.comp.knee.value = 6;
    this.comp.ratio.value = 12;
    this.comp.attack.value = 0.003;
    this.comp.release.value = 0.15;
    this.salida = c.createGain();
    this.salida.gain.value = 0.9;

    this.osc.connect(this.pre);
    this.ruido.connect(this.ruidoBp).connect(this.ruidoAm).connect(this.pre);
    this.mod.connect(this.modProf).connect(this.ruidoAm.gain);
    this.pre.connect(this.shaper).connect(this.graves).connect(this.res1).connect(this.res2).connect(this.lp).connect(this.motor).connect(this.comp);
    this.ruido.connect(this.admBp).connect(this.admGain).connect(this.comp);
    this.ruido.connect(traqHp).connect(this.traqAm).connect(this.comp);
    this.mod.connect(this.traqProf).connect(this.traqAm.gain);
    this.zumbido.connect(this.zumbGain).connect(this.comp);
    this.comp.connect(this.salida).connect(c.destination);

    this.configurar(this.t);
    this.osc.start();
    this.mod.start();
    this.zumbido.start();
    this.ruido.start();
  }

  configurar(t: Timbre) {
    this.t = t;
    const { forma, envolvente } = ondasDe(t);
    this.osc.setPeriodicWave(this.ctx.createPeriodicWave(forma.real, forma.imag));
    this.mod.setPeriodicWave(this.ctx.createPeriodicWave(envolvente.real, envolvente.imag));
    const curva = new Float32Array(1024);
    const k = t.distorsion;
    for (let i = 0; i < curva.length; i++) {
      const x = (i / (curva.length - 1)) * 2 - 1;
      curva[i] = Math.tanh(k * x) / Math.tanh(k);
    }
    this.shaper.curve = curva;
    this.graves.gain.value = t.graves;
    this.res1.frequency.value = t.res;
    this.res2.frequency.value = t.res2;
  }

  actualizar(p: { rpm: number; rpmN: number; carga: number; kmh: number; cortando: boolean }) {
    const t = this.t;
    const ahora = this.ctx.currentTime;
    const fija = (param: AudioParam, v: number, tc = 0.025) => param.setTargetAtTime(v, ahora, tc);
    // Al ralentí el motor no gira redondo: una deriva aleatoria suavizada (más en el V2 y en los monos).
    this.deriva = this.deriva * 0.85 + (Math.random() - 0.5) * 0.6;
    const flojo = Math.pow(1 - Math.min(1, p.rpmN * 2.5), 2);
    const fCiclo = (p.rpm / 60 / (t.tiempos === 4 ? 2 : 1)) * (1 + t.irregular * flojo * this.deriva);
    fija(this.osc.frequency, fCiclo, 0.012);
    fija(this.mod.frequency, fCiclo, 0.012);
    const fDisparo = fCiclo * t.disparos.length;
    fija(this.pre.gain, 0.5 + 1.1 * p.carga);
    fija(this.lp.frequency, Math.min(12000, Math.max(300, t.lp * (0.35 + 0.65 * p.carga) * (0.55 + 0.7 * p.rpmN))));
    fija(this.ruidoBp.frequency, Math.min(6000, 250 + fDisparo * t.ruidoMult));
    fija(this.modProf.gain, t.ruido * (0.4 + 0.8 * p.carga));
    fija(this.admBp.frequency, 500 + 1600 * p.rpmN);
    fija(this.admGain.gain, t.admision * p.carga * (0.2 + p.rpmN) * 0.5);
    fija(this.traqProf.gain, t.traqueteo * (0.3 + 0.5 * p.rpmN) * 0.5);
    fija(this.zumbido.frequency, t.zumbidoVel ? 60 + p.kmh * 9 : fCiclo * t.zumbidoMult);
    fija(this.zumbGain.gain, t.zumbido * (0.2 + p.rpmN) * 0.3);
    // El corte de encendido (limitador o cambio) se oye como un hueco seco.
    const vol = t.volumen * (p.cortando ? 0.3 : 0.45 + 0.55 * p.carga) * (0.75 + 0.35 * p.rpmN);
    fija(this.motor.gain, vol, p.cortando ? 0.006 : 0.03);
  }

  /** Petardeo por el escape al cortar gas arriba de vueltas. Devuelve cuántos ha soltado. */
  petardeo(fuerza: number) {
    const n = Math.round(Math.random() * 3 * this.t.petardeo * fuerza);
    for (let i = 0; i < n; i++) this.pop(this.ctx.currentTime + 0.05 + Math.random() * 0.6, 0.5 + Math.random() * 0.5 * fuerza);
    return n;
  }

  cambio(subida: boolean) {
    if (subida && Math.random() < this.t.petardeo * 0.5) this.pop(this.ctx.currentTime + 0.01, 0.35);
  }

  pop(cuando: number, fuerza: number) {
    if (this.pops > 8) return;
    this.pops++;
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.chasquido;
    src.playbackRate.value = 0.6 + Math.random() * 0.9;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = this.t.res * (1 + Math.random() * 2);
    bp.Q.value = 0.8;
    const g = c.createGain();
    g.gain.value = fuerza * this.t.volumen * 1.4;
    src.connect(bp).connect(g).connect(this.comp);
    src.onended = () => {
      this.pops--;
      src.disconnect();
      bp.disconnect();
      g.disconnect();
    };
    src.start(cuando);
  }

  encender() {
    this.salida.gain.setTargetAtTime(0.9, this.ctx.currentTime, 0.05);
    void this.ctx.resume().catch(() => undefined);
  }

  apagar() {
    this.salida.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
    window.setTimeout(() => {
      if (this.ctx.state === "running" && this.salida.gain.value < 0.05) void this.ctx.suspend().catch(() => undefined);
    }, 200);
  }

  cerrar() {
    try {
      this.osc.stop();
      this.mod.stop();
      this.zumbido.stop();
      this.ruido.stop();
    } catch {
      // Ya parados.
    }
    this.salida.disconnect();
    void this.ctx.close().catch(() => undefined);
  }
}

type Particula = { x: number; y: number; vx: number; vy: number; vida: number; color: string; tam: number };

// Arco del cuentavueltas: f va de 0 (aguja a -120º) a 1 (+120º).
function punto(f: number, r: number) {
  const a = ((-120 + f * 240 - 90) * Math.PI) / 180;
  return [100 + Math.cos(a) * r, 100 + Math.sin(a) * r] as const;
}
function arco(f0: number, f1: number, r: number) {
  const [x0, y0] = punto(f0, r);
  const [x1, y1] = punto(f1, r);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 ${(f1 - f0) * 240 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}

/**
 * El juego de «En boxes» para hacer tiempo. Elige tu moto, mantén «Dale gas» y acelera: la velocidad es lo que manda
 * y las vueltas salen de la velocidad y la marcha (con el embrague patinando al salir). El cambio es automático y al
 * subir de marcha caen las vueltas, no la velocidad. Al soltar gas solo frena el motor y el aire, poco a poco. En la
 * zona roja escupe chispas y llamas, y en la marcha más larga rebota en el corte. Suena (sintetizado en el móvil) y
 * vibra distinto con cada tipo de moto. La rueda del caballete se puede girar con el dedo. Guarda tu punta por moto.
 */
export function BoxesInteractivo() {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const rueda = useRef<SVGGElement>(null);
  const aguja = useRef<SVGGElement>(null);
  const escena = useRef<HTMLDivElement>(null);
  const gas = useRef(false);
  const estado = useRef({
    v: 0,
    rpm: MOTOS.deportiva.ralenti,
    thr: 0,
    marcha: 1,
    angulo: 0,
    giro: 0,
    arrastre: null as null | { a: number; t: number },
    particulas: [] as Particula[],
    cambio: 0,
    limitador: 0,
  });
  const tipoRef = useRef<Tipo>("deportiva");
  const arrastreRef = useRef(arrastreDe(MOTOS.deportiva));
  const mejores = useRef<Partial<Record<Tipo, number>>>({});
  const sonidoRef = useRef(true);
  const motorRef = useRef<MotorSonoro | null>(null);
  const [tipo, setTipo] = useState<Tipo>("deportiva");
  const [sonido, setSonido] = useState(true);
  const [marcha, setMarcha] = useState("1");
  const [kmh, setKmh] = useState(0);
  const [record, setRecord] = useState(0);
  const [enRoja, setEnRoja] = useState(false);

  const moto = MOTOS[tipo];

  useEffect(() => {
    // Lo guardado en el móvil: la moto elegida, el sonido y la punta de cada moto.
    try {
      for (const t of ORDEN) mejores.current[t] = Number(localStorage.getItem(claveRecord(t)) ?? "0") || 0;
      const antiguo = Number(localStorage.getItem("jauria-boxes-record") ?? "0") || 0;
      if (antiguo && !mejores.current.deportiva) mejores.current.deportiva = antiguo;
      const guardada = localStorage.getItem(CLAVE_MOTO) as Tipo | null;
      if (guardada && guardada in MOTOS) {
        tipoRef.current = guardada;
        arrastreRef.current = arrastreDe(MOTOS[guardada]);
        estado.current.rpm = MOTOS[guardada].ralenti;
        setTipo(guardada);
      }
      if (localStorage.getItem(CLAVE_SONIDO) === "0") {
        sonidoRef.current = false;
        setSonido(false);
      }
    } catch {
      // Sin almacenamiento: no se recuerda nada.
    }
    setRecord(mejores.current[tipoRef.current] ?? 0);

    const sinMovimiento = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const ctx = lienzo.current?.getContext("2d");
    const e = estado.current;
    let antes = performance.now();
    let id = 0;
    let ultimoAviso = 0;
    let gasAntes = false;
    let soltado = -Infinity;

    const llamarada = (n: number) => {
      const c = lienzo.current;
      if (!c) return;
      for (let i = 0; i < n * 6; i++) {
        e.particulas.push({ x: c.width * 0.08, y: c.height * 0.72, vx: -(80 + Math.random() * 200), vy: -30 + Math.random() * 60, vida: 0.8, color: Math.random() < 0.5 ? "#ff7a1a" : "#ffd23f", tam: 3 + Math.random() * 5 });
      }
    };

    const paso = (ahora: number) => {
      const dt = Math.min(0.05, (ahora - antes) / 1000);
      antes = ahora;
      const m = MOTOS[tipoRef.current];
      const dando = gas.current;

      // El puño no pasa de 0 a 1 de golpe.
      e.thr += ((dando ? 1 : 0) - e.thr) * (1 - Math.exp(-dt / (dando ? 0.09 : 0.06)));
      const enCambio = ahora - e.cambio < CORTE_CAMBIO_MS;
      if (e.rpm >= m.corte - 25) e.limitador = ahora;
      const cortando = ahora - e.limitador < 65;

      // Vueltas a partir de la velocidad y la relación (o el variador), con el embrague patinando al salir.
      let factor: number;
      let objetivo: number;
      let acoplado: boolean;
      if (m.cvt) {
        const { banda, embrague, corto, largo } = m.cvt;
        if (e.thr > 0.05) {
          objetivo = Math.max(m.ralenti + (banda - m.ralenti) * e.thr, (e.v / largo) * 1000);
          acoplado = true;
        } else {
          const r = (e.v / largo) * 1000;
          acoplado = r > embrague;
          objetivo = acoplado ? r : m.ralenti;
        }
        const des = Math.min(largo, Math.max(corto, (e.v / Math.max(e.rpm, 1)) * 1000));
        factor = corto / des;
      } else {
        const des = m.desarrollo[e.marcha - 1]!;
        const rpmRueda = (e.v / des) * 1000;
        factor = m.desarrollo[0]! / des;
        acoplado = rpmRueda > m.ralenti * 1.1;
        objetivo = e.thr > 0.05 ? Math.max(rpmRueda, m.ralenti + (m.arranque - m.ralenti) * e.thr) : Math.max(rpmRueda, m.ralenti);
      }
      if (cortando) objetivo -= m.corte * 0.025;
      objetivo = Math.min(objetivo, m.corte);
      e.rpm += (objetivo - e.rpm) * (1 - Math.exp(-dt * 13));

      // Fuerzas: el par empuja; sin gas, solo retiene el motor y frena el aire. Así un cambio apenas cuesta velocidad.
      const carga = enCambio || cortando ? 0 : e.thr;
      const empuje = m.empuje * parDe(m, e.rpm) * carga * factor;
      const retencion = acoplado ? m.freno * (e.rpm / m.corte) * factor * (1 - e.thr) : 0;
      const aire = arrastreRef.current * e.v * e.v + (e.v > 0.1 ? ROCE : 0);
      e.v = Math.max(0, e.v + (empuje - retencion - aire) * dt);
      if (!dando && e.v < 2) e.v = Math.max(0, e.v - 4 * dt);

      // Cambio automático: sube al llegar al corte; baja cuando las vueltas se caen.
      if (!m.cvt) {
        const n = m.desarrollo.length;
        if (dando && e.rpm >= m.corte - 60 && e.marcha < n && ahora - e.cambio > 250) {
          e.marcha += 1;
          e.cambio = ahora;
          vibrar(m.vibra.cambio);
          motorRef.current?.cambio(true);
        } else if (e.marcha > 1 && ahora - e.cambio > 400) {
          const rpmAhora = (e.v / m.desarrollo[e.marcha - 1]!) * 1000;
          const rpmAbajo = (e.v / m.desarrollo[e.marcha - 2]!) * 1000;
          const umbral = dando ? m.arranque * 0.85 : m.ralenti + (m.roja - m.ralenti) * 0.28;
          if (rpmAhora < umbral && rpmAbajo < m.roja * 0.85) {
            e.marcha -= 1;
            e.cambio = ahora;
            motorRef.current?.cambio(false);
          }
        }
        if (!dando && e.v < 3) e.marcha = 1;
      }

      const velocidad = Math.round(e.v);
      const roja = e.rpm > m.roja;
      if (roja && dando && ahora - ultimoAviso > m.vibra.rojaCada) {
        ultimoAviso = ahora;
        vibrar(m.vibra.roja);
      }
      const rpmN = Math.max(0, Math.min(1, (e.rpm - m.ralenti) / (m.corte - m.ralenti)));

      // Sonido y petardeos al cortar gas arriba de vueltas.
      const motor = motorRef.current;
      if (motor) {
        motor.actualizar({ rpm: e.rpm, rpmN, carga, kmh: e.v, cortando: cortando || enCambio });
        if (gasAntes && !dando && rpmN > 0.5) llamarada(motor.petardeo(rpmN));
        else if (!dando && ahora - soltado < 1500 && rpmN > 0.45 && Math.random() < dt * 4 * m.timbre.petardeo) llamarada(motor.petardeo(rpmN * 0.5));
      }
      if (gasAntes && !dando) soltado = ahora;
      gasAntes = dando;

      // La rueda: gira con la moto y con lo que le dé el dedo, que se va frenando poco a poco.
      if (!e.arrastre) e.giro *= Math.pow(0.35, dt);
      e.angulo += (e.giro + e.v * 9) * dt;
      rueda.current?.setAttribute("transform", `rotate(${(e.angulo % 360).toFixed(1)} 100 92)`);
      const maxRpm = Math.ceil(m.corte / 1000) * 1000;
      aguja.current?.setAttribute("transform", `rotate(${(-120 + (e.rpm / maxRpm) * 240).toFixed(1)} 100 100)`);

      // Chispas y llamas por el escape en la zona roja (o al dar gas fuerte), y chispas si se gira la rueda muy rápido.
      const c = lienzo.current;
      if (ctx && c) {
        const ancho = c.width;
        const alto = c.height;
        if (dando && (roja || Math.random() < 0.3 * e.thr)) {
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

      escena.current?.style.setProperty("--temblor", roja && !sinMovimiento ? `${(Math.random() - 0.5) * 3}px` : "0px");
      setMarcha(m.cvt ? "A" : String(e.marcha));
      setKmh(velocidad);
      setEnRoja(roja);
      const t = tipoRef.current;
      if (velocidad > (mejores.current[t] ?? 0)) {
        mejores.current[t] = velocidad;
        setRecord(velocidad);
        try {
          localStorage.setItem(claveRecord(t), String(velocidad));
        } catch {
          // Sin almacenamiento.
        }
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
    // Con la pestaña oculta no se mueve nada: que tampoco suene.
    const visibilidad = () => {
      const motor = motorRef.current;
      if (!motor) return;
      if (document.hidden) void motor.ctx.suspend().catch(() => undefined);
      else if (sonidoRef.current) motor.encender();
    };
    ajustar();
    window.addEventListener("resize", ajustar);
    document.addEventListener("visibilitychange", visibilidad);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("resize", ajustar);
      document.removeEventListener("visibilitychange", visibilidad);
      motorRef.current?.cerrar();
      motorRef.current = null;
    };
  }, []);

  // El sonido solo puede arrancar con un toque (lo exige el iPhone).
  const arrancarSonido = () => {
    if (!sonidoRef.current) return;
    let motor = motorRef.current;
    if (!motor) {
      try {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        motor = new MotorSonoro(new AC());
        motor.configurar(MOTOS[tipoRef.current].timbre);
        motorRef.current = motor;
      } catch {
        return;
      }
    }
    motor.encender();
  };

  const cambiarSonido = () => {
    const nuevo = !sonidoRef.current;
    sonidoRef.current = nuevo;
    setSonido(nuevo);
    try {
      localStorage.setItem(CLAVE_SONIDO, nuevo ? "1" : "0");
    } catch {
      // Sin almacenamiento.
    }
    if (nuevo) arrancarSonido();
    else motorRef.current?.apagar();
  };

  const elegir = (t: Tipo) => {
    if (t === tipoRef.current) return;
    const m = MOTOS[t];
    tipoRef.current = t;
    arrastreRef.current = arrastreDe(m);
    const e = estado.current;
    e.v = 0;
    e.rpm = m.ralenti;
    e.thr = 0;
    e.marcha = 1;
    setTipo(t);
    setRecord(mejores.current[t] ?? 0);
    try {
      localStorage.setItem(CLAVE_MOTO, t);
    } catch {
      // Sin almacenamiento.
    }
    motorRef.current?.configurar(m.timbre);
    arrancarSonido();
    vibrar(m.vibra.gas);
  };

  // Girar la rueda con el dedo: el ángulo del dedo respecto al centro, y al soltar sigue con la velocidad que llevaba.
  const anguloDe = (ev: React.PointerEvent<SVGSVGElement>) => {
    const r = ev.currentTarget.getBoundingClientRect();
    return (Math.atan2(ev.clientY - (r.top + r.height * 0.46), ev.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
  };

  const darGas = () => {
    if (!gas.current) vibrar(MOTOS[tipoRef.current].vibra.gas);
    gas.current = true;
    arrancarSonido();
  };
  const soltarGas = () => (gas.current = false);

  const miles = Math.ceil(moto.corte / 1000);

  return (
    // Dejar el dedo pulsado no saca la lupa, el menú del móvil ni la selección de texto (en el iPhone, sobre todo).
    <div
      ref={escena}
      onContextMenu={(ev) => ev.preventDefault()}
      className="relative flex w-full max-w-md flex-col items-center select-none [-webkit-touch-callout:none] [-webkit-tap-highlight-color:transparent]"
      style={{ transform: "translateX(var(--temblor, 0px))" }}
    >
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

      {/* Cuentavueltas (con la escala de cada moto), marcha y velocidad */}
      <div className="relative -mt-4 flex items-center gap-4">
        <svg viewBox="0 0 200 150" className="w-52" aria-hidden="true">
          <path d={arco(0, 1, 70)} fill="none" stroke="#2a2421" strokeWidth="14" strokeLinecap="round" />
          <path d={arco(moto.roja / (miles * 1000), 1, 70)} fill="none" stroke="#ef4444" strokeWidth="14" strokeLinecap="round" />
          {Array.from({ length: miles + 1 }, (_, i) => {
            const f = i / miles;
            const [x1, y1] = punto(f, 54);
            const [x2, y2] = punto(f, 61);
            const [xt, yt] = punto(f, 43);
            const rojo = i * 1000 >= moto.roja;
            return (
              <g key={i}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={rojo ? "#ef4444" : "#cdc6bf"} strokeWidth="2.5" />
                {miles <= 10 || i % 2 === 0 ? (
                  <text x={xt} y={yt + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill={rojo ? "#f87171" : "#a8a29e"}>
                    {i}
                  </text>
                ) : null}
              </g>
            );
          })}
          <g ref={aguja}>
            <line x1="100" y1="100" x2="100" y2="40" stroke="var(--primary)" strokeWidth="4" strokeLinecap="round" />
          </g>
          <circle cx="100" cy="100" r="8" fill="#cdc6bf" />
          <text x="100" y="140" textAnchor="middle" fontSize="11" fill="#a8a29e" fontWeight="700">
            ×1000 rpm
          </text>
        </svg>
        <div className="text-left" aria-live="off">
          <p className="text-sm font-bold tracking-widest text-muted-foreground uppercase">{moto.cvt ? "Automático" : "Marcha"}</p>
          <p className={`titular text-6xl leading-none ${enRoja ? "text-red-400" : "text-primary"}`}>{marcha}</p>
          <p className="mt-1 text-2xl font-black tabular-nums">
            {kmh} <span className="text-base text-muted-foreground">km/h</span>
          </p>
        </div>
      </div>

      <button
        type="button"
        onPointerDown={(ev) => {
          ev.preventDefault();
          ev.currentTarget.setPointerCapture(ev.pointerId);
          darGas();
        }}
        onPointerUp={soltarGas}
        onPointerCancel={soltarGas}
        onLostPointerCapture={soltarGas}
        onKeyDown={(ev) => {
          if (ev.key === " " || ev.key === "Enter") darGas();
        }}
        onKeyUp={soltarGas}
        onContextMenu={(ev) => ev.preventDefault()}
        className={`mt-5 flex h-20 w-full touch-none items-center justify-center gap-3 rounded-3xl text-2xl font-black uppercase select-none [-webkit-touch-callout:none] transition-colors ${
          enRoja ? "bg-red-500 text-white shadow-[0_0_50px_-5px_#ef4444]" : "bg-primary text-primary-foreground shadow-[0_0_40px_-10px_var(--primary)]"
        }`}
      >
        <Flame className="size-8" />
        Dale gas
      </button>
      <p className="mt-2 text-muted-foreground">Mantén pulsado para acelerar. Gira la rueda con el dedo.</p>

      <div className="mt-3 flex w-full items-center justify-between gap-3">
        <button
          type="button"
          onClick={cambiarSonido}
          aria-pressed={sonido}
          className="flex min-h-12 items-center gap-2 rounded-2xl border border-input px-4 text-lg font-bold"
        >
          {sonido ? <Volume2 className="size-6 text-primary" /> : <VolumeX className="size-6 text-muted-foreground" />}
          Sonido: {sonido ? "sí" : "no"}
        </button>
        <p className="font-semibold">
          Tu punta: <span className="text-primary">{record} km/h</span>
        </p>
      </div>

      <fieldset className="mt-5 w-full">
        <legend className="mb-2 text-lg font-bold">Elige tu moto</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ORDEN.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => elegir(t)}
              aria-pressed={t === tipo}
              className={`flex min-h-14 items-center gap-2 rounded-2xl border-2 px-3 text-left text-base font-bold transition-colors ${
                t === tipo ? "border-primary bg-primary/15 text-primary" : "border-input"
              }`}
            >
              <IconoMoto tipo={t} className="size-8 shrink-0" />
              {MOTOS[t].nombre}
            </button>
          ))}
        </div>
        <p className="mt-2 text-muted-foreground">
          {moto.nombre}: {moto.motor}, corta a {moto.corte.toLocaleString("es-ES")} rpm{moto.cvt ? ", sin marchas" : `, ${moto.desarrollo.length} marchas`}.
        </p>
      </fieldset>
    </div>
  );
}
