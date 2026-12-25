import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, ChevronLeft, ChevronRight, Pencil, Star } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { IconoMoto, OpcionesDeTipoDeMoto } from "@/components/icono-moto";
import { SelectorDeFotos } from "@/components/selector-de-fotos";
import { TituloSeccion } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Campo, Input } from "@/components/ui/input";
import { anadirMoto, hacerMotoPrincipal, quitarMoto } from "@/lib/acciones-motos";
import { urlDeFoto } from "@/lib/fotos";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_MOTO, MAXIMO_DE_MOTOS, NOMBRE_TIPO_MOTO, palabras, type Moto } from "@/lib/tipos";

export const metadata: Metadata = { title: "Mis motos" };

// Mi garaje: todas mis motos. La principal es la que sale junto a mi nombre en las salidas, la ficha y el carné.
export default async function MisMotos({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, usuario } = await exigirSocio(slug);
  const pal = palabras(club.tipo);
  const supabase = await crearCliente();
  // Las matrículas van aparte (solo las lee su dueño).
  const [{ data }, { data: reservado }, { data: fechas }] = await Promise.all([
    supabase.from("motos").select(COLUMNAS_MOTO).eq("usuario_id", usuario.id).order("principal", { ascending: false }).order("creado_en"),
    supabase.from("motos_reservado").select("moto_id, matricula").eq("usuario_id", usuario.id),
    supabase.from("taller_fechas").select("moto_id").eq("usuario_id", usuario.id).not("moto_id", "is", null),
  ]);
  const motos = (data ?? []) as Moto[];
  const matriculaDe = new Map(((reservado ?? []) as { moto_id: string; matricula: string }[]).map((r) => [r.moto_id, r.matricula]));

  const conFechas = new Set(((fechas ?? []) as { moto_id: string }[]).map((f) => f.moto_id));

  return (
    <>
      <div>
        <Link href={`/c/${slug}/perfil`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground">
          <ChevronLeft className="size-4" /> Mi perfil
        </Link>
        <h1 className="titular text-3xl">Mis motos</h1>
        <p className="mt-1.5 text-muted-foreground">
          Tu garaje, con hasta {MAXIMO_DE_MOTOS} motos. La principal es la que sale junto a tu nombre en el {pal.club}; las demás, en tu ficha.
        </p>
      </div>

      {motos.length ? (
        <ul className="flex flex-col gap-3">
          {motos.map((m) => {
            const foto = urlDeFoto(m.foto_ruta, "pequena");
            return (
              <li key={m.id}>
                <Card className="flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    {foto ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={foto} alt="" className="h-16 w-24 shrink-0 rounded-lg border object-cover" />
                    ) : (
                      <span className="flex h-16 w-24 shrink-0 items-center justify-center rounded-lg border bg-muted">
                        <IconoMoto tipo={m.tipo} className="size-8 text-primary" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{m.nombre ?? "Moto sin nombre"}</p>
                      <p className="text-sm text-muted-foreground">
                        {m.tipo ? NOMBRE_TIPO_MOTO[m.tipo] : "Sin tipo"}
                        {matriculaDe.get(m.id) ? ` · ${matriculaDe.get(m.id)}` : ""}
                      </p>
                      {m.principal ? (
                        <Badge className="mt-1">
                          <Star className="size-3.5" /> Principal
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                  {/* Recién añadida es cuando se piensa en ella: de aquí a las tres preguntas de Mi taller. */}
                  {!conFechas.has(m.id) ? (
                    <Link href={`/c/${slug}/taller/empezar?moto=${m.id}`} className="flex min-h-11 items-center gap-2 font-semibold text-primary">
                      <CalendarPlus className="size-5 shrink-0" />
                      <span className="flex-1">Pon la ITV y te avisamos</span>
                      <ChevronRight className="size-5 shrink-0" />
                    </Link>
                  ) : null}
                  <div className="grid grid-cols-2 gap-2">
                    <Button asChild variant="outline">
                      <Link href={`/c/${slug}/perfil/motos/${m.id}`}>
                        <Pencil /> Cambiarla
                      </Link>
                    </Button>
                    <Formulario
                      accion={quitarMoto.bind(null, slug, m.id)}
                      boton="Quitarla"
                      variante="outline"
                      confirmar={`¿Quitar ${m.nombre ?? "esta moto"} de tu garaje?`}
                    />
                  </div>
                  {!m.principal ? <Formulario accion={hacerMotoPrincipal.bind(null, slug, m.id)} boton="Hacerla mi moto principal" variante="outline" /> : null}
                </Card>
              </li>
            );
          })}
        </ul>
      ) : (
        <Card>
          <p className="text-muted-foreground">Todavía no has apuntado ninguna moto. Añade la primera aquí abajo.</p>
        </Card>
      )}

      <section>
        <TituloSeccion>Añadir {motos.length ? "otra moto" : "una moto"}</TituloSeccion>
        {motos.length >= MAXIMO_DE_MOTOS ? (
          <Card>
            <p className="text-muted-foreground">Ya tienes {MAXIMO_DE_MOTOS} motos, que es el tope. Quita alguna para añadir otra.</p>
          </Card>
        ) : (
          <Formulario accion={anadirMoto.bind(null, slug)} boton="Añadir a mi garaje">
            <Card className="flex flex-col gap-4">
              <Campo etiqueta="Marca y modelo" htmlFor="nombre">
                <Input id="nombre" name="nombre" required maxLength={120} placeholder="Por ejemplo, Honda Africa Twin" />
              </Campo>
              <OpcionesDeTipoDeMoto elegido={null} />
              <Campo etiqueta="Matrícula (opcional)" htmlFor="matricula" ayuda="Solo la ves tú y quien organiza las salidas a las que te apuntas. Nadie más.">
                <Input id="matricula" name="matricula" maxLength={40} autoCapitalize="characters" autoComplete="off" placeholder="1234 BCD" />
              </Campo>
              <div>
                <p className="mb-1.5 text-sm font-medium">Su foto (opcional)</p>
                <SelectorDeFotos nombre="moto_foto" maximo={1} etiqueta="Subir foto de la moto" lado={1920} forma="apaisada" actuales={[]} />
              </div>
            </Card>
          </Formulario>
        )}
      </section>
    </>
  );
}
