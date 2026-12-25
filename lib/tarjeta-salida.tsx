import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { aligerar, type Punto } from "@/lib/gpx";
import { iconoSvg } from "@/lib/lobo";
import { inicial } from "@/lib/formato";

// La tarjeta de una salida para mandar por WhatsApp o subir a historias: vertical (1080×1350, la de Instagram), con la
// ruta dibujada como una raya (sin teselas de mapa: no cuestan nada y no hace falta pedirlas a nadie), el club, la
// salida, la fecha y los km, y la dirección de la web del club. Las fotos del almacén son WebP y el generador no las
// admite: el escudo va con la inicial en el color del club, como en el resto de vistas previas.

// La letra de la app (Barlow, licencia OFL: lib/fuentes/OFL.txt), en TTF porque el generador no lee WOFF2. Se cargan
// una vez por servidor.
let fuentes: Promise<{ name: string; data: Buffer; weight: 700 | 800; style: "normal" | "italic" }[]> | null = null;
function cargarFuentes() {
  fuentes ??= Promise.all([
    readFile(join(process.cwd(), "lib/fuentes/Barlow-Bold.ttf")),
    readFile(join(process.cwd(), "lib/fuentes/BarlowCondensed-ExtraBoldItalic.ttf")),
  ]).then(([texto, titular]) => [
    { name: "Barlow", data: texto, weight: 700, style: "normal" },
    { name: "Titular", data: titular, weight: 800, style: "italic" },
  ]);
  fuentes.catch(() => (fuentes = null));
  return fuentes;
}

export const TAMANO_TARJETA = { width: 1080, height: 1350 };

const ICONO = `data:image/svg+xml;utf8,${encodeURIComponent(iconoSvg())}`;
const FONDO = "#0b0908";
const CAJA = { ancho: 1080, alto: 620, margen: 90 };

function colorSeguro(color: string | null | undefined) {
  return color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#f97316";
}

/** Luminancia relativa (WCAG) de un #rrggbb. */
function luz(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** El color del club aclarado hasta leerse sobre el fondo oscuro (4,5:1): un azul marino no se vería. */
function legibleSobreOscuro(hex: string) {
  let c = hex;
  for (let i = 0; i < 10 && (luz(c) + 0.05) / (luz(FONDO) + 0.05) < 4.5; i++) {
    c = `#${[1, 3, 5].map((j) => Math.round(parseInt(c.slice(j, j + 2), 16) + (255 - parseInt(c.slice(j, j + 2), 16)) * 0.2).toString(16).padStart(2, "0")).join("")}`;
  }
  return c;
}

/**
 * El trazado en coordenadas de la caja: proyección sencilla (la longitud encogida por el coseno de la latitud, que en
 * una ruta de un día no se nota), encajada y centrada, y aligerada a 240 puntos (no hace falta más para una raya).
 */
export function trazadoEnCaja(ruta: Punto[], ancho = CAJA.ancho, alto = CAJA.alto, margen = CAJA.margen) {
  const puntos = aligerar(ruta, 240);
  const lat0 = (puntos.reduce((t, p) => t + p[0], 0) / puntos.length) * (Math.PI / 180);
  const xy = puntos.map(([lat, lon]) => [lon * Math.cos(lat0), -lat] as const);
  const xs = xy.map((p) => p[0]);
  const ys = xy.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const escala = Math.min((ancho - 2 * margen) / (x1 - x0 || 1e-9), (alto - 2 * margen) / (y1 - y0 || 1e-9));
  const dx = (ancho - (x1 - x0) * escala) / 2;
  const dy = (alto - (y1 - y0) * escala) / 2;
  const caja = xy.map(([x, y]) => [Math.round((x - x0) * escala + dx), Math.round((y - y0) * escala + dy)] as const);
  return {
    d: caja.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" "),
    inicio: caja[0]!,
    fin: caja[caja.length - 1]!,
  };
}

/** El escudo (la inicial, en el color del club) y su nombre. */
function Club({ nombre, color: c }: { nombre: string; color: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
      <div
        style={{
          width: 72,
          height: 72,
          borderRadius: 18,
          background: c,
          color: FONDO,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 42,
          fontWeight: 700,
        }}
      >
        {inicial(nombre)}
      </div>
      <div style={{ fontSize: 38, fontWeight: 700, color: "#e7e1dc", maxWidth: 820 }}>{nombre}</div>
    </div>
  );
}

/** Abajo, la web del club y Jauría. */
function Pie({ web }: { web: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderTop: "2px solid #3a332e", paddingTop: 30 }}>
      <div style={{ fontSize: 36, fontWeight: 700, color: "#fbfaf9" }}>{web}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 28, color: "#cdc6bf" }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={ICONO} width={44} height={44} />
        Jauría
      </div>
    </div>
  );
}

async function opciones() {
  const fonts = await cargarFuentes().catch((e) => {
    console.error("Tarjeta sin su letra:", e);
    return undefined;
  });
  return { ...TAMANO_TARJETA, fonts };
}

export async function tarjetaDeSalida({
  color,
  club,
  titulo,
  fecha,
  dia,
  datos,
  hicimos,
  web,
  ruta,
}: {
  color?: string | null;
  club: string;
  titulo: string;
  /** «Viernes 11 de diciembre · 09:00 h». */
  fecha: string;
  /** «11 dic», en grande si no hay ruta que dibujar. */
  dia: string;
  /** «90 km de ruta» o vacío. */
  datos: string;
  /** Al terminar: «Hicimos 180 km con 12 moteros». */
  hicimos: string | null;
  /** La web pública del club, sin «https://». */
  web: string;
  ruta: Punto[] | null;
}) {
  const c = legibleSobreOscuro(colorSeguro(color));
  const trazo = ruta ? trazadoEnCaja(ruta) : null;
  const tamTitulo = titulo.length > 48 ? 80 : titulo.length > 28 ? 100 : 120;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: FONDO, color: "#fbfaf9", fontFamily: "Barlow" }}>
        {/* La ruta (o, sin ella, la fecha en grande). */}
        <div style={{ width: CAJA.ancho, height: CAJA.alto, display: "flex", alignItems: "center", justifyContent: "center", background: "#1a1f1b", position: "relative" }}>
          {trazo ? (
            <svg width={CAJA.ancho} height={CAJA.alto} viewBox={`0 0 ${CAJA.ancho} ${CAJA.alto}`}>
              {/* Un borde oscuro debajo para que la raya se lea sobre cualquier fondo. */}
              <path d={trazo.d} stroke="#000000" strokeOpacity={0.55} strokeWidth={26} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <path d={trazo.d} stroke={c} strokeWidth={14} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx={trazo.fin[0]} cy={trazo.fin[1]} r={16} fill="#fbfaf9" stroke={FONDO} strokeWidth={6} />
              <circle cx={trazo.inicio[0]} cy={trazo.inicio[1]} r={22} fill={c} stroke={FONDO} strokeWidth={8} />
            </svg>
          ) : (
            <div style={{ display: "flex", fontFamily: "Titular", fontSize: 220, fontWeight: 800, color: c, textTransform: "uppercase", fontStyle: "italic" }}>
              {dia}
            </div>
          )}
        </div>

        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 72px 60px" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <Club nombre={club} color={c} />
            <div style={{ marginTop: 30, fontFamily: "Titular", fontSize: tamTitulo, fontWeight: 800, fontStyle: "italic", textTransform: "uppercase", lineHeight: 0.95 }}>{titulo}</div>
            <div style={{ marginTop: 26, fontSize: 40, fontWeight: 700, color: "#e7e1dc" }}>{[fecha, datos].filter(Boolean).join(" · ")}</div>
            {hicimos ? <div style={{ marginTop: 18, fontSize: 48, fontWeight: 700, color: c }}>{hicimos}</div> : null}
          </div>

          <Pie web={web} />
        </div>
      </div>
    ),
    await opciones(),
  );
}

/** El año del club en cifras, para WhatsApp o historias: sin nombres ni fotos de nadie. */
export async function tarjetaDelAnio({ color, club, anio, cifras, web }: { color?: string | null; club: string; anio: number; cifras: { valor: string; texto: string }[]; web: string }) {
  const c = legibleSobreOscuro(colorSeguro(color));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: FONDO, color: "#fbfaf9", fontFamily: "Barlow", padding: "72px 72px 60px" }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <Club nombre={club} color={c} />
          <div style={{ marginTop: 44, display: "flex", fontFamily: "Titular", fontSize: 88, fontWeight: 800, fontStyle: "italic", textTransform: "uppercase", lineHeight: 0.9 }}>Nuestro año</div>
          <div style={{ display: "flex", fontFamily: "Titular", fontSize: 300, fontWeight: 800, fontStyle: "italic", lineHeight: 0.9, color: c }}>{String(anio)}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {cifras.map((x) => (
            <div key={x.texto} style={{ display: "flex", alignItems: "baseline", gap: 24, borderTop: "2px solid #3a332e", padding: "18px 0 14px" }}>
              <div style={{ fontFamily: "Titular", fontSize: 120, fontWeight: 800, fontStyle: "italic", lineHeight: 1 }}>{x.valor}</div>
              <div style={{ fontSize: 46, fontWeight: 700, color: "#cdc6bf" }}>{x.texto}</div>
            </div>
          ))}
        </div>
        <Pie web={web} />
      </div>
    ),
    await opciones(),
  );
}
