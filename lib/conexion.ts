import "server-only";

/**
 * La IP de quien se conecta, para los frenos (nunca se guarda en claro). En Vercel, la que pone Vercel
 * (`x-vercel-forwarded-for`, o `x-real-ip`): la primera de `x-forwarded-for` la puede escribir el propio móvil y con ella
 * se saltaba el freno por conexión. Fuera de Vercel (en local), la de `x-forwarded-for` que pone el servidor de Next.
 */
export function ipDeConexion(cabeceras: Headers): string {
  const primera = (v: string | null) => (v ?? "").split(",")[0]!.trim();
  if (process.env.VERCEL) return primera(cabeceras.get("x-vercel-forwarded-for")) || primera(cabeceras.get("x-real-ip"));
  return primera(cabeceras.get("x-forwarded-for")) || primera(cabeceras.get("x-real-ip"));
}
