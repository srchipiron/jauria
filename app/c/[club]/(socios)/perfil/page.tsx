import type { Metadata } from "next";
import Link from "next/link";
import { ajustesManada } from "@/lib/ajustes-manada";
import { ArrowLeftRight, Bell, ChevronRight, CircleHelp, IdCard, Wallet, LifeBuoy, Lock, ShieldCheck, Smartphone, Store, UserRound, FileText, Wrench, GraduationCap, LogOut, Medal, Pencil, TriangleAlert, KeyRound, DoorOpen, CupSoda, Inbox, ScrollText, Package } from "lucide-react";
import { CambiarDeClub } from "@/components/cambiar-de-club";
import { ElegirTema } from "@/components/elegir-tema";
import { Compartir } from "@/components/compartir";
import { Formulario } from "@/components/formulario";
import { TituloSeccion } from "@/components/tarjetas";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { OpcionesDeTipoDeMoto } from "@/components/icono-moto";
import { SelectorDeFotos } from "@/components/selector-de-fotos";
import { guardarMiPerfil, reenviarConfirmacion, salir } from "@/lib/acciones";
import { urlDeFoto } from "@/lib/fotos";
import { clubesParaCambiar, direccionDelSitio, estadoAdmin, exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { esClub, palabras, papelEnElClub, type Genero, type TipoMoto } from "@/lib/tipos";

export const metadata: Metadata = { title: "Mi perfil" };

type Perfil = { nombre: string; mote: string | null; moto: string | null; localidad: string | null; sobre_mi: string | null; foto_ruta: string | null; moto_foto_ruta: string | null; moto_tipo: TipoMoto | null; genero: Genero | null };
type Reservado = { telefono: string | null; telefono_visible: boolean; emergencia_nombre: string | null; emergencia_telefono: string | null; bttalk: boolean };

// Mi perfil: lo que ven los compañeros y lo reservado. Cada uno solo puede guardar el suyo.
export default async function MiPerfil({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, miClub, usuario, puede } = await exigirSocio(slug);
  const pal = palabras(club.tipo);
  const deClub = esClub(club.tipo);
  const supabase = await crearCliente();
  // Todo a la vez. Quien está en más de un club pasa de uno a otro desde aquí.
  const [estado, paraCambiar, { data: perfil, error: sinPerfil }, { data: reservado, error: sinReservado }, { data: sinConfirmar }] = await Promise.all([
    estadoAdmin(),
    clubesParaCambiar(),
    supabase.from("perfiles").select("nombre, mote, moto, moto_tipo, localidad, sobre_mi, foto_ruta, moto_foto_ruta, genero").eq("id", usuario.id).maybeSingle(),
    supabase.from("perfiles_reservados").select("telefono, telefono_visible, emergencia_nombre, emergencia_telefono, bttalk").eq("usuario_id", usuario.id).maybeSingle(),
    supabase.rpc("mi_correo_sin_confirmar"),
  ]);
  // Con el formulario vacío por un fallo, al guardar se borraría lo que ya tenía puesto (teléfono, emergencia…).
  if (sinPerfil || sinReservado) throw sinPerfil ?? sinReservado;
  const admin = estado !== null;
  const p = perfil as Perfil | null;
  const r = reservado as Reservado | null;

  // En el ordenador ancho (xl), dos columnas: a la izquierda los accesos, cómo se ve, «Trae a un amigo» y la cuenta; a
  // la derecha, el formulario de tus datos. En el móvil, el orden de siempre (es el del código).
  return (
    <div data-pantalla-ancha className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:grid-rows-[auto_1fr] xl:items-start xl:gap-x-10">
    <div className="flex flex-col gap-8 xl:col-start-1">
      <div>
        <h1 className="titular text-3xl">Mi perfil</h1>
        {/* Quién eres, con tu foto, y a un toque de cambiarlo: el formulario está tres pantallas más abajo. */}
        <div className="mt-3 flex items-center gap-4">
          <Avatar nombre={p?.mote || p?.nombre} foto={p?.foto_ruta} className="size-16 text-2xl" />
          <div className="min-w-0">
            <p className="text-xl leading-tight font-bold [overflow-wrap:anywhere]">{p?.mote || p?.nombre}</p>
            {p?.moto ? <p className="mt-0.5 text-muted-foreground [overflow-wrap:anywhere]">{p.moto}</p> : null}
            <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {club.nombre} <Badge>{papelEnElClub(miClub, club.tipo, p?.genero)}</Badge>
            </p>
          </div>
        </div>
        <Button asChild variant="outline" className="mt-4 w-full xl:hidden">
          <a href="#mis-datos">
            <Pencil />
            Cambiar mi foto y mis datos
          </a>
        </Button>
        <p className="mt-3 text-sm text-muted-foreground [overflow-wrap:anywhere]">Entras con {usuario.email}</p>
      </div>

      {sinConfirmar ? (
        <section className="border-l-4 border-amber-400 py-2 pl-4">
          <h2 className="font-bold text-amber-300">Confirma tu correo</h2>
          <p className="mt-1 text-sm text-foreground/90">
            Te mandamos un enlace a {usuario.email}. Hasta que lo confirmes no te llegarán por correo los avisos de las salidas ni los
            recordatorios.
          </p>
          <Formulario accion={reenviarConfirmacion.bind(null, slug)} boton="Volver a mandármelo" variante="outline" tamano="sm" className="mt-3" />
        </section>
      ) : null}

      {/* Lo que más se busca en Perfil (carné, taller, guías, ayuda…), arriba del todo. */}
      <section>
        <TituloSeccion>Más</TituloSeccion>
        {/* En el móvil, una lista; en el ordenador, botones sueltos en dos columnas. */}
        <ul className="divide-y rounded-xl border bg-card lg:grid lg:grid-cols-2 lg:gap-2 lg:divide-y-0 lg:border-0 lg:bg-transparent lg:[&>li>a]:h-full lg:[&>li>a]:rounded-xl lg:[&>li>a]:border lg:[&>li>a]:bg-card lg:[&>li>a]:transition-colors lg:[&>li>a:hover]:border-primary/60">

          {/* Si está en más de un club o grupo, una sola fila que abre la lista (con ocho clubes, ocho filas serían un muro). */}
          {paraCambiar ? (
            <li>
              <CambiarDeClub
                actual={club.slug}
                clubes={paraCambiar}
                conFlechas={false}
                className="flex w-full items-center gap-3 px-4 py-4 hover:bg-muted"
              >
                <ArrowLeftRight className="size-5 shrink-0 text-primary" />
                <span className="flex-1 font-semibold">
                  Cambiar de club o grupo
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </CambiarDeClub>
            </li>
          ) : null}
          {admin ? (
            <li>
              <Link href="/admin" className="flex items-center gap-3 px-4 py-4 hover:bg-muted">
                <ShieldCheck className="size-5 shrink-0 text-primary" />
                <span className="flex-1 font-semibold">Administración de Jauría</span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ) : null}
          <li>
            <Link href={`/c/${slug}/carne`} className="flex items-center gap-3 px-4 py-4 hover:bg-muted">
              <IdCard className="size-5 shrink-0 text-primary" />
              <span className="flex-1 font-semibold">Mi carné digital</span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          </li>
          {puede("privado.ver") ? (
            <li>
              <Link href={`/c/${slug}/logros`} className="flex items-center gap-3 px-4 py-4 hover:bg-muted">
                <Medal className="size-5 shrink-0 text-primary" />
                <span className="flex-1 font-semibold">Mis logros</span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ) : null}
          {puede("privado.ver") && esClub(club.tipo) && club.sede_activa ? (
            <li>
              <Link href={`/c/${slug}/sede`} className="flex items-center gap-3 px-4 py-4 hover:bg-muted">
                <DoorOpen className="size-5 shrink-0 text-primary" />
                <span className="flex-1 font-semibold">Sede</span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ) : null}
          {puede("privado.ver") && esClub(club.tipo) && club.nevera_activa ? (
            <li>
              <Link href={`/c/${slug}/nevera`} className="flex items-center gap-3 px-4 py-4 hover:bg-muted">
                <CupSoda className="size-5 shrink-0 text-primary" />
                <span className="flex-1 font-semibold">Nevera</span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ) : null}
          {puede("privado.ver") && esClub(club.tipo) && club.normas_activas ? (
            <li>
              <Link href={`/c/${slug}/normas`} className="flex items-center gap-3 px-4 py-4 hover:bg-muted">
                <ScrollText className="size-5 shrink-0 text-primary" />
                <span className="flex-1 font-semibold">Normas</span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ) : null}
          {/* Como en el menú: el material también tiene su sitio aquí (auditoría del 16/12/2026). */}
          {puede("privado.ver") && esClub(club.tipo) && club.material_activo ? (
            <li>
              <Link href={`/c/${slug}/material`} className="flex items-center gap-3 px-4 py-4 hover:bg-muted">
                <Package className="size-5 shrink-0 text-primary" />
                <span className="flex-1 font-semibold">Material</span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ) : null}
          {esClub(club.tipo) && club.buzon_activo ? (
            <li>
              <Link href={`/c/${slug}/buzon`} className="flex items-center gap-3 px-4 py-4 hover:bg-muted">
                <Inbox className="size-5 shrink-0 text-primary" />
                <span className="flex-1 font-semibold">Buzón anónimo</span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ) : null}
          {puede("privado.ver") ? (
            <li>
              <Link href={`/c/${slug}/peligros`} className="flex items-center gap-3 px-4 py-4 hover:bg-muted">
                <TriangleAlert className="size-5 shrink-0 text-primary" />
                <span className="flex-1 font-semibold">Peligros en la carretera</span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ) : null}
          <li>
            <Link href={`/c/${slug}/taller`} className="flex items-center gap-3 px-4 py-4 hover:bg-muted">
              <Wrench className="size-5 shrink-0 text-primary" />
              <span className="flex-1 font-semibold">Mi taller</span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          </li>
          {/* Comercios, documentos y cuotas son de clubes: en un grupo de amigos no salen. */}
          {deClub ? (
            <>
              <li>
                <Link href={`/c/${slug}/comercios`} className="flex items-center gap-3 px-4 py-4 hover:bg-muted">
                  <Store className="size-5 shrink-0 text-primary" />
                  <span className="flex-1 font-semibold">Descuentos</span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                </Link>
              </li>
              <li>
                <Link href={`/c/${slug}/documentos`} className="flex items-center gap-3 px-4 py-4 hover:bg-muted">
                  <FileText className="size-5 shrink-0 text-primary" />
                  <span className="flex-1 font-semibold">Documentos del club</span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                </Link>
              </li>
              {club.sin_cuotas ? null : (
              <li>
                <Link href={`/c/${slug}/cuotas`} className="flex items-center gap-3 px-4 py-4 hover:bg-muted">
                  <Wallet className="size-5 shrink-0 text-primary" />
                  <span className="flex-1 font-semibold">Mis cuotas</span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                </Link>
              </li>
              )}
            </>
          ) : null}
          <li>
            <Link href={`/c/${slug}/avisos`} className="flex items-center gap-3 px-4 py-4 hover:bg-muted">
              <Bell className="size-5 shrink-0 text-primary" />
              <span className="flex-1 font-semibold">Mis avisos</span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          </li>
          <li>
            <Link href={`/c/${slug}/avisar`} className="flex items-center gap-3 px-4 py-4 hover:bg-muted">
              <LifeBuoy className="size-5 shrink-0 text-primary" />
              <span className="flex-1 font-semibold">Avisar de un problema o pedir ayuda</span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          </li>
          <li>
            <Link href={`/c/${slug}/socios/${usuario.id}`} className="flex items-center gap-3 px-4 py-4 hover:bg-muted">
              <UserRound className="size-5 shrink-0 text-primary" />
              <span className="flex-1 font-semibold">Así me ven los demás</span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          </li>
          <li>
            <Link href={`/c/${slug}/guias`} className="flex items-center gap-3 px-4 py-4 hover:bg-muted">
              <GraduationCap className="size-5 shrink-0 text-primary" />
              <span className="flex-1 font-semibold">Guías paso a paso</span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          </li>
          <li>
            <Link href={`/c/${slug}/ayuda`} className="flex items-center gap-3 px-4 py-4 hover:bg-muted">
              <CircleHelp className="size-5 shrink-0 text-primary" />
              <span className="flex-1 font-semibold">Ayuda</span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          </li>
          <li>
            <Link href={`/instalar?club=${slug}`} className="flex items-center gap-3 px-4 py-4 hover:bg-muted">
              <Smartphone className="size-5 shrink-0 text-primary" />
              <span className="flex-1 font-semibold">Instalarla en el móvil</span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        </ul>
      </section>

      {/* Claro u oscuro, a mano (lo de partida: como el móvil). Se guarda en este móvil. */}
      <section>
        <TituloSeccion>Cómo se ve</TituloSeccion>
        <ElegirTema />
      </section>

      {/* Trae a un amigo: la web del club con «Quiero unirme». Así crece el club (y Jauría) de boca en boca.
          No al simpatizante: no está en el ranking, así que los puntos no le cuentan. */}
      {miClub.permisos.includes("privado.ver") ? (
      <section id="trae" className="canto asfalto scroll-mt-20 rounded-3xl p-5">
        <h2 className="titular text-3xl">Trae a un amigo</h2>
        <p className="mt-2 text-lg text-foreground/85">
          ¿Conoces a alguien que salga en moto? Pásale la web del {palabras(club.tipo).club}: desde ahí pide entrar y {palabras(club.tipo).junta} le invita. Cuando vaya a su primera salida, te llevas {(await ajustesManada()).puntos.traer} puntos.
        </p>
        <div className="mt-4">
          <Compartir url={`${await direccionDelSitio()}/c/${slug}?de=${usuario.id}#unirme`} texto={`🏍️ Vente a rodar con ${club.nombre}. Pide entrar aquí:`} titulo="Pásale el enlace" />
        </div>
      </section>
      ) : null}

    </div>
      <Formulario accion={guardarMiPerfil.bind(null, slug)} boton="Guardar perfil" guardarALaVista tamano="lg" vaciar={false} className="gap-8 xl:col-start-2 xl:row-span-2 xl:row-start-1">
        <section id="mis-datos" className="scroll-mt-20">
          <TituloSeccion>Tus fotos</TituloSeccion>
          <Card className="flex flex-col gap-5">
            <div>
              <p className="mb-1.5 text-sm font-medium">Tu foto</p>
              <SelectorDeFotos
                key={`foto-${p?.foto_ruta}`}
                nombre="foto"
                maximo={1}
                etiqueta="Subir mi foto"
                lado={800}
                actuales={p?.foto_ruta ? [{ ruta: p.foto_ruta, url: urlDeFoto(p.foto_ruta, "pequena")! }] : []}
              />
              <p className="mt-1.5 text-sm text-muted-foreground">Para que en el {pal.club} te pongan cara. Sale en redondo junto a tu nombre.</p>
            </div>
            <div>
              <p className="mb-1.5 text-sm font-medium">La foto de tu moto</p>
              <SelectorDeFotos
                key={`moto-${p?.moto_foto_ruta}`}
                nombre="moto_foto"
                maximo={1}
                etiqueta="Subir foto de mi moto"
                lado={1920}
                forma="apaisada"
                actuales={p?.moto_foto_ruta ? [{ ruta: p.moto_foto_ruta, url: urlDeFoto(p.moto_foto_ruta, "pequena")! }] : []}
              />
              <p className="mt-1.5 text-sm text-muted-foreground">Mejor de lado y apaisada. Sale en tu ficha.</p>
            </div>
          </Card>
        </section>

        <section>
          <TituloSeccion>Lo que ven tus compañeros</TituloSeccion>
          <Card className="flex flex-col gap-4">
            <Campo etiqueta="Nombre y apellidos" htmlFor="nombre">
              <Input id="nombre" name="nombre" autoComplete="name" required maxLength={120} defaultValue={p?.nombre} />
            </Campo>
            <Campo etiqueta="Mote (opcional)" htmlFor="mote" ayuda={`Cómo te llaman en el ${pal.club}. Si lo pones, es lo que sale en las listas en vez de tu nombre.`}>
              <Input id="mote" name="mote" maxLength={40} defaultValue={p?.mote ?? undefined} />
            </Campo>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-medium">Cómo quieres que te nombremos (opcional)</legend>
              <div className="grid grid-cols-3 gap-2">
                {/* En un grupo no hay socios ni presidencia: se dice sin ejemplos de club. */}
                {/* En un club, debajo, un ejemplo de cómo saldrá; en un grupo no hay socios ni presidencia. */}
                {(
                  [
                    ["m", "Masculino", club.tipo === "grupo" ? null : "socio"],
                    ["f", "Femenino", club.tipo === "grupo" ? null : "socia"],
                    ["", "Me da igual", null],
                  ] as const
                ).map(([valor, texto, ejemplo]) => (
                  <label
                    key={valor || "nada"}
                    className="flex min-h-12 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-input px-2 py-1.5 text-center text-sm leading-tight font-semibold has-[:checked]:border-primary has-[:checked]:bg-primary/10"
                  >
                    <input type="radio" name="genero" value={valor} defaultChecked={(p?.genero ?? "") === valor} className="sr-only" />
                    <span>{texto}</span>
                    {ejemplo ? <span className="text-xs font-normal text-muted-foreground">«{ejemplo}»</span> : null}
                  </label>
                ))}
              </div>
            </fieldset>
            <Campo etiqueta="Tu moto" htmlFor="moto">
              <Input id="moto" name="moto" maxLength={120} placeholder="Marca y modelo" defaultValue={p?.moto ?? undefined} />
            </Campo>
            <OpcionesDeTipoDeMoto elegido={p?.moto_tipo ?? null} />
            <Link href={`/c/${slug}/perfil/motos`} className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-input px-3 font-medium">
              <span>
                ¿Tienes más de una? <span className="text-primary">Mis motos</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
            </Link>
            <Campo etiqueta="Localidad" htmlFor="localidad">
              <Input id="localidad" name="localidad" autoComplete="address-level2" maxLength={80} defaultValue={p?.localidad ?? undefined} />
            </Campo>
            <Campo etiqueta="Sobre ti (opcional)" htmlFor="sobre_mi" ayuda="Dos líneas: qué rutas te gustan, desde cuándo montas…">
              <Textarea id="sobre_mi" name="sobre_mi" maxLength={500} defaultValue={p?.sobre_mi ?? undefined} />
            </Campo>
          </Card>
        </section>

        <section>
          <TituloSeccion>Teléfono</TituloSeccion>
          <Card className="flex flex-col gap-4">
            <Campo etiqueta="Tu teléfono" htmlFor="telefono" ayuda={deClub ? "La junta y los jefes de ruta lo ven siempre, para poder localizarte en una salida." : "Quien lleva el grupo y quien organiza las salidas lo ven siempre, para poder localizarte en una salida."}>
              <Input id="telefono" name="telefono" type="tel" autoComplete="tel" inputMode="tel" maxLength={30} defaultValue={r?.telefono ?? undefined} />
            </Campo>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
              <input type="checkbox" name="telefono_visible" defaultChecked={r?.telefono_visible ?? false} className="mt-1 size-5 shrink-0 accent-(--primary)" />
              <span>
                <span className="block font-semibold">Que lo vean también los demás {pal.socios}</span>
                <span className="text-sm text-muted-foreground">Si no lo marcas, tus compañeros no ven tu teléfono en tu ficha.</span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
              <input type="checkbox" name="bttalk" defaultChecked={r?.bttalk ?? false} className="mt-1 size-5 shrink-0 accent-(--primary)" />
              <span>
                <span className="block font-semibold">Tengo BT Talk (la app de Midland)</span>
                <span className="text-sm text-muted-foreground">Regístrate en BT Talk con este mismo teléfono: así quien monta el grupo de BT Talk te puede meter.</span>
              </span>
            </label>
          </Card>
        </section>

        <section>
          <TituloSeccion>En caso de emergencia</TituloSeccion>
          <Card className="flex flex-col gap-4">
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <Lock className="mt-0.5 size-4 shrink-0" />
              A quién avisar si te pasa algo en una salida. Solo lo veis tú, {deClub ? "la junta y los jefes de ruta" : "quien lleva el grupo y quien organiza las salidas"}.
            </p>
            <Campo etiqueta="Persona de contacto" htmlFor="emergencia_nombre">
              <Input id="emergencia_nombre" name="emergencia_nombre" maxLength={120} placeholder="Nombre y parentesco" defaultValue={r?.emergencia_nombre ?? undefined} />
            </Campo>
            <Campo etiqueta="Su teléfono" htmlFor="emergencia_telefono">
              <Input id="emergencia_telefono" name="emergencia_telefono" type="tel" autoComplete="off" inputMode="tel" maxLength={30} defaultValue={r?.emergencia_telefono ?? undefined} />
            </Campo>
          </Card>
        </section>
      </Formulario>

    <div className="flex flex-col gap-8 xl:col-start-1">
      <Link href={`/c/${slug}/perfil/cuenta`} className="flex items-center gap-3 rounded-xl border px-4 py-4 hover:bg-muted">
        <KeyRound className="size-5 shrink-0 text-primary" />
        <span className="flex-1">
          <span className="block font-semibold">Tu cuenta</span>
          <span className="block text-sm text-muted-foreground">Contraseña, descargar tus datos, dejar el {pal.club} o borrar la cuenta</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
      </Link>

      {/* Salir de la cuenta: aquí y no en la cabecera, donde se pulsaba sin querer (y había que volver a escribir la contraseña). */}
      <form data-salir action={salir}>
        <button type="submit" className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border font-semibold text-muted-foreground hover:bg-muted hover:text-foreground">
          <LogOut className="size-5" /> Salir de mi cuenta
        </button>
      </form>

    </div>
    </div>
  );
}
