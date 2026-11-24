import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, HeartPulse, Lock, MapPin, MessageCircle, Phone } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { IconoMoto } from "@/components/icono-moto";
import { Formulario } from "@/components/formulario";
import { TituloSeccion } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Campo, Input } from "@/components/ui/input";
import { cambiarRol, darDeBaja } from "@/lib/acciones";
import { urlDeFoto } from "@/lib/fotos";
import { mesYAnio } from "@/lib/formato";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { nombresDeRol, NOMBRE_TIPO_MOTO, nombreVisible, ORDEN_ROL, type FichaSocio } from "@/lib/tipos";
import { ES_UUID } from "@/lib/tipos";

export const metadata: Metadata = { title: "Ficha de socio" };


/** Para los enlaces de llamar y de WhatsApp: solo cifras, con el 34 delante si es un móvil español sin prefijo. */
function soloCifras(telefono: string) {
  const cifras = telefono.replace(/\D/g, "");
  return cifras.length === 9 ? `34${cifras}` : cifras;
}

// Ficha de un socio. Qué datos salen lo decide la base de datos (función `ficha_socio`) según quién mira.
export default async function Ficha({ params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  const NOMBRE_ROL = nombresDeRol(club.tipo);
  if (!ES_UUID.test(id)) notFound();

  const supabase = await crearCliente();
  const { data } = await supabase.rpc("ficha_socio", { p_club: club.id, p_usuario: id });
  const ficha = (data as FichaSocio[] | null)?.[0];
  if (!ficha) notFound();

  const soyYo = ficha.usuario_id === usuario.id;
  // Cómo se le nombra en los textos: su mote, o su nombre de pila.
  const apelativo = ficha.mote ?? ficha.nombre.split(" ")[0];
  const fotoDeMoto = urlDeFoto(ficha.moto_foto_ruta);
  const gestiono = puede("socios.gestionar") && !soyYo;
  // El cargo de presidente solo lo da o lo quita quien administra el club (lo comprueba también la base de datos).
  const roles = ORDEN_ROL.filter((rol) => rol !== "presidente" || puede("club.administrar"));
  const tocaPresidente = ficha.rol === "presidente" && !puede("club.administrar");

  return (
    <>
      <Link href={`/c/${slug}/socios`} className="-mb-4 inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Todos los socios
      </Link>

      <header className="flex items-center gap-4">
        <Avatar nombre={nombreVisible(ficha)} foto={ficha.foto_ruta} className="size-24 text-4xl" />
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-extrabold tracking-tight">{nombreVisible(ficha)}</h1>
          {ficha.mote ? <p className="text-muted-foreground">{ficha.nombre}</p> : null}
          <p className="mt-1.5 flex flex-wrap gap-1.5">
            <Badge>{ficha.cargo ?? NOMBRE_ROL[ficha.rol]}</Badge>
            {ficha.cargo && ficha.cargo !== NOMBRE_ROL[ficha.rol] ? <Badge variant="neutro">{NOMBRE_ROL[ficha.rol]}</Badge> : null}
          </p>
        </div>
      </header>

      {soyYo ? (
        <Button asChild variant="outline">
          <Link href={`/c/${slug}/perfil`}>Editar mi perfil</Link>
        </Button>
      ) : null}

      {fotoDeMoto ? (
        <a href={fotoDeMoto} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={fotoDeMoto} alt={ficha.moto ? `La moto de ${apelativo}: ${ficha.moto}` : `La moto de ${apelativo}`} className="aspect-video w-full object-cover" />
        </a>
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
          En el club desde {mesYAnio(ficha.alta_en)}
        </p>
      </Card>

      {ficha.sobre_mi ? <p className="leading-relaxed whitespace-pre-line text-foreground/90">{ficha.sobre_mi}</p> : null}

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
              {soyYo ? "Solo lo veis tú, la junta y los jefes de ruta." : "Solo lo ven la junta y los jefes de ruta."}
            </p>
          </Card>
        </section>
      ) : null}

      {gestiono ? (
        <>
          <section>
            <TituloSeccion>Rol en el club</TituloSeccion>
            {tocaPresidente ? (
              <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">El cargo de presidente solo lo cambia quien administra el club.</p>
            ) : (
              <Card>
                <Formulario accion={cambiarRol.bind(null, slug, ficha.usuario_id)} boton="Guardar rol" vaciar={false}>
                  <fieldset>
                    <legend className="sr-only">Rol</legend>
                    <div className="grid grid-cols-2 gap-2">
                      {roles.map((rol) => (
                        <label key={rol} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-input p-3 font-semibold has-checked:border-primary has-checked:bg-primary/10">
                          <input type="radio" name="rol" value={rol} defaultChecked={rol === ficha.rol} className="size-4 accent-(--primary)" />
                          {NOMBRE_ROL[rol]}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <Campo etiqueta="Cargo (opcional)" htmlFor="cargo" ayuda="Lo que sale junto a su nombre: Secretaria, Tesorero, Vocal…">
                    <Input id="cargo" name="cargo" maxLength={60} defaultValue={ficha.cargo ?? undefined} />
                  </Campo>
                </Formulario>
              </Card>
            )}
          </section>

          {tocaPresidente ? null : (
            <section>
              <TituloSeccion>Baja del club</TituloSeccion>
              <p className="mb-3 text-sm text-muted-foreground">
                Deja de ver lo interno del club y de salir en la lista. Su cuenta no se borra: si vuelve, se le invita de nuevo.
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
    </>
  );
}
