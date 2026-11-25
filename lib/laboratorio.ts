import "server-only";
import sharp from "sharp";
import type { TipoMoto } from "@/lib/tipos";

// Laboratorio de pruebas: nombres inventados y fotos dibujadas (no son fotos de nadie) para crear usuarios de prueba.
// Las fotos son dibujos sencillos hechos aquí mismo: sirven para probar subidas, avatares, la ficha y la moderación.

const NOMBRES = ["Antonio", "Manuel", "José", "Francisco", "David", "Juan", "Javier", "Daniel", "Carlos", "Miguel", "Rafael", "Pedro", "Ángel", "Alejandro", "Fernando", "Luis", "Sergio", "Pablo", "Jorge", "Alberto", "María", "Carmen", "Ana", "Isabel", "Laura", "Cristina", "Marta", "Pilar", "Lucía", "Rocío", "Raquel", "Silvia", "Nuria", "Patricia", "Encarna", "Montse"];
const APELLIDOS = ["García", "Martínez", "López", "Sánchez", "Pérez", "Gómez", "Martín", "Jiménez", "Ruiz", "Hernández", "Díaz", "Moreno", "Muñoz", "Álvarez", "Romero", "Navarro", "Torres", "Domínguez", "Gil", "Vázquez", "Serrano", "Ramos", "Blanco", "Molina", "Morales", "Ortega", "Delgado", "Castro", "Ortiz", "Rubio", "Marín", "Sanz", "Iglesias", "Cano", "Garrido", "Cortés"];
const MOTES = ["El Rubio", "Chispas", "Trueno", "La Jefa", "Pistón", "El Abuelo", "Rayo", "Gasolina", "El Niño", "Curvas", "Bujía", "Lobo", "La Morena", "Turbo", "El Calvo", "Mecánico", "Tormenta", "Cuervo", "Pirata", "Rodillas", "Escape", "Gaviota", "Tigre", "Nena"];
const LOCALIDADES = ["Almería", "Roquetas de Mar", "El Ejido", "Níjar", "Vícar", "Huércal de Almería", "Aguadulce", "Carboneras", "Mojácar", "Vera", "Berja", "Tabernas"];
export const MOTOS: Record<TipoMoto, string[]> = {
  trail: ["BMW R 1250 GS", "Honda Africa Twin", "Yamaha Ténéré 700", "KTM 890 Adventure", "Suzuki V-Strom 650"],
  naked: ["Yamaha MT-07", "Kawasaki Z900", "Honda CB650R", "Triumph Street Triple", "Suzuki SV650"],
  deportiva: ["Yamaha R1", "Honda CBR600RR", "Kawasaki Ninja ZX-6R", "Ducati Panigale V2", "Suzuki GSX-R750"],
  custom: ["Harley-Davidson Fat Boy", "Indian Scout", "Honda Rebel 500", "Kawasaki Vulcan S", "Harley-Davidson Sportster"],
  turismo: ["BMW R 1250 RT", "Honda Gold Wing", "Yamaha Tracer 9", "Kawasaki Versys 1000", "BMW K 1600 GT"],
  scooter: ["Yamaha TMAX", "Honda Forza 350", "Piaggio Beverly 400", "Kymco AK 550", "Honda X-ADV"],
  enduro: ["KTM 300 EXC", "Husqvarna TE 300", "Beta RR 300", "Sherco 300 SEF", "GasGas EC 250"],
  clasica: ["Royal Enfield Classic 350", "Triumph Bonneville", "Kawasaki W800", "Moto Guzzi V7", "Honda CB 750 Four de 1978"],
  otra: ["Ural con sidecar", "Can-Am Spyder", "Moto de campo sin papeles"],
};
const TIPOS: TipoMoto[] = ["trail", "naked", "deportiva", "custom", "turismo", "scooter", "enduro", "clasica"];

export type FotosDePrueba = "ambas" | "cara" | "moto" | "ninguna";
export const FOTOS_DE_PRUEBA: { valor: FotosDePrueba; texto: string }[] = [
  { valor: "ambas", texto: "Con foto y con moto" },
  { valor: "cara", texto: "Solo su foto" },
  { valor: "moto", texto: "Solo la moto" },
  { valor: "ninguna", texto: "Sin fotos" },
];

const azar = <T,>(lista: readonly T[]) => lista[Math.floor(Math.random() * lista.length)]!;

/** Una persona inventada (lo que no se diga, al azar). */
export function personaInventada(dicho: { nombre?: string; mote?: string; tipo?: TipoMoto | "" } = {}) {
  const tipo = (dicho.tipo || azar(TIPOS)) as TipoMoto;
  const nombre = dicho.nombre?.trim() || `${azar(NOMBRES)} ${azar(APELLIDOS)} ${azar(APELLIDOS)}`;
  return {
    nombre,
    mote: dicho.mote?.trim() || (Math.random() < 0.6 ? azar(MOTES) : null),
    tipo,
    moto: azar(MOTOS[tipo]),
    localidad: azar(LOCALIDADES),
  };
}

/** Email de prueba que no existe (dominio .test): nombre sin tildes y un trozo al azar. */
export function emailDePrueba(nombre: string) {
  const base = nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, ".")
    .replace(/^\.|\.$/g, "")
    .split(".")
    .slice(0, 2)
    .join(".");
  return `${base || "prueba"}.${crypto.randomUUID().slice(0, 6)}@lab.jauria.test`;
}

/** Contraseña de prueba sin letras que se confunden. */
export function contrasenaDePrueba() {
  const letras = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(14)), (b) => letras[b % letras.length]).join("");
}

const PIELES = ["#f1c7a5", "#e0ac83", "#c68b62", "#a86d4a", "#f5d5bb"];
const PELOS = ["#2b1d14", "#4a3020", "#8a5a2b", "#c9c9c9", "#d9a441", "#151515"];
const FONDOS = ["#1e3a5f", "#5b2333", "#2f4f2f", "#4b2e83", "#7a4a12", "#203040", "#5c5c5c"];

/** Dibujo de una cara (avatar). */
function svgCara() {
  const piel = azar(PIELES);
  const pelo = azar(PELOS);
  const fondo = azar(FONDOS);
  const barba = Math.random() < 0.45;
  const gafas = Math.random() < 0.4;
  const panuelo = Math.random() < 0.3;
  const calvo = !panuelo && Math.random() < 0.2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs><radialGradient id="f" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="${fondo}" stop-opacity="0.75"/><stop offset="1" stop-color="${fondo}"/></radialGradient></defs>
  <rect width="512" height="512" fill="url(#f)"/>
  <path d="M86 512c10-110 80-160 170-160s160 50 170 160z" fill="#1d1d1f"/>
  <path d="M196 352h120l-14 40h-92z" fill="${piel}"/>
  <ellipse cx="256" cy="236" rx="112" ry="132" fill="${piel}"/>
  ${calvo ? "" : `<path d="M144 220c0-90 50-128 112-128s112 38 112 128c-20-46-60-64-112-64s-92 18-112 64z" fill="${pelo}"/>`}
  ${panuelo ? `<path d="M140 206c10-80 60-116 116-116s106 36 116 116c-40-24-76-32-116-32s-76 8-116 32z" fill="#b3261e"/><circle cx="200" cy="140" r="6" fill="#fff"/><circle cx="300" cy="130" r="6" fill="#fff"/>` : ""}
  ${barba ? `<path d="M150 260c6 80 50 132 106 132s100-52 106-132c-20 40-56 60-106 60s-86-20-106-60z" fill="${pelo}"/>` : ""}
  ${gafas ? `<rect x="168" y="210" width="76" height="46" rx="18" fill="#111"/><rect x="268" y="210" width="76" height="46" rx="18" fill="#111"/><rect x="242" y="226" width="28" height="8" fill="#111"/>` : `<circle cx="210" cy="236" r="10" fill="#222"/><circle cx="302" cy="236" r="10" fill="#222"/>`}
  <path d="M226 318q30 18 60 0" stroke="#7a3b2e" stroke-width="8" fill="none" stroke-linecap="round"/>
</svg>`;
}

const COLORES_MOTO = ["#c62828", "#1565c0", "#f9a825", "#2e7d32", "#212121", "#ef6c00", "#6a1b9a", "#eceff1"];

/** Dibujo de una moto en carretera, con algo distinto según el tipo. */
function svgMoto(tipo: TipoMoto) {
  const color = azar(COLORES_MOTO);
  const cielo = azar([["#ff9a5a", "#4a2c6b"], ["#8ec5fc", "#e0c3fc"], ["#f6d365", "#fda085"], ["#5ee7df", "#3a6073"]]);
  const alta = ["trail", "enduro"].includes(tipo);
  const baja = ["custom", "scooter"].includes(tipo);
  const rueda = tipo === "scooter" ? 50 : alta ? 82 : 74;
  const y = 470 - rueda;
  const deposito = baja ? `M470 ${y - 40} q60 -50 150 -20 l20 30 z` : alta ? `M460 ${y - 90} l180 -10 l30 60 l-220 20 z` : `M470 ${y - 70} q80 -60 170 -10 l10 40 l-190 10 z`;
  const carenado = tipo === "deportiva" || tipo === "turismo" ? `<path d="M640 ${y - 110} l90 30 l-20 90 l-90 -10 z" fill="${color}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
  <defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cielo[1]}"/><stop offset="1" stop-color="${cielo[0]}"/></linearGradient></defs>
  <rect width="1280" height="720" fill="url(#c)"/>
  <circle cx="1040" cy="200" r="70" fill="#fff6d5" opacity="0.85"/>
  <path d="M0 420 L180 260 L330 380 L520 210 L760 400 L960 280 L1280 420 V720 H0z" fill="#3b3f58" opacity="0.8"/>
  <path d="M0 470 H1280 V720 H0z" fill="#2b2b2b"/>
  <path d="M0 590 H1280" stroke="#e8e8e8" stroke-width="10" stroke-dasharray="60 50"/>
  <circle cx="440" cy="${y + 4}" r="${rueda}" fill="#111"/><circle cx="440" cy="${y + 4}" r="${rueda * 0.45}" fill="#9e9e9e"/>
  <circle cx="800" cy="${y + 4}" r="${rueda}" fill="#111"/><circle cx="800" cy="${y + 4}" r="${rueda * 0.45}" fill="#9e9e9e"/>
  <path d="M440 ${y} L560 ${y - 60} L720 ${y - 60} L800 ${y}" stroke="#555" stroke-width="16" fill="none"/>
  <path d="${deposito}" fill="${color}"/>
  ${carenado}
  <path d="M520 ${y - 40} h180 v26 h-200z" fill="#3a3a3a"/>
  <path d="M760 ${y - 80} L800 ${y}" stroke="#bbb" stroke-width="12"/>
  <path d="M740 ${y - 100} l60 -20" stroke="#222" stroke-width="12" stroke-linecap="round"/>
  <path d="M380 ${y - 10} l120 -30 l20 20 l-130 30z" fill="#777"/>
</svg>`;
}

/** Foto dibujada lista para guardar (WebP). */
export async function fotoDibujada(que: "cara" | "moto", tipo: TipoMoto = "naked"): Promise<Buffer> {
  const svg = que === "cara" ? svgCara() : svgMoto(tipo);
  return sharp(Buffer.from(svg)).webp({ quality: 80 }).toBuffer();
}
