import { notFound } from "next/navigation";
import { csvParaExcel, descargaCsv } from "@/lib/exportar";
import { fechaConAnio, isoAFechaLocal } from "@/lib/formato";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { todas } from "@/lib/supabase/todas";
import { COLUMNAS_MOVIMIENTO, nombreDeCategoria, type Movimiento } from "@/lib/cuentas";
import { COLUMNAS_LIBRO_SOCIOS, type FilaLibroSocios } from "@/lib/actas";
import { COLUMNAS_INSCRIPCION, type Inscripcion } from "@/lib/inscripciones";
import { ES_UUID, esClub, NOMBRE_TIPO_MOTO, nombresDeRol, type Rol, type TipoMoto, usaCuotas } from "@/lib/tipos";

type Socio = {
  usuario_id: string;
  nombre: string;
  mote: string | null;
  moto: string | null;
  moto_tipo: TipoMoto | null;
  localidad: string | null;
  rol: Rol;
  cargo: string | null;
  alta_en: string;
  telefono: string | null;
};

/** «42,50 €», con un espacio de los normales (el de `Intl` no se parte y en Excel no se encuentra al buscar). */
const euros = (importe: number) => new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(importe).replace(/\s/g, " ");

// Listados de la junta a Excel: ?que=socios, ?que=cuotas o ?que=cuentas[&anio=2027], ?que=libro-socios (quien gestiona socios) y ?que=inscritos&salida=<id>
// (también quien organiza salidas).
export async function GET(peticion: Request, { params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  const busqueda = new URL(peticion.url).searchParams;
  const que = busqueda.get("que");
  const supabase = await crearCliente();
  const dia = isoAFechaLocal(new Date().toISOString()).slice(0, 10);
  const grupo = club.tipo === "grupo";

  // Inscritos de una salida: también para quien organiza salidas (la base de datos decide qué filas ve).
  if (que === "inscritos") {
    const salidaId = busqueda.get("salida") ?? "";
    if (!ES_UUID.test(salidaId) || !(puede("salidas.organizar") || puede("socios.gestionar"))) notFound();
    const [{ data: salida }, { data: lista, error: sinLista }] = await Promise.all([
      supabase.from("salidas").select("titulo").eq("id", salidaId).eq("club_id", club.id).maybeSingle(),
      supabase.from("inscripciones").select(COLUMNAS_INSCRIPCION).eq("salida_id", salidaId).order("creada_en"),
    ]);
    if (!salida) notFound();
    if (sinLista) throw sinLista;
    return descargaCsv(
      `inscritos-${club.slug}-${dia}.csv`,
      csvParaExcel(
        ["Nombre", "Acompañantes", grupo ? "Miembro" : "Socio", "Club de origen", "Teléfono", "Email", "Moto", "Talla", "Come", "Pagada", "Nota", "Inscrito el"],
        ((lista ?? []) as Inscripcion[]).map((i) => [
          i.nombre,
          i.acompanantes,
          i.usuario_id ? "Sí" : "No",
          i.club_de_origen,
          i.telefono,
          i.email,
          i.moto,
          i.talla,
          i.comida ? "Sí" : "No",
          i.pagada ? `Sí${i.pagada_en ? ` (${fechaConAnio(i.pagada_en)})` : ""}` : "No",
          i.nota,
          fechaConAnio(i.creada_en),
        ]),
      ),
    );
  }

  if (!puede("socios.gestionar")) notFound();

  // Las cuentas del club (de un año, o todas), con lo que entra solo de cuotas e inscripciones.
  if (que === "cuentas" && esClub(club.tipo)) {
    const anio = busqueda.get("anio") ?? "";
    const lista = await todas<Movimiento>((desde, hasta) => {
      let consulta = supabase.from("movimientos").select(COLUMNAS_MOVIMIENTO).eq("club_id", club.id);
      if (/^\d{4}$/.test(anio)) consulta = consulta.gte("fecha", `${anio}-01-01`).lte("fecha", `${anio}-12-31`);
      return consulta.order("fecha").order("anotado_en").order("id").range(desde, hasta);
    });
    return descargaCsv(
      `cuentas-${club.slug}-${/^\d{4}$/.test(anio) ? anio : dia}.csv`,
      csvParaExcel(
        ["Fecha", "Concepto", "De qué", "Ingreso", "Gasto", "Justificante"],
        lista.map((m) => [
          fechaConAnio(`${m.fecha}T12:00:00Z`),
          m.concepto,
          nombreDeCategoria(m.categoria),
          m.tipo === "ingreso" ? Number(m.importe) : null,
          m.tipo === "gasto" ? Number(m.importe) : null,
          m.justificante_tipo ? "Sí" : m.origen === "a_mano" ? "No" : "Lo apunta la app",
        ]),
      ),
    );
  }

  // El libro de socios: cada alta con su número y, si se fue, su baja.
  if (que === "libro-socios" && esClub(club.tipo)) {
    const libro = await todas<FilaLibroSocios>((desde, hasta) =>
      supabase.from("libro_socios").select(COLUMNAS_LIBRO_SOCIOS).eq("club_id", club.id).order("numero").range(desde, hasta),
    );
    const roles = nombresDeRol(club.tipo);
    return descargaCsv(
      `libro-de-socios-${club.slug}-${dia}.csv`,
      csvParaExcel(
        ["N.º", "Nombre", "Alta", "Baja", "Condición"],
        libro.map((f) => [
          f.numero,
          f.nombre,
          fechaConAnio(`${f.alta}T12:00:00Z`),
          f.baja ? fechaConAnio(`${f.baja}T12:00:00Z`) : null,
          roles[f.rol],
        ]),
      ),
    );
  }

  const { data, error: sinListado } = await supabase.rpc("listado_socios", { p_club: club.id });
  if (sinListado) throw sinListado;
  const socios = (data ?? []) as Socio[];
  const roles = nombresDeRol(club.tipo);

  if (que === "socios") {
    return descargaCsv(
      `${grupo ? "miembros" : "socios"}-${club.slug}-${dia}.csv`,
      csvParaExcel(
        // En un grupo no hay cargos: esa columna no sale.
        ["Nombre", "Mote", "Rol", ...(grupo ? [] : ["Cargo"]), "Teléfono", "Localidad", "Moto", "Tipo de moto", grupo ? "Miembro desde" : "Socio desde"],
        socios.map((s) => [
          s.nombre,
          s.mote,
          roles[s.rol],
          ...(grupo ? [] : [s.cargo]),
          s.telefono,
          s.localidad,
          s.moto,
          s.moto_tipo ? NOMBRE_TIPO_MOTO[s.moto_tipo] : null,
          fechaConAnio(s.alta_en),
        ]),
      ),
    );
  }

  // Un grupo de amigos no lleva cuotas, ni un club que las ha quitado.
  if (que === "cuotas" && usaCuotas(club)) {
    const [{ data: cuotasData }, pagosData] = await Promise.all([
      supabase.from("cuotas").select("id, nombre, importe").eq("club_id", club.id).order("creada_en"),
      todas<{ cuota_id: string; usuario_id: string; pagada_en: string }>((desde, hasta) =>
        supabase.from("cuota_pagos").select("cuota_id, usuario_id, pagada_en").eq("club_id", club.id).order("cuota_id").order("usuario_id").range(desde, hasta),
      ),
    ]);
    const cuotas = (cuotasData ?? []) as { id: string; nombre: string; importe: number }[];
    const pagos = new Map(
      pagosData.map((p) => [`${p.cuota_id}/${p.usuario_id}`, p.pagada_en]),
    );
    return descargaCsv(
      `cuotas-${club.slug}-${dia}.csv`,
      csvParaExcel(
        ["Nombre", "Teléfono", ...cuotas.map((c) => `${c.nombre} (${euros(Number(c.importe))})`)],
        // Como en la pantalla de cuotas: los simpatizantes no pagan cuota.
        socios.filter((s) => s.rol !== "simpatizante").map((s) => [
          s.mote ? `${s.nombre} (${s.mote})` : s.nombre,
          s.telefono,
          ...cuotas.map((c) => {
            const pagada = pagos.get(`${c.id}/${s.usuario_id}`);
            return pagada ? `Pagada el ${fechaConAnio(pagada)}` : "Pendiente";
          }),
        ]),
      ),
    );
  }

  notFound();
}
