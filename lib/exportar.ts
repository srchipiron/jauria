// Sacar listados a Excel. Es un CSV pensado para el Excel en español: separado por «;», con la marca UTF-8 delante
// (si no, salen mal las tildes y la «ñ») y saltos de línea de Windows. Se abre con doble clic.

type Celda = string | number | null | undefined;

function celda(valor: Celda): string {
  if (valor === null || valor === undefined) return "";
  if (typeof valor === "number") return String(valor).replace(".", ",");
  // Que Excel no tome un texto que empieza por = + - @ como una fórmula.
  const texto = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
  return /[";\r\n]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
}

export function csvParaExcel(cabecera: string[], filas: Celda[][]): string {
  return "﻿" + [cabecera, ...filas].map((fila) => fila.map(celda).join(";")).join("\r\n") + "\r\n";
}

/** Respuesta que el móvil o el ordenador descargan como fichero. */
export function descargaCsv(nombre: string, contenido: string): Response {
  return new Response(contenido, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nombre.replace(/[^a-z0-9.-]/gi, "-")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
