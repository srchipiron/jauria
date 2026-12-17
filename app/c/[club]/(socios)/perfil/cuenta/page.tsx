import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, Download } from "lucide-react";
import { AyudarAMejorar } from "@/components/ayudar-a-mejorar";
import { DosPasosEnTuCuenta } from "@/components/dos-pasos-en-tu-cuenta";
import { Formulario } from "@/components/formulario";
import { TituloSeccion } from "@/components/tarjetas";
import { Card } from "@/components/ui/card";
import { Campo, Input } from "@/components/ui/input";
import { borrarMiCuenta, cambiarContrasena, salirDelClub } from "@/lib/acciones";
import { exigirSocio } from "@/lib/sesion";
import { esClub, palabras } from "@/lib/tipos";

export const metadata: Metadata = { title: "Tu cuenta" };

// Lo de la cuenta, aparte del perfil (7/12/2026): el perfil medía ocho pantallas en el móvil y lo que se usa casi
// nunca (contraseña, irse, borrar) quedaba entre lo de todos los días. Aquí, a la vista y con su confirmación.
export default async function TuCuenta({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  const pal = palabras(club.tipo);

  return (
    <>
      <div>
        <Link href={`/c/${slug}/perfil`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground">
          <ChevronLeft className="size-4" /> Mi perfil
        </Link>
        <h1 className="titular text-3xl">Tu cuenta</h1>
        <p className="mt-1.5 text-muted-foreground">Entras con {usuario.email}</p>
      </div>

      <section>
        <TituloSeccion>Tu contraseña</TituloSeccion>
        <Card>
          <Formulario accion={cambiarContrasena} boton="Cambiar contraseña" variante="outline">
            <Campo etiqueta="Contraseña actual" htmlFor="actual">
              <Input id="actual" name="actual" type="password" autoComplete="current-password" required />
            </Campo>
            <Campo etiqueta="Contraseña nueva" htmlFor="nueva" ayuda="Al menos 8 caracteres.">
              <Input id="nueva" name="nueva" type="password" autoComplete="new-password" required />
            </Campo>
            <Campo etiqueta="Repítela" htmlFor="repetida">
              <Input id="repetida" name="repetida" type="password" autoComplete="new-password" required />
            </Campo>
          </Formulario>
        </Card>
        <p className="mt-2 text-sm text-muted-foreground">Al cambiarla se cierra la sesión en tus otros dispositivos; en este sigues dentro.</p>
      </section>

      <section>
        <TituloSeccion id="dos-pasos">Verificación en dos pasos</TituloSeccion>
        <DosPasosEnTuCuenta recomendada={puede("socios.gestionar") || puede("club.administrar")} />
      </section>

      <section>
        <TituloSeccion id="mis-datos">Llévate tus datos</TituloSeccion>
        <p className="mb-3 text-muted-foreground">
          {/* En un grupo de amigos (o un club sin cuotas) no se habla de cuotas (auditoría del 17/12/2026). */}
          Todo lo tuyo en un archivo: Mi taller, tus salidas, tus puntos, tus motos,{" "}
          {esClub(club.tipo) && !club.sin_cuotas ? "tus cuotas y tus mensajes" : "tus mensajes"}, en hojas que abre Excel, y la lista de tus fotos.
          Para guardarlo, o por si un día quieres irte a otra app.
        </p>
        <a
          href="/mis-datos"
          download
          className="inline-flex min-h-12 items-center gap-2 rounded-lg border px-4 font-semibold hover:bg-muted"
        >
          <Download className="size-5 text-primary" />
          Descargar mis datos
        </a>
      </section>

      <section>
        <TituloSeccion>Ayudar a mejorar Jauría</TituloSeccion>
        <Card>
          <AyudarAMejorar />
        </Card>
      </section>


      {/* Irse del club y borrar la cuenta: a la vista, pero al final y con confirmación. */}
      <section>
        <TituloSeccion>Dejar el {pal.club}</TituloSeccion>
        <p className="mb-3 text-sm text-muted-foreground">
          Dejas de ver lo interno de {club.nombre} y sales de las salidas que vienen. Tu cuenta sigue (para otros clubes o grupos); si quieres volver, te tienen que
          invitar de nuevo.
        </p>
        <Formulario accion={salirDelClub.bind(null, slug)} boton={`Dejar ${club.nombre}`} variante="peligro">
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-destructive has-checked:bg-destructive/10">
            <input type="checkbox" name="seguro" className="mt-1 size-5 accent-[var(--destructive)]" />
            <span>Sí, quiero irme de {club.nombre}</span>
          </label>
        </Formulario>
      </section>


      <section>
        <TituloSeccion>Borrar mi cuenta</TituloSeccion>
        <p className="mb-3 text-sm text-muted-foreground">
          Se borra todo lo tuyo en Jauría, en todos tus clubes y grupos: tu perfil, tus fotos, tus puntos y tus apuntes. No se puede deshacer: si quieres guardarlo, antes usa «Descargar mis datos».
        </p>
        <Formulario accion={borrarMiCuenta} boton="Borrar mi cuenta para siempre" variante="peligro">
          <Campo etiqueta="Tu contraseña, para confirmar" htmlFor="contrasena-borrar">
            <Input id="contrasena-borrar" name="contrasena" type="password" autoComplete="current-password" required />
          </Campo>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-destructive has-checked:bg-destructive/10">
            <input type="checkbox" name="seguro" className="mt-1 size-5 accent-[var(--destructive)]" />
            <span>Sí, quiero borrar mi cuenta y todo lo mío</span>
          </label>
        </Formulario>
      </section>
    </>
  );
}
