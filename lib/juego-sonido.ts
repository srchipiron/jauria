// Sonido de «La carretera» (el juego de /mantenimiento), todo sintetizado con Web Audio: sin ficheros ni librerías.
//
// El motor es un bicilíndrico en V a 90º de cuatro tiempos: en cada ciclo (dos vueltas del cigüeñal) hay dos
// explosiones, a 0º y a 270º, así que suena desigual, «po-pom… po-pom», como una moto y no como una sirena. Cada
// ciclo se dibuja una vez como onda (`PeriodicWave`) y un oscilador la repite a vueltas / 120 veces por segundo:
// 1.150 vueltas al ralentí son ~10 ciclos y ~19 explosiones por segundo; 9.600 vueltas, ~80 ciclos y 160 explosiones.
// Encima: dos formas de onda (con gas, explosiones secas; sin gas, más redondas) que se mezclan según la carga,
// ruido de escape que sigue a las explosiones, algo de admisión, filtros fijos de «tubo» y una irregularidad lenta
// en vueltas y volumen para que no suene nunca igual. Aparte, viento, grava y los efectos cortos del juego.
//
// Rendimiento: los nodos fijos se crean una vez; en cada fotograma solo se mueven parámetros. Los efectos cortos
// crean sus nodos y los sueltan al acabar. Un solo búfer de ruido sirve para todo.

type Ctx = BaseAudioContext;

export type EstadoMotor = {
  /** Vueltas del juego: 0,18 al ralentí, de 0,28 a 1 dentro de cada marcha. */
  rpm: number;
  marcha: number;
  /** Corriendo ya (después del semáforo). */
  enMarcha: boolean;
  /** Partida en curso (también durante el semáforo). */
  rodando: boolean;
  frena: boolean;
  /** Velocidad, de 0 a 1 de la punta. */
  velocidad: number;
  /** Por la tierra, fuera del asfalto. */
  fuera: boolean;
  /** Acelerón al ralentí (en el semáforo), de 0 a 1. */
  aceleron: number;
  /** El botón de sonido. */
  activo: boolean;
};

const ARMONICOS = 128;
const RALENTI = 1150;
const CORTE = 9600;
const VOLUMEN = 0.8;

/** Un ciclo del bicilíndrico: dos golpes de presión con su rebote, el segundo a 270º de 720º y algo más flojo. */
function ondaDeCiclo(ctx: Ctx, ancho: number) {
  const N = 2048;
  const s = new Float32Array(N);
  const golpes: [number, number][] = [
    [0, 1],
    [0.375, 0.86],
  ];
  const pulso = (x: number, w: number) => (x <= 0 ? 0 : (x / w) * Math.exp(1 - x / w));
  for (let n = 0; n < N; n++) {
    let v = 0;
    for (const [fase, amp] of golpes) {
      const x = (n / N - fase + 1) % 1;
      v += amp * (pulso(x, ancho) - 0.32 * pulso(x, ancho * 3.5));
    }
    s[n] = v;
  }
  const real = new Float32Array(ARMONICOS + 1);
  const imag = new Float32Array(ARMONICOS + 1);
  let energia = 0;
  for (let k = 1; k <= ARMONICOS; k++) {
    let a = 0;
    let b = 0;
    for (let n = 0; n < N; n++) {
      const w = (2 * Math.PI * k * n) / N;
      a += s[n]! * Math.cos(w);
      b += s[n]! * Math.sin(w);
    }
    real[k] = (2 * a) / N;
    imag[k] = (2 * b) / N;
    energia += (real[k]! ** 2 + imag[k]! ** 2) / 2;
  }
  // Mismo volumen eficaz (0,35) para las dos formas: así mezclarlas cambia el timbre, no la fuerza.
  const k = 0.35 / Math.sqrt(energia || 1);
  for (let i = 1; i <= ARMONICOS; i++) {
    real[i]! *= k;
    imag[i]! *= k;
  }
  return ctx.createPeriodicWave(real, imag, { disableNormalization: true });
}

/** Ruido blanco (2 s) para todo lo que sopla, rasca o petardea. */
function bufferDeRuido(ctx: Ctx) {
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

/** Un temblor lento y suave (puntos al azar ~22 veces por segundo, unidos con curvas), de -1 a 1. */
function bufferDeTemblor(ctx: Ctx) {
  const seg = 3;
  const b = ctx.createBuffer(1, ctx.sampleRate * seg, ctx.sampleRate);
  const d = b.getChannelData(0);
  const puntos = 22 * seg;
  const p = Array.from({ length: puntos }, () => Math.random() * 2 - 1);
  for (let i = 0; i < d.length; i++) {
    const x = (i / d.length) * puntos;
    const n = Math.floor(x);
    const f = (1 - Math.cos((x - n) * Math.PI)) / 2;
    d[i] = p[n]! * (1 - f) + p[(n + 1) % puntos]! * f;
  }
  return b;
}

export class SonidoMoto {
  readonly ctx: Ctx;
  private ruido: AudioBuffer;
  private maestro: GainNode;
  private efectos: GainNode;
  // Motor
  private duro: OscillatorNode;
  private suave: OscillatorNode;
  private gDuro: GainNode;
  private gSuave: GainNode;
  private paso: BiquadFilterNode;
  private motor: GainNode;
  private corte: GainNode;
  private escape: GainNode;
  private hondoEscape: GainNode;
  private filtroEscape: BiquadFilterNode;
  private admision: GainNode;
  private filtroAdmision: BiquadFilterNode;
  private hondoTemblor: GainNode;
  // Alrededor
  private viento: GainNode;
  private filtroViento: BiquadFilterNode;
  private grava: GainNode;
  private retumbe: GainNode;
  // Estado
  private marcha = 1;
  private rodaba = false;
  private deriva = 0;
  private rafaga = 0;
  private ultimoPetardo = 0;
  private activo = true;

  constructor(ctx?: Ctx) {
    if (ctx) this.ctx = ctx;
    else {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new C();
    }
    const c = this.ctx;
    this.ruido = bufferDeRuido(c);

    // Salida: todo pasa por un compresor que hace de tope, para que nada sature ni en el altavoz del móvil.
    const compresor = c.createDynamicsCompressor();
    compresor.threshold.value = -16;
    compresor.knee.value = 8;
    compresor.ratio.value = 10;
    compresor.attack.value = 0.003;
    compresor.release.value = 0.2;
    this.maestro = c.createGain();
    this.maestro.gain.value = VOLUMEN;
    const salida = c.createGain();
    salida.gain.value = 0.85;
    this.maestro.connect(compresor).connect(salida).connect(c.destination);
    this.efectos = c.createGain();
    this.efectos.connect(this.maestro);

    // Una sola fuente de ruido, en bucle, para escape, admisión, viento y grava (cada uno con su filtro).
    const fuenteRuido = c.createBufferSource();
    fuenteRuido.buffer = this.ruido;
    fuenteRuido.loop = true;

    // --- Motor: dos osciladores con la misma frecuencia (siempre en fase) y la mezcla según la carga.
    this.duro = c.createOscillator();
    this.duro.setPeriodicWave(ondaDeCiclo(c, 0.005));
    this.suave = c.createOscillator();
    this.suave.setPeriodicWave(ondaDeCiclo(c, 0.013));
    this.gDuro = c.createGain();
    this.gSuave = c.createGain();
    const suma = c.createGain();
    this.duro.connect(this.gDuro).connect(suma);
    this.suave.connect(this.gSuave).connect(suma);
    // Fuera lo que no se oye (el ciclo al ralentí va a 10 Hz) y el cuerpo del tubo: un golpe grave y un medio que
    // sí sale por el altavoz de un móvil.
    const sinSubgrave = c.createBiquadFilter();
    sinSubgrave.type = "highpass";
    sinSubgrave.frequency.value = 45;
    const cuerpo = c.createBiquadFilter();
    cuerpo.type = "peaking";
    cuerpo.frequency.value = 120;
    cuerpo.Q.value = 1;
    cuerpo.gain.value = 5;
    const tubo = c.createBiquadFilter();
    tubo.type = "peaking";
    tubo.frequency.value = 420;
    tubo.Q.value = 1.4;
    tubo.gain.value = 6;
    this.paso = c.createBiquadFilter();
    this.paso.type = "lowpass";
    this.paso.Q.value = 0.9;
    // Temblor del volumen: el motor nunca da dos explosiones iguales.
    const temblor = c.createBufferSource();
    temblor.buffer = bufferDeTemblor(c);
    temblor.loop = true;
    const vivo = c.createGain();
    vivo.gain.value = 1;
    this.hondoTemblor = c.createGain();
    this.hondoTemblor.gain.value = 0;
    temblor.connect(this.hondoTemblor).connect(vivo.gain);
    this.motor = c.createGain();
    this.motor.gain.value = 0;
    this.corte = c.createGain();
    this.corte.gain.value = 1;
    suma.connect(sinSubgrave).connect(cuerpo).connect(tubo).connect(this.paso).connect(vivo).connect(this.motor).connect(this.corte).connect(this.maestro);

    // Escape: ruido que solo suena con cada explosión (lo «abre» la propia onda del motor).
    this.filtroEscape = c.createBiquadFilter();
    this.filtroEscape.type = "bandpass";
    this.filtroEscape.Q.value = 0.8;
    this.escape = c.createGain();
    this.escape.gain.value = 0;
    this.hondoEscape = c.createGain();
    this.hondoEscape.gain.value = 0;
    this.duro.connect(this.hondoEscape).connect(this.escape.gain);
    fuenteRuido.connect(this.filtroEscape).connect(this.escape).connect(vivo);
    // Admisión: un soplido continuo que crece con el gas.
    this.filtroAdmision = c.createBiquadFilter();
    this.filtroAdmision.type = "bandpass";
    this.filtroAdmision.Q.value = 1.3;
    this.admision = c.createGain();
    this.admision.gain.value = 0;
    fuenteRuido.connect(this.filtroAdmision).connect(this.admision).connect(this.motor);

    // --- Viento
    const vientoAlto = c.createBiquadFilter();
    vientoAlto.type = "highpass";
    vientoAlto.frequency.value = 140;
    this.filtroViento = c.createBiquadFilter();
    this.filtroViento.type = "lowpass";
    this.filtroViento.Q.value = 0.6;
    this.viento = c.createGain();
    this.viento.gain.value = 0;
    fuenteRuido.connect(vientoAlto).connect(this.filtroViento).connect(this.viento).connect(this.maestro);

    // --- Grava (rascar) y retumbe del campo
    const filtroGrava = c.createBiquadFilter();
    filtroGrava.type = "bandpass";
    filtroGrava.frequency.value = 2600;
    filtroGrava.Q.value = 0.7;
    this.grava = c.createGain();
    this.grava.gain.value = 0;
    fuenteRuido.connect(filtroGrava).connect(this.grava).connect(this.maestro);
    const filtroRetumbe = c.createBiquadFilter();
    filtroRetumbe.type = "lowpass";
    filtroRetumbe.frequency.value = 220;
    this.retumbe = c.createGain();
    this.retumbe.gain.value = 0;
    fuenteRuido.connect(filtroRetumbe).connect(this.retumbe).connect(this.maestro);

    const t = c.currentTime;
    this.duro.frequency.value = RALENTI / 120;
    this.suave.frequency.value = RALENTI / 120;
    this.duro.start(t);
    this.suave.start(t);
    temblor.start(t);
    fuenteRuido.start(t);
  }

  /** Cada fotograma: solo mueve parámetros, no crea nada (salvo algún petardo suelto al frenar o reducir). */
  poner(e: EstadoMotor) {
    const c = this.ctx;
    const t = c.currentTime;
    if (e.activo !== this.activo) {
      this.activo = e.activo;
      this.maestro.gain.setTargetAtTime(e.activo ? VOLUMEN : 0, t, 0.05);
    }

    // Cambios de marcha: al subir, corte de encendido (las vueltas ya caen solas); al reducir, petardeo.
    if (e.enMarcha && e.marcha > this.marcha) this.cambio();
    else if (e.enMarcha && e.marcha < this.marcha) this.petardear(3, 0.9);
    this.marcha = e.marcha;

    // Al ralentí el motor baila más; arriba, casi nada. Paseo al azar lento, distinto en cada partida.
    this.deriva = this.deriva * 0.94 + (Math.random() - 0.5) * 0.12;
    this.rafaga = Math.max(0, Math.min(1, this.rafaga + (Math.random() - 0.5) * 0.08));

    const enSemaforo = e.rodando && !e.enMarcha;
    const r = Math.min(1.1, e.rpm + (enSemaforo ? e.aceleron * 0.6 : 0));
    const n = Math.max(0, Math.min(1, (r - 0.18) / 0.82)); // 0 ralentí, 1 corte
    const vueltas = (RALENTI + n * (CORTE - RALENTI)) * (1 + this.deriva * (0.035 - 0.025 * n));
    // Carga: con gas, 1; frenando, el motor retiene (0,1); parado en el semáforo, poco, y más con cada acelerón;
    // ya en la punta, algo menos (va sostenido, no tirando).
    const carga = !e.rodando ? 0 : enSemaforo ? 0.25 + 0.75 * Math.min(1, e.aceleron * 1.6) : e.frena ? 0.1 : e.velocidad > 0.985 ? 0.7 : 1;

    const f = vueltas / 120;
    const rapido = this.rodaba && !e.rodando ? 0.25 : 0.035;
    this.duro.frequency.setTargetAtTime(f, t, rapido);
    this.suave.frequency.setTargetAtTime(f, t, rapido);
    this.gDuro.gain.setTargetAtTime(carga, t, 0.04);
    this.gSuave.gain.setTargetAtTime(1 - carga * 0.85, t, 0.04);
    this.paso.frequency.setTargetAtTime(650 + 3600 * Math.pow(n, 1.15) * (0.35 + 0.65 * carga), t, 0.05);
    this.hondoTemblor.gain.setTargetAtTime(0.06 + 0.2 * (1 - n), t, 0.1);
    this.filtroEscape.frequency.setTargetAtTime(700 + 1900 * n, t, 0.05);
    this.hondoEscape.gain.setTargetAtTime(0.4 + 0.8 * carga * (0.3 + 0.7 * n), t, 0.05);
    this.filtroAdmision.frequency.setTargetAtTime(450 + 900 * n, t, 0.05);
    this.admision.gain.setTargetAtTime(0.05 * carga * n, t, 0.06);
    const volMotor = e.rodando ? (0.11 + 0.13 * n) * (0.55 + 0.45 * carga) : 0;
    this.motor.gain.setTargetAtTime(volMotor, t, e.rodando ? 0.06 : 0.35);

    // Retención: al frenar con vueltas, algún petardo suelto.
    if (e.enMarcha && e.frena && n > 0.35 && Math.random() < 0.06) this.petardear(1, 0.5);

    // Viento: crece con el cuadrado de la velocidad y con rachas.
    const v = e.rodando ? e.velocidad : 0;
    this.filtroViento.frequency.setTargetAtTime(260 + 2400 * Math.pow(v, 1.3), t, 0.1);
    this.viento.gain.setTargetAtTime(0.11 * v * v * (0.8 + 0.4 * this.rafaga), t, 0.12);

    // Tierra: rascado de grava a golpes (un valor al azar por fotograma) y retumbe grave.
    const tierra = e.rodando && e.fuera && e.velocidad > 0.02;
    this.grava.gain.setTargetAtTime(tierra ? (0.12 + 0.35 * v) * (0.35 + 0.65 * Math.random()) : 0, t, 0.015);
    this.retumbe.gain.setTargetAtTime(tierra ? 0.8 + 1.2 * v : 0, t, 0.05);

    this.rodaba = e.rodando;
  }

  // ------------------------------------------------------------ Efectos cortos

  /** Fuente de ruido de un solo uso, con su cadena; todo se desconecta al acabar. */
  private rafagaDeRuido(t: number, dura: number, nodos: AudioNode[]) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.ruido;
    let antes: AudioNode = s;
    for (const n of nodos) antes = antes.connect(n);
    antes.connect(this.efectos);
    s.onended = () => {
      s.disconnect();
      for (const n of nodos) n.disconnect();
    };
    s.start(t, Math.random() * 1.5, dura);
    return s;
  }

  private tono(t: number, frecuencia: number, dura: number, volumen: number, tipo: OscillatorType = "triangle", destino: AudioNode = this.efectos) {
    const o = this.ctx.createOscillator();
    o.type = tipo;
    o.frequency.value = frecuencia;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volumen, t + 0.008);
    g.gain.setTargetAtTime(0, t + 0.01, dura / 4);
    o.connect(g).connect(destino);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
    o.start(t);
    o.stop(t + dura + 0.05);
    return o;
  }

  /** Al subir de marcha: corte de encendido de 70 ms y el «clac» de la palanca. */
  cambio() {
    if (!this.activo) return;
    const t = this.ctx.currentTime;
    const g = this.corte.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(1, t);
    g.linearRampToValueAtTime(0.3, t + 0.02);
    g.setValueAtTime(0.3, t + 0.07);
    g.linearRampToValueAtTime(1, t + 0.13);
    const filtro = this.ctx.createBiquadFilter();
    filtro.type = "bandpass";
    filtro.frequency.value = 1500;
    filtro.Q.value = 3;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.25, t);
    env.gain.setTargetAtTime(0, t, 0.008);
    this.rafagaDeRuido(t, 0.05, [filtro, env]);
  }

  /** Petardos del escape: golpes secos de ruido grave, separados al azar. */
  petardear(cuantos: number, fuerza: number) {
    const c = this.ctx;
    const t0 = c.currentTime;
    if (!this.activo || t0 - this.ultimoPetardo < 0.12) return;
    this.ultimoPetardo = t0;
    let t = t0 + 0.02;
    for (let i = 0; i < cuantos; i++) {
      const filtro = c.createBiquadFilter();
      filtro.type = "bandpass";
      filtro.frequency.value = 260 + Math.random() * 380;
      filtro.Q.value = 0.9;
      const env = c.createGain();
      const vol = fuerza * (0.55 + Math.random() * 0.45) * 1.6;
      env.gain.setValueAtTime(vol, t);
      env.gain.setTargetAtTime(0, t + 0.004, 0.012 + Math.random() * 0.01);
      this.rafagaDeRuido(t, 0.08, [filtro, env]);
      t += 0.045 + Math.random() * 0.07;
    }
  }

  /** Pitido del semáforo: grave en las rojas, más agudo y largo en la verde. */
  pitido(verde: boolean) {
    if (!this.activo) return;
    const t = this.ctx.currentTime;
    if (verde) {
      this.tono(t, 1318.5, 0.5, 0.22);
      this.tono(t, 659.3, 0.5, 0.1, "sine");
    } else this.tono(t, 659.3, 0.16, 0.24);
  }

  /** Control superado: dos notas que suben (sol, re) con un brillo una octava por encima. */
  control() {
    if (!this.activo) return;
    const t = this.ctx.currentTime;
    this.tono(t, 784, 0.45, 0.2);
    this.tono(t + 0.11, 1174.7, 0.6, 0.2);
    this.tono(t + 0.11, 2349.3, 0.4, 0.04, "sine");
  }

  /** Paso de un coche: zumbido con efecto Doppler (sube y cae de tono) y soplido, por el lado que va. */
  adelantar(lado: number, grande: boolean) {
    if (!this.activo) return;
    const c = this.ctx;
    const t = c.currentTime;
    const p = typeof c.createStereoPanner === "function" ? c.createStereoPanner() : null;
    const destino = c.createGain();
    destino.gain.value = 1;
    if (p) {
      p.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, lado)), t);
      p.pan.linearRampToValueAtTime(Math.max(-0.85, Math.min(0.85, lado * 0.5)), t + 0.6);
      destino.connect(p).connect(this.efectos);
    } else destino.connect(this.efectos);
    // El tono: un 14 % por encima al acercarse y un 12 % por debajo al alejarse (exagerado para que se note).
    const base = grande ? 72 : 105;
    const o = c.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(base * 1.14, t);
    o.frequency.setValueAtTime(base * 1.14, t + 0.16);
    o.frequency.exponentialRampToValueAtTime(base * 0.88, t + 0.34);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(700, t);
    lp.frequency.linearRampToValueAtTime(1100, t + 0.2);
    lp.frequency.linearRampToValueAtTime(400, t + 0.7);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.17, t + 0.2);
    g.gain.setTargetAtTime(0, t + 0.24, 0.14);
    o.connect(lp).connect(g).connect(destino);
    o.start(t);
    o.stop(t + 0.9);
    // El soplido del aire al pasar.
    const s = c.createBufferSource();
    s.buffer = this.ruido;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 1.1;
    bp.frequency.setValueAtTime(1500, t);
    bp.frequency.exponentialRampToValueAtTime(500, t + 0.6);
    const gs = c.createGain();
    gs.gain.setValueAtTime(0, t);
    gs.gain.linearRampToValueAtTime(grande ? 0.55 : 0.42, t + 0.2);
    gs.gain.setTargetAtTime(0, t + 0.24, 0.12);
    s.connect(bp).connect(gs).connect(destino);
    s.start(t, Math.random() * 1.2, 0.9);
    o.onended = () => {
      for (const n of [o, lp, g, s, bp, gs, destino, p]) n?.disconnect();
    };
  }

  /** Golpe: un «bum» grave que cae y un crujido corto. */
  choque() {
    if (!this.activo) return;
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.25);
    const g = c.createGain();
    g.gain.setValueAtTime(0.55, t);
    g.gain.setTargetAtTime(0, t + 0.01, 0.08);
    o.connect(g).connect(this.efectos);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
    o.start(t);
    o.stop(t + 0.5);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(2200, t);
    lp.frequency.exponentialRampToValueAtTime(300, t + 0.3);
    const env = c.createGain();
    env.gain.setValueAtTime(0.5, t);
    env.gain.setTargetAtTime(0, t + 0.01, 0.07);
    this.rafagaDeRuido(t, 0.4, [lp, env]);
    // El motor se ahoga un momento.
    const cg = this.corte.gain;
    cg.cancelScheduledValues(t);
    cg.setValueAtTime(0.25, t);
    cg.linearRampToValueAtTime(1, t + 0.45);
  }

  /** Fin de partida: tres notas que bajan (mi, do, sol). */
  fin() {
    if (!this.activo) return;
    const t = this.ctx.currentTime;
    this.tono(t, 659.3, 0.4, 0.2);
    this.tono(t + 0.2, 523.3, 0.4, 0.2);
    this.tono(t + 0.4, 392, 0.9, 0.22);
  }

  reanudar() {
    const c = this.ctx as AudioContext;
    if (typeof c.resume === "function" && c.state !== "closed") void c.resume().catch(() => {});
  }
  pausar() {
    const c = this.ctx as AudioContext;
    if (typeof c.suspend === "function" && c.state === "running") void c.suspend().catch(() => {});
  }
  cerrar() {
    const c = this.ctx as AudioContext;
    if (typeof c.close === "function" && c.state !== "closed") void c.close().catch(() => {});
  }
}
