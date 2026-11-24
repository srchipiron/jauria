import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID } from "@/lib/tipos";

// «Añadir a mi calendario»: la salida como evento (.ics), que el móvil abre con su calendario.
// Lleva un aviso el día antes y otro 2 horas antes. La base de datos decide si quien lo pide puede ver la salida.

/** Texto para un campo de iCalendar: sin saltos ni caracteres que lo rompan. */
function campo(texto: string) {
  // Cualquier salto de línea (también un \r suelto) se escribe como \n: así no se pueden colar líneas nuevas.
  return texto.replace(/\\/g, "\\\\").replace(/[\r\n]+/g, "\\n").replace(/([,;])/g, "\\$1");
}

/** Fecha en UTC con el formato de iCalendar: 20261124T083000Z. */
function fechaIcs(fecha: Date) {
  return fecha.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Las líneas de más de 75 caracteres se parten (lo pide el formato). */
function partir(linea: string) {
  const trozos: string[] = [];
  for (let i = 0; i < linea.length; i += 73) trozos.push((i ? " " : "") + linea.slice(i, i + 73));
  return trozos.join("\r\n");
}

export async function GET(peticion: Request, { params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  if (!ES_UUID.test(id)) return new Response("No encontrada", { status: 404 });

  const supabase = await crearCliente();
  const { data } = await supabase
    .from("salidas")
    .select("titulo, descripcion, fecha, punto_encuentro, encuentro_lat, encuentro_lon, estado, ruta_km, clubes!inner(slug, nombre)")
    .eq("id", id)
    .eq("clubes.slug", slug)
    .maybeSingle();
  if (!data) return new Response("No encontrada", { status: 404 });

  const club = data.clubes as unknown as { nombre: string };
  const inicio = new Date(data.fecha as string);
  // Si no se sabe cuánto dura, se aparta el día: 6 horas.
  const fin = new Date(inicio.getTime() + 6 * 60 * 60 * 1000);
  const enlace = new URL(`/c/${slug}/salidas/${id}`, peticion.url).toString();
  const notas = [data.descripcion as string | null, data.ruta_km ? `Ruta: ${Math.round(Number(data.ruta_km))} km` : null, enlace]
    .filter(Boolean)
    .join("\n\n");

  const lineas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Jauria//Salidas//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:salida-${id}@jauria`,
    `DTSTAMP:${fechaIcs(new Date())}`,
    `DTSTART:${fechaIcs(inicio)}`,
    `DTEND:${fechaIcs(fin)}`,
    `SUMMARY:${campo(`${data.titulo as string} · ${club.nombre}`)}`,
    `LOCATION:${campo(data.punto_encuentro as string)}`,
    data.encuentro_lat !== null && data.encuentro_lon !== null ? `GEO:${data.encuentro_lat};${data.encuentro_lon}` : null,
    `DESCRIPTION:${campo(notas)}`,
    `URL:${enlace}`,
    data.estado === "cancelada" ? "STATUS:CANCELLED" : "STATUS:CONFIRMED",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${campo(`Mañana: ${data.titulo as string}`)}`,
    "TRIGGER:-P1D",
    "END:VALARM",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${campo(`En 2 horas: ${data.titulo as string}`)}`,
    "TRIGGER:-PT2H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter((l): l is string => l !== null);

  const fichero = (data.titulo as string).normalize("NFD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "salida";
  return new Response(lineas.map(partir).join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fichero}.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
