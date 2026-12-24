import { Visor } from "@/components/visor-de-fotos";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, HeartPulse, Lock, MapPin, MessageCircle, Phone } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { InsigniaRango } from "@/components/insignia-rango";
import { ajustesManada } from "@/lib/ajustes-manada";
import { nombreConEstrellas, rangoDe, type Progreso } from "@/lib/manada";
import { LOGROS, logrosDe, vitrina } from "@/lib/logros";
import { cargarLogros } from "@/lib/logros-servidor";
import { Vitrina } from "@/components/medalla";
import { IconoMoto } from "@/components/icono-moto";
import { Formulario } from "@/components/formulario";
import { TituloSeccion } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Campo, Input } from "@/components/ui/input";
import { Denunciar } from "@/components/denunciar";
import { bloquear, cambiarRol, darDeBaja, moderarFotoDeMoto, moderarPerfil } from "@/lib/acciones";
import { urlDeFoto } from "@/lib/fotos";
import { fechaCorta, mesYAnio } from "@/lib/formato";
import { clubPorSlug, exigirSocio, misBloqueados } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { esClub, nombresDeRol, NOMBRE_TIPO_MOTO, nombreVisible, ORDEN_ROL, palabras, mismoPapel, papelEnElClub, type FichaSocio, type Genero, COLUMNAS_MOTO, type Moto } from "@/lib/tipos";
import { ES_UUID } from "@/lib/tipos";
import { tinta } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ club: string }> }): Promise<Metadata> {
  const club = await clubPorSlug((await params).club);
  return { title: `Ficha de ${palabras(club?.tipo).socio}` };
}


/** Para los enlaces de llamar y de WhatsApp: solo cifras, con el 34 delante si es un móvil español sin prefijo. */
function soloCifras(telefono: string) {
  const cifras = telefono.replace(/\D/g, "").replace(/^00/, "");
  return cifras.length === 9 ? `34${cifras}` : cifras;
}

// Ficha de un socio. Qué datos salen lo decide la base de datos (función `ficha_socio`) según quién mira.
export default async function Ficha({ params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  const NOMBRE_ROL = nombresDeRol(club.tipo);
  const pal = palabras(club.tipo);
  const deClub = esClub(club.tipo);
  if (!ES_UUID.test(id)) notFound();

  const supabase = await crearCliente();
  // el ranking y las salidas compartidas, solo para quien ve lo del club (el simpatizante no la tiene).
  const conManada = puede("privado.ver");
  const [{ data }, bloqueados, { data: susMotos }, { data: manada }, { data: idas }, aj, logros] = await Promise.all([
    supabase.rpc("ficha_socio", { p_club: club.id, p_usuario: id }),
    misBloqueados(),
    // Sus otras motos (la principal ya viene en la ficha).
    supabase.from("motos").select(COLUMNAS_MOTO).eq("usuario_id", id).eq("principal", false).order("creado_en"),
    conManada ? supabase.rpc("manada_con_rango", { p_club: club.id }) : Promise.resolve({ data: null }),
    // Las salidas ya pasadas de los dos, para contar las que habéis hecho juntos.
    conManada && id !== usuario.id
      ? supabase
          .from("asistencias")
          .select("salida_id, usuario_id, fue, salidas!inner(titulo, fecha, estado)")
          .eq("club_id", club.id)
          .in("usuario_id", [usuario.id, id])
          .lt("salidas.fecha", new Date().toISOString())
      : Promise.resolve({ data: null }),
    ajustesManada(),
    conManada ? cargarLogros(club.id) : Promise.resolve(null),
  ]);
  const suManada = ((manada ?? []) as Progreso[]).find((p) => p.usuario_id === id) ?? null;
  const suRango = suManada ? rangoDe(suManada.puntos, aj, suManada.rango_max) : null;
  // Sus logros: la vitrina que eligió (o los más difíciles que tiene) y cuántos lleva.
  const susDatos = logros?.todos.find((d) => d.usuario_id === id) ?? null;
  const susLogros = susDatos ? logrosDe(susDatos) : [];
  const suVitrina = logros ? vitrina(susLogros, logros.elegidos.get(id), logros.rz) : [];
  const cuantosLogros = susLogros.filter((l) => l.tiene).length;
  // Juntos: salidas celebradas a las que fuisteis los dos (sin las canceladas ni a las que alguno no fue al pasar lista).
  type Ida = { salida_id: string; usuario_id: string; fue: boolean | null; salidas: { titulo: string; fecha: string; estado: string } };
  const validas = ((idas ?? []) as unknown as Ida[]).filter((a) => a.fue !== false && a.salidas.estado !== "cancelada");
  const mias = new Set(validas.filter((a) => a.usuario_id === usuario.id).map((a) => a.salida_id));
  const juntas = validas
    .filter((a) => a.usuario_id === id && mias.has(a.salida_id))
    .sort((a, b) => b.salidas.fecha.localeCompare(a.salidas.fecha));
  const otrasMotos = ((susMotos ?? []) as Moto[]).filter((m) => m.nombre || m.foto_ruta);
  const ficha = (data as FichaSocio[] | null)?.[0];
  if (!ficha) notFound();
  // Cómo prefiere que le nombren (para que su papel salga en masculino o en femenino).
  const { data: suGenero } = await supabase.from("perfiles").select("genero").eq("id", ficha.usuario_id).maybeSingle();

  const soyYo = ficha.usuario_id === usuario.id;
  // Cómo se le nombra en los textos: su mote, o su nombre de pila.
  const apelativo = ficha.mote ?? ficha.nombre.split(" ")[0];
  const fotoDeMoto = urlDeFoto(ficha.moto_foto_ruta);
  const gestiono = puede("socios.gestionar") && !soyYo;
  const bloqueado = !soyYo && bloqueados.includes(ficha.usuario_id);
  // El cargo de presidente y el puesto en la junta solo los da o los quita quien administra el club (lo comprueba también
  // la base de datos).
  // En un grupo de amigos no hay aspirantes ni simpatizantes (salvo que ya lo sea, para no dejarlo sin rol marcado).
  const roles = ORDEN_ROL.filter((rol) => (rol !== "presidente" && rol !== "junta") || puede("club.administrar") || rol === ficha.rol).filter(
    (rol) => deClub || (rol !== "aspirante" && rol !== "simpatizante") || rol === ficha.rol,
  );
  // A la junta (y a la presidencia) solo la cambia o la da de baja quien administra el club (regla JAU030/JAU032 de la
  // base): a los demás no se les enseñan botones que luego no podrían usar.
  const tocaPresidente = (ficha.rol === "presidente" || ficha.rol === "junta") && !puede("club.administrar");

  return (
    <>
      <Link href={`/c/${slug}/socios`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Todos los {pal.socios}
      </Link>

      <header className="flex items-center gap-4">
        <Avatar nombre={nombreVisible(ficha)} foto={ficha.foto_ruta} className="size-24 text-4xl" />
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-extrabold tracking-tight">{nombreVisible(ficha)}</h1>
          {ficha.mote ? <p className="text-muted-foreground">{ficha.nombre}</p> : null}
          <p className="mt-1.5 flex flex-wrap gap-1.5">
            <Badge className="max-w-full whitespace-normal [overflow-wrap:anywhere]">{papelEnElClub(ficha, club.tipo, suGenero?.genero as Genero | null | undefined)}</Badge>
            {club.tipo !== "grupo" && ficha.cargo && !mismoPapel(ficha.cargo, nombresDeRol(club.tipo, suGenero?.genero as Genero | null | undefined)[ficha.rol]) ? <Badge variant="neutro">{nombresDeRol(club.tipo, suGenero?.genero as Genero | null | undefined)[ficha.rol]}</Badge> : null}
          </p>
        </div>
      </header>

      {/* En el ordenador, a quien lleva la gente: la ficha a la izquierda y lo de gestionarla a la derecha. */}
      <div data-pantalla-ancha={gestiono ? "" : undefined} className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:items-start xl:gap-10">
        <div className="flex min-w-0 flex-col gap-8">
          {soyYo ? (
            <Button asChild variant="outline">
              <Link href={`/c/${slug}/perfil#mis-datos`}>Editar mi perfil</Link>
            </Button>
          ) : null}

          {/* Lo que lleva rodado en el club: su rango, sus insignias y, si no eres tú, lo que habéis rodado juntos. */}
          {suRango && suManada ? (
            <Link href={`/c/${slug}/ranking`} className="block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Card className="flex flex-col gap-3 transition-colors hover:border-primary/60">
                <div className="flex items-center gap-3">
                  <InsigniaRango rango={suRango.actual} className="size-14 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Ranking</p>
                    <p className="text-lg leading-tight font-extrabold" style={tinta(suRango.actual.color)}>
                      {nombreConEstrellas(suRango.actual.nombre, suRango.estrellas)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {suManada.puntos.toLocaleString("es-ES")} puntos · {suManada.rutas === 1 ? "1 salida" : `${suManada.rutas} salidas`}
                      {suManada.km ? ` · ${Math.round(suManada.km).toLocaleString("es-ES")} km` : ""}
                    </p>
                  </div>
                </div>
                {suVitrina.length ? <Vitrina logros={suVitrina} /> : null}
                {!soyYo ? (
                  <p className="border-t border-tono/10 pt-3 text-sm">
                    {juntas.length ? (
                      <>
                        <strong className="text-base">
                          {juntas.length === 1 ? "Habéis rodado juntos 1 vez" : `Habéis rodado juntos ${juntas.length} veces`}
                        </strong>
                        <span className="block text-muted-foreground">
                          La última: {juntas[0]!.salidas.titulo} ({fechaCorta(juntas[0]!.salidas.fecha)})
                        </span>
                      </>
                    ) : (
                      <>Todavía no habéis rodado juntos. ¡Apuntaos a la próxima!</>
                    )}
                  </p>
                ) : null}
              </Card>
            </Link>
          ) : null}
          {susDatos ? (
            <Link
              href={soyYo ? `/c/${slug}/logros` : `/c/${slug}/logros/${id}`}
              className="-mt-4 flex min-h-12 items-center justify-between rounded-xl border border-primary/40 bg-primary/10 px-4 font-semibold"
            >
              <span>{soyYo ? "Mis logros" : "Ver sus logros"}</span>
              <span className="text-sm text-muted-foreground">
                {cuantosLogros} de {LOGROS.length} →
              </span>
            </Link>
          ) : null}

          {fotoDeMoto ? (
            <Visor>
              <a data-foto href={fotoDeMoto} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={fotoDeMoto} alt={ficha.moto ? `La moto de ${apelativo}: ${ficha.moto}` : `La moto de ${apelativo}`} className="aspect-video w-full object-cover" />
              </a>
            </Visor>
          ) : null}

          <Card className="flex flex-col gap-3">
            <p className="flex items-center gap-3">
              <IconoMoto tipo={ficha.moto_tipo} className="size-7 text-primary" />
              <span>
                {ficha.moto ?? <span className="text-muted-foreground">Sin moto apuntada</span>}
                {ficha.moto_tipo ? <span className="block text-sm text-muted-foreground">{NOMBRE_TIPO_MOTO[ficha.moto_tipo]}</span> : null}
              </span>
            </p>
            {ficha.localidad ? (
              <p className="flex items-center gap-3">
                <MapPin className="size-5 shrink-0 text-primary" />
                {ficha.localidad}
              </p>
            ) : null}
            <p className="flex items-center gap-3">
              <CalendarDays className="size-5 shrink-0 text-primary" />
              En el {pal.club} desde {mesYAnio(ficha.alta_en)}
            </p>
          </Card>

          {ficha.sobre_mi ? <p className="leading-relaxed whitespace-pre-line text-foreground/90">{ficha.sobre_mi}</p> : null}

          {otrasMotos.length ? (
            <section>
              <TituloSeccion>{soyYo ? "Mis otras motos" : "Sus otras motos"}</TituloSeccion>
              <Visor>
                <ul className="grid grid-cols-2 gap-3">
                  {otrasMotos.map((m) => {
                    const grande = urlDeFoto(m.foto_ruta);
                    const pequena = urlDeFoto(m.foto_ruta, "pequena");
                    return (
                      <li key={m.id} className="overflow-hidden rounded-xl border bg-card">
                        {grande && pequena ? (
                          <a data-foto href={grande} target="_blank" rel="noreferrer" className="block">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={pequena} alt={m.nombre ?? "Otra moto"} className="aspect-video w-full object-cover" />
                          </a>
                        ) : (
                          <span className="flex aspect-video items-center justify-center bg-muted">
                            <IconoMoto tipo={m.tipo} className="size-10 text-primary" />
                          </span>
                        )}
                        <p className="p-2.5 text-sm leading-snug font-medium">
                          {m.nombre ?? "Moto"}
                          {m.tipo ? <span className="block font-normal text-muted-foreground">{NOMBRE_TIPO_MOTO[m.tipo]}</span> : null}
                        </p>
                        {/* La junta retira también la foto de sus otras motos (como la de la principal, más abajo). */}
                        {gestiono && m.foto_ruta ? (
                          <Formulario
                            accion={moderarFotoDeMoto.bind(null, slug, ficha.usuario_id, m.id)}
                            boton="Retirar la foto"
                            variante="outline"
                            tamano="sm"
                            className="px-2.5 pb-2.5 [&_button]:w-full [&_button]:px-2 [&_button]:text-sm"
                            confirmar={`¿Retirar la foto de ${m.nombre ? `«${m.nombre}»` : "esta moto"}? Se borra y tendrá que subir otra.`}
                          />
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </Visor>
              {soyYo ? (
                <Link href={`/c/${slug}/perfil/motos`} className="mt-2 inline-block text-sm font-medium text-primary">
                  Cambiar mis motos
                </Link>
              ) : null}
            </section>
          ) : null}

          {ficha.telefono ? (
            <section>
              <TituloSeccion>Contacto</TituloSeccion>
              <div className="grid grid-cols-2 gap-3">
                <Button asChild>
                  <a href={`tel:+${soloCifras(ficha.telefono)}`}>
                    <Phone />
                    Llamar
                  </a>
                </Button>
                <Button asChild variant="outline">
                  <a href={`https://wa.me/${soloCifras(ficha.telefono)}`} target="_blank" rel="noreferrer">
                    <MessageCircle />
                    WhatsApp
                  </a>
                </Button>
              </div>
              <p className="mt-2 text-center text-muted-foreground">{ficha.telefono}</p>
            </section>
          ) : null}

          {ficha.ve_reservado && (ficha.emergencia_nombre || ficha.emergencia_telefono) ? (
            <section>
              <TituloSeccion>En caso de emergencia</TituloSeccion>
              <Card className="flex flex-col gap-3 border-destructive/40">
                <p className="flex items-start gap-3">
                  <HeartPulse className="mt-0.5 size-5 shrink-0 text-destructive" />
                  <span>
                    <span className="block font-semibold">{ficha.emergencia_nombre ?? "Contacto de emergencia"}</span>
                    {ficha.emergencia_telefono ? <span className="text-muted-foreground">{ficha.emergencia_telefono}</span> : null}
                  </span>
                </p>
                {ficha.emergencia_telefono ? (
                  <Button asChild variant="outline">
                    <a href={`tel:+${soloCifras(ficha.emergencia_telefono)}`}>
                      <Phone />
                      Llamar a su contacto
                    </a>
                  </Button>
                ) : null}
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Lock className="size-4 shrink-0" />
                  {club.tipo === "grupo"
                    ? soyYo
                      ? "Solo lo veis tú y quienes organizan."
                      : "Solo lo ven quienes organizan."
                    : soyYo
                      ? "Solo lo veis tú, la junta y los jefes de ruta."
                      : "Solo lo ven la junta y los jefes de ruta."}
                </p>
              </Card>
            </section>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          {gestiono ? (
            <>
              <section>
                <TituloSeccion>Rol en el {palabras(club.tipo).club}</TituloSeccion>
                {tocaPresidente ? (
                  <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">{club.tipo === "grupo"
                    ? "A quien lleva u organiza el grupo solo le cambia el papel o le da de baja quien lo lleva."
                    : ficha.rol === "presidente"
                      ? "El cargo de presidente solo lo cambia quien administra el club."
                      : "A alguien de la junta solo lo cambia o da de baja quien administra el club (la presidencia)."}</p>
                ) : (
                  <Card>
                    <Formulario
                      accion={cambiarRol.bind(null, slug, ficha.usuario_id)}
                      boton="Guardar rol"
                      vaciar={false}
                      confirmarSi={ficha.rol === "presidente"
                        ? { campo: "rol", distintoDe: "presidente", texto: `¿Seguro? ${apelativo} dejará de estar al frente y perderá el poder de cambiar roles, dar de baja y administrar todo.` }
                        : { campo: "rol", igualA: "presidente", texto: `¿Seguro? ${apelativo} tendrá todo el poder: podrá cambiar roles, dar de baja y administrar todo.` }}
                    >
                      <fieldset>
                        <legend className="sr-only">Rol</legend>
                        <div className="grid grid-cols-2 gap-2">
                          {roles.map((rol) => (
                            <label key={rol} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-input p-3 font-semibold has-checked:border-primary has-checked:bg-primary/10">
                              <input type="radio" name="rol" value={rol} defaultChecked={rol === ficha.rol} className="size-5 shrink-0 accent-(--primary)" />
                              {NOMBRE_ROL[rol]}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                      {deClub ? (
                        <Campo etiqueta="Cargo (opcional)" htmlFor="cargo" ayuda="Lo que sale junto a su nombre: Secretaria, Tesorero, Vocal…">
                          <Input id="cargo" name="cargo" maxLength={60} defaultValue={ficha.cargo ?? undefined} />
                        </Campo>
                      ) : null}
                    </Formulario>
                  </Card>
                )}
              </section>

              {tocaPresidente ? null : (
                <section>
                  <TituloSeccion>Baja del {palabras(club.tipo).club}</TituloSeccion>
                  <p className="mb-3 text-sm text-muted-foreground">
                    Deja de ver lo interno del {palabras(club.tipo).club} y de salir en la lista. Su cuenta no se borra: si vuelve, se le invita de nuevo.
                  </p>
                  <Formulario accion={darDeBaja.bind(null, slug, ficha.usuario_id)} boton={`Dar de baja a ${apelativo}`} variante="outline">
                  <label className="mb-1 flex items-center gap-2 text-sm">
                    <input type="checkbox" name="seguro" className="size-5 accent-(--primary)" />
                    Sí, quiero darle de baja
                  </label>
                  </Formulario>
                </section>
              )}
            </>
          ) : null}

          {gestiono && (ficha.foto_ruta || ficha.moto_foto_ruta || ficha.mote || ficha.sobre_mi || ficha.moto) ? (
            <section>
              <TituloSeccion>Moderar su perfil</TituloSeccion>
              <p className="mb-3 text-sm text-muted-foreground">
                Si ha puesto algo que no toca (una foto o un texto), retíralo. Queda anotado y la foto se borra. Lo puede volver a poner, así que si se repite, dale de baja.
              </p>
              <div className="flex flex-col gap-2">
                {ficha.foto_ruta ? <Formulario accion={moderarPerfil.bind(null, slug, ficha.usuario_id, "foto")} boton="Retirar su foto" variante="outline" confirmar="¿Retirar su foto? Se borra y tendrá que subir otra." /> : null}
                {ficha.moto_foto_ruta ? <Formulario accion={moderarPerfil.bind(null, slug, ficha.usuario_id, "moto")} boton="Retirar la foto de su moto" variante="outline" confirmar="¿Retirar la foto de su moto? Se borra y tendrá que subir otra." /> : null}
                {ficha.mote || ficha.sobre_mi || ficha.moto ? (
                  <Formulario accion={moderarPerfil.bind(null, slug, ficha.usuario_id, "textos")} boton="Retirar sus textos" variante="outline" confirmar="¿Retirar su mote, el nombre de sus motos y su «sobre mí»? Se borran y tendrá que escribirlos otra vez." />
                ) : null}
              </div>
            </section>
          ) : null}

          {soyYo ? null : (
            <section className="flex flex-col gap-3 border-t border-tono/10 pt-4">
              <Formulario
                accion={bloquear.bind(null, slug, ficha.usuario_id, !bloqueado)}
                boton={bloqueado ? `Desbloquear a ${apelativo}` : `Bloquear a ${apelativo}`}
                variante="ghost"
              />
              <p className="-mt-2 text-center text-sm text-muted-foreground">
                {bloqueado ? "Tienes a esta persona bloqueada: no ves sus mensajes ni sus fotos." : "Si bloqueas a esta persona, dejas de ver sus mensajes y sus fotos. No se entera."}
              </p>
              <Denunciar slug={slug} tipo="perfil" referencia={ficha.usuario_id} denunciado={ficha.usuario_id} que="este perfil" />
            </section>
          )}
        </div>
      </div>
    </>
  );
}
