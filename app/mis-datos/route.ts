import { strToU8, zipSync } from "fflate";
import { redirect } from "next/navigation";
import { csvParaExcel } from "@/lib/exportar";
import { fechaConAnio, isoAFechaLocal } from "@/lib/formato";
import { urlDeFoto } from "@/lib/fotos";
import { usuarioActual } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";
import { leerFichero } from "@/lib/almacen";
import { nombreDePapel, type Papel } from "@/lib/taller";

// «Llévate tus datos» (migración 117): un ZIP con todo lo tuyo. Hojas para abrir con Excel (Mi taller, salidas, puntos,
// motos, cuotas y mensajes), el JSON completo para llevarlo a otra app y la lista de tus fotos con su enlace. Las
// fotos no van dentro: pesan mucho y siguen en su sitio; con la lista se bajan cuando quieras.

type Fila = Record<string, unknown>;
const lista = (datos: Fila, clave: string) => ((datos[clave] as Fila[] | null) ?? []) as Fila[];
const dia = (v: unknown) => (typeof v === "string" && v ? fechaConAnio(v.length === 10 ? `${v}T12:00:00Z` : v) : null);
const texto = (v: unknown) => (v === null || v === undefined ? null : typeof v === "number" ? v : String(v));
const sino = (v: unknown) => (v === true ? "Sí" : v === false ? "No" : null);
// Sin pasar lista, en una salida ya hecha cuenta como que fue (como en los puntos: `fue is not false`); antes salía vacío.
const fuiste = (s: Fila) => (s.fue === false ? "No" : s.fue === true || (typeof s.fecha === "string" && Date.parse(s.fecha) < Date.now()) ? "Sí" : null);

const LEEME = `Tus datos de Jauría

Aquí tienes todo lo tuyo, para guardarlo o llevarlo a otra app:

- mi-taller.csv y mi-taller-fechas.csv: el cuaderno de tus motos y las fechas que vencen (ITV, seguro…).
- salidas.csv: las salidas a las que te apuntaste y si fuiste.
- puntos.csv: de dónde salen tus puntos del ranking, club a club.
- motos.csv, cuotas.csv y mensajes.csv: tus motos, las cuotas que tienes pagadas y lo que has escrito en los chats.
- fotos.csv: tus fotos, con el enlace para bajarlas.
- papeles/: los papeles de tus motos que guardaste en Mi taller (póliza, permiso de circulación…), tal cual los subiste.
- todo.json: todo lo anterior y más (perfil, clubes, votos, rutas guardadas, avisos que mandaste, uso de la app…), en un
  formato que leen otras apps.

Los .csv se abren con doble clic en Excel, LibreOffice o Google Sheets.
`;

export async function GET() {
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("mis_datos");
  if (error || !data) {
    if (error?.hint === "JAU157") redirect("/entrar/codigo?siguiente=/mis-datos");
    if (!(await usuarioActual())) redirect("/entrar?siguiente=/mis-datos");
    return new Response("Ahora mismo no se pueden preparar tus datos. Vuelve atrás y prueba otra vez en un momento.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const datos = data as Fila;
  const hoy = isoAFechaLocal(new Date().toISOString()).slice(0, 10);
  const perfil = (datos.perfil as Fila | null) ?? {};
  const fotos = [...new Set([perfil.foto_ruta, perfil.moto_foto_ruta, ...lista(datos, "motos").map((m) => m.foto), ...((datos.fotos as string[] | null) ?? [])]
    .filter((r): r is string => typeof r === "string" && r.length > 0))];

  const ficheros: Record<string, Uint8Array> = {
    "LEEME.txt": strToU8(LEEME),
    "todo.json": strToU8(JSON.stringify(datos, null, 2)),
    "mi-taller.csv": strToU8(
      csvParaExcel(
        ["Día", "Moto", "Tipo", "Qué se le hizo", "Km", "Taller", "Coste (€)", "Nota"],
        lista(datos, "taller_apuntes").map((a) => [dia(a.fecha), texto(a.moto), texto(a.tipo), texto(a.que), texto(a.km), texto(a.taller), a.coste === null ? null : Number(a.coste), texto(a.nota)]),
      ),
    ),
    "mi-taller-fechas.csv": strToU8(
      csvParaExcel(
        ["Moto", "Qué", "Vence", "Vence a los km", "Cada km", "Teléfono", "Nota"],
        lista(datos, "taller_fechas").map((f) => [texto(f.moto), texto(f.titulo ?? f.tipo), dia(f.vence), texto(f.vence_km), texto(f.cada_km), texto(f.telefono), texto(f.nota)]),
      ),
    ),
    "salidas.csv": strToU8(
      csvParaExcel(
        ["Día", "Club", "Salida", "Km", "Fuiste", "Llegaste", "En casa"],
        lista(datos, "salidas").map((s) => [dia(s.fecha), texto(s.club), texto(s.salida), s.km === null ? null : Number(s.km), fuiste(s), dia(s.llego_en), dia(s.en_casa_en)]),
      ),
    ),
    "puntos.csv": strToU8(
      csvParaExcel(
        ["Día", "Club", "Por qué", "Detalle", "Puntos"],
        lista(datos, "puntos").map((p) => [dia(p.fecha), texto(p.club), texto(p.concepto), texto(p.detalle), Number(p.puntos)]),
      ),
    ),
    "motos.csv": strToU8(
      csvParaExcel(
        ["Moto", "Tipo", "Principal", "Matrícula", "Desde"],
        lista(datos, "motos").map((m) => [texto(m.nombre), texto(m.tipo), sino(m.principal), texto(m.matricula), dia(m.desde)]),
      ),
    ),
    "cuotas.csv": strToU8(
      csvParaExcel(
        ["Club", "Cuota", "Importe (€)", "Pagada el"],
        lista(datos, "cuotas_pagadas").map((c) => [texto(c.club), texto(c.cuota), Number(c.importe), dia(c.pagada_en)]),
      ),
    ),
    "mensajes.csv": strToU8(
      csvParaExcel(
        ["Día", "Club", "Chat", "Texto"],
        lista(datos, "mensajes").map((m) => [dia(m.fecha), texto(m.club), texto(m.canal), m.mensaje_de_voz ? "(mensaje de voz)" : texto(m.texto)]),
      ),
    ),
    "fotos.csv": strToU8(csvParaExcel(["Enlace"], fotos.map((r) => [urlDeFoto(r)]))),
  };

  // Los papeles de la moto (migración 163) sí van dentro: son pocos, solo tuyos y no tienen enlace público.
  const papeles = await misPapeles(supabase);
  Object.assign(ficheros, papeles.ficheros);
  if (papeles.faltan.length) {
    ficheros["LEEME.txt"] = strToU8(`${LEEME}\nOJO: estos papeles no se han podido leer ahora y no van dentro. Vuelve a bajarlo más tarde:\n${papeles.faltan.map((f) => `- ${f}`).join("\n")}\n`);
  }

  const zip = zipSync(ficheros, { level: 6 });
  return new Response(zip, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="jauria-mis-datos-${hoy}.zip"`,
      "Cache-Control": "private, no-store",
    },
  });
}

/** Los papeles de mis motos, con su fichero: primero con mi sesión (solo los míos), después la ruta con la de servicio. */
async function misPapeles(supabase: Awaited<ReturnType<typeof crearCliente>>): Promise<{ ficheros: Record<string, Uint8Array>; faltan: string[] }> {
  const { data, error } = await supabase.from("taller_papeles").select("id, clase, titulo, nombre_fichero, moto:motos(nombre)").limit(200);
  const papeles = (data ?? []) as unknown as (Pick<Papel, "id" | "clase" | "titulo" | "nombre_fichero"> & { moto: { nombre: string | null } | null })[];
  const servicio = crearClienteDeServicio();
  if (error || (papeles.length && !servicio)) return { ficheros: {}, faltan: ["todos los papeles de Mi taller"] };
  if (!papeles.length || !servicio) return { ficheros: {}, faltan: [] };
  const { data: rutas } = await servicio.from("taller_papeles").select("id, ruta").in("id", papeles.map((p) => p.id));
  const rutaDe = new Map((rutas ?? []).map((r) => [r.id as string, r.ruta as string]));
  const limpio = (t: string) => t.replace(/[\\/:*?"<>|\r\n]+/g, " ").trim().slice(0, 60) || "papel";
  const salida: Record<string, Uint8Array> = {};
  const faltan: string[] = [];
  for (const p of papeles) {
    const ruta = rutaDe.get(p.id);
    const fichero = ruta ? await leerFichero(ruta) : null;
    if (!fichero?.ok) {
      faltan.push(nombreDePapel(p));
      continue;
    }
    const extension = p.nombre_fichero.split(".").pop()?.toLowerCase() ?? "pdf";
    let nombre = `papeles/${limpio(p.moto?.nombre ?? "Moto")} - ${limpio(nombreDePapel(p))}.${extension}`;
    for (let n = 2; nombre in salida; n++) nombre = nombre.replace(/( \(\d+\))?\.[^.]+$/, ` (${n}).${extension}`);
    salida[nombre] = new Uint8Array(await fichero.arrayBuffer());
  }
  return { ficheros: salida, faltan };
}
