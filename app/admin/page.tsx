import { ALMACEN_GRATIS_GB, PESO_MEDIO_MB } from "@/lib/fotos-servidor";
import Link from "next/link";
import { ChevronRight, CircleCheck, Plus, Wrench } from "lucide-react";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { urlDeFoto } from "@/lib/fotos";
import { fechaCorta, hora } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/server";
import { Formulario } from "@/components/formulario";
import { copiarFotosAdmin, descartarPeticionAdmin, modoActualizacionAdmin } from "@/lib/acciones-admin";
import { Campo, Input } from "@/components/ui/input";
import type { PeticionAlta } from "@/app/admin/clubes/nuevo/page";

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
  const [{ data }, { data: avisos }, { data: anotado }, { data: peticiones }, { data: sitio }] = await Promise.all([
    supabase.rpc("admin_clubes"),
    supabase.rpc("admin_incidencias"),
    supabase.rpc("admin_registro"),
    supabase.rpc("admin_peticiones_alta"),
    supabase.from("estado_sitio").select("mantenimiento, mensaje, vuelve_hacia").maybeSingle(),
  ]);
  const enBoxes = Boolean(sitio?.mantenimiento);
  const pendientes = ((peticiones ?? []) as PeticionAlta[]).filter((p) => p.estado === "pendiente");
  const registro = (anotado ?? []) as { creado_en: string; quien: string; accion: string; detalle: Record<string, unknown> }[];
  const clubes = (data ?? []) as ClubAdmin[];
  const abiertos = ((avisos ?? []) as { estado: string }[]).filter((a) => a.estado === "abierta").length;
  const socios = clubes.reduce((suma, c) => suma + c.socios, 0);
  const { borrado } = await searchParams;
  // Cuánto llevan los clubes del almacén de fotos (a ojo: no se guarda el peso de cada una; las de los perfiles van aparte).
  const fotos = clubes.reduce((suma, c) => suma + c.imagenes, 0);
  const gigas = (fotos * PESO_MEDIO_MB) / 1024;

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

      <p className="-mt-2 text-sm text-muted-foreground">
        Fotos de los clubes: <strong className="text-foreground">{fotos}</strong> · unos {gigas < 0.1 ? "0,1" : gigas.toFixed(1).replace(".", ",")} GB de los{" "}
        {ALMACEN_GRATIS_GB} GB gratis del almacén ({Math.max(1, Math.round((gigas / ALMACEN_GRATIS_GB) * 100))} %).
        {gigas > ALMACEN_GRATIS_GB * 0.8 ? <strong className="text-amber-300"> Se acerca al tope gratuito: pasado, cuesta unos 0,015 $ por GB y mes.</strong> : null}
      </p>

      {/* Modo actualización: lo que ve todo el mundo mientras se publican cambios. */}
      <section className={`rounded-2xl border-2 p-4 ${enBoxes ? "border-primary bg-primary/10" : "border-white/10 bg-card"}`}>
        <div className="flex items-start gap-3">
          <Wrench className={`mt-1 size-7 shrink-0 ${enBoxes ? "text-primary" : "text-muted-foreground"}`} />
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold">{enBoxes ? "La app está en boxes" : "Modo actualización"}</h2>
            <p className="text-muted-foreground">
              {enBoxes
                ? "Todo el mundo ve «Estamos en boxes». Tú sigues entrando para comprobar. Apágalo cuando esté todo bien."
                : "Enciéndelo antes de publicar cambios grandes: todos verán «Estamos en boxes» menos tú, y cuando lo apagues la pantalla de cada uno se recarga sola."}
            </p>
            <Link href="/mantenimiento" target="_blank" className="mt-1 inline-block font-semibold text-primary">
              Ver cómo se ve
            </Link>
          </div>
        </div>
        <div className="mt-4">
          {enBoxes ? (
            <Formulario accion={modoActualizacionAdmin.bind(null, false)} boton="Apagar: abrir la app a todos" tamano="lg" vaciar={false} />
          ) : (
            <Formulario accion={modoActualizacionAdmin.bind(null, true)} boton="Encender el modo actualización" variante="outline" tamano="lg" vaciar={false} confirmar="¿Encender «En boxes»? Nadie podrá usar la app hasta que lo apagues.">
              <Campo etiqueta="Mensaje (opcional)" htmlFor="mensaje-boxes">
                <Input id="mensaje-boxes" name="mensaje" maxLength={280} placeholder="Le estamos poniendo a punto el motor a Jauría…" />
              </Campo>
              <Campo etiqueta="Volvemos en (minutos, opcional)" htmlFor="minutos-boxes">
                <Input id="minutos-boxes" name="minutos" inputMode="numeric" maxLength={4} placeholder="30" />
              </Campo>
            </Formulario>
          )}
        </div>
      </section>

      {process.env.NEXT_PUBLIC_FOTOS_URL ? (
        <section className="rounded-2xl border p-4">
          <h2 className="text-lg font-bold">Fotos de antes al almacén nuevo</h2>
          <p className="mt-1 text-muted-foreground">
            Copia al almacén nuevo las fotos que se subieron antes del cambio y hace su versión pequeña. Va por tandas: pulsa hasta que diga «¡Todas!». Se puede repetir sin miedo.
          </p>
          <div className="mt-4">
            <Formulario accion={copiarFotosAdmin} boton="Copiar fotos" variante="outline" tamano="lg" vaciar={false} />
          </div>
        </section>
      ) : null}

      {pendientes.length ? (
        <section>
          <TituloSeccion>Piden darse de alta ({pendientes.length})</TituloSeccion>
          <ul className="flex flex-col gap-2">
            {pendientes.map((p) => (
              <li key={p.id} className="rounded-xl border border-primary/40 bg-card p-4">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">{p.nombre_club}</span>
                  <Badge variant="neutro">{p.tipo === "grupo" ? "Grupo" : "Motoclub"}</Badge>
                </p>
                <p className="text-sm text-muted-foreground">
                  {[p.localidad, p.provincia].filter(Boolean).join(", ") || "Sin localidad"} · {p.contacto_nombre} ·{" "}
                  {[p.contacto_email, p.contacto_telefono].filter(Boolean).join(" · ")} · {fechaCorta(p.creada_en)}
                </p>
                {p.mensaje ? <p className="mt-2 text-sm whitespace-pre-line">{p.mensaje}</p> : null}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button asChild className="h-11">
                    <Link href={`/admin/clubes/nuevo?peticion=${p.id}`}>Darlo de alta</Link>
                  </Button>
                  <Formulario accion={descartarPeticionAdmin.bind(null, p.id)} boton="Descartar" variante="outline" />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <TituloSeccion>Clubes</TituloSeccion>
          <Button asChild size="sm" variant="outline" className="ml-auto h-11">
            <Link href="/admin/clubes">Ver en tabla</Link>
          </Button>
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
              const logo = urlDeFoto(club.logo_ruta, "pequena");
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
                        /c/{club.slug} · {club.socios} {club.socios === 1 ? "persona" : "personas"} · {club.presidentes ? `Presidencia: ${club.presidentes}` : "sin presidente todavía"}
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
