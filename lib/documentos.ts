// Documentos del club (migración 44): lo que comparten la pantalla, las acciones y la descarga.

export const CATEGORIAS_DOCUMENTO = [
  { valor: "estatutos", nombre: "Estatutos" },
  { valor: "actas", nombre: "Actas" },
  { valor: "seguro", nombre: "Seguro" },
  { valor: "normas", nombre: "Normas de ruta" },
  { valor: "cuentas", nombre: "Cuentas" },
  { valor: "otro", nombre: "Otros" },
] as const;

export type CategoriaDocumento = (typeof CATEGORIAS_DOCUMENTO)[number]["valor"];

export type Documento = {
  id: string;
  titulo: string;
  categoria: CategoriaDocumento;
  visibilidad: "socios" | "junta";
  nombre_fichero: string;
  tipo: string;
  bytes: number;
  subido_en: string;
};

export const COLUMNAS_DOCUMENTO = "id, titulo, categoria, visibilidad, nombre_fichero, tipo, bytes, subido_en";

/** Lo que cabe en una subida (Vercel no deja pasar peticiones de más de 4,5 MB). */
export const TOPE_DOCUMENTO = 4 * 1024 * 1024;

/** Los formatos que se aceptan, por su extensión. */
export const FORMATOS: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  odt: "application/vnd.oasis.opendocument.text",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
};

export const ACEPTA = ".pdf,.jpg,.jpeg,.png,.docx,.xlsx,.odt,.ods";

/**
 * Qué es de verdad el fichero, mirando sus primeros bytes y no solo el nombre (así no cuela otra cosa con un nombre
 * cambiado). null si no es de los que se aceptan.
 */
export function tipoDeFichero(nombre: string, inicio: Uint8Array): string | null {
  const extension = nombre.toLowerCase().split(".").pop() ?? "";
  const tipo = FORMATOS[extension];
  if (!tipo) return null;
  const empieza = (...bytes: number[]) => bytes.every((b, i) => inicio[i] === b);
  if (tipo === "application/pdf") return empieza(0x25, 0x50, 0x44, 0x46) ? tipo : null;
  if (tipo === "image/jpeg") return empieza(0xff, 0xd8, 0xff) ? tipo : null;
  if (tipo === "image/png") return empieza(0x89, 0x50, 0x4e, 0x47) ? tipo : null;
  // Word, Excel y LibreOffice son ficheros comprimidos (ZIP).
  return empieza(0x50, 0x4b, 0x03, 0x04) ? tipo : null;
}

export function tamano(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}

// Qué es un documento a juzgar por el nombre del fichero («Póliza Mapfre 2027.pdf» → seguro). Solo propone: quien
// sube lo ve marcado y lo cambia si no es. Null si el nombre no dice nada.
const PISTAS_DE_CATEGORIA: [CategoriaDocumento, string[]][] = [
  ["estatutos", ["estatuto", "estatutos"]],
  ["actas", ["acta", "actas", "asamblea", "reunion"]],
  ["seguro", ["seguro", "seguros", "poliza", "aseguradora", "responsabilidad"]],
  ["normas", ["norma", "normas", "reglamento", "protocolo", "conducta"]],
  ["cuentas", ["cuenta", "cuentas", "balance", "presupuesto", "tesoreria", "ingresos", "gastos"]],
];

export function adivinarCategoria(nombreFichero: string): CategoriaDocumento | null {
  const sinExtension = nombreFichero.replace(/\.[a-z0-9]{1,5}$/i, "");
  const palabras = sinExtension
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
  for (const [categoria, pistas] of PISTAS_DE_CATEGORIA) {
    if (palabras.some((p) => pistas.includes(p))) return categoria;
  }
  return null;
}
