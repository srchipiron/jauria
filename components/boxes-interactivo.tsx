"use client";

import { useEffect, useRef, useState } from "react";
import { Flame, Timer, Trophy, Volume2, VolumeX } from "lucide-react";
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

const clave0100 = (t: Tipo) => `jauria-boxes-0100-${t}`;
/** Dónde está la punta del escape dentro de la escena (fracción del ancho y del alto): de ahí salen las llamas. */
const ESCAPE = { x: 0.9, y: 0.67 };
const SEGMENTOS = 24;

const segundos = (s: number) => s.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * El juego de «En boxes» para hacer tiempo. Elige tu moto, mantén «Dale gas» y acelera: la velocidad es lo que manda
 * y las vueltas salen de la velocidad y la marcha (con el embrague patinando al salir). El cambio es automático y al
 * subir de marcha caen las vueltas, no la velocidad. Al soltar gas solo frena el motor y el aire, poco a poco. En la
 * zona roja escupe chispas y llamas por el escape, y en la marcha más larga rebota en el corte. Suena (sintetizado en
 * el móvil) y vibra distinto con cada tipo de moto. La rueda se puede girar con el dedo. Reto: de 0 a 100 km/h, con el
 * mejor tiempo y la punta guardados por moto en el propio móvil.
 */
export function BoxesInteractivo() {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const rueda = useRef<SVGGElement>(null);
  const radios = useRef<SVGGElement>(null);
  const borron = useRef<SVGCircleElement>(null);
  const piloto = useRef<SVGRectElement>(null);
  const barra = useRef<HTMLDivElement>(null);
  const luces = useRef<HTMLDivElement>(null);
  const puno = useRef<HTMLSpanElement>(null);
  const rpmTexto = useRef<HTMLSpanElement>(null);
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
    crono: null as null | number,
    cronoHecho: false,
    puntaAlDar: 0,
  });
  const tipoRef = useRef<Tipo>("deportiva");
  const arrastreRef = useRef(arrastreDe(MOTOS.deportiva));
  const mejores = useRef<Partial<Record<Tipo, number>>>({});
  const mejores0100 = useRef<Partial<Record<Tipo, number>>>({});
  const sonidoRef = useRef(true);
  const motorRef = useRef<MotorSonoro | null>(null);
  const [tipo, setTipo] = useState<Tipo>("deportiva");
  const [sonido, setSonido] = useState(true);
  const [marcha, setMarcha] = useState("1");
  const [kmh, setKmh] = useState(0);
  const [record, setRecord] = useState(0);
  const [enRoja, setEnRoja] = useState(false);
  const [crono, setCrono] = useState<number | null>(null);
  const [ultimo0100, setUltimo0100] = useState<number | null>(null);
  const [mejor0100, setMejor0100] = useState<number | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; id: number } | null>(null);

  const moto = MOTOS[tipo];

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 2600);
    return () => clearTimeout(t);
  }, [aviso]);

  useEffect(() => {
    // Lo guardado en el móvil: la moto elegida, el sonido, la punta y el mejor 0-100 de cada moto.
    try {
      for (const t of ORDEN) {
        mejores.current[t] = Number(localStorage.getItem(claveRecord(t)) ?? "0") || 0;
        const m = Number(localStorage.getItem(clave0100(t)) ?? "0");
        if (m > 0) mejores0100.current[t] = m;
      }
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
    setMejor0100(mejores0100.current[tipoRef.current] ?? null);

    const sinMovimiento = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const ctx = lienzo.current?.getContext("2d");
    const e = estado.current;
    let antes = performance.now();
    let id = 0;
    let ultimoAviso = 0;
    let gasAntes = false;
    let soltado = -Infinity;
    let ancho = 0;
    let alto = 0;

    const escape = () => ({ x: ancho * ESCAPE.x, y: alto * ESCAPE.y });
    const llamarada = (n: number) => {
      const { x, y } = escape();
      for (let i = 0; i < n * 6; i++) {
        e.particulas.push({ x, y, vx: 80 + Math.random() * 200, vy: -30 + Math.random() * 50, vida: 0.8, color: Math.random() < 0.5 ? "#ff7a1a" : "#ffd23f", tam: 3 + Math.random() * 5 });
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
        // Sube en cuanto toca el corte (el limitador baja las vueltas un pelo: no hay que esperar a que pase justo del corte).
        if (dando && (e.rpm >= m.corte - 150 || cortando) && e.marcha < n && ahora - e.cambio > 250) {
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

      // Reto 0-100: el reloj arranca al salir parado con gas y se para a 100. Soltar antes lo anula.
      const t = tipoRef.current;
      if (e.v < 0.5 && !dando) {
        e.crono = null;
        e.cronoHecho = false;
      }
      if (dando && e.crono === null && !e.cronoHecho && e.v < 1) e.crono = ahora;
      if (e.crono !== null && !e.cronoHecho) {
        if (!dando) e.crono = null;
        else if (e.v >= 100) {
          const s = Math.round((ahora - e.crono) / 100) / 10;
          e.cronoHecho = true;
          e.crono = null;
          setUltimo0100(s);
          const antes0100 = mejores0100.current[t];
          if (!antes0100 || s < antes0100) {
            mejores0100.current[t] = s;
            setMejor0100(s);
            setAviso({ texto: antes0100 ? `¡Récord! De 0 a 100 en ${segundos(s)} s` : `De 0 a 100 en ${segundos(s)} s`, id: ahora });
            vibrar([30, 40, 30]);
            try {
              localStorage.setItem(clave0100(t), String(s));
            } catch {
              // Sin almacenamiento.
            }
          }
        }
      }
      setCrono(e.crono !== null ? Math.round((ahora - e.crono) / 100) / 10 : null);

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
      if (gasAntes && !dando) {
        soltado = ahora;
        // Al soltar, si ha batido su punta en este tirón, se le cuenta.
        if ((mejores.current[t] ?? 0) > e.puntaAlDar && e.puntaAlDar > 0) setAviso({ texto: `¡Nueva punta! ${mejores.current[t]} km/h`, id: ahora });
      }
      if (!gasAntes && dando) e.puntaAlDar = Math.max(1, mejores.current[t] ?? 0);
      gasAntes = dando;

      // La rueda: gira con la moto y con lo que le dé el dedo, que se va frenando poco a poco. Deprisa, se emborrona.
      if (!e.arrastre) e.giro *= Math.pow(0.35, dt);
      e.angulo += (e.giro + e.v * 9) * dt;
      rueda.current?.setAttribute("transform", `rotate(${(e.angulo % 360).toFixed(1)} 150 112)`);
      const giroVisto = Math.min(1, (e.v * 9 + Math.abs(e.giro)) / 900);
      radios.current?.setAttribute("opacity", (1 - giroVisto * 0.75).toFixed(2));
      borron.current?.setAttribute("opacity", (giroVisto * 0.9).toFixed(2));
      // Piloto de freno: se enciende al soltar gas con la moto rodando.
      piloto.current?.setAttribute("opacity", !dando && e.v > 2 ? "1" : "0.25");

      // Cuadro: barra de vueltas, luces de cambio, vueltas en cifras y cuánto puño.
      if (barra.current) barra.current.style.clipPath = `inset(0 ${(100 - Math.min(1, e.rpm / m.corte) * 100).toFixed(1)}% 0 0)`;
      if (luces.current) {
        const desde = m.roja * 0.86;
        const encendidas = e.rpm < desde ? 0 : Math.min(5, Math.ceil(((e.rpm - desde) / (m.corte - desde)) * 5));
        const parpadea = e.rpm >= m.corte - 300 && Math.floor(ahora / 70) % 2 === 0;
        luces.current.dataset.n = parpadea ? "0" : String(encendidas);
      }
      if (rpmTexto.current) rpmTexto.current.textContent = (Math.round(e.rpm / 50) * 50).toLocaleString("es-ES");
      if (puno.current) puno.current.style.transform = `scaleY(${e.thr.toFixed(3)})`;

      // Chispas y llamas por el escape en la zona roja (o al dar gas fuerte), y chispas si se gira la rueda muy rápido.
      if (ctx && ancho) {
        const sale = escape();
        if (dando && (roja || Math.random() < 0.3 * e.thr)) {
          for (let i = 0; i < (roja ? 7 : 2); i++) {
            e.particulas.push({
              x: sale.x,
              y: sale.y,
              vx: 120 + Math.random() * 260,
              vy: -40 + Math.random() * 70,
              vida: 1,
              color: Math.random() < 0.5 ? "#ffb03c" : roja ? "#ff3c3c" : "#ffd23f",
              tam: 2 + Math.random() * (roja ? 6 : 3),
            });
          }
        }
        if (Math.abs(e.giro) > 500) {
          for (let i = 0; i < 3; i++) {
            e.particulas.push({ x: ancho * 0.5, y: alto * 0.95, vx: -60 + Math.random() * 120, vy: -(120 + Math.random() * 160), vida: 0.7, color: "#fff3c4", tam: 1.5 + Math.random() * 2 });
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

    // El lienzo de las llamas, a la resolución de la pantalla (nítido en los móviles).
    const ajustar = () => {
      const c = lienzo.current;
      if (!c || !ctx) return;
      const ppp = Math.min(2, window.devicePixelRatio || 1);
      ancho = c.clientWidth;
      alto = c.clientHeight;
      c.width = Math.round(ancho * ppp);
      c.height = Math.round(alto * ppp);
      ctx.setTransform(ppp, 0, 0, ppp, 0, 0);
    };
    // Con la pestaña oculta no se mueve nada: que tampoco suene.
    const visibilidad = () => {
      const motor = motorRef.current;
      if (!motor) return;
      if (document.hidden) void motor.ctx.suspend().catch(() => undefined);
      else if (sonidoRef.current) motor.encender();
    };
    ajustar();
    const observador = new ResizeObserver(ajustar);
    if (lienzo.current) observador.observe(lienzo.current);
    document.addEventListener("visibilitychange", visibilidad);
    return () => {
      cancelAnimationFrame(id);
      observador.disconnect();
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
    e.crono = null;
    e.cronoHecho = false;
    setTipo(t);
    setRecord(mejores.current[t] ?? 0);
    setMejor0100(mejores0100.current[t] ?? null);
    setUltimo0100(null);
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
    return (Math.atan2(ev.clientY - (r.top + r.height * 0.476), ev.clientX - (r.left + r.width * 0.55)) * 180) / Math.PI;
  };

  const darGas = () => {
    if (!gas.current) vibrar(MOTOS[tipoRef.current].vibra.gas);
    gas.current = true;
    arrancarSonido();
  };
  const soltarGas = () => (gas.current = false);

  const rojaFraccion = moto.roja / moto.corte;

  return (
    // Dejar el dedo pulsado no saca la lupa, el menú del móvil ni la selección de texto (en el iPhone, sobre todo).
    <div
      ref={escena}
      onContextMenu={(ev) => ev.preventDefault()}
      className="relative flex w-full max-w-md flex-col gap-3 text-left select-none [-webkit-touch-callout:none] [-webkit-tap-highlight-color:transparent]"
      style={{ transform: "translateX(var(--temblor, 0px))" }}
    >
      {/* El taller: la rueda trasera en el caballete, con su disco, la cadena y el escape. */}
      <div className="boxes-taller relative overflow-hidden rounded-3xl border border-white/10">
        <div className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${enRoja ? "opacity-100" : "opacity-0"} bg-[radial-gradient(circle_at_88%_66%,rgba(239,68,68,0.35),transparent_55%)]`} />
        <svg
          viewBox="0 0 300 210"
          className="relative block w-full touch-none select-none"
          role="img"
          aria-label="Rueda trasera en el caballete: gírala con el dedo"
          onPointerDown={(ev) => {
            try {
            ev.currentTarget.setPointerCapture(ev.pointerId);
          } catch {
            // Si el navegador no deja capturar el dedo, se sigue igual.
          }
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
          <defs>
            <radialGradient id="boxes-foco" cx="50%" cy="0%" r="90%">
              <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="boxes-borron" cx="50%" cy="50%" r="50%">
              <stop offset="0.25" stopColor="#3a3330" stopOpacity="0" />
              <stop offset="0.55" stopColor="#cdc6bf" stopOpacity="0.5" />
              <stop offset="0.72" stopColor="#8a817a" stopOpacity="0.3" />
              <stop offset="0.74" stopColor="#000" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="boxes-cromado" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f5f5f4" />
              <stop offset="0.5" stopColor="#78716c" />
              <stop offset="1" stopColor="#d6d3d1" />
            </linearGradient>
          </defs>
          {/* Foco del taller y suelo */}
          <rect width="300" height="210" fill="url(#boxes-foco)" />
          <ellipse cx="150" cy="201" rx="120" ry="8" fill="#000" opacity="0.55" />
          <line x1="0" y1="202" x2="300" y2="202" stroke="#ffffff14" strokeWidth="2" />

          {/* Colín y piloto de freno (encima de la rueda) */}
          <path d="M60 30 L150 24 L240 4 L250 16 L170 48 L76 56 Z" fill="var(--primary)" opacity="0.92" />
          <path d="M76 56 L170 48 L160 60 L88 66 Z" fill="#1c1917" />
          <rect ref={piloto} x="236" y="8" width="16" height="7" rx="2" fill="#ef4444" opacity="0.25" />

          {/* Caballete de taller: por detrás, levantando el basculante */}
          <path d="M66 112 V195 M66 150 L128 196 M34 197 H252" stroke="#d6d3d1" strokeWidth="7" strokeLinecap="round" fill="none" />
          <circle cx="40" cy="199" r="4" fill="#a8a29e" />
          <circle cx="246" cy="199" r="4" fill="#a8a29e" />

          <g transform="translate(15 -12)">
          {/* Basculante y cadena hacia el piñón */}
          <path d="M18 104 L150 110 L150 118 L18 116 Z" fill="#292524" />
          <path d="M26 98 L150 101 M26 122 L150 121" stroke="#a8a29e" strokeWidth="2.5" strokeDasharray="3 2" />
          <circle cx="26" cy="110" r="13" fill="#44403c" stroke="#a8a29e" strokeWidth="2" />

          {/* La rueda */}
          <g ref={rueda}>
            <circle cx="150" cy="112" r="84" fill="#0c0a09" />
            <circle cx="150" cy="112" r="79" fill="none" stroke="#1c1917" strokeWidth="10" strokeDasharray="7 5" />
            <circle cx="150" cy="112" r="62" fill="none" stroke="var(--primary)" strokeWidth="5" />
            <g ref={radios}>
              {Array.from({ length: 5 }, (_, i) => {
                const a = (i * 2 * Math.PI) / 5;
                const b = a + 0.22;
                const p = (ang: number, r: number) => `${(150 + r * Math.cos(ang)).toFixed(1)} ${(112 + r * Math.sin(ang)).toFixed(1)}`;
                return <path key={i} d={`M${p(a, 14)} L${p(a - 0.05, 60)} M${p(b, 14)} L${p(b + 0.05, 60)}`} stroke="var(--primary)" strokeWidth="5" strokeLinecap="round" />;
              })}
            </g>
            {/* Disco de freno perforado */}
            <circle cx="150" cy="112" r="38" fill="none" stroke="url(#boxes-cromado)" strokeWidth="10" />
            {Array.from({ length: 12 }, (_, i) => {
              const a = (i * Math.PI) / 6;
              return <circle key={i} cx={(150 + 38 * Math.cos(a)).toFixed(1)} cy={(112 + 38 * Math.sin(a)).toFixed(1)} r="2.2" fill="#0c0a09" />;
            })}
            <circle cx="150" cy="112" r="13" fill="#1c1917" stroke="#a8a29e" strokeWidth="3" />
          </g>
          <circle ref={borron} cx="150" cy="112" r="84" fill="url(#boxes-borron)" opacity="0" pointerEvents="none" />
          {/* Pinza de freno (no gira) y eje */}
          <path d="M176 70 Q196 84 194 104 L182 104 Q182 88 168 78 Z" fill="#b91c1c" />
          <circle cx="150" cy="112" r="5" fill="url(#boxes-cromado)" />
          </g>
          {/* Escape: sale por la derecha (por ahí salen las llamas) */}
          <path d="M120 152 Q190 152 230 132 L262 132 L262 150 L234 150 Q198 170 124 168 Z" fill="url(#boxes-cromado)" />
          <rect x="258" y="130" width="12" height="22" rx="4" fill="#1c1917" stroke="#a8a29e" strokeWidth="2" />
        </svg>
        <canvas ref={lienzo} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 size-full" />

        {/* Aviso de récord, encima de la escena */}
        {aviso ? (
          <p key={aviso.id} role="status" className="aparece absolute inset-x-3 top-3 z-20 rounded-2xl bg-black/75 px-4 py-2 text-center text-lg font-black text-amber-300 backdrop-blur">
            {aviso.texto}
          </p>
        ) : null}
      </div>

      {/* El cuadro de mandos, como la pantalla de una moto de ahora */}
      <div className="boxes-cuadro rounded-3xl border border-white/10 p-4" aria-live="off">
        <div className="flex items-center justify-between gap-2 text-xs font-bold tracking-widest text-muted-foreground uppercase">
          <span className="truncate">{moto.nombre}</span>
          <span className="shrink-0">
            <span ref={rpmTexto} className="tabular-nums">
              0
            </span>{" "}
            rpm
          </span>
        </div>
        {/* Luces de cambio y barra de vueltas por segmentos, con la zona roja de cada moto */}
        <div ref={luces} data-n="0" className="boxes-luces mt-2 flex justify-center gap-2" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((i) => (
            <span key={i} data-i={i} className="size-3 rounded-full" />
          ))}
        </div>
        <div className="relative mt-2 h-5 overflow-hidden rounded-md bg-white/[0.06]" aria-hidden="true">
          <div ref={barra} className="boxes-barra absolute inset-0" style={{ clipPath: "inset(0 100% 0 0)" }} />
          <div className="absolute inset-y-0 right-0 border-l-2 border-red-500/80 bg-red-500/15" style={{ width: `${((1 - rojaFraccion) * 100).toFixed(1)}%` }} />
          <div className="boxes-rejilla absolute inset-0" style={{ "--segmentos": SEGMENTOS } as React.CSSProperties} />
        </div>
        <div className="mt-3 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold tracking-widest text-muted-foreground uppercase">{crono !== null ? "0 a 100" : "Punta"}</p>
            <p className="text-2xl font-black tabular-nums">{crono !== null ? `${segundos(crono)} s` : `${record}`}</p>
          </div>
          <p className={`text-center leading-none font-black tabular-nums ${enRoja ? "text-red-400" : "text-foreground"}`}>
            <span className="text-7xl">{kmh}</span>
            <span className="ml-1 text-lg text-muted-foreground">km/h</span>
          </p>
          <div className="text-right">
            <p className="text-xs font-bold tracking-widest text-muted-foreground uppercase">{moto.cvt ? "Auto" : "Marcha"}</p>
            <p className={`titular text-5xl leading-none ${enRoja ? "text-red-400" : "text-primary"}`}>{marcha}</p>
          </div>
        </div>
        <p className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-2 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Timer className="size-4" />
            0 a 100: <strong className="text-foreground tabular-nums">{ultimo0100 !== null ? `${segundos(ultimo0100)} s` : "—"}</strong>
          </span>
          <span className="flex items-center gap-1.5">
            <Trophy className="size-4 text-amber-400" />
            Mejor: <strong className="text-amber-300 tabular-nums">{mejor0100 !== null ? `${segundos(mejor0100)} s` : "—"}</strong>
          </span>
        </p>
      </div>

      {/* El puño: mantener pulsado. Se llena según cuánto gas lleva. */}
      <button
        type="button"
        onPointerDown={(ev) => {
          ev.preventDefault();
          try {
            ev.currentTarget.setPointerCapture(ev.pointerId);
          } catch {
            // Si el navegador no deja capturar el dedo, se sigue igual.
          }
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
        className={`relative flex h-24 w-full touch-none items-center justify-center gap-3 overflow-hidden rounded-3xl text-3xl font-black uppercase select-none [-webkit-touch-callout:none] transition-shadow ${
          enRoja ? "bg-red-600 text-white shadow-[0_0_60px_-5px_#ef4444]" : "bg-primary text-primary-foreground shadow-[0_0_45px_-10px_var(--primary)]"
        }`}
      >
        <span ref={puno} aria-hidden="true" className="absolute inset-0 origin-bottom bg-white/25" style={{ transform: "scaleY(0)" }} />
        <Flame className="relative size-9" />
        <span className="relative">Dale gas</span>
      </button>
      <div className="flex items-center justify-between gap-3">
        <p className="text-muted-foreground">Mantén pulsado para acelerar. Suelta y la moto sigue rodando. Gira la rueda con el dedo.</p>
        <button
          type="button"
          onClick={cambiarSonido}
          aria-pressed={sonido}
          aria-label={sonido ? "Quitar el sonido" : "Poner el sonido"}
          className="flex size-14 shrink-0 items-center justify-center rounded-2xl border border-input"
        >
          {sonido ? <Volume2 className="size-7 text-primary" /> : <VolumeX className="size-7 text-muted-foreground" />}
        </button>
      </div>

      {/* Elegir moto: todas a la vista */}
      <fieldset>
        <legend className="mb-2 text-lg font-bold">Elige tu moto</legend>
        <div className="grid grid-cols-4 gap-2">
          {ORDEN.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => elegir(t)}
              aria-pressed={t === tipo}
              className={`flex min-h-[4.5rem] flex-col items-center justify-center gap-1 rounded-2xl border-2 px-1 text-sm font-bold transition-colors ${
                t === tipo ? "border-primary bg-primary/15 text-primary" : "border-white/10 bg-white/[0.03]"
              }`}
            >
              <IconoMoto tipo={t} className="size-8" />
              {MOTOS[t].nombre}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {moto.motor}, corta a {moto.corte.toLocaleString("es-ES")} rpm{moto.cvt ? ", sin marchas" : `, ${moto.desarrollo.length} marchas`} · punta de fábrica {moto.punta} km/h.
        </p>
      </fieldset>
    </div>
  );
}
