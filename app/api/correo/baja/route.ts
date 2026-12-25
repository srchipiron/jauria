import { after, NextResponse, type NextRequest } from "next/server";
import { bajaEnBrevoPorEnlace } from "@/lib/correo/bajas-en-brevo";
import { crearCliente } from "@/lib/supabase/server";

// Baja con un toque (cabecera List-Unsubscribe de cada correo): Gmail y el correo del iPhone enseñan «Darse de baja» y
// mandan un POST aquí sin abrir nada. Abierto en el navegador (GET), lleva a la pantalla de baja para confirmarlo.

const ES_TOKEN = /^[0-9a-f]{48}$/;
const TIPOS = ["salidas", "recordatorios", "club", "todo"];

function leer(peticion: NextRequest) {
  const t = peticion.nextUrl.searchParams.get("t") ?? "";
  const tipo = peticion.nextUrl.searchParams.get("tipo") ?? "todo";
  return ES_TOKEN.test(t) && TIPOS.includes(tipo) ? { t, tipo } : null;
}

export async function POST(peticion: NextRequest) {
  const datos = leer(peticion);
  if (datos) {
    const supabase = await crearCliente();
    const { error } = await supabase.rpc("correo_baja", { p_token: datos.t, p_tipo: datos.tipo });
    // Si no se ha apuntado, que el programa de correo lo sepa y lo repita (con un 200 lo daría por hecho).
    if (error) return new NextResponse(null, { status: 503 });
    after(() => bajaEnBrevoPorEnlace(datos.t));
  }
  return new NextResponse(null, { status: 200 });
}

export async function GET(peticion: NextRequest) {
  const datos = leer(peticion);
  const destino = datos ? `/correo/baja/${datos.t}?tipo=${datos.tipo}` : "/";
  return NextResponse.redirect(new URL(destino, peticion.nextUrl.origin));
}
