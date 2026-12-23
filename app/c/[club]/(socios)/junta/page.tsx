import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bike, ChevronRight, Headphones, FileSpreadsheet, Mail, Palette, Pencil, Phone, Wallet } from "lucide-react";
import { SelectorDeFotos } from "@/components/selector-de-fotos";
import { MAXIMO_DE_FOTOS } from "@/lib/fotos";
import { Avatar } from "@/components/avatar";
import { FormularioNuevaSalida } from "@/components/formulario-salida";
import { mapaDelClub } from "@/lib/inicio-mapa";
import { DenunciasDelClub } from "@/components/denuncias-del-club";
import { Formulario } from "@/components/formulario";
import { VerMas } from "@/components/ver-mas";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { crearInvitacion, descartarSolicitud, publicarNoticia } from "@/lib/acciones";
import { fechaConAnio, fechaCorta } from "@/lib/formato";
import { clubPorSlug, entraEnElPanel, exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { esClub, nombresDeRol, nombreVisible, ORDEN_ROL, palabras, papelEnElClub, pideSerSocio, type Genero, type Noticia, type Rol, type TipoMoto } from "@/lib/tipos";
import { type EstadoPlan } from "@/lib/planes";

export async function generateMetadata({ params }: { params: Promise<{ club: string }> }): Promise<Metadata> {
  const club = await clubPorSlug((await params).club);
  return { title: club?.tipo === "grupo" ? "Organizar el grupo" : "Panel de la junta" };
}

type Solicitud = { id: string; nombre: string; email: string; telefono: string | null; moto: string | null; mensaje: string | null; creado_en: string; usuario_id: string | null };
type Miembro = { usuario_id: string; rol: Rol; cargo: string | null; perfiles: { nombre: string; mote: string | null; moto: string | null; moto_tipo: TipoMoto | null; foto_ruta: string | null; genero?: Genero | null } | null };
type Invitacion = { id: string; nombre: string; rol: Rol; caduca_en: string; abierta: boolean };

// A quién se puede invitar (el presidente no se nombra por invitación).
const ROLES_INVITABLES: { rol: Rol; ayuda: string }[] = [
  { rol: "socio", ayuda: "Ve todo lo del club y se apunta a las salidas." },
  { rol: "aspirante", ayuda: "Como el socio, mientras está a prueba." },
  { rol: "simpatizante", ayuda: "Solo ve lo público." },
  { rol: "jefe_ruta", ayuda: "Además, crea salidas." },
  { rol: "junta", ayuda: "Además, lleva socios, noticias y salidas." },
];

// Lo mismo, dicho para un grupo de amigos.
const AYUDA_EN_GRUPO: Record<string, string> = {
  socio: "Ve todo lo del grupo y se apunta a las salidas.",
  aspirante: "Como un miembro, mientras se conocen.",
  simpatizante: "Solo ve lo público.",
  jefe_ruta: "Además, organiza salidas y pasa lista.",
  junta: "Ayuda a llevar el grupo: la gente, las noticias y las salidas.",
};


// Panel de la junta: cada bloque sale solo si el permiso del club lo permite (y la base de datos lo vuelve a comprobar).
export default async function Panel({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, miClub, puede } = await exigirSocio(slug);
  const NOMBRE_ROL = nombresDeRol(club.tipo);
  const pal = palabras(club.tipo);
  const deClub = esClub(club.tipo);
  if (!entraEnElPanel(miClub)) redirect(`/c/${slug}/inicio`);

  const supabase = await crearCliente();
  const gestionaSocios = puede("socios.gestionar");
  const nada = Promise.resolve({ data: null, error: null });
  // Todo a la vez: cada consulta es un viaje a la base de datos.
  // Dónde empieza el mapa de «Nueva salida» y los sitios donde soléis quedar, como en «Crear salida» (antes aquí salía
  // toda España). Se pide a la vez que lo demás.
  const mapaPedido = puede("salidas.organizar") ? mapaDelClub(club.id) : Promise.resolve({ inicio: null, habituales: [], rutas: [], paradas: [] });
  const [{ data: solicitudes, error: sinSolicitudes }, { data: miembros }, { data: pendientes }, { data: listaDeNoticias }, { data: entrada }, , { count: denunciasAbiertas, error: sinDenuncias }] = await Promise.all([
    gestionaSocios
      ? supabase.from("solicitudes").select("id, nombre, email, telefono, moto, mensaje, creado_en, usuario_id").eq("club_id", club.id)
          .eq("estado", "pendiente").order("creado_en", { ascending: false })
      : nada,
    gestionaSocios ? supabase.from("miembros").select("usuario_id, rol, cargo, perfiles(nombre, mote, moto, moto_tipo, foto_ruta, genero)").eq("club_id", club.id).eq("activo", true) : nada,
    gestionaSocios
      ? supabase.from("invitaciones").select("id, nombre, rol, caduca_en, abierta").eq("club_id", club.id).eq("estado", "pendiente")
          .gt("caduca_en", new Date().toISOString()).order("creada_en", { ascending: false })
      : nada,
    puede("noticias.publicar")
      ? supabase.from("noticias").select("id, titulo, visibilidad, publicada_en, fotos, fijada").eq("club_id", club.id)
          .order("fijada", { ascending: false }).order("publicada_en", { ascending: false }).limit(1000)
      : nada,
    // ¿Está abierta la entrada con enlace?
    gestionaSocios ? supabase.from("enlaces_entrada").select("activo, usos").eq("club_id", club.id).maybeSingle() : nada,
    // Abrir el panel da por vistos los avisos de gente nueva (quién ha pedido entrar o ha entrado).
    gestionaSocios ? supabase.rpc("marcar_visto", { p_canal: "gente", p_ref: club.id }) : nada,
    // Para «Te espera»: cuántas denuncias hay sin atender.
    gestionaSocios
      ? supabase.from("denuncias").select("id", { count: "exact", head: true }).eq("club_id", club.id).eq("estado", "abierta")
      : Promise.resolve({ count: 0, error: null }),
  ]);
  // Invitaciones de otros clubes a una salida, sin contestar (migración 121).
  const [mapa, { data: invitacionesDeOtros }, { data: dePlan }] = await Promise.all([
    mapaPedido,
    puede("salidas.organizar") ? supabase.rpc("invitaciones_sin_contestar", { p_club: club.id }) : Promise.resolve({ data: 0 }),
    // Cómo está el plan: si vence pronto, ha vencido o está parado, sale arriba en «Te espera».
    puede("club.administrar") ? supabase.rpc("estado_de_mi_plan", { p_club: club.id }).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const plan = dePlan as { estado: EstadoPlan; vence: string; corte: string } | null;
  const diaDe = (fecha: string) => fechaConAnio(`${fecha}T12:00:00Z`);
  const avisoDelPlan =
    plan?.estado === "por_vencer"
      ? `El plan vence el ${diaDe(plan.vence)}`
      : plan?.estado === "en_margen"
        ? `El plan ha vencido: margen hasta el ${diaDe(plan.corte)}`
        : plan?.estado === "cortado"
          ? "Lo del plan está parado: al pagar vuelve todo"
          : null;
  // Lo pendiente, arriba del todo: antes la solicitud de alguien quedaba a miles de píxeles, bajo los formularios.
  const teEspera = [
    (solicitudes?.length ?? 0) > 0 && { href: "#solicitudes", texto: solicitudes!.length === 1 ? "1 persona quiere entrar" : `${solicitudes!.length} personas quieren entrar` },
    Number(invitacionesDeOtros ?? 0) > 0 && {
      href: `/c/${slug}/con-otros-clubes`,
      texto: invitacionesDeOtros === 1 ? "Otro club os invita a una salida" : `Otros clubes os invitan a ${invitacionesDeOtros} salidas`,
    },
    avisoDelPlan && { href: `/c/${slug}/junta/plan`, texto: avisoDelPlan },
    (denunciasAbiertas ?? 0) > 0 && { href: "#denuncias", texto: denunciasAbiertas === 1 ? "1 reporte por revisar" : `${denunciasAbiertas} reportes por revisar` },
  ].filter(Boolean) as { href: string; texto: string }[];
  const entradaAbierta = Boolean((entrada as { activo: boolean } | null)?.activo);
  const invitaciones = (pendientes ?? []) as Invitacion[];
  const publicadas = (listaDeNoticias ?? []) as Pick<Noticia, "id" | "titulo" | "visibilidad" | "publicada_en" | "fotos" | "fijada">[];
  const generoDe = new Map(((miembros ?? []) as unknown as Miembro[]).map((m) => [m.usuario_id, m.perfiles?.genero ?? null]));
  const socios = ((miembros ?? []) as unknown as Miembro[]).sort(
    (a, b) => ORDEN_ROL.indexOf(a.rol) - ORDEN_ROL.indexOf(b.rol) || nombreVisible(a.perfiles).localeCompare(nombreVisible(b.perfiles), "es"),
  );

  const atajos = [
    puede("noticias.publicar") && { href: "#noticia", texto: "Nueva noticia" },
    puede("noticias.publicar") && { href: "#noticias", texto: "Noticias publicadas" },
    puede("salidas.organizar") && { href: "#salida", texto: "Nueva salida" },
    gestionaSocios && (denunciasAbiertas ?? 0) > 0 && { href: "#denuncias", texto: `Reportes (${denunciasAbiertas})` },
    gestionaSocios && { href: "#invitar", texto: `Invitar a un ${club.tipo === "grupo" ? "miembro" : "socio"}` },
    gestionaSocios && { href: "#solicitudes", texto: `Quieren entrar (${solicitudes?.length ?? 0})` },
    gestionaSocios && { href: "#socios", texto: `${pal.Socios} (${socios.length})` },
    puede("club.administrar") && deClub && { href: `/c/${slug}/junta/funciones`, texto: "Lo que usa el club" },
    // Cuotas, cuentas, documentos y descuentos son cosa de clubes, no de un grupo de amigos.
    gestionaSocios && deClub && !club.sin_cuotas && { href: `/c/${slug}/cuotas`, texto: "Cuotas" },
    gestionaSocios && deClub && { href: `/c/${slug}/cuentas`, texto: "Cuentas" },
    gestionaSocios && deClub && { href: `/c/${slug}/documentos`, texto: "Documentos" },
    gestionaSocios && deClub && { href: `/c/${slug}/actas`, texto: "Libro de actas" },
    gestionaSocios && deClub && { href: `/c/${slug}/junta/libro-socios`, texto: "Libro de socios" },
    deClub && (puede("noticias.publicar") || puede("club.administrar")) && { href: `/c/${slug}/comercios`, texto: "Descuentos" },
    { href: `/c/${slug}/resumen`, texto: "Resumen del año" },
    (puede("noticias.publicar") || puede("salidas.organizar")) && { href: `/c/${slug}/encuestas#nueva`, texto: "Nueva encuesta" },
  ].filter(Boolean) as { href: string; texto: string }[];

  return (
    <>
      <div data-pantalla-ancha>
        <h1 className="titular text-3xl lg:text-4xl">{club.tipo === "grupo" ? "Organizar el grupo" : "Panel de la junta"}</h1>
        {teEspera.length ? (
            // Lo que espera respuesta, con una raya de color al margen (antes, una caja teñida con borde).
            <section aria-label="Te espera" className="mt-4 border-l-4 border-primary bg-card py-3 pr-3 pl-4">
              <p className="rotulo mb-1 text-primary">Te espera</p>
              <ul className="flex flex-col gap-1">
                {teEspera.map((t) => (
                  <li key={t.href}>
                    <a href={t.href} className="flex min-h-11 items-center justify-between gap-2 font-semibold">
                      {t.texto}
                      <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : gestionaSocios && !sinSolicitudes && !sinDenuncias ? (
            <p className="mt-3 text-muted-foreground">Nada pendiente: ni solicitudes ni reportes.</p>
          ) : null}
        {/* Las tres puertas grandes: una debajo de otra en el móvil, en fila en el ordenador. */}
        <div className="mt-5 flex flex-col border-t border-tono/10 empty:hidden lg:grid lg:auto-cols-fr lg:grid-flow-col lg:gap-6 lg:border-t-0">
        {puede("club.administrar") ? (
          <Link href={`/c/${slug}/junta/web`} className="group flex items-center gap-3 border-b border-tono/10 py-3 lg:border-t">
            <Palette className="size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block font-bold group-hover:text-primary">Web del {pal.club}</span>
              <span className="text-sm text-muted-foreground">Logo, foto de portada, color, textos y contacto.</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
          </Link>
        ) : null}
        {/* El plan, siempre a quien lo lleva: también a un grupo pequeño, que desde mayo necesita plan para la web, el
            directo, la radio y las inscripciones (antes solo salía en grupos de más de 15). */}
        {puede("club.administrar") ? (
          <Link href={`/c/${slug}/junta/plan`} className="group flex items-center gap-3 border-b border-tono/10 py-3 lg:border-t">
            <Wallet className="size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block font-bold group-hover:text-primary">Plan del {club.tipo === "grupo" ? "grupo" : "club"}</span>
              <span className="text-sm text-muted-foreground">
                {plan?.estado === "anio_gratis" || !plan ? "Gratis hasta el 30 de abril de 2027. Lo que costará después y cómo se paga." : "Lo que tenéis, hasta cuándo y cómo se paga. Y cómo pagar menos."}
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
          </Link>
        ) : null}
        {gestionaSocios || puede("salidas.organizar") ? (
          <Link href={`/c/${slug}/junta/radio`} className="group flex items-center gap-3 border-b border-tono/10 py-3 lg:border-t">
            <Headphones className="size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block font-bold group-hover:text-primary">Hablar en ruta</span>
              <span className="text-sm text-muted-foreground">Una llamada de WhatsApp, un grupo de BT Talk o, si ya os habláis así, vuestros intercomunicadores.</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
          </Link>
        ) : null}
        </div>
        {/* Atajos en dos columnas iguales (y 44 px de alto): se encuentran de un vistazo y se aciertan con el dedo. En el ordenador, 3-4. */}
        <p className="rotulo mt-6 mb-1">Ir directo a</p>
        <ul className="grid grid-cols-2 gap-x-4 border-t border-tono/10 lg:grid-cols-3 xl:grid-cols-4">
          {atajos.map((a) => (
            <li key={a.href} className="border-b border-tono/10">
              <a href={a.href} className="flex h-full min-h-12 items-center py-2 leading-tight font-semibold transition-colors hover:text-primary">
                {a.texto}
              </a>
            </li>
          ))}
        </ul>
      </div>

      {/* En el móvil, todo en una columna en el orden de siempre (los `order-*`). En un ordenador ancho, dos columnas:
          a la izquierda lo que se crea (noticia, salida, invitación) y a la derecha lo que se revisa. */}
      <div className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:items-start xl:gap-8">
      <div className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-8">
      {puede("noticias.publicar") ? (
        <section className="order-2 xl:order-none">
          <TituloSeccion id="noticia">Nueva noticia</TituloSeccion>
          <Card>
            <Formulario accion={publicarNoticia.bind(null, slug)} boton="Publicar noticia">
              <Campo etiqueta="Título" htmlFor="noticia-titulo">
                <Input id="noticia-titulo" name="titulo" required maxLength={140} />
              </Campo>
              <Campo etiqueta="Texto" htmlFor="noticia-cuerpo" ayuda="Deja una línea en blanco para separar párrafos. Los enlaces que pegues se podrán tocar.">
                <Textarea id="noticia-cuerpo" name="cuerpo" required maxLength={10000} className="min-h-36" />
              </Campo>
              <div>
                <p className="mb-1.5 text-sm font-medium">Fotos (opcional)</p>
                <SelectorDeFotos nombre="fotos" maximo={MAXIMO_DE_FOTOS} etiqueta="Añadir fotos" />
              </div>
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium">¿Quién la ve?</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
                    <input type="radio" name="visibilidad" value="socios" defaultChecked className="mt-1 size-5 shrink-0 accent-(--primary)" />
                    <span>
                      <span className="block font-semibold">Solo {pal.socios}</span>
                      <span className="text-sm text-muted-foreground">Se ve al entrar en el {pal.club}.</span>
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
                    <input type="radio" name="visibilidad" value="publica" className="mt-1 size-5 shrink-0 accent-(--primary)" />
                    <span>
                      <span className="block font-semibold">Pública</span>
                      <span className="text-sm text-muted-foreground">Sale también en la web del {pal.club}.</span>
                    </span>
                  </label>
                </div>
              </fieldset>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
                <input type="checkbox" name="fijada" className="mt-1 size-5 shrink-0 accent-(--primary)" />
                <span>
                  <span className="block font-semibold">Fijarla arriba</span>
                  <span className="text-sm text-muted-foreground">Sale la primera aunque haya noticias más nuevas.</span>
                </span>
              </label>
            </Formulario>
          </Card>
        </section>
      ) : null}

      {gestionaSocios ? (
          <section className="order-5 xl:order-none">
            <TituloSeccion id="invitar">Invitar a un {club.tipo === "grupo" ? "miembro" : "socio"}</TituloSeccion>
            {/* Entrada con enlace: un enlace único para todos (abierto) o solo invitaciones personales (cerrado). */}
            <Link
              href={`/c/${slug}/junta/entrada`}
              className={`mb-3 flex items-center gap-3 border-l-4 bg-card py-3 pr-3 pl-4 hover:bg-muted ${entradaAbierta ? "border-exito" : "border-primary"}`}
            >
              
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{entradaAbierta ? "Entrada abierta con enlace" : "Un enlace para que entren todos"}</span>
                <span className="text-sm text-muted-foreground">
                  {entradaAbierta
                    ? `Han entrado ${Number((entrada as { usos: number } | null)?.usos ?? 0)}. Ver el enlace, cambiarlo o cerrarlo.`
                    : "Sin invitar uno a uno: un solo enlace para el grupo de WhatsApp."}
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
            </Link>
            <Card>
              <p className="mb-4 text-muted-foreground">
                Se crea un enlace para esa persona. Se lo pasas por WhatsApp o le enseñas el código, y ella misma se crea la cuenta.
              </p>
              <Formulario accion={crearInvitacion.bind(null, slug)} boton="Crear invitación">
                <Campo etiqueta="Nombre de la persona" htmlFor="invitar-nombre">
                  <Input id="invitar-nombre" name="nombre" required maxLength={120} />
                </Campo>
                <fieldset>
                  <legend className="mb-1.5 text-sm font-medium">¿Cómo entra?</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {/* En un grupo de amigos no hay aspirantes ni simpatizantes: se entra como miembro. */}
                    {ROLES_INVITABLES.filter(({ rol }) => (deClub || (rol !== "aspirante" && rol !== "simpatizante")) && (rol !== "junta" || puede("club.administrar"))).map(({ rol, ayuda }) => (
                      <label key={rol} className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
                        <input type="radio" name="rol" value={rol} defaultChecked={rol === "socio"} className="mt-1 size-5 shrink-0 accent-(--primary)" />
                        <span>
                          <span className="block font-semibold">{NOMBRE_ROL[rol]}</span>
                          <span className="text-sm text-muted-foreground">{club.tipo === "grupo" ? AYUDA_EN_GRUPO[rol] : ayuda}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <Campo etiqueta="Email (opcional)" htmlFor="invitar-email" ayuda="Si lo sabes, le saldrá ya escrito al crear su cuenta.">
                  <Input id="invitar-email" name="email" type="email" inputMode="email" maxLength={200} />
                </Campo>
              </Formulario>
            </Card>
          </section>
      ) : null}
      </div>

      <div className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-8">
      {gestionaSocios && (denunciasAbiertas ?? 0) > 0 ? (
        <div className="order-1 xl:order-none">
          <DenunciasDelClub slug={slug} clubId={club.id} />
        </div>
      ) : null}

      {puede("noticias.publicar") ? (
        <section className="order-3 xl:order-none">
          <TituloSeccion id="noticias">Noticias publicadas ({publicadas.length})</TituloSeccion>
          {publicadas.length ? (
            <ul className="divide-y divide-tono/10 border-y border-tono/10">
              <VerMas de={20}>
              {publicadas.map((n) => (
                <li key={n.id}>
                  <Link href={`/c/${slug}/junta/noticia/${n.id}`} className="flex items-center gap-3 px-1 py-3 hover:bg-muted">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{n.titulo}</p>
                      <p className="text-sm text-muted-foreground">
                        {fechaCorta(n.publicada_en)} · {n.visibilidad === "publica" ? "Pública" : `Solo ${pal.socios}`}
                        {n.fotos.length ? ` · ${n.fotos.length} ${n.fotos.length === 1 ? "foto" : "fotos"}` : ""}
                        {n.fijada ? " · fijada" : ""}
                      </p>
                    </div>
                    <Pencil className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
              </VerMas>
            </ul>
          ) : (
            <Vacio>Todavía no hay noticias.</Vacio>
          )}
          <p className="mt-2 text-sm text-muted-foreground">Toca una noticia para corregirla, cambiarle las fotos o borrarla.</p>
        </section>
      ) : null}

      {gestionaSocios ? (
        <>
          <section className="order-6 xl:order-none">
            <TituloSeccion id="invitaciones">Invitaciones sin usar ({invitaciones.length})</TituloSeccion>
            {invitaciones.length ? (
              <ul className="divide-y divide-tono/10 border-y border-tono/10">
                {invitaciones.map((i) => (
                  <li key={i.id}>
                    <Link href={`/c/${slug}/junta/invitacion/${i.id}`} className="flex items-center gap-3 px-1 py-3 hover:bg-muted">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{i.nombre}</p>
                        <p className="text-sm text-muted-foreground">
                          {/* Solo si ha abierto el enlace, sin la hora (auditoría 15/12/2026). */}
                          <span className={i.abierta ? "font-semibold text-foreground" : undefined}>{i.abierta ? "Abierta" : "Sin abrir"}</span> · vale hasta el{" "}
                          {fechaCorta(i.caduca_en)}
                        </p>
                      </div>
                      <Badge variant="neutro">{NOMBRE_ROL[i.rol]}</Badge>
                      <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Vacio>No hay invitaciones esperando.</Vacio>
            )}
          </section>

          <section className="order-7 xl:order-none">
            {/* Vienen de la web del club y de «Quiero ser socio» en la app: no solo «de la web» (auditoría 14/12/2026). */}
            <TituloSeccion id="solicitudes">Quieren entrar</TituloSeccion>
            {solicitudes?.length ? (
              <ul className="flex flex-col gap-3">
                {(solicitudes as Solicitud[]).map((s) => {
                  // Quien ya está dentro lo pide desde la app: su papel, en el género que eligió y con las palabras del
                  // grupo si lo es («Ya es amiga y quiere ser miembro»). Las peticiones de antes guardaban esa frase en el
                  // mensaje, en masculino: se le quita para no decirla dos veces.
                  const genero = s.usuario_id ? generoDe.get(s.usuario_id) : null;
                  const mensaje = s.usuario_id ? (s.mensaje ?? "").replace(/^Ya es simpatizante y quiere ser socio\.\s*/, "") : s.mensaje;
                  return (
                  <li key={s.id}>
                    <Card className="texto-libre">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="text-lg font-semibold">{s.nombre}</p>
                        <time className="shrink-0 text-sm text-muted-foreground" dateTime={s.creado_en}>{fechaCorta(s.creado_en)}</time>
                      </div>
                      {s.usuario_id ? (
                        <p className="mt-1 text-foreground/85">
                          {pideSerSocio(club.tipo, genero)}
                        </p>
                      ) : null}
                      {mensaje ? <p className="mt-1 text-foreground/85">{mensaje}</p> : null}
                      <div className="mt-3 flex flex-col gap-1.5 text-sm">
                        <a href={`mailto:${encodeURIComponent(s.email)}`} className="inline-flex items-center gap-2 text-primary"><Mail className="size-4" />{s.email}</a>
                        {s.telefono ? <a href={`tel:${s.telefono.replace(/\s/g, "")}`} className="inline-flex items-center gap-2 text-primary"><Phone className="size-4" />{s.telefono}</a> : null}
                        {s.moto ? <span className="inline-flex items-center gap-2 text-muted-foreground"><Bike className="size-4" />{s.moto}</span> : null}
                      </div>
                      {s.usuario_id ? (
                        <>
                          <div className="mt-4 grid grid-cols-2 gap-2">
                            <Link href={`/c/${slug}/socios/${s.usuario_id}`} className="inline-flex h-12 items-center justify-center rounded-xl bg-primary px-3 text-center font-bold text-primary-foreground">
                              Ver su ficha
                            </Link>
                            <Formulario accion={descartarSolicitud.bind(null, slug, s.id)} boton="Descartar" variante="outline" confirmar={`¿Descartar esta petición? Se borra y seguirá como ${nombresDeRol(club.tipo, genero).simpatizante.toLowerCase()}.`} />
                          </div>
                          <p className="mt-2 text-sm text-muted-foreground">Ya tiene cuenta: para que sea {pal.socio}, cámbiale el rol en su ficha. La petición se cierra sola.</p>
                        </>
                      ) : (
                      <>
                      <div className="mt-4 grid grid-cols-2 gap-2">
                        <Formulario accion={crearInvitacion.bind(null, slug)} boton="Invitar">
                          <input type="hidden" name="nombre" value={s.nombre} />
                          <input type="hidden" name="email" value={s.email} />
                          <input type="hidden" name="rol" value={deClub ? "aspirante" : "socio"} />
                          <input type="hidden" name="solicitud" value={s.id} />
                        </Formulario>
                        <Formulario accion={descartarSolicitud.bind(null, slug, s.id)} boton="Descartar" variante="outline" confirmar="¿Descartar esta solicitud? Se borra y no se puede recuperar." />
                      </div>
                      <p className="mt-2 text-sm text-muted-foreground">«Invitar» crea su invitación como {deClub ? "aspirante" : "miembro"} y te lleva al enlace para pasárselo.</p>
                      </>
                      )}
                    </Card>
                  </li>
                  );
                })}
              </ul>
            ) : (
              <Vacio>Nadie ha pedido entrar.</Vacio>
            )}
          </section>

          <section className="order-8 xl:order-none">
            <TituloSeccion id="socios">{pal.Socios}</TituloSeccion>
            <p className="mb-3 text-sm text-muted-foreground">Toca a un {pal.socio} para ver su ficha, cambiarle el rol o darlo de baja.</p>
            <a
              href={`/c/${slug}/junta/exportar?que=socios`}
              download
              className="mb-3 inline-flex h-11 items-center gap-2 rounded-lg border border-tono/15 px-4 font-semibold hover:bg-muted"
            >
              <FileSpreadsheet className="size-5 text-primary" />
              Sacar la lista a Excel
            </a>
            <ul className="divide-y divide-tono/10 border-y border-tono/10">
              {socios.map((m) => (
                <li key={m.usuario_id}>
                  <Link href={`/c/${slug}/socios/${m.usuario_id}`} className="flex items-center gap-3 px-1 py-3 hover:bg-muted">
                    <Avatar nombre={nombreVisible(m.perfiles)} foto={m.perfiles?.foto_ruta} className="size-10 text-base" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{nombreVisible(m.perfiles)}</p>
                      {m.perfiles?.moto ? <p className="text-sm text-muted-foreground">{m.perfiles.moto}</p> : null}
                    </div>
                    <Badge variant={m.rol === "simpatizante" || m.rol === "aspirante" ? "neutro" : "default"} className="max-w-[40%] text-right whitespace-normal [overflow-wrap:anywhere]">{papelEnElClub(m, club.tipo, m.perfiles?.genero)}</Badge>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : null}
      </div>
      {/* La salida nueva va a lo ancho: en el ordenador, lo de quedar a un lado y el mapa grande al otro. */}
      {puede("salidas.organizar") ? (
        <section className="order-4 xl:order-none xl:col-span-2">
          <TituloSeccion id="salida">Nueva salida</TituloSeccion>
          <Card>
            <FormularioNuevaSalida slug={slug} inicio={mapa.inicio} habituales={mapa.habituales} rutas={mapa.rutas} paradas={mapa.paradas} />
          </Card>
        </section>
      ) : null}
      </div>
    </>
  );
}
