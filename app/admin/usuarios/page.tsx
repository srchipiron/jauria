import type { Metadata } from "next";
import { Search } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { HistorialDePuntos } from "@/components/manada-piezas";
import type { Movimiento } from "@/lib/manada";
import { Vacio } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ajustarPuntosAdmin, borrarUsuarioAdmin, contrasenaTemporalAdmin, quitarAjusteAdmin, retirarPerfilAdmin, suspenderUsuarioAdmin } from "@/lib/acciones-admin";
import { fechaCorta } from "@/lib/formato";
import { nombresDeRol, type Rol, type TipoClub } from "@/lib/tipos";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";

export const metadata: Metadata = { title: "Usuarios" };

type Usuario = { id: string; email: string; nombre: string | null; mote: string | null; creado_en: string; ultimo_acceso: string | null; clubes: string | null; es_admin: boolean };
type Ajuste = { id: string; puntos: number; motivo: string; creado_en: string };
type ClubConAjustes = { club_id: string; nombre: string; slug: string; suma: number; ajustes: Ajuste[] };

const conSigno = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** `admin_usuarios` busca con `like`: los comodines que escriba quien busca se escapan (un «%» o un «_» no valen por todo). */
const sinComodines = (t: string) => t.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * `admin_usuarios` da los clubes como «Nombre (rol)» con el rol en crudo («jefe_ruta»). Aquí se cambia por su nombre
 * según sea club o grupo («Jefe de ruta», «Miembro»…).
 */
function clubesLegibles(texto: string | null, tipos: Map<string, TipoClub>) {
  if (!texto) return texto;
  return texto
    .split(" · ")
    .map((trozo) => {
      const m = /^(.*) \(([a-z_]+)(, de baja)?\)$/.exec(trozo);
      if (!m) return trozo;
      const nombre = nombresDeRol(tipos.get(m[1] ?? "") ?? "club")[m[2] as Rol];
      return nombre ? `${m[1]} (${nombre}${m[3] ?? ""})` : trozo;
    })
    .join(" · ");
}

// Buscar a cualquiera por email o nombre: en qué clubes está, cuándo entró por última vez, y contraseña temporal.
export default async function Usuarios({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  let usuarios: Usuario[] = [];
  const suspendidos = new Set<string>();
  const puntosDe = new Map<string, ClubConAjustes[]>();
  const historialDe = new Map<string, Movimiento[]>();
  // Sin buscar: los 50 que han entrado más recientemente, en una lista corta (cada uno lleva a su ficha completa).
  const recientes: Usuario[] = q ? [] : (((await (await crearCliente()).rpc("admin_usuarios", { p_texto: "" })).data ?? []) as Usuario[]);
  if (q) {
    const supabase = await crearCliente();
    const { data } = await supabase.rpc("admin_usuarios", { p_texto: sinComodines(q) });
    usuarios = (data ?? []) as Usuario[];
    // Sus clubes con los ajustes de puntos del ranking que tenga.
    const ajustes = await Promise.all(usuarios.slice(0, 30).map((u) => supabase.rpc("admin_ajustes_de", { p_usuario: u.id })));
    usuarios.slice(0, 30).forEach((u, i) => puntosDe.set(u.id, (ajustes[i]?.data ?? []) as ClubConAjustes[]));
    // Y su historial de puntos entero en cada uno (lo mismo que ve en «Tu historial de puntos»).
    const pares = [...puntosDe].flatMap(([u, clubes]) => clubes.map((c) => ({ u, c: c.club_id })));
    const historiales = await Promise.all(pares.map((p) => supabase.rpc("admin_puntos_de", { p_club: p.c, p_usuario: p.u })));
    pares.forEach((p, i) => historialDe.set(`${p.u}:${p.c}`, (historiales[i]?.data ?? []) as Movimiento[]));
    // Si están suspendidos (solo lo sabe el servicio de cuentas). `admin_usuarios` no devuelve nada a quien no administra.
    const servicio = crearClienteDeServicio();
    if (servicio) {
      const cuentas = await Promise.all(usuarios.slice(0, 30).map((u) => servicio.auth.admin.getUserById(u.id)));
      for (const { data: c } of cuentas) {
        const hasta = (c.user as { banned_until?: string | null } | null)?.banned_until;
        if (c.user && hasta && new Date(hasta) > new Date()) suspendidos.add(c.user.id);
      }
    }
  }

  // Club o grupo de cada nombre, para enseñar el rol con su nombre (con el servicio: también los desactivados).
  const tipos = new Map<string, TipoClub>();
  if (usuarios.length || recientes.length) {
    const lector = crearClienteDeServicio() ?? (await crearCliente());
    const { data } = await lector.from("clubes").select("nombre, tipo");
    for (const c of (data ?? []) as { nombre: string; tipo: TipoClub }[]) tipos.set(c.nombre, c.tipo);
  }

  return (
    <>
      <h1 className="titular text-3xl">Usuarios</h1>

      <form role="search" className="flex gap-2">
        <Input name="q" type="search" defaultValue={q} placeholder="Email o nombre" aria-label="Buscar por email o nombre" autoCapitalize="none" />
        <Button type="submit" className="shrink-0">
          <Search />
          Buscar
        </Button>
      </form>

      {!q ? (
        <>
          <p className="text-sm text-muted-foreground">Escribe un email, un nombre o un mote, o toca a alguien de la lista: ves en qué club está, sus puntos, y le pones una contraseña temporal si la ha olvidado.</p>
          {recientes.length ? (
            <section>
              <h2 className="mb-2 font-bold">Los últimos que han entrado</h2>
              <ul className="divide-y rounded-xl border bg-card">
                {recientes.map((u) => (
                  <li key={u.id}>
                    <a href={`?q=${encodeURIComponent(u.email)}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">
                          {u.nombre ?? u.email}
                          {u.mote ? <span className="font-normal text-muted-foreground"> · {u.mote}</span> : null}
                        </span>
                        <span className="block truncate text-sm text-muted-foreground">{clubesLegibles(u.clubes, tipos) ?? "Sin club"}</span>
                      </span>
                      <span className="shrink-0 text-right text-xs text-muted-foreground">
                        {u.ultimo_acceso ? fechaCorta(u.ultimo_acceso) : "Nunca"}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : usuarios.length ? (
        <ul className="flex flex-col gap-3">
          {usuarios.map((u) => (
            <li key={u.id} className="rounded-xl border bg-card p-4">
              <p className="flex flex-wrap items-center gap-2 font-bold">
                {u.mote ? `${u.mote} (${u.nombre})` : (u.nombre ?? "Sin nombre")}
                {u.es_admin ? <Badge>Administración</Badge> : null}
                {suspendidos.has(u.id) ? <Badge variant="aviso">Suspendida</Badge> : null}
              </p>
              <p className="text-sm break-all text-muted-foreground">{u.email}</p>
              <p className="mt-1 text-sm">{clubesLegibles(u.clubes, tipos) ?? "No está en ningún club"}</p>
              <p className="mb-3 text-sm text-muted-foreground">
                Cuenta desde el {fechaCorta(u.creado_en)} · último acceso: {u.ultimo_acceso ? fechaCorta(u.ultimo_acceso) : "nunca"}
              </p>
              <Formulario accion={contrasenaTemporalAdmin.bind(null, u.id)} boton="Ponerle una contraseña temporal" variante="outline" tamano="sm">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="seguro" className="size-5 shrink-0 accent-(--primary)" />
                  Sí, ha olvidado su contraseña y me lo ha pedido
                </label>
              </Formulario>
              {puntosDe.get(u.id)?.length ? (
                <div className="mt-3 rounded-lg border p-3">
                  <p className="font-semibold">Puntos del ranking</p>
                  <p className="text-sm text-muted-foreground">
                    Para corregir lo que la app no ve: fue y el móvil no marcó, un premio del club, una trampa. Hasta 1.000 de una vez; para quitar, con un menos delante (-50). El motivo lo verá en su historial.
                  </p>
                  {puntosDe.get(u.id)!.map((c) => (
                    <div key={c.club_id} className="mt-3 flex flex-col gap-2 border-t pt-3">
                      <p className="text-sm font-semibold">
                        {c.nombre}
                        {c.suma ? <span className="font-normal text-muted-foreground"> · ajustes: {conSigno(c.suma)} puntos</span> : null}
                      </p>
                      {c.ajustes.length ? (
                        <ul className="flex flex-col gap-1">
                          {c.ajustes.map((a) => (
                            <li key={a.id} className="flex flex-wrap items-center gap-2 text-sm">
                              <span className={a.puntos > 0 ? "font-bold text-exito" : "font-bold text-destructive"}>{conSigno(a.puntos)}</span>
                              <span className="min-w-0 flex-1">
                                {a.motivo} <span className="text-muted-foreground">· {fechaCorta(a.creado_en)}</span>
                              </span>
                              <Formulario accion={quitarAjusteAdmin.bind(null, a.id)} boton="Deshacer" variante="ghost" tamano="sm" />
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      <details className="rounded-lg border px-3 py-2">
                        <summary className="cursor-pointer text-sm font-semibold">
                          Su historial de puntos ({(historialDe.get(`${u.id}:${c.club_id}`) ?? []).reduce((s, m) => s + m.puntos, 0).toLocaleString("es-ES")} en total)
                        </summary>
                        <div className="mt-3">
                          <HistorialDePuntos movimientos={historialDe.get(`${u.id}:${c.club_id}`) ?? []} deOtro />
                        </div>
                      </details>
                      <Formulario accion={ajustarPuntosAdmin.bind(null, u.id, c.club_id)} boton="Ajustar puntos" variante="outline" tamano="sm">
                        <div className="grid grid-cols-[6rem_1fr] gap-2">
                          <Input name="puntos" inputMode="numeric" placeholder="+100" aria-label={`Puntos en ${c.nombre}`} maxLength={6} required />
                          <Input name="motivo" placeholder="Motivo (lo verá)" aria-label={`Motivo del ajuste en ${c.nombre}`} maxLength={120} required />
                        </div>
                      </Formulario>
                    </div>
                  ))}
                </div>
              ) : null}
              {u.es_admin ? null : (
                <div className="mt-3 rounded-lg border p-3">
                  <p className="font-semibold">Moderar esta cuenta</p>
                  <div className="mt-3 flex flex-col gap-3">
                    <div className="flex flex-wrap gap-2">
                      <Formulario accion={retirarPerfilAdmin.bind(null, u.id, "foto")} boton="Retirar su foto" variante="outline" tamano="sm" confirmar="¿Retirar su foto? Se borra y no se puede deshacer." />
                      <Formulario accion={retirarPerfilAdmin.bind(null, u.id, "moto")} boton="Retirar la foto de su moto" variante="outline" tamano="sm" confirmar="¿Retirar la foto de su moto? Se borra y no se puede deshacer." />
                      <Formulario accion={retirarPerfilAdmin.bind(null, u.id, "textos")} boton="Retirar mote y textos" variante="outline" tamano="sm" confirmar="¿Retirar su mote y sus textos? Se borran y no se puede deshacer." />
                    </div>
                    {suspendidos.has(u.id) ? (
                      <Formulario accion={suspenderUsuarioAdmin.bind(null, u.id, false)} boton="Levantar la suspensión" variante="outline" tamano="sm" />
                    ) : (
                      <Formulario accion={suspenderUsuarioAdmin.bind(null, u.id, true)} boton="Suspender (no podrá entrar)" variante="outline" tamano="sm">
                        <label className="flex items-center gap-2 text-sm">
                          <input type="checkbox" name="seguro" className="size-5 shrink-0 accent-(--primary)" />
                          Sí, que no pueda entrar hasta que lo levante
                        </label>
                      </Formulario>
                    )}
                    <Formulario accion={borrarUsuarioAdmin.bind(null, u.id, u.email)} boton="Borrar la cuenta para siempre" variante="outline" tamano="sm">
                      <label className="flex flex-col gap-1 text-sm">
                        Para confirmar, escribe su email ({u.email}). Se borran su cuenta y sus fotos; no se puede deshacer.
                        <Input name="confirmar" autoComplete="off" autoCapitalize="none" />
                      </label>
                    </Formulario>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <Vacio>No hay nadie con «{q}».</Vacio>
      )}
    </>
  );
}
