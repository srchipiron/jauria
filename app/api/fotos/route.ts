import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { borrarFotos, subirFotos, type ClaseDeImagen } from "@/lib/fotos-servidor";

// Subir y borrar fotos desde fuera de las pantallas (la simulación del sitio de pruebas), con la sesión de la persona
// en la cabecera «Authorization: Bearer <token>». Las reglas son las mismas que en la app: decide la base de datos.
//
//   POST   (formulario) carpeta, prefijo (opcional), clase (opcional), fotos (uno o varios ficheros) → { rutas }
//   DELETE (JSON) { rutas: [...] } → { ok: true }

const CARPETA = /^(u\/)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const PREFIJO = /^[A-Za-z0-9._-]{0,60}$/;
const CLASES: ClaseDeImagen[] = ["foto", "portada", "logo", "cara", "moto", "cartel"];

function clienteDe(peticion: NextRequest) {
  const token = /^Bearer (.+)$/.exec(peticion.headers.get("authorization") ?? "")?.[1];
  if (!token) return null;
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

export async function POST(peticion: NextRequest) {
  const supabase = clienteDe(peticion);
  if (!supabase) return NextResponse.json({ error: "Falta la sesión." }, { status: 401 });
  const datos = await peticion.formData().catch(() => null);
  if (!datos) return NextResponse.json({ error: "Hace falta un formulario." }, { status: 400 });
  const carpeta = String(datos.get("carpeta") ?? "");
  const prefijo = String(datos.get("prefijo") ?? "");
  const clase = (String(datos.get("clase") ?? "foto") || "foto") as ClaseDeImagen;
  if (!CARPETA.test(carpeta) || !PREFIJO.test(prefijo) || !CLASES.includes(clase)) {
    return NextResponse.json({ error: "Carpeta, prefijo o clase no válidos." }, { status: 400 });
  }
  const ficheros = datos.getAll("fotos").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 6);
  const r = await subirFotos(supabase, carpeta, ficheros, clase, prefijo);
  return NextResponse.json(r, { status: "error" in r ? 400 : 200 });
}

export async function DELETE(peticion: NextRequest) {
  const supabase = clienteDe(peticion);
  if (!supabase) return NextResponse.json({ error: "Falta la sesión." }, { status: 401 });
  const cuerpo = (await peticion.json().catch(() => null)) as { rutas?: unknown } | null;
  const rutas = Array.isArray(cuerpo?.rutas) ? cuerpo.rutas.filter((r): r is string => typeof r === "string").slice(0, 20) : [];
  await borrarFotos(supabase, rutas);
  return NextResponse.json({ ok: true });
}
