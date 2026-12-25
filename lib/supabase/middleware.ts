import { createServerClient } from "@supabase/ssr";
import { ADELANTO_SIN_FALTA, COOKIE_CLUB, inicioDeArranque } from "@/lib/club-de-arranque";
import { OPCIONES_COOKIE } from "@/lib/supabase/cookies";
import { NextResponse, type NextRequest } from "next/server";

// Modo actualización («Al ralentí»): se mira en la base de datos como mucho cada 15 segundos por servidor, para no
// preguntar en cada petición. Si la base no contesta, la app sigue abierta.
type Estado = { mantenimiento: boolean; hasta: number };
let estado: Estado = { mantenimiento: false, hasta: 0 };

// Lo que sigue abierto durante el modo actualización: la propia pantalla, entrar y la administración (para
// comprobar los cambios antes de abrir), y lo que necesita el navegador.
// Lo que se puede abrir sin el código del móvil aunque se tenga activado: la propia pantalla del código, entrar y
// recuperar, la API (cada una mira lo suyo), los textos legales y lo del navegador.
const SIN_CODIGO = /^\/(entrar|auth|recuperar|nueva-contrasena|api|mantenimiento|privacidad|aviso-legal|cookies|manifest\.webmanifest|icono|opengraph-image|robots\.txt|sitemap\.xml)/;

// Y las tareas diarias y la baja de correos con un toque: llevan su propia clave y no se repiten solas si se cierran.
const SIEMPRE_ABIERTO = /^\/(mantenimiento|entrar|admin|manifest\.webmanifest|icono|api\/cron\/|api\/correo\/baja)/;

/**
 * Renueva la sesión en cada petición para que no caduque mientras se usa la app; y aplica el modo actualización.
 * Esto corre delante de TODAS las páginas: si aquí algo falla o se cuelga, se deja pasar la petición tal cual (cada
 * pantalla vuelve a comprobar la sesión por su cuenta). El 27/11/2026 un fallo aquí tiró el sitio entero.
 */
export async function actualizarSesion(peticion: NextRequest) {
  const paso = () => NextResponse.next({ request: peticion });
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return paso();
  try {
    return await Promise.race([
      conSesion(peticion),
      new Promise<NextResponse>((resolver) => setTimeout(() => resolver(paso()), 5000)),
    ]);
  } catch (error) {
    console.error("[middleware] se deja pasar la petición:", error);
    return paso();
  }
}

// Ninguna consulta de aquí espera más de 4 segundos a la base de datos.
const conPrisa: typeof fetch = (entrada, opciones) => fetch(entrada, { ...opciones, signal: opciones?.signal ?? AbortSignal.timeout(4000) });

async function conSesion(peticion: NextRequest) {
  // El ayudante del móvil va él solo al inicio del club: el navegador adelanta esta petición igual, y se despacha sin
  // tocar la sesión (si no, se renovaría dos veces a la vez).
  if (peticion.nextUrl.pathname === "/" && !peticion.nextUrl.search && peticion.headers.get("service-worker-navigation-preload") === ADELANTO_SIN_FALTA && inicioDeArranque(peticion.cookies.get(COOKIE_CLUB)?.value)) {
    return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  }
  let respuesta = NextResponse.next({ request: peticion });

  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookieOptions: OPCIONES_COOKIE,
    global: { fetch: conPrisa },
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
  const { data: sesion } = await supabase.auth.getClaims();

  // Verificación en dos pasos: quien la tiene activada y ha entrado solo con la contraseña no ve nada hasta escribir el
  // código (la base de datos tampoco le deja: JAU157). Saber si tiene el código activado no pregunta a nadie: va en la
  // sesión guardada.
  // Quien entró con Google no lo necesita (ya le protege Google; la base de datos tampoco se lo pide), salvo en la
  // administración de Jauría, que lo pide siempre.
  const conGoogle = (sesion?.claims?.amr as { method?: string }[] | undefined)?.some((a) => a?.method === "oauth") ?? false;
  const aLaAdministracion = /^\/admin(\/|$)/.test(peticion.nextUrl.pathname);
  if (sesion?.claims?.aal === "aal1" && (!conGoogle || aLaAdministracion) && !SIN_CODIGO.test(peticion.nextUrl.pathname)) {
    const { data: nivel } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (nivel?.nextLevel === "aal2" && nivel.currentLevel !== "aal2") {
      const destino = new URL("/entrar/codigo", peticion.url);
      destino.search = "";
      destino.searchParams.set("siguiente", peticion.nextUrl.pathname + peticion.nextUrl.search);
      const aCodigo = NextResponse.redirect(destino, 303);
      for (const galleta of respuesta.cookies.getAll()) aCodigo.cookies.set(galleta);
      return aCodigo;
    }
  }

  if (Date.now() > estado.hasta) {
    // Se apunta ya la próxima vez: si la base tarda, las demás peticiones no se ponen todas a preguntar.
    estado = { ...estado, hasta: Date.now() + 15_000 };
    const { data, error } = await supabase.from("estado_sitio").select("mantenimiento").maybeSingle();
    estado = { mantenimiento: !error && Boolean(data?.mantenimiento), hasta: Date.now() + 15_000 };
  }
  if (!estado.mantenimiento || SIEMPRE_ABIERTO.test(peticion.nextUrl.pathname)) {
    // Quien no tiene sesión ve la portada ya hecha (`app/portada`), sin esperar a que se monte. Se mira la cookie y no
    // `sesion`: si un día no se puede comprobar la firma, quien ha entrado sigue yendo a su club. Con `?q=` se busca.
    const conCookie = peticion.cookies.getAll().some((c) => /^sb-.+-auth-token/.test(c.name));
    if (peticion.nextUrl.pathname === "/" && peticion.method !== "POST" && !conCookie && !peticion.nextUrl.searchParams.has("q")) {
      return NextResponse.rewrite(new URL("/portada", peticion.url), { request: peticion });
    }
    // Quien ya ha entrado y abre la app: derecho a su último club, sin montar la raíz ni preguntar cuáles son los suyos.
    const inicio = sesion?.claims ? inicioDeArranque(peticion.cookies.get(COOKIE_CLUB)?.value) : null;
    if (inicio && peticion.nextUrl.pathname === "/" && peticion.method === "GET" && !peticion.nextUrl.searchParams.has("q")) {
      const aSuClub = NextResponse.redirect(new URL(inicio, peticion.url), 307);
      for (const galleta of respuesta.cookies.getAll()) aSuClub.cookies.set(galleta);
      aSuClub.headers.set("Cache-Control", "private, no-store");
      return aSuClub;
    }
    return respuesta;
  }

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
