import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Trophy } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { IconoMoto } from "@/components/icono-moto";
import { Vacio } from "@/components/tarjetas";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { nombreVisible, type TipoMoto } from "@/lib/tipos";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Ranking" };

type Fila = {
  usuario_id: string;
  nombre: string;
  mote: string | null;
  foto_ruta: string | null;
  moto_tipo: TipoMoto | null;
  salidas: number;
  km: number;
  puntos: number;
};

const COLOR_DEL_PUESTO = ["bg-primary text-primary-foreground", "bg-foreground/80 text-background", "bg-primary/40 text-foreground"];

// Ranking del club: quién va más a las salidas. Las cuentas las hace la base de datos (`ranking_de_salidas`).
export default async function Ranking({
  params,
  searchParams,
}: {
  params: Promise<{ club: string }>;
  searchParams: Promise<{ periodo?: string }>;
}) {
  const { club: slug } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  const desdeSiempre = (await searchParams).periodo === "siempre";
  const anio = Number(new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", year: "numeric" }).format(new Date()));

  const supabase = await crearCliente();
  const { data } = puede("privado.ver")
    ? await supabase.rpc("ranking_de_salidas", { p_club: club.id, p_anio: desdeSiempre ? null : anio })
    : { data: null };
  const filas = (data ?? []) as Fila[];
  const periodos = [
    { href: `/c/${slug}/ranking`, texto: `Este año (${anio})`, activo: !desdeSiempre },
    { href: `/c/${slug}/ranking?periodo=siempre`, texto: "Desde siempre", activo: desdeSiempre },
  ];

  return (
    <>
      <Link href={`/c/${slug}/socios`} className="-mb-4 inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Socios
      </Link>

      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
          <Trophy className="size-7 text-primary" />
          Ranking
        </h1>
        <p className="mt-1 text-muted-foreground">Quién va más a las salidas: 10 puntos por salida y 1 más por cada 10 km de ruta.</p>
      </div>

      <ul className="-mt-2 grid grid-cols-2 gap-2">
        {periodos.map((p) => (
          <li key={p.href}>
            <Link
              href={p.href}
              aria-current={p.activo ? "page" : undefined}
              className={cn(
                "flex h-11 items-center justify-center rounded-full border text-sm font-semibold",
                p.activo ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {p.texto}
            </Link>
          </li>
        ))}
      </ul>

      {!puede("privado.ver") ? (
        <Vacio>El ranking solo lo ven los socios del club.</Vacio>
      ) : filas.length ? (
        <ol className="flex flex-col gap-2">
          {filas.map((f, i) => {
            const soyYo = f.usuario_id === usuario.id;
            return (
              <li key={f.usuario_id}>
                <Link
                  href={`/c/${slug}/socios/${f.usuario_id}`}
                  className={cn("flex items-center gap-3 rounded-xl border bg-card px-3 py-3 hover:bg-muted", soyYo && "border-primary/70 bg-primary/10", i === 0 && "py-4")}
                >
                  <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold", COLOR_DEL_PUESTO[i] ?? "bg-muted text-muted-foreground")}>
                    {i + 1}
                  </span>
                  <Avatar nombre={nombreVisible(f)} foto={f.foto_ruta} className={i === 0 ? "size-14 text-xl" : undefined} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {nombreVisible(f)}
                      {soyYo ? <span className="font-normal text-muted-foreground"> (tú)</span> : null}
                    </span>
                    <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <IconoMoto tipo={f.moto_tipo} className="size-4" />
                      {f.salidas === 1 ? "1 salida" : `${f.salidas} salidas`}
                      {Number(f.km) > 0 ? ` · ${Math.round(Number(f.km)).toLocaleString("es-ES")} km` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className={cn("block leading-none font-extrabold", i === 0 ? "text-3xl text-primary" : "text-2xl")}>{f.puntos}</span>
                    <span className="text-xs text-muted-foreground">puntos</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      ) : (
        <Vacio>{desdeSiempre ? "Todavía no se ha celebrado ninguna salida con gente apuntada." : "Este año todavía no se ha celebrado ninguna salida con gente apuntada."}</Vacio>
      )}

      <p className="text-sm text-muted-foreground">Cuentan las salidas ya celebradas a las que fuiste: si quien organiza pasó lista, la lista; si no, estar apuntado. Las canceladas no suman.</p>
    </>
  );
}
