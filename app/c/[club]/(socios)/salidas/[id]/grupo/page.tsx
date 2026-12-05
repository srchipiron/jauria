import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft, Phone } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { PAPELES, type PapelEnRuta } from "@/components/papeles-de-la-salida";
import { RefrescarCada } from "@/components/refrescar-cada";
import { hora, telefonoWhatsApp } from "@/lib/formato";
import { kilometros, type Punto } from "@/lib/gpx";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID, nombreVisible } from "@/lib/tipos";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "El grupo en ruta" };

const HORA = 60 * 60 * 1000;
/** Sin posición nueva desde hace más de esto: sin señal (lo mismo que pinta en gris el mapa del directo). */
const SIN_SENAL_MS = 5 * 60_000;
/** Más lejos que esto de quien abre (o del resto, si nadie abre): se ha quedado atrás o se ha ido por otro lado. */
const LEJOS_KM = 5;

type Persona = { usuario_id: string; perfiles: { nombre: string; mote: string | null; foto_ruta: string | null; moto: string | null } | null };
type Ubicacion = { usuario_id: string; lat: number; lon: number; actualizada_en: string };

const minutos = (ms: number) => Math.max(1, Math.round(ms / 60_000));
const km = (n: number) => `${n.toLocaleString("es-ES", { maximumFractionDigits: 1 })} km`;

/**
 * El grupo en ruta, para quien lleva la salida (v0.64.14, del compendio de los estudios: «panel del jefe de ruta»).
 * En una pantalla: quién abre y quién cierra, quién ha llegado al punto de encuentro, quién comparte el directo y
 * desde cuándo, quién se ha quedado lejos, quién está ya en casa y un botón para llamar. Lo que pide atención, arriba.
 * Se pone al día sola cada 20 segundos. Mismas horas que el directo: desde 2 horas antes hasta 14 después.
 */
export default async function ElGrupoEnRuta({ params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  if (!ES_UUID.test(id)) notFound();
  const ficha = `/c/${slug}/salidas/${id}`;
  const supabase = await crearCliente();

  const [{ data: fila }, { data: lista }, { data: papelesData }, { data: llegadasData }, { data: vueltasData }, { data: ubicacionesData }, { data: terminada }] =
    await Promise.all([
      supabase.from("salidas").select("id, titulo, fecha, estado, creado_por").eq("id", id).eq("club_id", club.id).maybeSingle(),
      supabase.from("asistencias").select("usuario_id, perfiles(nombre, mote, foto_ruta, moto)").eq("salida_id", id).order("apuntado_en"),
      supabase.from("salida_papeles").select("papel, usuario_id").eq("salida_id", id),
      supabase.from("llegadas").select("usuario_id, llegado_en, donde").eq("salida_id", id),
      supabase.from("vueltas").select("usuario_id, vuelto_en").eq("salida_id", id),
      supabase.from("ubicaciones").select("usuario_id, lat, lon, actualizada_en").eq("salida_id", id),
      supabase.rpc("salida_terminada", { p_salida: id }),
    ]);
  if (!fila) notFound();
  const salida = fila as { id: string; titulo: string; fecha: string; estado: string; creado_por: string | null };
  const llevoEsta = puede("salidas.organizar") || (puede("salidas.proponer") && salida.creado_por === usuario.id);
  const faltan = new Date(salida.fecha).getTime() - Date.now();
  if (!llevoEsta || salida.estado === "cancelada" || faltan > 2 * HORA || faltan < -14 * HORA) redirect(ficha);

  const gente = (lista ?? []) as unknown as Persona[];
  const papelDe = new Map(((papelesData ?? []) as { papel: PapelEnRuta; usuario_id: string }[]).map((p) => [p.usuario_id, p.papel]));
  const guia = [...papelDe].find(([, p]) => p === "guia")?.[0] ?? null;
  const llegadas = new Map(((llegadasData ?? []) as { usuario_id: string; llegado_en: string; donde: string }[]).map((l) => [l.usuario_id, l]));
  const vueltas = new Map(((vueltasData ?? []) as { usuario_id: string; vuelto_en: string }[]).map((v) => [v.usuario_id, v.vuelto_en]));
  const ahora = Date.now();
  const ubicaciones = new Map(
    ((ubicacionesData ?? []) as Ubicacion[]).filter((u) => ahora - new Date(u.actualizada_en).getTime() < 3 * HORA).map((u) => [u.usuario_id, u]),
  );
  const conSenal = (u: Ubicacion | undefined) => !!u && ahora - new Date(u.actualizada_en).getTime() <= SIN_SENAL_MS;

  // Contra qué se mide «lejos»: quien abre, si comparte; si no, el centro de los que comparten con señal.
  const frescas = [...ubicaciones.values()].filter(conSenal);
  const ubGuia = guia ? ubicaciones.get(guia) : undefined;
  const referencia: { punto: Punto; de: string } | null =
    ubGuia && conSenal(ubGuia)
      ? { punto: [ubGuia.lat, ubGuia.lon], de: "de quien abre" }
      : frescas.length >= 3
        ? { punto: [frescas.reduce((s, u) => s + u.lat, 0) / frescas.length, frescas.reduce((s, u) => s + u.lon, 0) / frescas.length], de: "del grupo" }
        : null;

  // Teléfonos: los que la ficha de cada uno deja ver a quien organiza (lo decide `ficha_socio`).
  const telefonos = new Map(
    await Promise.all(
      gente
        .filter((g) => g.usuario_id !== usuario.id)
        .map(async (g) => {
          const { data } = await supabase.rpc("ficha_socio", { p_club: club.id, p_usuario: g.usuario_id }).maybeSingle();
          return [g.usuario_id, telefonoWhatsApp((data as { telefono: string | null } | null)?.telefono)] as const;
        }),
    ),
  );

  const empezada = faltan <= 0;
  const filas = gente.map((g) => {
    const llegada = llegadas.get(g.usuario_id);
    const vuelta = vueltas.get(g.usuario_id) ?? null;
    const u = ubicaciones.get(g.usuario_id);
    const senal = conSenal(u);
    const lejos = !vuelta && senal && referencia && g.usuario_id !== guia ? kilometros([referencia.punto, [u!.lat, u!.lon]]) : null;
    const avisos: string[] = [];
    if (!vuelta) {
      if (empezada && !llegada && !u && terminada !== true) avisos.push("No ha llegado al punto de encuentro ni comparte el directo");
      if (u && !senal) avisos.push(`Sin señal desde hace ${minutos(ahora - new Date(u.actualizada_en).getTime())} min`);
      if (lejos !== null && lejos > LEJOS_KM) avisos.push(`A ${km(lejos)} ${referencia!.de}`);
    }
    const estado = vuelta
      ? `En casa desde las ${hora(vuelta)}`
      : [
          llegada ? (llegada.donde === "ruta" ? `Se unió por el camino a las ${hora(llegada.llegado_en)}` : `Llegó a las ${hora(llegada.llegado_en)}`) : empezada ? null : "Aún no ha llegado",
          senal ? `Directo: hace ${minutos(ahora - new Date(u!.actualizada_en).getTime())} min${lejos !== null ? `, a ${km(lejos)} ${referencia!.de}` : ""}` : u || avisos.length ? null : "No comparte el directo",
        ]
          .filter(Boolean)
          .join(" · ");
    return { g, papel: papelDe.get(g.usuario_id) ?? null, avisos, estado, vuelta, telefono: telefonos.get(g.usuario_id) ?? "" };
  });
  // Lo que pide atención, arriba; luego quien abre y quien cierra; los que están en casa, al final.
  const orden = (f: (typeof filas)[number]) => (f.avisos.length ? 0 : f.vuelta ? 3 : f.papel ? 1 : 2);
  filas.sort((a, b) => orden(a) - orden(b));

  const atencion = filas.filter((f) => f.avisos.length).length;
  const resumen = [
    `Van ${gente.length}`,
    `${[...llegadas.keys()].filter((u) => gente.some((g) => g.usuario_id === u)).length} han llegado`,
    `${frescas.length} con el directo`,
    `${vueltas.size} en casa`,
  ];

  return (
    <>
      <RefrescarCada segundos={20} />
      <div>
        <Link href={ficha} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground">
          <ChevronLeft className="size-4" /> {salida.titulo}
        </Link>
        <h1 className="titular text-3xl">El grupo en ruta</h1>
        <p className="mt-1.5 text-muted-foreground">{resumen.join(" · ")}. Se pone al día sola.</p>
      </div>

      <p
        role="status"
        className={cn(
          "rounded-xl border p-4 text-lg font-bold",
          atencion ? "border-destructive/60 bg-destructive/10 text-destructive" : "border-exito/50 bg-exito/10",
        )}
      >
        {atencion ? (atencion === 1 ? "1 persona necesita que la mires" : `${atencion} personas necesitan que las mires`) : "Todo en orden"}
      </p>

      <ul className="canto divide-y divide-tono/10 rounded-xl">
        {filas.map(({ g, papel, avisos, estado, telefono }) => {
          const nombre = nombreVisible(g.perfiles);
          const corto = papel ? PAPELES.find((p) => p.papel === papel)?.corto : null;
          return (
            <li key={g.usuario_id} className="flex items-start gap-3 px-4 py-3">
              <Avatar nombre={nombre} foto={g.perfiles?.foto_ruta} className="mt-0.5 size-10 text-sm" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {nombre}
                  {g.usuario_id === usuario.id ? <span className="font-normal text-muted-foreground"> (tú)</span> : null}
                  {corto ? <span className="font-normal text-muted-foreground"> · {corto.toLowerCase()}</span> : null}
                </p>
                {avisos.map((a) => (
                  <p key={a} className="text-sm font-semibold text-destructive">
                    {a}
                  </p>
                ))}
                {estado ? <p className="text-sm text-muted-foreground">{estado}</p> : null}
              </div>
              {telefono ? (
                <a
                  href={`tel:+${telefono}`}
                  aria-label={`Llamar a ${nombre}`}
                  className={cn(
                    "flex size-12 shrink-0 items-center justify-center rounded-full border",
                    avisos.length ? "border-transparent bg-destructive text-white" : "border-tono/15 bg-card",
                  )}
                >
                  <Phone className="size-5" />
                </a>
              ) : null}
            </li>
          );
        })}
      </ul>

      <p className="text-sm text-muted-foreground">
        «Sin señal» es que su móvil lleva más de 5 minutos sin mandar la posición: puede ser la cobertura o que haya cerrado la app. «Lejos» es a más de {LEJOS_KM} km
        de quien abre (o del grupo, si nadie abre). El teléfono sale si esa persona lo enseña en su ficha.
      </p>
    </>
  );
}
