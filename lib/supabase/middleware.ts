import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Modo actualización («En boxes»): se mira en la base de datos como mucho cada 15 segundos por servidor, para no
// preguntar en cada petición. Si la base no contesta, la app sigue abierta.
type Estado = { mantenimiento: boolean; hasta: number };
let estado: Estado = { mantenimiento: false, hasta: 0 };

// Lo que sigue abierto durante el modo actualización: la propia pantalla, entrar y la administración (para
// comprobar los cambios antes de abrir), y lo que necesita el navegador.
const SIEMPRE_ABIERTO = /^\/(mantenimiento|entrar|admin|manifest\.webmanifest|icono)/;

/** Renueva la sesión en cada petición para que no caduque mientras se usa la app; y aplica el modo actualización. */
export async function actualizarSesion(peticion: NextRequest) {
  let respuesta = NextResponse.next({ request: peticion });

  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => peticion.cookies.getAll(),
      setAll: (lista) => {
        for (const { name, value } of lista) peticion.cookies.set(name, value);
        respuesta = NextResponse.next({ request: peticion });
        for (const { name, value, options } of lista) respuesta.cookies.set(name, value, options);
      },
    },
  });

  // Renueva la sesión si ha caducado y comprueba su firma aquí mismo (sin preguntar al servidor de cuentas en cada
  // petición, cuando el proyecto firma con claves asimétricas).
  await supabase.auth.getClaims();

  if (Date.now() > estado.hasta) {
    const { data, error } = await supabase.from("estado_sitio").select("mantenimiento").maybeSingle();
    estado = { mantenimiento: !error && Boolean(data?.mantenimiento), hasta: Date.now() + 15_000 };
  }
  if (!estado.mantenimiento || SIEMPRE_ABIERTO.test(peticion.nextUrl.pathname)) return respuesta;

  // La administración de Jauría sigue entrando para comprobar que todo funciona antes de abrir.
  const { data: esAdmin } = await supabase.rpc("soy_admin");
  if (esAdmin === true) return respuesta;

  const pantalla = NextResponse.rewrite(new URL("/mantenimiento", peticion.url), { status: 503 });
  // La sesión renovada no se pierde por enseñar la pantalla.
  for (const galleta of respuesta.cookies.getAll()) pantalla.cookies.set(galleta);
  pantalla.headers.set("Retry-After", "120");
  pantalla.headers.set("Cache-Control", "no-store");
  return pantalla;
}
