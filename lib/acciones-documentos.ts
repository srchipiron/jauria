"use server";

import { revalidatePath } from "next/cache";
import { crearCliente } from "@/lib/supabase/server";
import { almacenListo, guardar, quitar } from "@/lib/almacen";
import { CATEGORIAS_DOCUMENTO, TOPE_DOCUMENTO, tipoDeFichero } from "@/lib/documentos";
import { mensajeDeError } from "@/lib/errores";
import { ES_UUID, type EstadoAccion } from "@/lib/tipos";

// Documentos del club. Quién puede (la junta) lo decide la base de datos; el fichero no se enseña nunca con un enlace
// público: se descarga a través de la app.

export async function subirDocumento(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const titulo = String(datos.get("titulo") ?? "").trim().slice(0, 120);
  const fichero = datos.get("fichero");
  if (!(fichero instanceof File) || !fichero.size) return { error: "Elige el fichero." };
  if (fichero.size > TOPE_DOCUMENTO) return { error: "El fichero pesa más de 4 MB. Si es un PDF escaneado, prueba a escanearlo con menos calidad." };
  if (!almacenListo()) return { error: "Ahora mismo no se pueden subir ficheros. Avisa a la administración de Jauría." };
  const bytes = new Uint8Array(await fichero.arrayBuffer());
  const tipo = tipoDeFichero(fichero.name, bytes.subarray(0, 8));
  if (!tipo) return { error: "Ese fichero no vale: sube un PDF, una foto (JPG o PNG), un Word o un Excel." };
  // No viene ninguno marcado de partida, para que se elija a conciencia (antes salía «Actas» y los estatutos acababan ahí).
  const categoria = String(datos.get("categoria") ?? "");
  if (!categoria) return { error: "Elige qué es el documento (estatutos, actas, seguro…)." };

  const supabase = await crearCliente();
  const { data: club } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  if (!club) return { error: "No se encuentra el club." };
  const extension = fichero.name.toLowerCase().split(".").pop();
  const ruta = `${club.id as string}/d.${crypto.randomUUID()}.${extension}`;
  const nombre = fichero.name.replace(/[\\/\r\n"]/g, "").slice(-160) || `documento.${extension}`;

  // Primero se registra con la sesión de quien sube (si no puede, aquí se para) y después se guarda el fichero.
  const { data: fila, error } = await supabase
    .from("documentos")
    .insert({
      club_id: club.id,
      titulo: titulo || nombre.replace(/\.[^.]+$/, ""),
      categoria: CATEGORIAS_DOCUMENTO.some((c) => c.valor === categoria) ? categoria : "otro",
      visibilidad: datos.get("visibilidad") === "junta" ? "junta" : "socios",
      ruta,
      nombre_fichero: nombre,
      tipo,
      bytes: bytes.byteLength,
    })
    .select("id")
    .single();
  if (error || !fila) return { error: error ? mensajeDeError(error) : "No se ha podido subir el documento." };
  try {
    await guardar(ruta, bytes, tipo, "private, max-age=0, no-store");
  } catch {
    await supabase.rpc("quitar_documento", { p_documento: fila.id });
    return { error: "No se ha podido guardar el fichero. Inténtalo de nuevo en un momento." };
  }
  revalidatePath(`/c/${slug}/documentos`);
  return { ok: "Documento subido." };
}

export async function quitarDocumento(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra el documento." };
  if (datos.get("seguro") !== "on") return { error: "Marca la casilla para confirmar." };
  const supabase = await crearCliente();
  const { data: ruta, error } = await supabase.rpc("quitar_documento", { p_documento: id });
  if (error) return { error: mensajeDeError(error) };
  if (!ruta) return { error: "No tienes permiso para quitar este documento." };
  await quitar([ruta as string]);
  revalidatePath(`/c/${slug}/documentos`);
  return { ok: "Documento quitado." };
}
