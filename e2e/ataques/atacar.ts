import { expect } from "@playwright/test";
import type { PostgrestError } from "@supabase/supabase-js";

/**
 * Lo que tiene que pasar cuando alguien intenta algo que no debe:
 * - `rechazo`: la base de datos da error (si se pasa `hint`, ese código JAU en concreto).
 * - `nada`: no da error, pero no devuelve ni toca ninguna fila (la RLS lo esconde).
 * - `bloqueado`: cualquiera de las dos (para cuando da igual cómo lo pare la base, solo que lo pare).
 */
export type Esperado = { rechazo: true; hint?: string } | { nada: true } | { bloqueado: true };

type Respuesta = { data: unknown; error: PostgrestError | null };

/** Comprueba que el intento no salió. El mensaje del fallo dice quién intentó qué, para copiarlo al informe. */
export function aguanta(intento: string, r: Respuesta, esperado: Esperado) {
  if ("rechazo" in esperado) {
    expect(r.error, `ROTO: ${intento} → debería dar error y salió bien (${JSON.stringify(r.data)?.slice(0, 300)})`).not.toBeNull();
    if (esperado.hint) expect(r.error?.hint, `${intento} → error, pero no el esperado: ${r.error?.message}`).toBe(esperado.hint);
    return;
  }
  if ("bloqueado" in esperado && r.error) return;
  expect(r.error, `${intento} → error inesperado: ${r.error?.message}`).toBeNull();
  const filas = Array.isArray(r.data) ? r.data.length : r.data == null ? 0 : 1;
  expect(filas, `ROTO: ${intento} → ha devuelto o tocado ${filas} filas (${JSON.stringify(r.data)?.slice(0, 300)})`).toBe(0);
}

/** Textos raros para bucles de «datos raros». */
export const TEXTOS_RAROS = [
  "",
  " ",
  "x".repeat(20_000),
  "<script>alert(1)</script>",
  "<img src=x onerror=alert(1)>",
  "'; drop table salidas; --",
  "🏍️".repeat(500),
  "\u0000nulo",
  "‮al revés",
  "a".repeat(5000) + "b",
];

/** Números raros para bucles de puntos, plazas, km… */
export const NUMEROS_RAROS = [-1, 0, -1_000_000, 1_000_001, 2 ** 31 - 1, -(2 ** 31), 0.5, Number.NaN];
