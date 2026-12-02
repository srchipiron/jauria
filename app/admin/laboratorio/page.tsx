import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FlaskConical } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Formulario } from "@/components/formulario";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { borrarUsuarioLabAdmin, crearUsuarioLabAdmin, crearVariosLabAdmin, darPuntosLabAdmin, entrarComoAdmin } from "@/lib/acciones-admin";
import { fechaCorta } from "@/lib/formato";
import { FOTOS_DE_PRUEBA } from "@/lib/laboratorio";
import { laboratorioPermitido } from "@/lib/novedades";
import { crearCliente } from "@/lib/supabase/server";
import { NOMBRE_TIPO_MOTO, nombresDeRol, ORDEN_ROL, TIPOS_DE_MOTO, type Rol, type TipoClub, type TipoMoto } from "@/lib/tipos";

export const metadata: Metadata = { title: "Laboratorio" };

type UsuarioDeLab = {
  usuario_id: string;
  email: string;
  nombre: string;
  mote: string | null;
  foto_ruta: string | null;
  moto_foto_ruta: string | null;
  moto_tipo: TipoMoto | null;
  notas: string | null;
  creado_en: string;
  clubes: { club_id: string; nombre: string; slug: string; rol: Rol; extra: number }[];
};

const NOMBRE_ROL = nombresDeRol("club");
const NOMBRE_ROL_GRUPO = nombresDeRol("grupo");
/** El rol con su nombre de club y, si cambia, el de grupo («Junta / Ayuda a llevarlo»): vale para los dos. */
const rolEnLosDos = (r: Rol) => (NOMBRE_ROL[r] === NOMBRE_ROL_GRUPO[r] ? NOMBRE_ROL[r] : `${NOMBRE_ROL[r]} / ${NOMBRE_ROL_GRUPO[r]}`);
/** Los clubes de ejemplo: si están, el laboratorio los propone; si no, «Ninguno» (para no llenar un club de verdad). */
const DE_EJEMPLO = ["demo", "ejemplo-norte", "auditoria-club", "auditoria-grupo"];

/** Botones de opción a la vista (sin desplegables): uno por valor. */
function Opciones({ nombre, opciones, marcada }: { nombre: string; opciones: { valor: string; texto: string }[]; marcada: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      {opciones.map((o) => (
        <label key={o.valor} className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm has-checked:border-primary has-checked:bg-primary/15">
          <input type="radio" name={nombre} value={o.valor} defaultChecked={o.valor === marcada} className="accent-(--primary)" />
          {o.texto}
        </label>
      ))}
    </div>
  );
}

// Laboratorio de pruebas: usuarios de mentira para probarlo todo, entrar como ellos y darles puntos. No existe en el sitio real.
export default async function Laboratorio() {
  if (!laboratorioPermitido()) notFound();
  const supabase = await crearCliente();
  const [{ data: usuarios }, { data: clubes }, { data: tiposDeClub }] = await Promise.all([
    supabase.rpc("admin_lab_usuarios"),
    supabase.rpc("admin_clubes"),
    supabase.from("clubes").select("id, tipo"),
  ]);
  const lista = (usuarios ?? []) as UsuarioDeLab[];
  const listaClubes = ((clubes ?? []) as { id: string; slug: string; nombre: string; activo: boolean }[]).filter((c) => c.activo);
  const opcionesClub = [{ valor: "", texto: "Ninguno" }, ...listaClubes.map((c) => ({ valor: c.id, texto: c.nombre }))];
  const porDefecto = DE_EJEMPLO.map((slug) => listaClubes.find((c) => c.slug === slug)).find(Boolean)?.id ?? "";
  const tipoDe = new Map(((tiposDeClub ?? []) as { id: string; tipo: TipoClub }[]).map((c) => [c.id, c.tipo]));

  return (
    <>
      <header>
        <h1 className="titular flex items-center gap-2 text-3xl">
          <FlaskConical className="size-8" />
          Laboratorio
        </h1>
        <p className="mt-1 text-muted-foreground">
          Usuarios de prueba para probarlo todo: créalos como quieras, entra como ellos y dales puntos. Sus emails acaban en «@lab.jauria.test» y sus fotos
          son dibujos. Este apartado no existe en el sitio real.
        </p>
      </header>

      <section>
        <TituloSeccion>Crear un usuario de prueba</TituloSeccion>
        <Formulario accion={crearUsuarioLabAdmin} boton="Crear usuario de prueba" vaciar={false}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Nombre (vacío = al azar)
              <Input name="nombre" maxLength={120} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Mote (vacío = al azar o ninguno)
              <Input name="mote" maxLength={40} />
            </label>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">Club</legend>
            <Opciones nombre="club" opciones={opcionesClub} marcada={porDefecto} />
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">Rol en el club</legend>
            <Opciones nombre="rol" opciones={ORDEN_ROL.map((r) => ({ valor: r, texto: rolEnLosDos(r) }))} marcada="socio" />
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">Fotos</legend>
            <Opciones nombre="fotos" opciones={FOTOS_DE_PRUEBA.map((f) => ({ valor: f.valor, texto: f.texto }))} marcada="ambas" />
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">Moto</legend>
            <Opciones nombre="tipo" opciones={[{ valor: "", texto: "Al azar" }, ...TIPOS_DE_MOTO.map((t) => ({ valor: t.tipo, texto: t.nombre }))]} marcada="" />
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Puntos de La Manada para empezar
              <Input name="puntos" inputMode="numeric" placeholder="0" />
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Para qué es (nota)
              <Input name="notas" maxLength={500} placeholder="Ej.: probar el rango Leyenda" />
            </label>
          </div>
        </Formulario>
      </section>

      <section>
        <TituloSeccion>Crear varios de golpe</TituloSeccion>
        <Formulario accion={crearVariosLabAdmin} boton="Crear usuarios al azar" variante="outline" vaciar={false}>
          <p className="text-sm text-muted-foreground">Nombres, motos y motes al azar; mezcla roles (socios, jefe de ruta, aspirante, junta, simpatizante) y fotos (con, sin, solo moto, solo cara).</p>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">Club</legend>
            <Opciones nombre="club" opciones={opcionesClub} marcada={porDefecto} />
          </fieldset>
          <label className="flex max-w-40 flex-col gap-1 text-sm font-semibold">
            Cuántos (hasta 20)
            <Input name="cuantos" inputMode="numeric" defaultValue="5" />
          </label>
        </Formulario>
      </section>

      <section>
        <TituloSeccion>Usuarios de prueba ({lista.length})</TituloSeccion>
        {lista.length ? (
          <ul className="flex flex-col gap-3">
            {lista.map((u) => (
              <li key={u.usuario_id} className="flex flex-col gap-3 rounded-xl border bg-card p-4">
                <div className="flex items-center gap-3">
                  <Avatar nombre={u.mote ?? u.nombre} foto={u.foto_ruta} />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{u.mote ? `${u.mote} (${u.nombre})` : u.nombre}</p>
                    <p className="truncate text-sm text-muted-foreground">{u.email}</p>
                    <p className="text-sm text-muted-foreground">
                      {u.moto_tipo ? NOMBRE_TIPO_MOTO[u.moto_tipo] : "Sin tipo de moto"} · {u.foto_ruta ? "con foto" : "sin foto"} ·{" "}
                      {u.moto_foto_ruta ? "con foto de moto" : "sin foto de moto"} · desde el {fechaCorta(u.creado_en)}
                    </p>
                    {u.notas ? <p className="text-sm italic">{u.notas}</p> : null}
                  </div>
                </div>
                <Formulario accion={entrarComoAdmin.bind(null, u.usuario_id)} boton={`Entrar como ${u.mote ?? u.nombre.split(" ")[0]}`} tamano="sm">
                  <p className="text-xs text-muted-foreground">Se cierra tu sesión de administración. Para volver, «Salir» y entra con tu cuenta y el código del móvil.</p>
                </Formulario>
                {u.clubes.length ? (
                  u.clubes.map((c) => (
                    <div key={c.club_id} className="rounded-lg border p-3">
                      <p className="mb-2 flex flex-wrap items-center gap-2 text-sm">
                        <strong>{c.nombre}</strong>
                        <Badge>{nombresDeRol(tipoDe.get(c.club_id))[c.rol]}</Badge>
                        {c.extra ? <span className="text-muted-foreground">{c.extra > 0 ? `+${c.extra}` : c.extra} puntos puestos a mano</span> : null}
                      </p>
                      <Formulario accion={darPuntosLabAdmin.bind(null, u.usuario_id, c.club_id)} boton="Dar puntos" variante="outline" tamano="sm" className="sm:flex-row sm:items-end">
                        <Input name="puntos" inputMode="numeric" placeholder="Puntos (negativo para quitar)" aria-label="Puntos" />
                        <Input name="motivo" maxLength={120} placeholder="Motivo (opcional)" aria-label="Motivo" />
                      </Formulario>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No está en ningún club.</p>
                )}
                <Formulario accion={borrarUsuarioLabAdmin.bind(null, u.usuario_id)} boton="Borrar este usuario de prueba" variante="ghost" tamano="sm" confirmar="¿Borrar este usuario de prueba? Se borran su cuenta y sus fotos." />
              </li>
            ))}
          </ul>
        ) : (
          <Vacio>Todavía no hay usuarios de prueba.</Vacio>
        )}
      </section>
    </>
  );
}
