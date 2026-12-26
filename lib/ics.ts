// Calendarios (.ics) de las salidas: una sola salida («Añadir a mi calendario») o el calendario del club, al que uno
// se suscribe desde Google Calendar o el iPhone y le van saliendo solas las salidas abiertas nuevas.

/** Texto para un campo de iCalendar: sin saltos ni caracteres que lo rompan. */
export function campoIcs(texto: string) {
  // Cualquier salto de línea (también un \r suelto) se escribe como \n: así no se pueden colar líneas nuevas.
  return texto.replace(/\\/g, "\\\\").replace(/[\r\n]+/g, "\\n").replace(/([,;])/g, "\\$1");
}

/** Fecha en UTC con el formato de iCalendar: 20261124T083000Z. */
export function fechaIcs(fecha: Date) {
  return fecha.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Las líneas de más de 75 bytes se parten (lo pide el formato). */
function partir(linea: string) {
  const trozos: string[] = [];
  let trozo = "";
  let bytes = 0;
  // Letra a letra (el formato cuenta bytes, y un emoji son varios): así no se parte ninguna por la mitad.
  for (const letra of linea) {
    const suyos = new TextEncoder().encode(letra).length;
    if (bytes + suyos > 73) {
      trozos.push(trozo);
      trozo = "";
      bytes = 0;
    }
    trozo += letra;
    bytes += suyos;
  }
  trozos.push(trozo);
  return trozos.join("\r\n ");
}

export type SalidaIcs = {
  id: string;
  titulo: string;
  descripcion: string | null;
  fecha: string;
  punto_encuentro: string;
  encuentro_lat: number | null;
  encuentro_lon: number | null;
  estado: string;
  ruta_km: number | null;
};

/** Un evento por salida. Con `avisos`, uno el día antes y otro 2 horas antes. */
export function eventoIcs(s: SalidaIcs, club: string, enlace: string, avisos: boolean) {
  const inicio = new Date(s.fecha);
  // Si no se sabe cuánto dura, se aparta el día: 6 horas.
  const fin = new Date(inicio.getTime() + 6 * 60 * 60 * 1000);
  const notas = [s.descripcion, s.ruta_km ? `Ruta: ${Math.round(Number(s.ruta_km))} km` : null, enlace].filter(Boolean).join("\n\n");
  return [
    "BEGIN:VEVENT",
    `UID:salida-${s.id}@jauria`,
    `DTSTAMP:${fechaIcs(new Date())}`,
    `DTSTART:${fechaIcs(inicio)}`,
    `DTEND:${fechaIcs(fin)}`,
    `SUMMARY:${campoIcs(`${s.titulo} · ${club}`)}`,
    s.punto_encuentro ? `LOCATION:${campoIcs(s.punto_encuentro)}` : null,
    s.encuentro_lat !== null && s.encuentro_lon !== null ? `GEO:${s.encuentro_lat};${s.encuentro_lon}` : null,
    `DESCRIPTION:${campoIcs(notas)}`,
    `URL:${enlace}`,
    s.estado === "cancelada" ? "STATUS:CANCELLED" : "STATUS:CONFIRMED",
    ...(avisos
      ? [
          "BEGIN:VALARM",
          "ACTION:DISPLAY",
          `DESCRIPTION:${campoIcs(`Mañana: ${s.titulo}`)}`,
          "TRIGGER:-P1D",
          "END:VALARM",
          "BEGIN:VALARM",
          "ACTION:DISPLAY",
          `DESCRIPTION:${campoIcs(`En 2 horas: ${s.titulo}`)}`,
          "TRIGGER:-PT2H",
          "END:VALARM",
        ]
      : []),
    "END:VEVENT",
  ].filter((l): l is string => l !== null);
}

/** El fichero entero. Con `nombre`, es un calendario para suscribirse (se refresca cada 6 horas). */
export function calendarioIcs(eventos: string[][], nombre?: string) {
  const lineas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Jauria//Salidas//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...(nombre ? [`X-WR-CALNAME:${campoIcs(nombre)}`, "X-WR-TIMEZONE:Europe/Madrid", "REFRESH-INTERVAL;VALUE=DURATION:PT6H", "X-PUBLISHED-TTL:PT6H"] : []),
    ...eventos.flat(),
    "END:VCALENDAR",
  ];
  return lineas.map(partir).join("\r\n") + "\r\n";
}

/** Nombre de fichero sin acentos ni símbolos. */
export function nombreDeFichero(texto: string, porDefecto: string) {
  return texto.normalize("NFD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").toLowerCase() || porDefecto;
}

export const COLUMNAS_ICS = "id, titulo, descripcion, fecha, punto_encuentro, encuentro_lat, encuentro_lon, estado, ruta_km";
