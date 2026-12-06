// Las cuentas del club (migración 116): lo que entra y lo que sale, con su justificante. Lo usan la pantalla, las
// acciones y la exportación a Excel.

export type TipoMovimiento = "ingreso" | "gasto";

export type Movimiento = {
  id: string;
  tipo: TipoMovimiento;
  fecha: string;
  concepto: string;
  categoria: string;
  importe: number;
  origen: "a_mano" | "cuota" | "inscripciones";
  justificante_tipo: string | null;
};

export const COLUMNAS_MOVIMIENTO = "id, tipo, fecha, concepto, categoria, importe, origen, justificante_tipo";

/** Las categorías, en el orden en que se ofrecen. `caja` es el dinero que ya había: suma al saldo, no al año. */
export const CATEGORIAS: { valor: string; nombre: string; tipo: TipoMovimiento }[] = [
  { valor: "cuotas", nombre: "Cuotas", tipo: "ingreso" },
  { valor: "inscripciones", nombre: "Inscripciones", tipo: "ingreso" },
  { valor: "patrocinios", nombre: "Patrocinios", tipo: "ingreso" },
  { valor: "ventas", nombre: "Ventas (ropa, lotería…)", tipo: "ingreso" },
  { valor: "subvenciones", nombre: "Subvenciones", tipo: "ingreso" },
  { valor: "caja", nombre: "Lo que ya había", tipo: "ingreso" },
  { valor: "comidas", nombre: "Comidas", tipo: "gasto" },
  { valor: "seguro", nombre: "Seguro", tipo: "gasto" },
  { valor: "material", nombre: "Ropa y material", tipo: "gasto" },
  { valor: "trofeos", nombre: "Trofeos y regalos", tipo: "gasto" },
  { valor: "alojamiento", nombre: "Alojamiento", tipo: "gasto" },
  { valor: "viajes", nombre: "Viajes y peajes", tipo: "gasto" },
  { valor: "banco", nombre: "Banco y gestoría", tipo: "gasto" },
];

export const nombreDeCategoria = (valor: string) => CATEGORIAS.find((c) => c.valor === valor)?.nombre ?? "Otros";

export function categoriaValida(tipo: TipoMovimiento, valor: string) {
  return valor === "otros" || CATEGORIAS.some((c) => c.valor === valor && c.tipo === tipo);
}

/** Lo que puede pesar un justificante: una foto se reduce en el móvil; un PDF sube tal cual. */
export const TOPE_JUSTIFICANTE = 4 * 1024 * 1024;

/** Qué es de verdad el justificante, por sus primeros bytes. */
export function tipoDeJustificante(inicio: Uint8Array): "application/pdf" | "image/jpeg" | "image/png" | null {
  const empieza = (...bytes: number[]) => bytes.every((b, i) => inicio[i] === b);
  if (empieza(0x25, 0x50, 0x44, 0x46)) return "application/pdf";
  if (empieza(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (empieza(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  return null;
}

/** Totales de una lista de apuntes. El dinero que ya había (`caja`) no es ingreso del año. */
export function totales(lista: Pick<Movimiento, "tipo" | "categoria" | "importe">[]) {
  let ingresos = 0;
  let gastos = 0;
  let caja = 0;
  for (const m of lista) {
    const importe = Number(m.importe);
    if (m.tipo === "gasto") gastos += importe;
    else if (m.categoria === "caja") caja += importe;
    else ingresos += importe;
  }
  return { ingresos, gastos, caja, resultado: ingresos - gastos };
}
