"use client";

import { useEffect, useRef, useState } from "react";
import { Flame, Trophy, Volume2, VolumeX } from "lucide-react";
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
    empuje: 43,
    arranque: 7500,
    freno: 7,
    par: [[0, 0.55], [0.3, 0.72], [0.55, 0.9], [0.75, 1], [0.9, 0.97], [1, 0.86]],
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
    empuje: 35,
    arranque: 5000,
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
    empuje: 31,
    arranque: 4200,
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
    empuje: 25,
    arranque: 2200,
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
    empuje: 27,
    arranque: 3800,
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
    cvt: { banda: 7000, embrague: 3200, corto: 5, largo: 20 },
    punta: 160,
    empuje: 27,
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
    empuje: 33,
    arranque: 6500,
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
    empuje: 21,
    arranque: 2600,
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

const blanco = () => Math.random() * 2 - 1;

/** Un sonido corto calculado muestra a muestra (petardeo, cambio de marcha, motor de arranque). */
function sonidoCorto(c: BaseAudioContext, segundos: number, f: (s: number) => number) {
  const largo = Math.max(1, Math.floor(c.sampleRate * segundos));
  const buf = c.createBuffer(1, largo, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < largo; i++) d[i] = f(i / c.sampleRate);
  return buf;
}

/**
 * La «sala» del taller: una respuesta al impulso inventada (unos rebotes tempranos en paredes cercanas y una cola
 * corta que se va oscureciendo). Con ella el motor suena dentro de un box y no pegado a la oreja.
 */
function salaDeTaller(c: BaseAudioContext) {
  const largo = Math.floor(c.sampleRate * 0.9);
  const buf = c.createBuffer(2, largo, c.sampleRate);
  const rebotes = [0.009, 0.014, 0.021, 0.029, 0.037, 0.052];
  for (let canal = 0; canal < 2; canal++) {
    const d = buf.getChannelData(canal);
    let lp = 0;
    for (let i = 0; i < largo; i++) {
      const s = i / c.sampleRate;
      // Cuanto más tarde, más apagado (las paredes se comen los agudos).
      const a = 0.65 * Math.exp(-s / 0.25) + 0.08;
      lp += (blanco() - lp) * a;
      d[i] = lp * Math.exp(-s / 0.2) * (s < 0.004 ? s / 0.004 : 1);
    }
    for (const r of rebotes) {
      const j = Math.floor((r + canal * 0.0023) * c.sampleRate);
      if (j < largo) d[j]! += (canal ? -0.5 : 0.5) * Math.exp(-r / 0.04);
    }
  }
  return buf;
}

/** Volumen general con el sonido encendido (antes del limitador final). */
const VOLUMEN = 0.85;

/**
 * El motor sintetizado, por capas. El escape: un oscilador con la forma de un ciclo entero del motor (así un V2 suena
 * desigual, «potato», y un 4 en línea, liso), con ruido que late con cada explosión, saturación, resonancias del
 * escape y un filtro que se abre con el gas; debajo, una capa grave que da el cuerpo. La admisión (soplido que sube con
 * el gas), la mecánica (traqueteo de válvulas y cadena) y el zumbido de la transmisión. Encima, petardeos al cortar
 * gas, el «clonc» de cada cambio y el motor de arranque. Todo pasa por un compresor, una reverberación corta de taller
 * y un limitador final para que nunca sature ni dé chasquidos.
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
  private cuerpoLp: BiquadFilterNode;
  private cuerpo: GainNode;
  private ruidoBp: BiquadFilterNode;
  private ruidoAm: GainNode;
  private modProf: GainNode;
  private admBp: BiquadFilterNode;
  private admGain: GainNode;
  private traqAm: GainNode;
  private traqProf: GainNode;
  private zumbGain: GainNode;
  private bus: GainNode;
  private salida: GainNode;
  private petardos: AudioBuffer[];
  private clonc: AudioBuffer;
  private arrancador: AudioBuffer;
  private t: Timbre = MOTOS.deportiva.timbre;
  private deriva = 0;
  private pops = 0;
  private silencioHasta = 0;
  private suspender: number | undefined;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    const c = ctx;
    const ruidoBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = ruidoBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = blanco();

    // Petardeo: un golpe grave que cae de tono, el chasquido seco y una crepitación que se apaga.
    const petardo = (grave: number) =>
      sonidoCorto(c, 0.16, (s) => {
        const tono = grave * (1 - Math.min(0.6, s * 3.5));
        return 0.95 * Math.sin(2 * Math.PI * tono * s) * Math.exp(-s / 0.03) + 0.75 * blanco() * Math.exp(-s / 0.0045) + 0.28 * blanco() * Math.exp(-s / 0.04);
      });
    this.petardos = [petardo(75), petardo(105), petardo(60)];
    // El cambio: un «clonc» grave del selector y un clic metálico.
    let previo = 0;
    this.clonc = sonidoCorto(c, 0.08, (s) => {
      const n = blanco();
      const clic = (n - previo) * 0.5;
      previo = n;
      return 0.8 * Math.sin(2 * Math.PI * 135 * s) * Math.exp(-s / 0.017) + 0.6 * clic * Math.exp(-s / 0.0035) + 0.25 * Math.sin(2 * Math.PI * 2300 * s) * Math.exp(-s / 0.006);
    });
    // Motor de arranque: un zumbido eléctrico que tira a golpes (cada compresión) hasta que el motor prende.
    let fase = 0;
    this.arrancador = sonidoCorto(c, 0.5, (s) => {
      fase += (2 * Math.PI * (240 + 90 * Math.min(1, s / 0.25))) / c.sampleRate;
      const sierra = ((fase / (2 * Math.PI)) % 1) * 2 - 1;
      const golpes = 0.45 + 0.55 * Math.pow(Math.abs(Math.sin(2 * Math.PI * 6.5 * s)), 0.6);
      const env = Math.min(1, s / 0.02) * (s > 0.42 ? Math.exp(-(s - 0.42) / 0.025) : 1);
      return (0.3 * sierra + 0.18 * blanco()) * golpes * env;
    });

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
    // La saturación deja un poco de continua: fuera, para que no haya golpes sordos.
    const sinContinua = c.createBiquadFilter();
    sinContinua.type = "highpass";
    sinContinua.frequency.value = 28;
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
    this.cuerpoLp = c.createBiquadFilter();
    this.cuerpoLp.type = "lowpass";
    this.cuerpoLp.Q.value = 1.4;
    this.cuerpo = c.createGain();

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

    // Mezcla: compresor, reverberación de taller en paralelo y limitador final.
    this.bus = c.createGain();
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 8;
    comp.ratio.value = 6;
    comp.attack.value = 0.004;
    comp.release.value = 0.18;
    const sinGravesSala = c.createBiquadFilter();
    sinGravesSala.type = "highpass";
    sinGravesSala.frequency.value = 220;
    const sala = c.createConvolver();
    sala.buffer = salaDeTaller(c);
    const humedo = c.createGain();
    humedo.gain.value = 0.22;
    const mezcla = c.createGain();
    const limitador = c.createDynamicsCompressor();
    limitador.threshold.value = -3;
    limitador.knee.value = 0;
    limitador.ratio.value = 20;
    limitador.attack.value = 0.001;
    limitador.release.value = 0.08;
    this.salida = c.createGain();
    this.salida.gain.value = 0;

    this.osc.connect(this.pre);
    this.ruido.connect(this.ruidoBp).connect(this.ruidoAm).connect(this.pre);
    this.mod.connect(this.modProf).connect(this.ruidoAm.gain);
    this.pre.connect(this.shaper).connect(sinContinua).connect(this.graves).connect(this.res1).connect(this.res2).connect(this.lp).connect(this.motor).connect(this.bus);
    this.motor.connect(this.cuerpoLp).connect(this.cuerpo).connect(this.bus);
    this.ruido.connect(this.admBp).connect(this.admGain).connect(this.bus);
    this.ruido.connect(traqHp).connect(this.traqAm).connect(this.bus);
    this.mod.connect(this.traqProf).connect(this.traqAm.gain);
    this.zumbido.connect(this.zumbGain).connect(this.bus);
    this.bus.connect(comp);
    comp.connect(mezcla);
    comp.connect(sinGravesSala).connect(sala).connect(humedo).connect(mezcla);
    mezcla.connect(limitador).connect(this.salida).connect(c.destination);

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
    // Los motores de graves gordos (V2, monos de 4T) llevan más capa de cuerpo.
    this.cuerpo.gain.value = Math.max(0.15, Math.min(0.75, 0.3 + t.graves * 0.06));
  }

  actualizar(p: { rpm: number; rpmN: number; carga: number; kmh: number; cortando: boolean }) {
    const t = this.t;
    const ahora = this.ctx.currentTime;
    const fija = (param: AudioParam, v: number, tc = 0.025) => param.setTargetAtTime(v, ahora, tc);
    // Mientras suena el motor de arranque, el motor aún no ha prendido.
    const vivo = ahora < this.silencioHasta ? 0 : 1;
    // Al ralentí el motor no gira redondo: una deriva aleatoria suavizada (más en el V2 y en los monos).
    this.deriva = this.deriva * 0.85 + (Math.random() - 0.5) * 0.6;
    const flojo = Math.pow(1 - Math.min(1, p.rpmN * 2.5), 2);
    const fCiclo = (p.rpm / 60 / (t.tiempos === 4 ? 2 : 1)) * (1 + t.irregular * flojo * this.deriva);
    fija(this.osc.frequency, fCiclo, 0.012);
    fija(this.mod.frequency, fCiclo, 0.012);
    const fDisparo = fCiclo * t.disparos.length;
    fija(this.pre.gain, 0.5 + 1.1 * p.carga);
    fija(this.lp.frequency, Math.min(12000, Math.max(300, t.lp * (0.35 + 0.65 * p.carga) * (0.55 + 0.7 * p.rpmN))));
    fija(this.cuerpoLp.frequency, Math.min(900, Math.max(70, fDisparo * 1.6)));
    fija(this.ruidoBp.frequency, Math.min(6000, 250 + fDisparo * t.ruidoMult));
    fija(this.modProf.gain, t.ruido * (0.4 + 0.8 * p.carga));
    fija(this.admBp.frequency, 450 + 1700 * p.rpmN);
    fija(this.admGain.gain, vivo * t.admision * p.carga * (0.2 + p.rpmN) * 0.5);
    fija(this.traqProf.gain, vivo * (t.traqueteo + 0.03) * (0.3 + 0.5 * p.rpmN) * 0.5);
    fija(this.zumbido.frequency, t.zumbidoVel ? 60 + p.kmh * 9 : fCiclo * t.zumbidoMult);
    fija(this.zumbGain.gain, vivo * t.zumbido * (0.2 + p.rpmN) * 0.3);
    // El corte de encendido (limitador o cambio) se oye como un hueco seco.
    const vol = vivo * t.volumen * (p.cortando ? 0.3 : 0.45 + 0.55 * p.carga) * (0.75 + 0.35 * p.rpmN);
    fija(this.motor.gain, vol, p.cortando ? 0.006 : 0.03);
  }

  /** Petardeo por el escape al cortar gas arriba de vueltas. Devuelve cuántos ha soltado. */
  petardeo(fuerza: number) {
    const n = Math.round(Math.random() * 3 * this.t.petardeo * fuerza);
    for (let i = 0; i < n; i++) this.pop(this.ctx.currentTime + 0.05 + Math.random() * 0.6, 0.5 + Math.random() * 0.5 * fuerza);
    return n;
  }

  cambio(subida: boolean) {
    this.reproducir(this.clonc, this.ctx.currentTime + 0.005, (subida ? 0.55 : 0.4) * this.t.volumen, 0.9 + Math.random() * 0.2);
    if (subida && Math.random() < this.t.petardeo * 0.5) this.pop(this.ctx.currentTime + 0.02, 0.35);
  }

  /** Al tocar el corte, a veces se escapa un petardo. */
  limitador() {
    if (Math.random() < this.t.petardeo * 0.35) this.pop(this.ctx.currentTime + 0.01, 0.3);
  }

  /** Motor de arranque y el motor que prende. Devuelve los milisegundos hasta que prende. */
  arrancar() {
    const ahora = this.ctx.currentTime;
    this.silencioHasta = ahora + 0.4;
    this.motor.gain.cancelScheduledValues(ahora);
    this.motor.gain.setTargetAtTime(0, ahora, 0.01);
    this.reproducir(this.arrancador, ahora + 0.01, 0.55, 1);
    return 400;
  }

  pop(cuando: number, fuerza: number) {
    if (this.pops > 8) return;
    this.pops++;
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.petardos[Math.floor(Math.random() * this.petardos.length)]!;
    src.playbackRate.value = 0.8 + Math.random() * 0.5;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = Math.min(7000, this.t.res * 2 + 1200 + Math.random() * 2500);
    const g = c.createGain();
    g.gain.value = fuerza * this.t.volumen * 1.5;
    src.connect(lp).connect(g).connect(this.bus);
    src.onended = () => {
      this.pops--;
      src.disconnect();
      lp.disconnect();
      g.disconnect();
    };
    src.start(cuando);
  }

  private reproducir(buf: AudioBuffer, cuando: number, volumen: number, velocidad: number) {
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = velocidad;
    const g = this.ctx.createGain();
    g.gain.value = volumen;
    src.connect(g).connect(this.bus);
    src.onended = () => {
      src.disconnect();
      g.disconnect();
    };
    src.start(cuando);
  }

  /** Sube el volumen poco a poco (sin chasquido) y despierta el audio si estaba dormido. */
  encender() {
    window.clearTimeout(this.suspender);
    const g = this.salida.gain;
    const ahora = this.ctx.currentTime;
    g.cancelScheduledValues(ahora);
    g.setValueAtTime(g.value, ahora);
    g.setTargetAtTime(VOLUMEN, ahora, 0.05);
    if (this.ctx.state !== "running") void this.ctx.resume().catch(() => undefined);
  }

  /** Baja el volumen poco a poco y, cuando ya no se oye, duerme el audio (no gasta batería). */
  apagar() {
    const g = this.salida.gain;
    const ahora = this.ctx.currentTime;
    g.cancelScheduledValues(ahora);
    g.setValueAtTime(g.value, ahora);
    g.setTargetAtTime(0, ahora, 0.03);
    window.clearTimeout(this.suspender);
    this.suspender = window.setTimeout(() => {
      if (this.ctx.state === "running") void this.ctx.suspend().catch(() => undefined);
    }, 250);
  }

  cerrar() {
    window.clearTimeout(this.suspender);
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

type Particula = { x: number; y: number; vx: number; vy: number; vida: number; color: string; tam: number; humo?: boolean };
type Linea = { x: number; y: number; l: number };

const clave0100 = (t: Tipo) => `jauria-boxes-0100-${t}`;
/** Dónde está la punta del escape dentro de la escena (fracción del ancho y del alto): de ahí salen las llamas. */
const ESCAPE = { x: 0.9, y: 0.67 };
const MAX_PARTICULAS = 320;
/** Como mucho unos 60 fotogramas por segundo, también en las pantallas de 120 Hz (gasta menos batería). */
const MS_FOTOGRAMA = 1000 / 64;

const segundos = (s: number) => s.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// El cuentavueltas: un arco ancho de 140º con el centro muy abajo, para dejar sitio a la velocidad en medio.
const CV = { cx: 150, cy: 160, r: 134, desde: 200, arco: 140 };
const puntoCV = (f: number, r = CV.r) => {
  const a = ((CV.desde + CV.arco * f) * Math.PI) / 180;
  return { x: CV.cx + r * Math.cos(a), y: CV.cy + r * Math.sin(a) };
};
const arcoCV = (f0: number, f1: number, r = CV.r) => {
  const a = puntoCV(f0, r);
  const b = puntoCV(f1, r);
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)} A${r} ${r} 0 0 1 ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
};

/** Las marcas del cuentavueltas de una moto: cada 1.000 rpm, con número cada 1.000 o cada 2.000 si corta muy alto. */
function marcasDe(m: Moto) {
  const miles = Math.floor(m.corte / 1000);
  const cada = miles > 10 ? 2 : 1;
  // Sin número pegado al final del arco: ahí está la marcha (y la zona roja ya dice dónde corta).
  return Array.from({ length: miles + 1 }, (_, i) => {
    const f = (i * 1000) / m.corte;
    return { i, f, numero: i % cada === 0 && f < 0.93, roja: i * 1000 >= m.roja };
  });
}

/**
 * El juego de «En boxes» para hacer tiempo. Elige tu moto, mantén «Dale gas» y acelera: la velocidad es lo que manda
 * y las vueltas salen de la velocidad y la marcha (con el embrague patinando al salir). El cambio es automático y al
 * subir de marcha caen las vueltas, no la velocidad. Al soltar gas solo frena el motor y el aire, poco a poco. En la
 * zona roja escupe chispas y llamas por el escape, el disco y el escape se ponen al rojo y en la marcha más larga
 * rebota en el corte. Suena (sintetizado en el móvil, por capas) y vibra distinto con cada tipo de moto. La rueda se
 * puede girar con el dedo. Reto: de 0 a 100 km/h, con el mejor tiempo y la punta guardados por moto en el propio móvil.
 *
 * Todo lo que cambia en cada fotograma (vueltas, velocidad, marcha, reloj, rueda, chispas) se escribe directamente en
 * la pantalla, sin pasar por React: así va fluido también en móviles flojos.
 */
export function BoxesInteractivo() {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const taller = useRef<HTMLDivElement>(null);
  const rueda = useRef<SVGGElement>(null);
  const radios = useRef<SVGGElement>(null);
  const borron = useRef<SVGCircleElement>(null);
  const piloto = useRef<SVGRectElement>(null);
  const discoRojo = useRef<SVGCircleElement>(null);
  const escapeRojo = useRef<SVGCircleElement>(null);
  const brillo = useRef<HTMLDivElement>(null);
  const luces = useRef<HTMLDivElement>(null);
  const puno = useRef<HTMLSpanElement>(null);
  const arco = useRef<SVGPathElement>(null);
  const puntaArco = useRef<SVGCircleElement>(null);
  const velTexto = useRef<SVGTextElement>(null);
  const rpmTexto = useRef<SVGTSpanElement>(null);
  const cronoTexto = useRef<SVGTextElement>(null);
  const cronoEtiqueta = useRef<SVGTextElement>(null);
  const marchaTexto = useRef<SVGTextElement>(null);
  const marchaCaja = useRef<SVGRectElement>(null);
  const puntaTexto = useRef<HTMLSpanElement>(null);
  const gas = useRef(false);
  const dedos = useRef(new Set<number>());
  const estado = useRef({
    v: 0,
    rpm: MOTOS.deportiva.ralenti,
    thr: 0,
    marcha: 1,
    angulo: 0,
    giro: 0,
    arrastre: null as null | { a: number; t: number },
    particulas: [] as Particula[],
    lineas: [] as Linea[],
    cambio: -Infinity,
    limitador: -Infinity,
    crono: null as null | number,
    cronoHecho: false,
    ultimo0100: null as null | number,
    puntaAlDar: 0,
    calorDisco: 0,
    calorEscape: 0,
    /** Cuándo prende el motor tras el arranque (para el acelerón de ralentí). */
    prende: 0,
  });
  const tipoRef = useRef<Tipo>("deportiva");
  const arrastreRef = useRef(arrastreDe(MOTOS.deportiva));
  const mejores = useRef<Partial<Record<Tipo, number>>>({});
  const mejores0100 = useRef<Partial<Record<Tipo, number>>>({});
  const sonidoRef = useRef(true);
  const motorRef = useRef<MotorSonoro | null>(null);
  const [tipo, setTipo] = useState<Tipo>("deportiva");
  const [sonido, setSonido] = useState(true);
  const [enRoja, setEnRoja] = useState(false);
  const [mejor0100, setMejor0100] = useState<number | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; id: number } | null>(null);
  const [arrancado, setArrancado] = useState(false);

  const moto = MOTOS[tipo];

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 2600);
    return () => clearTimeout(t);
  }, [aviso]);

  const pintarPunta = (t: Tipo) => {
    if (puntaTexto.current) puntaTexto.current.textContent = String(mejores.current[t] ?? 0);
  };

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
    pintarPunta(tipoRef.current);
    setMejor0100(mejores0100.current[tipoRef.current] ?? null);

    const sinMovimiento = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const ctx = lienzo.current?.getContext("2d");
    const e = estado.current;
    let antes = performance.now();
    let id = 0;
    let ultimoAviso = 0;
    let gasAntes = false;
    let soltado = -Infinity;
    let limitadorAntes = false;
    let rojaAntes = false;
    let marchaAntes = "";
    let cronoAntes = "";
    let velAntes = -1;
    let ancho = 0;
    let alto = 0;

    const echa = (p: Particula) => {
      if (e.particulas.length < MAX_PARTICULAS) e.particulas.push(p);
    };
    const escape = () => ({ x: ancho * ESCAPE.x, y: alto * ESCAPE.y });
    const humo = (n: number, fuerza = 1) => {
      const { x, y } = escape();
      for (let i = 0; i < n; i++) {
        echa({ x: x + 4, y: y - 2, vx: 25 + Math.random() * 60 * fuerza, vy: -8 - Math.random() * 30, vida: 1, color: "", tam: 5 + Math.random() * 6, humo: true });
      }
    };
    const llamarada = (n: number) => {
      const { x, y } = escape();
      for (let i = 0; i < n * (sinMovimiento ? 3 : 6); i++) {
        echa({ x, y, vx: 80 + Math.random() * 200, vy: -30 + Math.random() * 50, vida: 0.8, color: Math.random() < 0.5 ? "#ff7a1a" : "#ffd23f", tam: 3 + Math.random() * 5 });
      }
      if (n) humo(n * 2, 1.4);
    };

    const paso = (ahora: number) => {
      id = requestAnimationFrame(paso);
      if (ahora - antes < MS_FOTOGRAMA - 1) return;
      const dt = Math.min(0.05, (ahora - antes) / 1000);
      antes = ahora;
      const m = MOTOS[tipoRef.current];
      const dando = gas.current;

      // El puño no pasa de 0 a 1 de golpe.
      e.thr += ((dando ? 1 : 0) - e.thr) * (1 - Math.exp(-dt / (dando ? 0.09 : 0.06)));
      const enCambio = ahora - e.cambio < CORTE_CAMBIO_MS;
      if (e.rpm >= m.corte - 25) e.limitador = ahora;
      const cortando = ahora - e.limitador < 65;
      // Al prender tras el arranque, el motor da un acelerón y vuelve al ralentí.
      if (e.prende && ahora >= e.prende) {
        e.prende = 0;
        e.rpm = Math.max(e.rpm, m.ralenti * 2.3);
      }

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
      // Desembragado, el motor cae de vueltas más despacio que sube (tiene inercia): suena más de verdad.
      e.rpm += (objetivo - e.rpm) * (1 - Math.exp(-dt * (e.rpm > objetivo && !acoplado ? 6 : 13)));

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
          e.ultimo0100 = s;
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

      const velocidad = Math.round(e.v);
      const roja = e.rpm > m.roja;
      if (roja && dando && ahora - ultimoAviso > m.vibra.rojaCada) {
        ultimoAviso = ahora;
        vibrar(m.vibra.roja);
      }
      const rpmN = Math.max(0, Math.min(1, (e.rpm - m.ralenti) / (m.corte - m.ralenti)));

      // Sonido, petardeos al cortar gas arriba de vueltas y algún petardo al tocar el corte.
      const motor = motorRef.current;
      if (motor) {
        motor.actualizar({ rpm: e.rpm, rpmN, carga, kmh: e.v, cortando: cortando || enCambio });
        if (gasAntes && !dando && rpmN > 0.5) llamarada(motor.petardeo(rpmN));
        else if (!dando && ahora - soltado < 1500 && rpmN > 0.45 && Math.random() < dt * 4 * m.timbre.petardeo) llamarada(motor.petardeo(rpmN * 0.5));
        if (cortando && !limitadorAntes) motor.limitador();
      }
      limitadorAntes = cortando;
      if (gasAntes && !dando) {
        soltado = ahora;
        // Al soltar, si ha batido su punta en este tirón, se le cuenta.
        if ((mejores.current[t] ?? 0) > e.puntaAlDar && e.puntaAlDar > 0) {
          setAviso({ texto: `¡Nueva punta! ${mejores.current[t]} km/h`, id: ahora });
          vibrar([20, 30, 20]);
        }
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
      // El disco se calienta con la velocidad y el escape con el gas arriba de vueltas; se enfrían despacio.
      const calorDisco = Math.min(1, e.v / (m.punta * 0.85));
      e.calorDisco += (calorDisco - e.calorDisco) * dt * (calorDisco > e.calorDisco ? 0.35 : 0.15);
      const calorEscape = Math.min(1, rpmN * (0.4 + 0.6 * e.thr) + (roja ? 0.3 : 0));
      e.calorEscape += (calorEscape - e.calorEscape) * dt * (calorEscape > e.calorEscape ? 1.5 : 0.35);
      discoRojo.current?.setAttribute("opacity", (Math.max(0, e.calorDisco - 0.25) * 1.1).toFixed(2));
      escapeRojo.current?.setAttribute("opacity", (e.calorEscape * 0.95).toFixed(2));
      if (brillo.current) brillo.current.style.opacity = (0.12 + rpmN * (0.35 + 0.53 * e.thr)).toFixed(2);

      // Cuadro: cuentavueltas, luces de cambio, velocidad, marcha y reloj del 0 a 100.
      const fRpm = Math.min(1, e.rpm / m.corte);
      if (arco.current) arco.current.style.strokeDashoffset = (1000 * (1 - fRpm)).toFixed(1);
      if (puntaArco.current) {
        const p = puntoCV(fRpm);
        puntaArco.current.setAttribute("cx", p.x.toFixed(1));
        puntaArco.current.setAttribute("cy", p.y.toFixed(1));
      }
      if (luces.current) {
        const desde = m.roja * 0.86;
        const encendidas = e.rpm < desde ? 0 : Math.min(5, Math.ceil(((e.rpm - desde) / (m.corte - desde)) * 5));
        const parpadea = e.rpm >= m.corte - 300 && Math.floor(ahora / 70) % 2 === 0;
        luces.current.dataset.n = parpadea ? "0" : String(encendidas);
      }
      if (rpmTexto.current) rpmTexto.current.textContent = (Math.round(e.rpm / 50) * 50).toLocaleString("es-ES");
      if (velocidad !== velAntes && velTexto.current) {
        velTexto.current.textContent = String(velocidad);
        velAntes = velocidad;
      }
      const marchaVista = m.cvt ? "A" : String(e.marcha);
      if (marchaVista !== marchaAntes && marchaTexto.current) {
        marchaTexto.current.textContent = marchaVista;
        marchaAntes = marchaVista;
      }
      marchaCaja.current?.setAttribute("fill-opacity", (0.12 + 0.6 * Math.max(0, 1 - (ahora - e.cambio) / 220)).toFixed(2));
      const cronoVisto = e.crono !== null ? `${segundos(Math.round((ahora - e.crono) / 100) / 10)} s` : e.ultimo0100 !== null ? `${segundos(e.ultimo0100)} s` : "—";
      if (cronoVisto !== cronoAntes && cronoTexto.current) {
        cronoTexto.current.textContent = cronoVisto;
        cronoTexto.current.setAttribute("fill", e.crono !== null ? "#fbbf24" : "currentColor");
        if (cronoEtiqueta.current) cronoEtiqueta.current.textContent = e.crono !== null ? "0 a 100 ▸" : "0 a 100";
        cronoAntes = cronoVisto;
      }
      if (puno.current) puno.current.style.transform = `scaleY(${e.thr.toFixed(3)})`;

      // Chispas y llamas por el escape en la zona roja (o al dar gas fuerte), humo al salir y al ralentí, chispas si
      // se gira la rueda muy rápido y líneas de velocidad.
      if (ctx && ancho) {
        const sale = escape();
        const mucho = sinMovimiento ? 0.5 : 1;
        if (dando && (roja || Math.random() < 0.3 * e.thr)) {
          for (let i = 0; i < Math.ceil((roja ? 7 : 2) * mucho); i++) {
            echa({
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
        if (dando && e.v < 40 && e.thr > 0.6 && Math.random() < dt * 8 * mucho) humo(1, 1.5);
        if (!dando && rpmN < 0.12 && Math.random() < dt * (m.timbre.tiempos === 2 ? 2.5 : 0.7) * mucho) humo(1, 0.5);
        if (Math.abs(e.giro) > 500) {
          for (let i = 0; i < 3 * mucho; i++) {
            echa({ x: ancho * 0.55, y: alto * 0.93, vx: -60 + Math.random() * 120, vy: -(120 + Math.random() * 160), vida: 0.7, color: "#fff3c4", tam: 1.5 + Math.random() * 2 });
          }
        }
        ctx.clearRect(0, 0, ancho, alto);

        // Líneas de velocidad: aparecen a partir de 20 km/h y corren más cuanto más deprisa.
        if (!sinMovimiento && e.v > 20) {
          if (!e.lineas.length) {
            for (let i = 0; i < 14; i++) e.lineas.push({ x: Math.random() * ancho, y: Math.random() * alto * 0.9, l: 0.5 + Math.random() });
          }
          const fuerza = Math.min(1, (e.v - 20) / 180);
          ctx.lineWidth = 1.5;
          ctx.lineCap = "round";
          for (const l of e.lineas) {
            l.x -= (200 + e.v * 9) * dt * (ancho / 300) * l.l;
            const largo = (18 + e.v * 0.6) * l.l;
            if (l.x + largo < 0) {
              l.x = ancho + Math.random() * ancho * 0.3;
              l.y = Math.random() * alto * 0.9;
            }
            ctx.strokeStyle = `rgba(255,255,255,${(0.05 + 0.2 * fuerza * l.l).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(l.x, l.y);
            ctx.lineTo(l.x + largo, l.y);
            ctx.stroke();
          }
        }

        // Primero el humo (mezcla normal) y después el fuego (mezcla que suma luz).
        const vivas: Particula[] = [];
        for (const p of e.particulas) {
          if (p.humo) {
            p.vida -= dt * 0.75;
            p.vx *= Math.pow(0.4, dt);
            p.vy -= 12 * dt;
          } else {
            p.vida -= dt * 1.6;
            p.vy += 260 * dt;
          }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.vida > 0) vivas.push(p);
        }
        e.particulas = vivas;
        ctx.fillStyle = "#9a948e";
        for (const p of vivas) {
          if (!p.humo) continue;
          ctx.globalAlpha = p.vida * 0.16;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.tam * (2.6 - 1.6 * p.vida), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalCompositeOperation = "lighter";
        for (const p of vivas) {
          if (p.humo) continue;
          ctx.globalAlpha = p.vida;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.tam * p.vida, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
      }

      taller.current?.style.setProperty("--temblor", roja && !sinMovimiento ? `${((Math.random() - 0.5) * 3).toFixed(1)}px` : "0px");
      if (roja !== rojaAntes) {
        rojaAntes = roja;
        setEnRoja(roja);
      }
      if (velocidad > (mejores.current[t] ?? 0)) {
        mejores.current[t] = velocidad;
        pintarPunta(t);
        try {
          localStorage.setItem(claveRecord(t), String(velocidad));
        } catch {
          // Sin almacenamiento.
        }
      }
    };
    id = requestAnimationFrame(paso);

    // El lienzo de las llamas, a la resolución de la pantalla (nítido en los móviles, con tope de 2x para no gastar).
    const ajustar = () => {
      const c = lienzo.current;
      if (!c || !ctx) return;
      const ppp = Math.min(2, window.devicePixelRatio || 1);
      ancho = c.clientWidth;
      alto = c.clientHeight;
      c.width = Math.round(ancho * ppp);
      c.height = Math.round(alto * ppp);
      ctx.setTransform(ppp, 0, 0, ppp, 0, 0);
      e.lineas = [];
    };
    const soltarTodo = () => {
      dedos.current.clear();
      gas.current = false;
      e.arrastre = null;
    };
    // Con la pestaña oculta no se mueve nada: que tampoco suene ni se quede el gas pegado.
    const visibilidad = () => {
      const motor = motorRef.current;
      if (document.hidden) {
        soltarTodo();
        if (motor) void motor.ctx.suspend().catch(() => undefined);
      } else if (motor && sonidoRef.current) motor.encender();
    };
    ajustar();
    const observador = new ResizeObserver(ajustar);
    if (lienzo.current) observador.observe(lienzo.current);
    document.addEventListener("visibilitychange", visibilidad);
    window.addEventListener("blur", soltarTodo);
    window.addEventListener("pagehide", soltarTodo);
    return () => {
      cancelAnimationFrame(id);
      observador.disconnect();
      document.removeEventListener("visibilitychange", visibilidad);
      window.removeEventListener("blur", soltarTodo);
      window.removeEventListener("pagehide", soltarTodo);
      motorRef.current?.cerrar();
      motorRef.current = null;
    };
  }, []);

  /**
   * El sonido solo puede arrancar con un toque (lo exigen los móviles). Con `arranque`, suena el motor de arranque y
   * el motor prende con un acelerón; al dar gas por primera vez no, para que responda al momento.
   */
  const arrancarSonido = (arranque: boolean) => {
    if (!sonidoRef.current) return;
    let motor = motorRef.current;
    if (!motor) {
      try {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        motor = new MotorSonoro(new AC({ latencyHint: "interactive" }));
        motor.configurar(MOTOS[tipoRef.current].timbre);
        motorRef.current = motor;
      } catch {
        return;
      }
    }
    motor.encender();
    if (arranque) estado.current.prende = performance.now() + motor.arrancar();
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
    if (nuevo) arrancarSonido(estado.current.v < 1);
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
    e.ultimo0100 = null;
    e.calorDisco = 0;
    e.calorEscape = 0;
    setTipo(t);
    pintarPunta(t);
    setMejor0100(mejores0100.current[t] ?? null);
    try {
      localStorage.setItem(CLAVE_MOTO, t);
    } catch {
      // Sin almacenamiento.
    }
    motorRef.current?.configurar(m.timbre);
    arrancarSonido(true);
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
    arrancarSonido(false);
    if (!arrancado) setArrancado(true);
  };
  const soltarGas = () => (gas.current = false);
  const darGasRef = useRef(darGas);
  const soltarGasRef = useRef(soltarGas);
  darGasRef.current = darGas;
  soltarGasRef.current = soltarGas;

  // En el ordenador, la barra espaciadora da gas aunque el botón no tenga el foco (salvo escribiendo o sobre otro botón).
  useEffect(() => {
    const ajeno = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement | null;
      return !t || (t !== document.body && t.closest("input, textarea, select, button, a, [contenteditable]") !== null);
    };
    const baja = (ev: KeyboardEvent) => {
      if (ev.code !== "Space" || ajeno(ev)) return;
      ev.preventDefault();
      if (!ev.repeat) darGasRef.current();
    };
    const sube = (ev: KeyboardEvent) => {
      if (ev.code === "Space" && !ajeno(ev)) soltarGasRef.current();
    };
    window.addEventListener("keydown", baja);
    window.addEventListener("keyup", sube);
    window.addEventListener("blur", sube as unknown as EventListener);
    return () => {
      window.removeEventListener("keydown", baja);
      window.removeEventListener("keyup", sube);
      window.removeEventListener("blur", sube as unknown as EventListener);
    };
  }, []);
  // Con varios dedos en el botón, el gas sigue mientras quede alguno.
  const soltarDedo = (id: number) => {
    dedos.current.delete(id);
    if (!dedos.current.size) soltarGas();
  };

  const rojaFraccion = moto.roja / moto.corte;
  const marcas = marcasDe(moto);

  return (
    // Dejar el dedo pulsado no saca la lupa, el menú del móvil ni la selección de texto (en el iPhone, sobre todo).
    <div
      onContextMenu={(ev) => ev.preventDefault()}
      className="relative flex w-full max-w-md flex-col gap-3 text-left select-none lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-center lg:gap-x-6 lg:gap-y-3 [-webkit-touch-callout:none] [-webkit-tap-highlight-color:transparent]"
    >
      {/* El taller: la rueda trasera en el caballete, con su disco, la cadena y el escape. */}
      <div ref={taller} className="boxes-taller relative overflow-hidden rounded-3xl border border-white/10 lg:col-start-1 lg:row-span-3 lg:row-start-1" style={{ transform: "translateX(var(--temblor, 0px))" }}>
        {/* El taller se enciende con el gas (color de la marca) y se pone rojo en la zona roja. */}
        <div ref={brillo} className="boxes-brillo pointer-events-none absolute inset-0" style={{ opacity: 0.12 }} />
        <div
          className={`pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_88%_66%,rgba(239,68,68,0.45),transparent_55%)] transition-opacity duration-300 ${enRoja ? "opacity-100" : "opacity-0"}`}
        />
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
          onLostPointerCapture={() => (estado.current.arrastre = null)}
        >
          <defs>
            <radialGradient id="boxes-foco" cx="50%" cy="0%" r="95%">
              <stop offset="0" stopColor="#fff" stopOpacity="0.14" />
              <stop offset="0.6" stopColor="#fff" stopOpacity="0.03" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="boxes-borron" cx="50%" cy="50%" r="50%">
              <stop offset="0.2" stopColor="#3a3330" stopOpacity="0" />
              <stop offset="0.5" stopColor="#cdc6bf" stopOpacity="0.45" />
              <stop offset="0.76" stopColor="#8a817a" stopOpacity="0.3" />
              <stop offset="0.78" stopColor="#000" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="boxes-cromado" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fafaf9" />
              <stop offset="0.45" stopColor="#a8a29e" />
              <stop offset="0.55" stopColor="#57534e" />
              <stop offset="1" stopColor="#d6d3d1" />
            </linearGradient>
            <linearGradient id="boxes-disco" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f5f5f4" />
              <stop offset="0.5" stopColor="#78716c" />
              <stop offset="1" stopColor="#d6d3d1" />
            </linearGradient>
            <linearGradient id="boxes-titanio" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#e7e5e4" />
              <stop offset="0.3" stopColor="#a8a29e" />
              <stop offset="0.62" stopColor="#6b6f86" />
              <stop offset="0.8" stopColor="#8b6aa8" />
              <stop offset="1" stopColor="#3f3a37" />
            </linearGradient>
            <linearGradient id="boxes-goma" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#2e2926" />
              <stop offset="1" stopColor="#0c0a09" />
            </linearGradient>
            <linearGradient id="boxes-acero" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#57534e" />
              <stop offset="0.35" stopColor="#292524" />
              <stop offset="1" stopColor="#0c0a09" />
            </linearGradient>
            <linearGradient id="boxes-colin" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
              <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity="0.35" />
            </linearGradient>
            <linearGradient id="boxes-suelo" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#2a2421" />
              <stop offset="1" stopColor="#0a0908" />
            </linearGradient>
            <radialGradient id="boxes-ascua" cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#fff1c2" />
              <stop offset="0.35" stopColor="#ff8a1f" />
              <stop offset="1" stopColor="#ff3d00" stopOpacity="0" />
            </radialGradient>
            {/* Por donde va escrito el flanco del neumático (gira con la rueda) */}
            <path id="boxes-flanco" d="M150 112 m-62 0 a62 62 0 1 1 124 0 a62 62 0 1 1 -124 0" />
          </defs>

          {/* Foco del taller y el suelo */}
          <rect width="300" height="210" fill="url(#boxes-foco)" />
          <rect x="0" y="186" width="300" height="24" fill="url(#boxes-suelo)" />
          <line x1="0" y1="186" x2="300" y2="186" stroke="#fff" strokeOpacity="0.09" strokeWidth="1" />
          <ellipse cx="150" cy="190" rx="118" ry="6" fill="#000" opacity="0.6" />
          <path d="M210 196 q8 3 20 2" stroke="#fff" strokeOpacity="0.05" strokeWidth="3" strokeLinecap="round" fill="none" />

          {/* Colín: subchasis, asiento, carenado con el color de la marca y piloto de freno */}
          <path d="M0 52 L118 34 L132 42 L0 66 Z" fill="#141110" />
          <path d="M0 50 C40 42 84 36 120 32 L140 33 L134 41 C96 44 46 52 0 60 Z" fill="#1f1b19" />
          <path d="M4 52 C44 45 86 39 122 35" stroke="#fff" strokeOpacity="0.12" strokeWidth="1" strokeDasharray="2 2" fill="none" />
          <path d="M108 30 L232 4 L251 6 L243 16 L152 38 L110 40 Z" fill="var(--primary)" />
          <path d="M108 30 L232 4 L251 6 L243 16 L152 38 L110 40 Z" fill="url(#boxes-colin)" />
          <path d="M112 30 L232 5.5 L249 7" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.2" fill="none" />
          <path d="M150 27 L196 18 L190 25 L156 32 Z" fill="#0c0a09" opacity="0.55" />
          <rect ref={piloto} x="238" y="6" width="13" height="5" rx="1.5" fill="#ef4444" opacity="0.25" transform="rotate(9 244 8)" style={{ filter: "drop-shadow(0 0 4px #ef4444)" }} />
          {/* Portamatrícula */}
          <path d="M238 14 L245 45" stroke="#1c1917" strokeWidth="4" strokeLinecap="round" />
          <rect x="226" y="44" width="38" height="13" rx="1.5" fill="#f5f5f4" stroke="#1c1917" strokeWidth="1.5" />
          <rect x="226.8" y="44.8" width="4.5" height="11.4" fill="#1d4ed8" />
          <text x="247.5" y="53.6" textAnchor="middle" fontSize="6.6" fontWeight="800" fill="#1c1917">1234 JAU</text>

          {/* Basculante, cadena y piñón (por detrás de la rueda) */}
          <circle cx="44" cy="104" r="11" fill="#292524" stroke="#78716c" strokeWidth="2" />
          <circle cx="44" cy="104" r="11" fill="none" stroke="#a8a29e" strokeWidth="3" strokeDasharray="2 2.6" />
          <path d="M44 93 L165 76 M44 115 L165 124" stroke="#a8a29e" strokeWidth="3" strokeDasharray="3 1.6" />
          <path d="M38 98 C80 96 130 94 168 95 L168 106 C130 108 80 112 38 112 Z" fill="url(#boxes-acero)" stroke="#78716c" strokeWidth="1" />
          <path d="M44 100 C86 98 130 97 164 97.5" stroke="#fff" strokeOpacity="0.25" strokeWidth="1" fill="none" />
          <circle cx="44" cy="104" r="4.5" fill="url(#boxes-cromado)" />

          {/* Caballete de taller: levanta el basculante por el carrete */}
          <g stroke="#a8a29e" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M82 116 V184" strokeWidth="6" />
            <path d="M82 150 L132 184" strokeWidth="5" />
            <path d="M56 186 H212 L238 168" strokeWidth="6" />
          </g>
          <g stroke="#f5f5f4" strokeOpacity="0.6" strokeLinecap="round" fill="none" strokeWidth="1.2">
            <path d="M80.6 118 V182" />
            <path d="M58 184.6 H211" />
          </g>
          <path d="M76 110 h12 v6 h-12 z" fill="#b91c1c" />
          <rect x="232" y="160" width="14" height="10" rx="3" fill="#1c1917" transform="rotate(-34 239 165)" />
          <circle cx="60" cy="190" r="4.5" fill="#1c1917" stroke="#a8a29e" strokeWidth="1.5" />
          <circle cx="206" cy="190" r="4.5" fill="#1c1917" stroke="#a8a29e" strokeWidth="1.5" />

          <g transform="translate(15 -12)">
            {/* La rueda (gira entera) */}
            <g ref={rueda}>
              <circle cx="150" cy="112" r="72" fill="url(#boxes-goma)" />
              <circle cx="150" cy="112" r="69" fill="none" stroke="#0a0908" strokeWidth="5" strokeDasharray="6 4" />
              <circle cx="150" cy="112" r="64.5" fill="none" stroke="#fff" strokeOpacity="0.06" strokeWidth="1" />
              <text fontSize="6.2" fontWeight="800" letterSpacing="1.4" fill="#fff" fillOpacity="0.22">
                <textPath href="#boxes-flanco">JAURÍA · RACING · 190/55 ZR17 · RADIAL TUBELESS · JAURÍA · RACING · 190/55 ZR17</textPath>
              </text>
              <circle cx="150" cy="112" r="56" fill="#0c0a09" />
              <circle cx="150" cy="112" r="56" fill="none" stroke="var(--primary)" strokeWidth="4.5" />
              <circle cx="150" cy="112" r="53" fill="none" stroke="#fff" strokeOpacity="0.18" strokeWidth="0.8" />
              <g ref={radios}>
                {Array.from({ length: 5 }, (_, i) => {
                  const a = (i * 2 * Math.PI) / 5;
                  const p = (ang: number, r: number) => `${(150 + r * Math.cos(ang)).toFixed(1)} ${(112 + r * Math.sin(ang)).toFixed(1)}`;
                  return (
                    <path
                      key={i}
                      d={`M${p(a - 0.18, 12)} Q${p(a - 0.02, 34)} ${p(a - 0.12, 54)} M${p(a + 0.18, 12)} Q${p(a + 0.02, 34)} ${p(a + 0.12, 54)}`}
                      stroke="var(--primary)"
                      strokeWidth="4"
                      strokeLinecap="round"
                      fill="none"
                    />
                  );
                })}
              </g>
              {/* Disco de freno lobulado y perforado, con su araña y los flotantes */}
              <circle cx="150" cy="112" r="37" fill="none" stroke="url(#boxes-disco)" strokeWidth="2.2" strokeDasharray="7 2.7" />
              <circle cx="150" cy="112" r="32" fill="none" stroke="url(#boxes-disco)" strokeWidth="9" />
              {Array.from({ length: 18 }, (_, i) => {
                const a = (i * Math.PI) / 9;
                const r = i % 2 ? 30 : 34;
                return <circle key={i} cx={(150 + r * Math.cos(a)).toFixed(1)} cy={(112 + r * Math.sin(a)).toFixed(1)} r="1.4" fill="#0c0a09" />;
              })}
              <circle cx="150" cy="112" r="24" fill="none" stroke="#292524" strokeWidth="4" />
              {Array.from({ length: 6 }, (_, i) => {
                const a = (i * Math.PI) / 3 + 0.3;
                return <circle key={i} cx={(150 + 26.5 * Math.cos(a)).toFixed(1)} cy={(112 + 26.5 * Math.sin(a)).toFixed(1)} r="2" fill="url(#boxes-cromado)" />;
              })}
              <circle cx="150" cy="112" r="11" fill="#1c1917" stroke="#a8a29e" strokeWidth="2.5" />
              <path d="M150 105 l6 3.5 v7 l-6 3.5 l-6 -3.5 v-7 z" fill="url(#boxes-cromado)" />
            </g>
            {/* El disco al rojo cuando se ha rodado deprisa */}
            <circle ref={discoRojo} cx="150" cy="112" r="32" fill="none" stroke="#ff5a1a" strokeWidth="9" opacity="0" pointerEvents="none" style={{ mixBlendMode: "screen", filter: "drop-shadow(0 0 6px #ff5a1a)" }} />
            <circle ref={borron} cx="150" cy="112" r="72" fill="url(#boxes-borron)" opacity="0" pointerEvents="none" />
            {/* Pinza de freno (no gira) y su latiguillo */}
            <path d="M161 70 C150 56 128 52 110 58" stroke="#1c1917" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <path d="M158.7 70.9 A42 42 0 0 1 187.1 92.3 L173.0 99.8 A26 26 0 0 0 155.4 86.6 Z" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1" />
            <path d="M161 74.5 A38 38 0 0 1 183 91" stroke="#fff" strokeOpacity="0.35" strokeWidth="1.2" fill="none" />
            <circle cx="166" cy="79" r="1.6" fill="#fef2f2" opacity="0.7" />
            <circle cx="178" cy="89" r="1.6" fill="#fef2f2" opacity="0.7" />
          </g>

          {/* Escape: el tubo baja por debajo y el silencioso de titanio sale por la derecha (por ahí salen las llamas). */}
          <path d="M120 170 C150 170 176 158 200 147" stroke="#44403c" strokeWidth="8" strokeLinecap="round" fill="none" />
          <path d="M122 167.5 C150 167.5 175 156 199 144.5" stroke="#d6d3d1" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" fill="none" />
          <path d="M196 129 L256 127 Q264 127 265 134 L265 148 Q264 155 256 155 L196 153 Q190 141 196 129 Z" fill="url(#boxes-titanio)" />
          <path d="M200 132 L254 130.5" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.2" />
          <path d="M214 129 V154 M240 128 V155" stroke="#0c0a09" strokeOpacity="0.35" strokeWidth="1" />
          <ellipse cx="267" cy="141" rx="4.5" ry="10" fill="#1c1917" stroke="#a8a29e" strokeWidth="2" />
          <ellipse cx="268" cy="141" rx="2.2" ry="6" fill="#000" />
          <circle ref={escapeRojo} cx="268" cy="141" r="14" fill="url(#boxes-ascua)" opacity="0" pointerEvents="none" />
        </svg>
        <canvas ref={lienzo} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 size-full" />

        {/* Marcadores encima de la escena: la punta y el mejor 0 a 100 de esta moto, y el sonido */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 flex flex-col items-start gap-1.5 text-sm font-bold">
          <span className="rounded-md bg-black/60 px-2 py-0.5 backdrop-blur-sm">
            <span className="text-muted-foreground">Punta </span>
            <span ref={puntaTexto} className="tabular-nums">
              0
            </span>
            <span className="text-muted-foreground"> km/h</span>
          </span>
          <span className="flex items-center gap-1 rounded-md bg-black/60 px-2 py-0.5 backdrop-blur-sm">
            <Trophy className="size-3.5 text-amber-400" />
            <span className="text-muted-foreground">0-100</span>
            <span className="text-amber-300 tabular-nums">{mejor0100 !== null ? `${segundos(mejor0100)} s` : "—"}</span>
          </span>
        </div>
        <button
          type="button"
          onClick={cambiarSonido}
          aria-pressed={sonido}
          aria-label={sonido ? "Quitar el sonido" : "Poner el sonido"}
          className="absolute top-2 right-2 z-20 flex size-11 items-center justify-center rounded-full border border-white/15 bg-black/55 backdrop-blur-sm"
        >
          {sonido ? <Volume2 className="size-6 text-primary" /> : <VolumeX className="size-6 text-muted-foreground" />}
        </button>

        {/* Aviso de récord, encima de la escena */}
        {aviso ? (
          <p key={aviso.id} role="status" className="aparece absolute inset-x-3 bottom-3 z-20 rounded-2xl bg-black/80 px-4 py-2 text-center text-lg font-black text-amber-300 backdrop-blur">
            {aviso.texto}
          </p>
        ) : null}
      </div>

      {/* El cuadro de mandos, como la pantalla de una moto de ahora: cuentavueltas en arco con su zona roja. */}
      <div className={`boxes-cuadro relative rounded-3xl border px-3 pt-3 pb-2 transition-colors lg:col-start-2 lg:row-start-1 ${enRoja ? "border-red-500/60" : "border-white/10"}`} aria-live="off">
        <div ref={luces} data-n="0" className="boxes-luces flex justify-center gap-2" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((i) => (
            <span key={i} data-i={i} className="size-3 rounded-full" />
          ))}
        </div>
        <svg viewBox="0 0 300 176" className="-mt-1 block w-full" aria-hidden="true">
          <defs>
            <linearGradient id="boxes-vueltas" gradientUnits="userSpaceOnUse" x1="16" y1="0" x2="284" y2="0">
              <stop offset="0" stopColor="#22c55e" />
              <stop offset="0.45" stopColor="#a3e635" />
              <stop offset="0.68" stopColor="#facc15" />
              <stop offset="0.84" stopColor="#f97316" />
              <stop offset="1" stopColor="#ef4444" />
            </linearGradient>
          </defs>
          {/* Pista, zona roja y arco de vueltas */}
          <path d={arcoCV(0, 1)} fill="none" stroke="#ffffff10" strokeWidth="16" />
          <path d={arcoCV(rojaFraccion, 1)} fill="none" stroke="#ef4444" strokeOpacity="0.28" strokeWidth="16" />
          <path d={arcoCV(rojaFraccion, 1, CV.r + 11)} fill="none" stroke="#ef4444" strokeWidth="2.5" />
          <path
            ref={arco}
            d={arcoCV(0, 1)}
            pathLength={1000}
            fill="none"
            stroke="url(#boxes-vueltas)"
            strokeWidth="16"
            className="boxes-arco"
            style={{ strokeDasharray: "1000 1000", strokeDashoffset: 1000 }}
          />
          {marcas.map((mk) => {
            const a = puntoCV(mk.f, CV.r - 12);
            const b = puntoCV(mk.f, CV.r - (mk.numero ? 22 : 18));
            const n = puntoCV(mk.f, CV.r - 33);
            return (
              <g key={mk.i}>
                <line
                  x1={a.x.toFixed(1)}
                  y1={a.y.toFixed(1)}
                  x2={b.x.toFixed(1)}
                  y2={b.y.toFixed(1)}
                  stroke={mk.roja ? "#f87171" : "#d6d3d1"}
                  strokeWidth={mk.numero ? 2.5 : 1.5}
                  strokeOpacity={mk.numero ? 0.9 : 0.5}
                />
                {mk.numero ? (
                  <text x={n.x.toFixed(1)} y={n.y.toFixed(1)} textAnchor="middle" dominantBaseline="middle" fontSize="12" fontWeight="800" fill={mk.roja ? "#f87171" : "#a8a29e"}>
                    {mk.i}
                  </text>
                ) : null}
              </g>
            );
          })}
          <circle ref={puntaArco} r="6" fill="#fff" className="boxes-punta-arco" cx={puntoCV(0).x.toFixed(1)} cy={puntoCV(0).y.toFixed(1)} />

          {/* Velocidad en grande, vueltas debajo */}
          <text ref={velTexto} x="150" y="124" textAnchor="middle" className={`titular tabular-nums ${enRoja ? "fill-red-400" : "fill-foreground"}`} fontSize="60">
            0
          </text>
          <text x="150" y="142" textAnchor="middle" fontSize="12" fontWeight="800" letterSpacing="2" className="fill-muted-foreground">
            KM/H
          </text>
          <text x="150" y="162" textAnchor="middle" fontSize="13" fontWeight="700" className="fill-muted-foreground">
            <tspan ref={rpmTexto} className="fill-foreground tabular-nums">
              {moto.ralenti.toLocaleString("es-ES")}
            </tspan>{" "}
            rpm
          </text>

          {/* Abajo a la izquierda, el reloj del 0 a 100; a la derecha, la marcha */}
          <text ref={cronoEtiqueta} x="10" y="146" fontSize="11" fontWeight="800" letterSpacing="1.5" className="fill-muted-foreground uppercase">
            0 a 100
          </text>
          <text ref={cronoTexto} x="10" y="170" fontSize="22" fontWeight="900" className="tabular-nums" fill="currentColor">
            —
          </text>
          <rect ref={marchaCaja} x="242" y="128" width="50" height="44" rx="10" fill="var(--primary)" fillOpacity="0.12" stroke="var(--primary)" strokeWidth="2" />
          <text x="248" y="140" fontSize="9" fontWeight="800" letterSpacing="1" className="fill-muted-foreground">
            {moto.cvt ? "AUTO" : "MARCHA"}
          </text>
          <text ref={marchaTexto} x="267" y="168" textAnchor="middle" fontSize="34" className={`titular ${enRoja ? "fill-red-400" : "fill-primary"}`}>
            {moto.cvt ? "A" : "1"}
          </text>
        </svg>
      </div>

      {/* El puño: mantener pulsado. Se llena según cuánto gas lleva. En el móvil se queda abajo, a mano del pulgar. */}
      <button
        type="button"
        onPointerDown={(ev) => {
          ev.preventDefault();
          try {
            ev.currentTarget.setPointerCapture(ev.pointerId);
          } catch {
            // Si el navegador no deja capturar el dedo, se sigue igual.
          }
          dedos.current.add(ev.pointerId);
          darGas();
        }}
        onPointerUp={(ev) => soltarDedo(ev.pointerId)}
        onPointerCancel={(ev) => soltarDedo(ev.pointerId)}
        onLostPointerCapture={(ev) => soltarDedo(ev.pointerId)}
        onKeyDown={(ev) => {
          if (ev.key === " " || ev.key === "Enter") {
            ev.preventDefault();
            darGas();
          }
        }}
        onKeyUp={(ev) => {
          if (ev.key === " " || ev.key === "Enter") soltarGas();
        }}
        onBlur={soltarGas}
        onContextMenu={(ev) => ev.preventDefault()}
        className={`boxes-gas sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 lg:relative lg:bottom-auto lg:col-start-2 lg:row-start-2 flex h-20 w-full touch-none items-center justify-center gap-3 overflow-hidden rounded-3xl select-none [-webkit-touch-callout:none] transition-[background-color,box-shadow] duration-200 ${
          enRoja ? "bg-red-600 text-white shadow-[0_0_60px_-5px_#ef4444]" : "bg-primary text-primary-foreground shadow-[0_10px_45px_-10px_var(--primary)]"
        } ${arrancado ? "" : "boxes-llamada"}`}
      >
        <span ref={puno} aria-hidden="true" className="absolute inset-0 origin-bottom bg-white/25" style={{ transform: "scaleY(0)" }} />
        <Flame className="relative size-9" />
        <span className="titular relative text-4xl">Dale gas</span>
      </button>
      <p className="text-muted-foreground lg:col-start-2 lg:row-start-3 lg:self-start">
        <span className="lg:hidden">Mantén pulsado para acelerar: cambia de marcha sola. Suelta y la moto sigue rodando. Gira la rueda con el dedo.</span>
        <span className="hidden lg:inline">
          Mantén pulsado el botón o la <kbd className="rounded border border-white/20 px-1.5 font-sans text-sm font-bold text-foreground">barra espaciadora</kbd> para acelerar: cambia de marcha sola. Suelta y sigue rodando. La rueda se gira arrastrando con el ratón.
        </span>
      </p>

      {/* Elegir moto: todas a la vista */}
      <fieldset className="lg:col-span-2 lg:mt-2">
        <legend className="mb-2 text-lg font-bold">Elige tu moto</legend>
        <div className="grid grid-cols-4 gap-2 lg:grid-cols-8">
          {ORDEN.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => elegir(t)}
              aria-pressed={t === tipo}
              className={`flex min-h-[4.5rem] flex-col items-center justify-center gap-1 rounded-2xl border-2 px-1 text-sm font-bold transition-colors ${
                t === tipo ? "border-primary bg-primary/15 text-primary shadow-[0_0_24px_-8px_var(--primary)]" : "border-white/10 bg-white/[0.03]"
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
