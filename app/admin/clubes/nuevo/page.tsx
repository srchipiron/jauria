import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { Card } from "@/components/ui/card";
import { Campo, Input } from "@/components/ui/input";
import { crearClubAdmin } from "@/lib/acciones-admin";
import { crearCliente } from "@/lib/supabase/server";
import { COLORES_DE_CLUB, ES_UUID } from "@/lib/tipos";

export const metadata: Metadata = { title: "Nuevo club" };

const COLORES = COLORES_DE_CLUB;

export type PeticionAlta = {
  id: string;
  tipo: "club" | "grupo";
  nombre_club: string;
  localidad: string | null;
  provincia: string | null;
  miembros: string | null;
  contacto_nombre: string;
  contacto_email: string | null;
  contacto_telefono: string | null;
  mensaje: string | null;
  estado: "pendiente" | "hecha" | "descartada";
  creada_en: string;
  confirmada_en: string | null;
};

/** Una dirección propuesta a partir del nombre: minúsculas, sin tildes y con guiones. */
function direccionDe(nombre: string) {
  return nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

// Crear un club o un grupo. Sale con la invitación de quien lo lleva, que es quien luego lo pone a su gusto.
// Con `?peticion=<id>` se rellena con lo que mandaron desde «Crea tu club o grupo».
export default async function NuevoClub({ searchParams }: { searchParams: Promise<{ peticion?: string }> }) {
  const { peticion: idPeticion } = await searchParams;
  let peticion: PeticionAlta | null = null;
  if (idPeticion && ES_UUID.test(idPeticion)) {
    const supabase = await crearCliente();
    const { data } = await supabase.rpc("admin_peticiones_alta");
    peticion = ((data ?? []) as PeticionAlta[]).find((p) => p.id === idPeticion) ?? null;
  }

  return (
    <>
      <Link href="/admin" className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Clubes
      </Link>
      <h1 className="titular text-3xl">{peticion ? "Dar de alta la petición" : "Nuevo club o grupo"}</h1>

      {peticion ? (
        <Card className="text-sm">
          <p className="font-bold">{peticion.contacto_nombre}</p>
          <p className="text-muted-foreground">{[peticion.contacto_email, peticion.contacto_telefono, peticion.miembros ? `${peticion.miembros} personas` : null].filter(Boolean).join(" · ")}</p>
          {peticion.mensaje ? <p className="mt-2 whitespace-pre-line">{peticion.mensaje}</p> : null}
        </Card>
      ) : null}

      <Card>
        <Formulario accion={crearClubAdmin} boton="Crear y sacar su invitación" tamano="lg" vaciar={false}>
          {peticion ? <input type="hidden" name="peticion" value={peticion.id} /> : null}
          <fieldset className="grid grid-cols-2 gap-2">
            <legend className="mb-1.5 text-sm font-medium">Qué es</legend>
            {(["club", "grupo"] as const).map((t) => (
              <label key={t} className="flex h-12 cursor-pointer items-center gap-2 rounded-lg border border-input px-3 font-semibold has-checked:border-primary has-checked:bg-primary/10">
                <input type="radio" name="tipo" value={t} defaultChecked={(peticion?.tipo ?? "club") === t} className="size-4 accent-(--primary)" />
                {t === "club" ? "Motoclub" : "Grupo de amigos"}
              </label>
            ))}
          </fieldset>
          <Campo etiqueta="Nombre" htmlFor="nombre">
            <Input id="nombre" name="nombre" required maxLength={120} defaultValue={peticion?.nombre_club} />
          </Campo>
          <Campo etiqueta="Dirección" htmlFor="direccion" ayuda="Lo que va tras /c/ en el enlace: minúsculas sin tildes, números y guiones. Por ejemplo, «pa-onde-vamos».">
            <Input
              id="direccion"
              name="direccion"
              required
              maxLength={40}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              defaultValue={peticion ? direccionDe(peticion.nombre_club) : undefined}
            />
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Localidad" htmlFor="localidad">
              <Input id="localidad" name="localidad" maxLength={80} defaultValue={peticion?.localidad ?? undefined} />
            </Campo>
            <Campo etiqueta="Provincia" htmlFor="provincia">
              <Input id="provincia" name="provincia" maxLength={80} defaultValue={peticion?.provincia ?? undefined} />
            </Campo>
          </div>
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Color</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {COLORES.map(({ valor, nombre }, i) => (
                <label key={valor} className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-input px-2 text-sm has-checked:border-2 has-checked:border-foreground has-checked:bg-muted has-checked:font-semibold">
                  <input type="radio" name="color" value={valor} defaultChecked={i === 0} className="sr-only" />
                  <span aria-hidden="true" className="size-5 shrink-0 rounded-full" style={{ background: valor }} />
                  {nombre}
                </label>
              ))}
            </div>
          </fieldset>
          <Campo etiqueta="Nombre de quien lo lleva" htmlFor="presidente" ayuda="Para la invitación. Al crearse la cuenta lo puede corregir.">
            <Input id="presidente" name="presidente" maxLength={120} defaultValue={peticion?.contacto_nombre} />
          </Campo>
        </Formulario>
      </Card>
      <p className="text-sm text-muted-foreground">
        Al crearlo te sale el enlace para quien lo lleva. Con él se crea la cuenta y entra ya al mando; luego pone el logo, la portada y los textos e invita a su gente.
      </p>
    </>
  );
}
