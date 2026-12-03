"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import localFont from "next/font/local";
import { ABRIR_PUERTA, anclasDe, cadaCuantoPintar, CSS_DE_LAS_FICHAS, CSS_DEL_TALLER, htmlDeBurbujas, htmlDeFicha, htmlDeNombres, htmlDelPieDeCharla, htmlDelParte, htmlDelResumen, ordenDeFichas, despejarRotulos, SITIO, SOLTAR_PLATO, planDeReche, charlaDelTaller, destinoDeReche, alLadoDe, efectoDeVisita, escenaDelTaller, figurasDe, fraseDeReche, pintarTaller, sillaDe, tiempoDeRuta, type Movimientos } from "@/lib/taller-escena";

// Letra de píxeles (Pixelify Sans, licencia OFL), servida por la app: para los nombres y los bocadillos del taller.
const pixel = localFont({ src: "../app/fuentes/pixelify-sans-latin.woff2", weight: "400 700", display: "swap" });
import { cn } from "@/lib/utils";

// El taller de Jauría en la administración (migración 92): un taller de motos en corte con un lobo en su mesa por cada
// agente de Claude. Pantalla encendida si trabaja, «Zzz» si duerme, café humeando si espera. Pide los datos cada 15 s.

export type Agente = {
  id: string;
  estado: string;
  ahora: string | null;
  ultimo: string | null;
  enlace: string | null;
  actualizado: string;
  apodo?: string | null;
  nombre?: string | null;
  color?: string | null;
  que?: string | null;
};
export type DatosDelTaller = {
  agentes: Agente[];
  pizarra: { version: string | null; texto: string | null } | null;
  registro: { agente: string; texto: string; cuando: string; resultado?: "bien" | "mal" | null }[];
  despedidos?: { id: string; apodo: string | null; baja_en: string; baja_motivo: string | null }[];
};

// Los de partida (con su texto largo para la ficha). La plantilla de verdad sale de la base de datos: la de contrataciones
// despide y contrata, y el taller enseña solo a quien está en plantilla, cada uno en su mesa por orden de llegada.
const AGENTES_DE_PARTIDA = [
  { id: "jefe", apodo: "Juanjo Juntalotodo", corto: "Juanjo", nombre: "El jefe de taller", que: "Habla contigo, junta lo de los demás y lo publica en pruebas.", c: "#ff7a1a" },
  { id: "supervisor", apodo: "Vicenta Vigila", corto: "Vicenta", nombre: "La supervisora", que: "Cada mañana a las 8:43 repasa lo que ha hecho toda la oficina, corrige lo que falla y mejora la forma de trabajar.", c: "#ff5c7a" },
  { id: "nocturno", apodo: "Nico Desvelao", corto: "Nico", nombre: "El auditor de noche", que: "De lunes a sábado a las 3:17: prueba un trozo de la app, arregla hasta tres fallos y hace una mejora.", c: "#5aa9ff" },
  { id: "dia", apodo: "Toñi Arreglatodo", corto: "Toñi", nombre: "El turno de día", que: "Cada 3 horas de 10:13 a 22:13: caza errores, hace una mejora pequeña o repasa lo del día, si te quedan créditos.", c: "#3fd0d4" },
  { id: "domingo", apodo: "Dominga Repasa", corto: "Dominga", nombre: "El auditor del domingo", que: "Los domingos a las 3:17: una semana de club entera y el resumen para ti.", c: "#b48cff" },
  { id: "mejora", apodo: "Remedios Mejora", corto: "Remedios", nombre: "La que mejora a los agentes", que: "Miércoles y sábados a las 11:23: mira cómo ha trabajado todo el taller, busca lo que se repite y cambia la forma de trabajar de todos para que no vuelva a pasar.", c: "#a3d95b" },
  { id: "ayudantes", apodo: "La cuadrilla", corto: "La cuadrilla", nombre: "Los ayudantes de Juanjo", que: "Juanjo los llama cuando le pides algo grande y lo hacen en paralelo.", c: "#e8c25a" },
  { id: "personal", apodo: "Consuelo Contrata", corto: "Consuelo", nombre: "La de contrataciones", que: "Cada lunes mira quién trabaja y quién no: despide a quien no hace nada y propone y contrata a quien haga falta.", c: "#e86ad8" },
  { id: "rompedor", apodo: "Toni Trampas", corto: "Toni", nombre: "El que intenta romperlo todo", que: "Cada noche a la 1:47 entra con cada papel en el club y el grupo de prueba, intenta romper la app con trampas y abusos y le pasa el informe a Juanjo.", c: "#9b5de5" },
  { id: "publicador", apodo: "Puri Publica", corto: "Puri", nombre: "La de publicar", que: "Cada dos horas de día junta, de una en una y por orden, lo que los demás dejan listo, y lo publica en pruebas. Es la única que publica: así no hay choques.", c: "#e63946" },
];
type EnPlantilla = (typeof AGENTES_DE_PARTIDA)[number];
/** Quién está ahora en el taller (se rehace en cada vuelta con lo que dice la base de datos; las piezas que van por su
 * cuenta, como la ronda de Juanjo o Reche, leen siempre esta misma lista). Caben 11: una mesa cada uno. */
const AGENTES: EnPlantilla[] = [...AGENTES_DE_PARTIDA];
function ponerPlantilla(filas: Agente[]) {
  if (!filas.length) return;
  const lista = filas.slice(0, 11).map((f) => {
    const base = AGENTES_DE_PARTIDA.find((a) => a.id === f.id);
    const apodo = f.apodo || base?.apodo || f.id;
    return {
      id: f.id,
      apodo,
      corto: base?.corto ?? apodo.split(" ")[0]!,
      nombre: base?.nombre ?? f.nombre ?? "",
      que: base?.que ?? f.que ?? "",
      c: f.color || base?.c || "#c8b8a6",
    };
  });
  AGENTES.splice(0, AGENTES.length, ...lista);
}

const ESTADOS: Record<string, string> = { trabajando: "Trabajando", esperando: "Esperando", durmiendo: "Durmiendo" };
const TZ = { timeZone: "Europe/Madrid" } as const;


export function Taller({ inicial }: { inicial: DatosDelTaller }) {
  const [datos, setDatos] = useState(inicial);
  const datosRef = useRef(inicial);
  datosRef.current = datos;
  const [ahora, setAhora] = useState(() => Date.now());
  const [turno, setTurno] = useState(0);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const escena = useRef<HTMLDivElement>(null);
  // Que los nombres, las placas y los bocadillos no se pisen (la gente y los bocadillos se mueven: se mira a menudo).
  useEffect(() => {
    const t = setInterval(() => despejarRotulos(escena.current), 300);
    return () => clearInterval(t);
  }, []);
  // Y en cuanto cambia algo, antes de pintarse (para que un bocadillo nuevo salga ya en su sitio).
  useLayoutEffect(() => despejarRotulos(escena.current));
  // Si el taller está a la vista: con él fuera de la pantalla no se repinta.
  const aLaVista = useRef(true);
  useEffect(() => {
    const el = lienzo.current?.parentElement;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const vigia = new IntersectionObserver(([e]) => {
      aLaVista.current = Boolean(e?.isIntersecting);
    });
    vigia.observe(el);
    return () => vigia.disconnect();
  }, []);

  // Quién anda por el taller: Juanjo dando premios o collejas, alguien camino del sofá o del café, y Reche.
  const [mov, setMov] = useState<Movimientos>({});
  const movRef = useRef<Movimientos>({});
  movRef.current = mov;
  const fases = <K extends keyof Movimientos>(clave: K, base: NonNullable<Movimientos[K]>, pasos: [number, string | null][]) => {
    setMov((m) => ({ ...m, [clave]: { ...base, t: Date.now() } }));
    for (const [ms, fase] of pasos)
      setTimeout(() => setMov((m) => ({ ...m, [clave]: fase && m[clave] ? { ...m[clave]!, fase, t: Date.now() } : null })), ms);
  };

  const indice = (id: string) => AGENTES.findIndex((a) => a.id === id);
  const visitar = (destino: string, tipo: "bien" | "mal") => {
    if (indice(destino) < 1) return;
    const i = indice(destino);
    setMov((m) => ({ ...m, ronda: null }));
    const ida = tiempoDeRuta(sillaDe(0), alLadoDe(i));
    fases("visita", { destino: i, tipo, fase: "sale", t: 0 }, [[60, "ida"], [60 + ida, "efecto"], [1860 + ida, "vuelta"], [1860 + 2 * ida, null]]);
  };
  // La ronda de Juanjo: cada poco se levanta, pasa por dos o tres mesas (mejor las de quien trabaja), mira un rato
  // y vuelve a su silla. Si tiene que dar un premio o una colleja, la ronda se corta.
  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    const pausas: ReturnType<typeof setTimeout>[] = [];
    const ronda = () => {
      const m = movRef.current;
      if (document.hidden || m.visita || m.ronda || estadosRef.current.jefe === "trabajando") return;
      const otros = AGENTES.map((a, i) => ({ a, i })).filter(({ a, i }) => i > 0 && i !== m.paseo?.quien && estadosRef.current[a.id] !== "durmiendo");
      if (!otros.length) return;
      const trabajando = otros.filter(({ a }) => estadosRef.current[a.id] === "trabajando");
      const elegir = (trabajando.length >= 2 ? trabajando : otros).sort(() => Math.random() - 0.5).slice(0, 2 + Math.floor(Math.random() * 2));
      const puntos: [number, number][] = [...elegir.map(({ i }) => alLadoDe(i)), sillaDe(0)];
      let desde = sillaDe(0);
      let t = 0;
      puntos.forEach((hasta, k) => {
        const andar = tiempoDeRuta(desde, hasta);
        const d0 = desde;
        pausas.push(setTimeout(() => setMov((mm) => (mm.visita ? mm : { ...mm, ronda: { desde: d0, hasta, t: Date.now(), parado: false, mira: elegir[k]?.i } })), t));
        t += andar;
        if (k < puntos.length - 1) {
          pausas.push(setTimeout(() => setMov((mm) => (mm.visita || !mm.ronda ? mm : { ...mm, ronda: { ...mm.ronda, parado: true } })), t));
          t += 2600;
        }
        desde = hasta;
      });
      pausas.push(setTimeout(() => setMov((mm) => ({ ...mm, ronda: null })), t + 50));
    };
    const otra = (ms: number) => {
      id = setTimeout(() => {
        ronda();
        otra(30_000 + Math.random() * 25_000);
      }, ms);
    };
    otra(12_000);
    return () => {
      clearTimeout(id);
      pausas.forEach(clearTimeout);
    };
  }, []);

  const vecesReche = useRef(Math.floor(Math.random() * 10));
  const llamarReche = () => {
    if (movRef.current.reche) return;
    vecesReche.current += 1;
    // A veces entra solo a decirle «eres un máquina» a quien ha hecho algo bien hace poco; si no, va con el plato a la
    // mesa de alguien al azar y le habla a él.
    const bien = datosRef.current.registro.find((r) => r.resultado === "bien" && Date.now() - Date.parse(r.cuando) < 24 * 3600_000);
    const iBien = bien ? indice(bien.agente) : -1;
    const maquina = iBien >= 0 && estadosRef.current[AGENTES[iBien]!.id] !== "durmiendo" && Math.random() < 0.5;
    const presentes = AGENTES.map((a, i) => ({ a, i })).filter(({ a }) => estadosRef.current[a.id] !== "durmiendo").map(({ i }) => i);
    // Si hay un plato en alguna mesa, viene a recogerlo; si no, trae otro a alguien que esté.
    const plan = planDeReche(movRef.current.platos ?? [], presentes, vecesReche.current);
    const destino = maquina ? iBien : plan.destino;
    const recoge = !maquina && plan.recoge;
    const andar = tiempoDeRuta(SITIO.puerta, destinoDeReche(destino));
    const llega = 1500 + ABRIR_PUERTA + andar;
    fases(
      "reche",
      { fase: "llama", t: 0, vez: vecesReche.current, destino, maquina, logro: maquina ? bien!.texto : undefined, recoge, plato: plan.plato } as NonNullable<Movimientos["reche"]>,
      [[1500, "entra"], [llega, "habla"], [llega + 5300, "vuelve"], [llega + 5300 + andar, "cierra"], [llega + 5300 + andar + ABRIR_PUERTA, null]],
    );
    // Deja el plato en la mesa (o lo recoge) un momento después de llegar.
    if (!maquina && destino !== undefined)
      setTimeout(
        () =>
          setMov((m) => ({
            ...m,
            platos: recoge ? (m.platos ?? []).filter((p) => p.mesa !== destino) : [...(m.platos ?? []).filter((p) => p.mesa !== destino), { mesa: destino, plato: plan.plato, desde: Date.now() }],
          })),
        llega + SOLTAR_PLATO,
      );
  };


  // Vida en el taller: de vez en cuando alguien se levanta, se va al sofá o a por un café y vuelve a su mesa.
  const estadosRef = useRef<Record<string, string>>({});
  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    const otro = (ms: number) => {
      id = setTimeout(() => {
        if (!document.hidden && !movRef.current.paseo) {
          const ocupado = (i: number) => movRef.current.visita && (i === 0 || i === movRef.current.visita.destino);
          // Solo se levanta quien está esperando: quien trabaja sigue a lo suyo y quien duerme no está.
          const libres = AGENTES.map((a, i) => ({ a, i })).filter(({ a, i }) => i > 0 && !ocupado(i) && estadosRef.current[a.id] === "esperando");
          const elegido = libres[Math.floor(Math.random() * libres.length)];
          if (elegido) {
            const destino: "sofa" | "cafe" = Math.random() < 0.65 ? "sofa" : "cafe";
            const quieto = destino === "sofa" ? 16_000 : 6_000;
            const andar = tiempoDeRuta(sillaDe(elegido.i), destino === "sofa" ? SITIO.frenteSofa : SITIO.cafe);
            const llega = 60 + andar;
            fases("paseo", { quien: elegido.i, destino, fase: "sale", t: 0 }, [[60, "ida"], [llega, "alli"], [llega + quieto, "vuelta"], [llega + quieto + andar, null]]);
          }
        }
        otro(24_000 + Math.random() * 18_000);
      }, ms);
    };
    otro(7_000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    const otra = (ms: number) => {
      id = setTimeout(() => {
        if (!document.hidden) llamarReche();
        otra(70_000 + Math.random() * 60_000);
      }, ms);
    };
    otra(25_000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ultimoResultado = datos.registro.find((r) => r.resultado && r.agente !== "jefe");
  useEffect(() => {
    if (!ultimoResultado) return;
    const clave = `${ultimoResultado.cuando}|${ultimoResultado.agente}`;
    let visto: string | null = null;
    try {
      visto = localStorage.getItem("jauria:taller:visita");
      localStorage.setItem("jauria:taller:visita", clave);
    } catch {}
    const reciente = Date.now() - Date.parse(ultimoResultado.cuando) < 6 * 3600_000;
    if (visto !== clave && reciente && estadosRef.current.jefe !== "trabajando") visitar(ultimoResultado.agente, ultimoResultado.resultado!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ultimoResultado?.cuando, ultimoResultado?.agente]);

  useEffect(() => {
    const id = setInterval(() => {
      setTurno((t) => t + 1);
      setAhora(Date.now());
    }, 3500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let vivo = true;
    const pedir = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch("/admin/taller/datos", { cache: "no-store" });
        if (r.ok && vivo) setDatos(await r.json());
      } catch {}
      if (vivo) setAhora(Date.now());
    };
    const id = setInterval(pedir, 15000);
    document.addEventListener("visibilitychange", pedir);
    return () => {
      vivo = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", pedir);
    };
  }, []);

  ponerPlantilla(datos.agentes);
  const porId = Object.fromEntries(datos.agentes.map((a) => [a.id, a]));
  const estados = Object.fromEntries(AGENTES.map((a) => [a.id, ESTADOS[porId[a.id]?.estado ?? ""] ? porId[a.id]!.estado : "durmiendo"]));
  // Si alguien pasa a dormir, se va por la puerta; si vuelve a estar, entra por ella hasta su silla.
  const antes = useRef<Record<string, string> | null>(null);
  useEffect(() => {
    const previo = antes.current;
    antes.current = estados;
    if (!previo) return;
    const nuevas = AGENTES.map((a, i) => ({ a, i }))
      .filter(({ a }) => (previo[a.id] === "durmiendo") !== (estados[a.id] === "durmiendo"))
      .map(({ a, i }) => ({ quien: i, hacia: estados[a.id] === "durmiendo" ? ("fuera" as const) : ("dentro" as const), t: Date.now() }));
    if (nuevas.length) setMov((m) => ({ ...m, idas: [...(m.idas ?? []).filter((x) => Date.now() - x.t < 20_000), ...nuevas] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(estados)]);
  estadosRef.current = estados;
  const hora = Number(new Intl.DateTimeFormat("es-ES", { ...TZ, hour: "numeric", hourCycle: "h23" }).format(new Date(ahora)));
  const minuto = Number(new Intl.DateTimeFormat("es-ES", { ...TZ, minute: "numeric" }).format(new Date(ahora)));
  const charla = useMemo(
    () =>
      charlaDelTaller({
        gente: AGENTES.map((a) => ({ id: a.id, corto: a.corto, estado: estados[a.id]!, ahora: porId[a.id]?.ahora, ultimo: porId[a.id]?.ultimo })),
        registro: datos.registro,
        version: datos.pizarra?.version,
        hora,
        reche: Boolean(mov.reche && mov.reche.fase !== "llama"),
        recheA: mov.reche?.fase === "habla" && mov.reche.destino !== undefined ? AGENTES[mov.reche.destino]?.id : null,
        recheMaquina: Boolean(mov.reche?.maquina),
        paseo: mov.paseo ? { id: AGENTES[mov.paseo.quien]!.id, destino: mov.paseo.destino } : null,
        ronda: mov.ronda?.parado && mov.ronda.mira !== undefined ? AGENTES[mov.ronda.mira]?.id : null,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [datos, hora, mov.reche?.fase === "habla", Boolean(mov.reche), mov.paseo?.quien, mov.ronda?.parado ? mov.ronda.mira : -1],
  );
  const habla = charla[turno % charla.length]!.de;
  const enEscena = AGENTES.map((a) => ({ id: a.id, corto: a.corto, c: a.c, estado: estados[a.id]! }));
  const { cabezas, etiquetas, rotulos } = escenaDelTaller(enEscena, datos.pizarra, hora, habla, { minuto, sinTextos: true });
  const extras = figurasDe(mov, enEscena, Date.now());

  // El dibujo se repinta solo: a 30 imágenes por segundo mientras alguien anda; si no, unas 9 por segundo.
  const entradas = useRef({ enEscena, pizarra: datos.pizarra, hora, minuto, habla });
  entradas.current = { enEscena, pizarra: datos.pizarra, hora, minuto, habla };
  useEffect(() => {
    let vivo = true;
    let ultimo = 0;
    const bucle = (t: number) => {
      if (!vivo) return;
      const e = entradas.current;
      // Fuera de la vista (más abajo en la página), no se pinta: así el móvil no trabaja para nada.
      if (!aLaVista.current) {
        requestAnimationFrame(bucle);
        return;
      }
      const m = figurasDe(movRef.current, e.enEscena, Date.now());
      const cada = cadaCuantoPintar(m.moviendose);
      if (t - ultimo >= cada && lienzo.current) {
        ultimo = t;
        const visita = movRef.current.visita;
        pintarTaller(lienzo.current, e.enEscena, e.pizarra, e.hora, e.habla, {
          minuto: e.minuto,
          sinTextos: true,
          ausente: m.ausente,
          figuras: m.figuras,
          puertaAbierta: m.puertaAbierta,
          platos: m.platos,
          sacudido: visita?.fase === "efecto" && visita.tipo === "mal" ? AGENTES[visita.destino]?.id : null,
        }, t);
      }
      requestAnimationFrame(bucle);
    };
    requestAnimationFrame(bucle);
    return () => {
      vivo = false;
    };
  }, []);

  // Los bocadillos, encima de quien habla: el último y el anterior (más apagado).
  const dos = [0, 1].filter((k) => turno - k >= 0).map((k) => charla[(turno - k) % charla.length]!);
  const arrastre = useArrastre();
  const ir = (id: string) => {
    const fi = document.getElementById(`ficha-${id}`);
    document.querySelectorAll(".tf.sel").forEach((x) => x.classList.remove("sel"));
    fi?.classList.add("sel");
    fi?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => fi?.classList.remove("sel"), 2600);
  };
  // En el móvil, el taller entero de un vistazo (o acercado, para arrastrarlo); se recuerda en el móvil.
  const [entero, setEntero] = useState(false);
  useEffect(() => {
    let e = window.innerWidth < 700;
    try {
      const g = localStorage.getItem("jauria:taller:entero");
      if (g === "1" || g === "0") e = g === "1";
    } catch {}
    setEntero(e);
  }, []);
  const cambiarVista = () =>
    setEntero((e) => {
      try {
        localStorage.setItem("jauria:taller:entero", e ? "0" : "1");
      } catch {}
      return !e;
    });
  const porIdDatos = porId as Record<string, Agente | undefined>;
  const anclas = anclasDe(etiquetas, extras.figuras);

  return (
    <>
      <style>{CSS_DEL_TALLER + CSS_DE_LAS_FICHAS + `[data-ancho]{--t-pixel:${pixel.style.fontFamily};--tf-panel:var(--card);--tf-tinta:var(--foreground);--tf-mudo:var(--muted-foreground);--tf-linea:color-mix(in srgb,var(--tono) 12%,transparent);--tf-fondo:var(--background);--tf-enlace:var(--primary)}`}</style>
      <div
        className="rounded-md border border-tono/10 bg-card px-4 py-2.5"
        dangerouslySetInnerHTML={{ __html: htmlDelResumen(AGENTES, estados, new Date(ahora)) }}
      />
      <p className="-mb-3 flex items-baseline gap-3 text-sm text-muted-foreground lg:hidden">
        <span className={cn(entero && "hidden")}>Arrastra la escena con el dedo para moverte por el taller.</span>
        <button type="button" className="ml-auto text-primary underline" onClick={cambiarVista}>
          {entero ? "Acercar" : "Ver el taller entero"}
        </button>
      </p>
      <div
        className={cn("taller-arrastre rounded-md border border-tono/10", entero ? "overflow-hidden" : "overflow-x-auto")}
        {...arrastre}
        ref={(el) => {
          // En el móvil la escena es más ancha que la pantalla: que empiece centrada (solo la primera vez).
          if (el && !el.dataset.centrada && el.scrollWidth > el.clientWidth) {
            el.dataset.centrada = "1";
            el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
          }
        }}
      >
        <div ref={escena} className={cn("taller-escena relative aspect-[900/580] w-full overflow-hidden", !entero && "min-w-[820px]")} role="img" aria-label="El taller, con una mesa por agente">
          <canvas ref={lienzo} className="absolute top-0 left-0" style={{ imageRendering: "pixelated" }} />
          {rotulos.map((r) => (
            <span
              key={`${r.pared}-${r.y}`}
              className={cn("t-rotulo", r.pared)}
              style={{ left: `${r.x}%`, top: `${r.y}%`, fontSize: `${r.tam / 9}cqw`, fontWeight: r.peso, color: r.color }}
            >
              {r.texto}
            </span>
          ))}
          <div dangerouslySetInnerHTML={{ __html: htmlDeNombres(AGENTES, estados, porIdDatos, etiquetas, extras.ausente, habla, new Date(ahora)) }} />
          <div className="t-chat" aria-live="polite" dangerouslySetInnerHTML={{ __html: htmlDeBurbujas(dos, AGENTES, estados, porIdDatos, anclas, extras.ausente) }} />
          {extras.efecto ? <div className="t-efecto" style={{ left: `${extras.efecto.x}%`, top: `${extras.efecto.y}%` }} dangerouslySetInnerHTML={{ __html: efectoDeVisita(extras.efecto.tipo) }} /> : null}
          {extras.toc ? (
            <span className="t-toc" style={{ left: `${extras.toc[0]}%`, top: `${extras.toc[1]}%` }} aria-hidden="true">
              toc, toc
            </span>
          ) : null}
          {extras.recheDice ? (
            <>
              <p className={cn(pixel.className, "t-reche-dice m-0")} style={{ left: `${Math.min(74, Math.max(26, extras.recheDice[0]))}%`, top: `${extras.recheDice[1]}%` }}>
                <b>Reche:</b>{" "}
                {fraseDeReche(
                  mov.reche?.vez ?? 0,
                  mov.reche?.plato,
                  mov.reche?.destino !== undefined ? AGENTES[mov.reche.destino]?.corto : undefined,
                  mov.reche?.maquina ? mov.reche.logro ?? "" : null,
                  Boolean(mov.reche?.recoge),
                )}
              </p>
              <span className="t-grr" style={{ left: `${extras.recheDice[0] + 5}%`, top: `${extras.recheDice[1] + 6}%` }} aria-hidden="true">grrr… grrrr</span>
              <span className="t-grr dos" style={{ left: `${extras.recheDice[0] - 7}%`, top: `${extras.recheDice[1] + 8}%` }} aria-hidden="true">grrrr</span>
            </>
          ) : null}
          {AGENTES.map((a) =>
            cabezas[a.id] ? (
              <button
                key={a.id}
                type="button"
                onClick={() => ir(a.id)}
                className="absolute h-[22%] w-[9%] -translate-x-1/2 cursor-pointer rounded-md outline-none"
                style={{ left: `${cabezas[a.id]![0]}%`, top: `${cabezas[a.id]![1]}%` }}
                aria-label={`${a.apodo}, ${a.nombre}: ${ESTADOS[estados[a.id]!]}`}
              />
            ) : null,
          )}
        </div>
      </div>

      {entero ? <p className={cn("t-pie ver -mt-3", pixel.className)} aria-live="polite" dangerouslySetInnerHTML={{ __html: htmlDelPieDeCharla(dos[0], AGENTES) }} /> : null}
      {ultimoResultado ? (
        <p className="-mt-3 text-sm text-muted-foreground">
          Lo último de la oficina: {AGENTES.find((a) => a.id === ultimoResultado.agente)?.corto ?? ultimoResultado.agente},{" "}
          {ultimoResultado.resultado === "bien" ? "bien hecho" : "algo salió mal"}.{" "}
          <button type="button" className="underline" onClick={() => visitar(ultimoResultado.agente, ultimoResultado.resultado!)}>
            Ver otra vez qué hace Juanjo
          </button>{" "}
          ·{" "}
          <button type="button" className="underline" onClick={llamarReche} disabled={Boolean(mov.reche)}>
            ¿Hambre? Que venga Reche
          </button>
        </p>
      ) : null}

      <section
        className="tf-rejilla"
        aria-label="Quién es quién"
        dangerouslySetInnerHTML={{ __html: ordenDeFichas(AGENTES, estados).map((a) => htmlDeFicha(a, porIdDatos[a.id], estados[a.id]!, ahora)).join("") }}
      />

      <section>
        <h2 className="titular mb-1 text-2xl">¿Qué le pido a quién?</h2>
        <p className="mb-3 text-sm text-muted-foreground">
          Todo se lo pides a Juanjo, el jefe de taller, en tu conversación de siempre con Claude. Lo pequeño lo hace él; lo grande se lo pasa a la cuadrilla y lo verás trabajar aquí.
        </p>
        {datos.despedidos?.length ? (
          <p className="text-sm text-muted-foreground">
            Ya no están: {datos.despedidos.map((d) => `${d.apodo ?? d.id}${d.baja_motivo ? ` (${d.baja_motivo})` : ""}`).join(" · ")}.
          </p>
        ) : null}
      </section>

      <section>
        <h2 className="titular mb-3 text-2xl">El parte del día</h2>
        <div dangerouslySetInnerHTML={{ __html: htmlDelParte(datos.registro, AGENTES, new Date(ahora)) }} />
      </section>
    </>
  );
}

/** Mover la escena arrastrando con el dedo o el ratón (de lado); el dedo de arriba abajo sigue moviendo la página.
 * Si se ha arrastrado, el toque no cuenta como pulsar una mesa. */
function useArrastre() {
  const estado = useRef<{ x: number; izq: number; movido: boolean; id: number } | null>(null);
  return {
    style: { touchAction: "pan-y" as const },
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      estado.current = { x: e.clientX, izq: e.currentTarget.scrollLeft, movido: false, id: e.pointerId };
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      const a = estado.current;
      if (!a || a.id !== e.pointerId) return;
      const dx = e.clientX - a.x;
      if (!a.movido && Math.abs(dx) > 6) {
        a.movido = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.dataset.arrastrando = "1";
      }
      if (a.movido) e.currentTarget.scrollLeft = a.izq - dx;
    },
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => {
      const a = estado.current;
      const el = e.currentTarget;
      estado.current = null;
      delete el.dataset.arrastrando;
      if (a?.movido) {
        // Que el «click» que llega justo después no abra la ficha de nadie.
        const parar = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
        el.addEventListener("click", parar, { capture: true, once: true });
        setTimeout(() => el.removeEventListener("click", parar, { capture: true }), 50);
      }
    },
    onPointerCancel: (e: React.PointerEvent<HTMLDivElement>) => {
      estado.current = null;
      delete e.currentTarget.dataset.arrastrando;
    },
  };
}
