// «Lo que usa vuestro club» (Panel → Lo que usa el club): cada club enciende solo lo que le sirve. Así la misma app
// vale para un motoclub con sede, nevera y normas, y para un grupo de amigos que solo queda para rodar.
// Cada función es una columna booleana de `clubes` que cambia quien administra el club (la base de datos lo exige).

import type { TipoClub } from "@/lib/tipos";

export type Funcion = {
  /** Nombre del campo del formulario y de la columna de `clubes`. */
  columna: "sede_activa" | "sede_en_la_web" | "nevera_activa" | "material_activo" | "normas_activas" | "buzon_activo" | "sin_cuotas";
  titulo: string;
  detalle: string;
  /** Solo para clubes (un grupo de amigos no lo ve). */
  soloClub?: boolean;
  /** La columna dice lo contrario de «usar» (sin_cuotas): la casilla marcada la pone a false. */
  alReves?: boolean;
  /** Solo tiene sentido con otra encendida (se apaga sola si la otra está apagada). */
  depende?: Funcion["columna"];
};

export const FUNCIONES: { grupo: string; funciones: Funcion[] }[] = [
  {
    grupo: "El local",
    funciones: [
      {
        columna: "sede_activa",
        titulo: "Sede",
        detalle: "Quien tiene llave la abre y la cierra de un toque, todos ven si está abierta (con aviso en la app al abrirse) y queda el registro.",
        soloClub: true,
      },
      {
        columna: "sede_en_la_web",
        titulo: "«Abierto ahora» en la web",
        detalle: "Con la sede abierta, vuestra web pública lo dice junto a dónde estáis.",
        soloClub: true,
        depende: "sede_activa",
      },
      {
        columna: "nevera_activa",
        titulo: "Nevera",
        detalle: "Bebidas y picoteo con su foto y precio. Cada uno toca lo que coge y la app lleva lo que debe; la junta marca «Pagado».",
        soloClub: true,
      },
      {
        columna: "material_activo",
        titulo: "Material",
        detalle: "La banderola, la carpa, los chalecos… con su foto, cuántos hay y dónde se guardan. Quien se lleva algo toca «Me lo llevo» y todos saben quién lo tiene.",
        soloClub: true,
      },
    ],
  },
  {
    grupo: "Convivencia",
    funciones: [
      {
        columna: "normas_activas",
        titulo: "Normas con puntos",
        detalle: "Vuestras normas, numeradas, a mano de todos. Cada uno empieza con sus puntos en el carné; la junta apunta las faltas y los puntos vuelven al año.",
        soloClub: true,
      },
      {
        columna: "buzon_activo",
        titulo: "Buzón anónimo",
        detalle: "Cualquiera escribe a la junta (o solo a la presidencia) sin que se sepa quién es, y ve la respuesta.",
        soloClub: true,
      },
    ],
  },
  {
    grupo: "Dinero",
    funciones: [
      {
        columna: "sin_cuotas",
        titulo: "Cuotas",
        detalle: "Cuotas de socio con su estado en el carné y recordatorios. Si no cobráis cuotas, apágalo y deja de salir en todos sitios.",
        soloClub: true,
        alReves: true,
      },
    ],
  },
];

/** Las funciones que ve un club o un grupo. */
export function funcionesPara(tipo: TipoClub | null | undefined) {
  return FUNCIONES.map((g) => ({ ...g, funciones: g.funciones.filter((f) => !f.soloClub || tipo !== "grupo") })).filter((g) => g.funciones.length);
}
