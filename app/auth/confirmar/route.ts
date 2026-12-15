import type { EmailOtpType } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { GALLETA_GOOGLE } from "@/lib/google";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";

const TIPOS: EmailOtpType[] = ["recovery", "email_change", "email", "signup", "invite"];

// Aquí llevan los enlaces de los correos (recuperar contraseña, confirmar email…). Comprueba el enlace con la base de
// datos, abre la sesión y manda a donde toque. Vale aunque el correo se abra en otro móvil que el que lo pidió.
export async function GET(peticion: Request) {
  const url = new URL(peticion.url);
  const tokenHash = url.searchParams.get("token_hash") ?? "";
  const tipo = url.searchParams.get("type") as EmailOtpType | null;
  // Solo destinos dentro de la propia app (nada de «//otra-web.com»).
  const pedido = url.searchParams.get("siguiente") ?? "/";
  const siguiente = /^\/(?!\/)[\w\-/]*$/.test(pedido) ? pedido : "/";

  if (tokenHash && tipo && TIPOS.includes(tipo)) {
    const supabase = await crearCliente();
    const { error } = await supabase.auth.verifyOtp({ type: tipo, token_hash: tokenHash });
    if (!error) return tipo === "recovery" ? conPermisoParaCambiar(new URL(siguiente, url.origin)) : NextResponse.redirect(new URL(siguiente, url.origin));
  }

  // Vuelta de «Entrar con Google» (lo marca la galleta que puso `entrarConGoogle`).
  const galletas = await cookies();
  const deGoogle = galletas.get(GALLETA_GOOGLE)?.value;
  if (deGoogle) {
    const codigoDeGoogle = url.searchParams.get("code");
    let destino = "/entrar?google=sin-cuenta";
    if (codigoDeGoogle) {
      const supabase = await crearCliente();
      const { data, error } = await supabase.auth.exchangeCodeForSession(codigoDeGoogle);
      // Una cuenta creada por el enlace abierto con un correo que aún no se ha confirmado pudo crearla otra persona con
      // un correo ajeno: Google no entra en ella (entraría en la cuenta de otro). Primero, confirmar el correo.
      const servicio = crearClienteDeServicio();
      const { data: pendiente } =
        !error && data.user && servicio
          ? await servicio.from("correo_verificado").select("verificado_en").eq("usuario_id", data.user.id).is("verificado_en", null).maybeSingle()
          : { data: null };
      if (pendiente || (!error && !servicio)) {
        await supabase.auth.signOut({ scope: "local" });
        destino = "/entrar?google=sin-confirmar";
      } else if (!error) {
        // Con la sesión abierta, «Entrar» lleva a su club (o pide antes el código del móvil, si lo tiene activado).
        destino = deGoogle !== "-" && /^\/(?![\/\\])[^\s]*$/.test(deGoogle) ? deGoogle : "/entrar";
      }
    } else if (url.searchParams.get("error_code") !== "signup_disabled") {
      destino = "/entrar?google=error";
    }
    const respuesta = NextResponse.redirect(new URL(destino, url.origin));
    respuesta.cookies.delete(GALLETA_GOOGLE);
    return respuesta;
  }

  // Con el correo de serie de Supabase (mientras no esté el correo propio con las plantillas de Jauría), el enlace
  // pasa por Supabase y vuelve aquí con un `code`. Vale en el mismo navegador donde se pidió. Lo único que lo manda
  // así es «He olvidado mi contraseña», así que después toca ponerla nueva.
  const codigo = url.searchParams.get("code");
  if (codigo) {
    const supabase = await crearCliente();
    const { error } = await supabase.auth.exchangeCodeForSession(codigo);
    if (!error) return conPermisoParaCambiar(new URL(pedido === "/" ? "/nueva-contrasena" : siguiente, url.origin));
  }
  return NextResponse.redirect(new URL("/recuperar?caducado=1", url.origin));
}

// Quien llega por el enlace de «He olvidado mi contraseña» puede poner una nueva sin la actual durante 15 minutos.
// Sin esta marca, «/nueva-contrasena» no deja cambiarla (si no, cualquiera con una sesión abierta en tu móvil podría).
const MARCA_RECUPERAR = "jauria_recuperar";
function conPermisoParaCambiar(destino: URL) {
  const respuesta = NextResponse.redirect(destino);
  respuesta.cookies.set(MARCA_RECUPERAR, "1", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 15 * 60 });
  return respuesta;
}
