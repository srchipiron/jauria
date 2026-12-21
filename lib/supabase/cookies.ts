// Cómo se guardan las cookies de la sesión. Lo de siempre de Supabase (toda la app, `SameSite=Lax`: otra web no las
// manda en un envío suyo) y, cuando la app va por https (pruebas y el sitio real), también `Secure`: el navegador no
// las enseña nunca por una conexión sin cifrar. En el ordenador (http://localhost) no, o no se podría entrar.
// No pueden ser `HttpOnly`: el chat y el código del móvil las leen desde el propio navegador.
export const OPCIONES_COOKIE = {
  path: "/",
  sameSite: "lax" as const,
  secure: (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").startsWith("https://"),
};
