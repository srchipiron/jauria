import Link from "next/link";
import { ChevronRight, CircleCheck, Plus } from "lucide-react";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { urlDeFoto } from "@/lib/fotos";
import { fechaCorta, hora } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/server";

export type ClubAdmin = {
  id: string;
  slug: string;
  nombre: string;
  localidad: string | null;
  provincia: string | null;
  color: string;
  activo: boolean;
  logo_ruta: string | null;
  creado_en: string;
  socios: number;
  presidentes: string | null;
  imagenes: number;
  limite_imagenes: number;
  avisos_abiertos: number;
  ultima_salida: string | null;
};

// Portada de la administración: cuántos clubes y socios hay, avisos sin contestar y la lista de clubes.
export default async function Administracion({ searchParams }: { searchParams: Promise<{ borrado?: string }> }) {
  const supabase = await crearCliente();
  const [{ data }, { data: avisos }, { data: anotado }] = await Promise.all([
    supabase.rpc("admin_clubes"),
    supabase.rpc("admin_incidencias"),
    supabase.rpc("admin_registro"),
  ]);
  const registro = (anotado ?? []) as { creado_en: string; quien: string; accion: string; detalle: Record<string, unknown> }[];
  const clubes = (data ?? []) as ClubAdmin[];
  const abiertos = ((avisos ?? []) as { estado: string }[]).filter((a) => a.estado === "abierta").length;
  const socios = clubes.reduce((suma, c) => suma + c.socios, 0);
  const { borrado } = await searchParams;

  return (
    <>
      <h1 className="titular text-3xl">Administración de Jauría</h1>

      {borrado ? (
        <p role="status" className="flex items-center gap-2 rounded-lg bg-exito/10 p-3 text-sm text-exito">
          <CircleCheck className="size-4 shrink-0" />
          Club borrado, con todo lo suyo.
        </p>
      ) : null}

      <section aria-label="Resumen" className="grid grid-cols-3 gap-3">
        {[
          { valor: clubes.length, texto: clubes.length === 1 ? "club" : "clubes" },
          { valor: socios, texto: "socios" },
          { valor: abiertos, texto: abiertos === 1 ? "aviso abierto" : "avisos abiertos", href: "/admin/avisos" },
        ].map(({ valor, texto, href }) => {
          const caja = (
            <Card className={`text-center ${href && valor ? "border-primary/50" : ""}`}>
              <p className="text-3xl font-extrabold">{valor}</p>
              <p className="text-sm text-muted-foreground">{texto}</p>
            </Card>
          );
          return href ? (
            <Link key={texto} href={href}>
              {caja}
            </Link>
          ) : (
            <div key={texto}>{caja}</div>
          );
        })}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <TituloSeccion>Clubes</TituloSeccion>
          <Button asChild size="sm" className="h-11">
            <Link href="/admin/clubes/nuevo">
              <Plus />
              Nuevo club
            </Link>
          </Button>
        </div>
        {clubes.length ? (
          <ul className="flex flex-col gap-2">
            {clubes.map((club) => {
              const logo = urlDeFoto(club.logo_ruta);
              return (
                <li key={club.id}>
                  <Link href={`/admin/clubes/${club.id}`} className="flex items-center gap-3 rounded-xl border bg-card p-3 hover:bg-muted">
                    {logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={logo} alt="" className="size-12 shrink-0 rounded-lg border bg-background object-contain p-0.5" />
                    ) : (
                      <span aria-hidden="true" className="size-12 shrink-0 rounded-lg border" style={{ background: club.color }} />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-bold">{club.nombre}</span>
                        {club.activo ? null : <Badge variant="aviso">Desactivado</Badge>}
                        {club.avisos_abiertos ? <Badge variant="aviso">{club.avisos_abiertos} avisos</Badge> : null}
                      </span>
                      <span className="block truncate text-sm text-muted-foreground">
                        /c/{club.slug} · {club.socios} socios · {club.presidentes ? `Presidencia: ${club.presidentes}` : "sin presidente todavía"}
                      </span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <Vacio>Todavía no hay clubes.</Vacio>
        )}
      </section>

      <section>
        <TituloSeccion>Registro de la administración</TituloSeccion>
        <p className="mb-3 text-sm text-muted-foreground">Lo último que se ha hecho desde aquí. Si ves algo que no has hecho tú, cambia tu contraseña y avisa.</p>
        {registro.length ? (
          <ul className="divide-y rounded-xl border bg-card text-sm">
            {registro.map((r, i) => (
              <li key={i} className="px-4 py-3">
                <p className="font-semibold">{r.accion}</p>
                <p className="text-muted-foreground">
                  {fechaCorta(r.creado_en)}, {hora(r.creado_en)} h · {r.quien}
                  {Object.values(r.detalle).filter((v) => typeof v === "string").length
                    ? ` · ${Object.values(r.detalle).filter((v) => typeof v === "string").join(" · ")}`
                    : ""}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <Vacio>Todavía no hay nada anotado.</Vacio>
        )}
      </section>
    </>
  );
}
