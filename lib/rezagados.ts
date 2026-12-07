// Quién se ha quedado atrás en una salida en directo (v0.64.15, del compendio de los estudios, punto 6: «aviso de
// rezagado»). Lo usan «El grupo en ruta» (en el servidor) y el aviso del directo para quien lleva la salida y quien
// cierra (en el móvil). Solo con las posiciones que ya se comparten: nada nuevo se guarda.
import { kilometros, type Punto } from "@/lib/gpx";

/** Sin posición nueva desde hace más de esto: sin señal (lo mismo que pinta en gris el mapa del directo). */
export const SIN_SENAL_MS = 5 * 60_000;
/** Más lejos que esto de quien abre (o del grupo, si nadie abre): se ha quedado atrás o se ha ido por otro lado. */
export const LEJOS_KM = 5;

export type Posicion = { usuario_id: string; lat: number; lon: number; actualizada_en: string };

export const conSenal = (p: Posicion | undefined, ahora: number) => !!p && ahora - new Date(p.actualizada_en).getTime() <= SIN_SENAL_MS;
export const minutosSin = (p: Posicion, ahora: number) => Math.max(1, Math.round((ahora - new Date(p.actualizada_en).getTime()) / 60_000));
export const km = (n: number) => `${n.toLocaleString("es-ES", { maximumFractionDigits: 1 })} km`;

/**
 * Contra qué se mide «lejos»: quien abre, si tiene señal; si nadie abre (o no tiene señal), quien lleva la salida, si
 * tiene señal; y si no, el centro de los que tienen señal (con 3 o más, para que dos sueltos no se den por grupo).
 * Lo de quien lleva la salida (4/12/2026, auditoría del lunes): en una salida pequeña sin papeles repartidos, con dos
 * compartiendo, el aviso no saltaba nunca aunque quien la lleva estuviera ahí con su posición.
 */
export function referenciaDelGrupo(
  posiciones: Posicion[],
  guia: string | null,
  ahora: number,
  lleva: string | null = null,
): { punto: Punto; de: string; quien: string | null } | null {
  const frescas = posiciones.filter((p) => conSenal(p, ahora));
  const deGuia = guia ? posiciones.find((p) => p.usuario_id === guia) : undefined;
  if (deGuia && conSenal(deGuia, ahora)) return { punto: [deGuia.lat, deGuia.lon], de: "de quien abre", quien: guia };
  const deQuienLleva = lleva ? posiciones.find((p) => p.usuario_id === lleva) : undefined;
  if (deQuienLleva && conSenal(deQuienLleva, ahora)) return { punto: [deQuienLleva.lat, deQuienLleva.lon], de: "de quien lleva la salida", quien: lleva };
  if (frescas.length < 3) return null;
  const media = (f: (p: Posicion) => number) => frescas.reduce((s, p) => s + f(p), 0) / frescas.length;
  return { punto: [media((p) => p.lat), media((p) => p.lon)], de: "del grupo", quien: null };
}

/** Lo que pasa con cada uno que comparte: sin señal (minutos) o lejos (km), o nada. */
export function comoVa(p: Posicion, referencia: ReturnType<typeof referenciaDelGrupo>, ahora: number): { sinSenal: number | null; lejos: number | null; distancia: number | null } {
  if (!conSenal(p, ahora)) return { sinSenal: minutosSin(p, ahora), lejos: null, distancia: null };
  if (!referencia || referencia.quien === p.usuario_id) return { sinSenal: null, lejos: null, distancia: null };
  const distancia = kilometros([referencia.punto, [p.lat, p.lon]]);
  return { sinSenal: null, lejos: distancia > LEJOS_KM ? distancia : null, distancia };
}

/** Los que se han quedado atrás (sin señal o lejos), con el motivo ya escrito. Sin contar a quien mira. */
export function rezagados(posiciones: Posicion[], guia: string | null, ahora: number, yo?: string, lleva: string | null = null) {
  const referencia = referenciaDelGrupo(posiciones, guia, ahora, lleva);
  return posiciones
    .filter((p) => p.usuario_id !== yo)
    .map((p) => {
      const c = comoVa(p, referencia, ahora);
      const motivo = c.sinSenal !== null ? `sin señal desde hace ${c.sinSenal} min` : c.lejos !== null ? `a ${km(c.lejos)} ${referencia!.de}` : null;
      return { usuario_id: p.usuario_id, motivo };
    })
    .filter((r): r is { usuario_id: string; motivo: string } => r.motivo !== null);
}
