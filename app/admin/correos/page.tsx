import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CircleAlert, CircleCheck } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { TituloSeccion } from "@/components/tarjetas";
import { Card } from "@/components/ui/card";
import { probarCorreo, probarTodos } from "@/lib/acciones-correo";
import { Campo, Input } from "@/components/ui/input";
import { correoHtml } from "@/lib/correo/diseno";
import { TOPE_DIARIO } from "@/lib/correo/enviar";
import { muestrasDeCorreo } from "@/lib/correo/muestras";
import { fechaCorta, hora } from "@/lib/formato";
import { direccionDelSitio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { todas } from "@/lib/supabase/todas";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";

export const metadata: Metadata = { title: "Correos" };

type Fila = { tipo: string; estado: string; detalle: string | null; creado_en: string };

// Todos los correos que manda Jauría, tal cual se ven (con datos de ejemplo), con «Mandármelo de prueba»; si el correo
// está bien configurado; y lo que se ha mandado (sin enseñar a quién).
export default async function Correos() {
  const supabase = await crearCliente();
  const [{ data: soyAdmin }, { data: sesion }] = await Promise.all([supabase.rpc("soy_admin"), supabase.auth.getClaims()]);
  if (!soyAdmin) redirect("/admin");
  const miEmail = (sesion?.claims.email as string | undefined) ?? "";
  const sitio = await direccionDelSitio();
  const muestras = muestrasDeCorreo(sitio);

  const servicio = crearClienteDeServicio();
  const desde = new Date(Date.now() - 7 * 24 * 3600_000).toISOString();
  // Todos los de la semana: con un tope de 500, las cuentas por tipo se quedaban cortas en cuanto hubiera movimiento.
  const filas = servicio
    ? await todas<Fila>((de, a) => servicio.from("correos_enviados").select("tipo, estado, detalle, creado_en").gte("creado_en", desde).order("creado_en", { ascending: false }).order("id").range(de, a))
    : [];
  const hoy = filas.filter((f) => f.estado === "enviado" && Date.parse(f.creado_en) > Date.now() - 24 * 3600_000).length;
  const porTipo = new Map<string, { enviado: number; error: number; omitido: number }>();
  for (const f of filas) {
    const t = porTipo.get(f.tipo) ?? { enviado: 0, error: 0, omitido: 0 };
    t[f.estado as "enviado" | "error" | "omitido"]++;
    porTipo.set(f.tipo, t);
  }
  const errores = filas.filter((f) => f.estado === "error").slice(0, 5);

  const ajustes = [
    { ok: Boolean(process.env.CORREO_SMTP_HOST), texto: "Servidor de correo (CORREO_SMTP_HOST…)", falta: "Sin él no sale ningún correo de la app." },
    { ok: Boolean(process.env.ADMIN_CORREO), texto: "Tu email para avisos (ADMIN_CORREO)", falta: "Sin él no te llegan las peticiones de alta, avisos ni reportes." },
    { ok: Boolean(process.env.CRON_SECRET), texto: "Recordatorio diario (CRON_SECRET)", falta: "Sin él no sale el recordatorio del día antes." },
    { ok: Boolean(process.env.BREVO_API_CLAVE), texto: "Bajas en Brevo (BREVO_API_CLAVE)", falta: "Sin ella, quien apaga sus correos no queda apuntado en Brevo." },
    { ok: Boolean(process.env.NEXT_PUBLIC_SITE_URL), texto: "Dirección fija del sitio (NEXT_PUBLIC_SITE_URL)", falta: "Recomendable: los enlaces de los correos del recordatorio la usan." },
  ];

  return (
    <>
      <header>
        <h1 className="titular text-3xl">Correos</h1>
        <p className="mt-1 text-muted-foreground">Todo lo que manda Jauría por email, tal cual se ve. Pruébalos en tu móvil.</p>
      </header>

      <section>
        <TituloSeccion>Cómo está</TituloSeccion>
        <Card className="flex flex-col gap-2">
          {ajustes.map((a) => (
            <p key={a.texto} className="flex items-start gap-2">
              {a.ok ? <CircleCheck className="mt-0.5 size-5 shrink-0 text-exito" /> : <CircleAlert className="mt-0.5 size-5 shrink-0 text-amber-400" />}
              <span>
                <span className="font-semibold">{a.texto}</span>
                {a.ok ? null : <span className="block text-sm text-muted-foreground">{a.falta}</span>}
              </span>
            </p>
          ))}
          <p className="mt-2 text-sm text-muted-foreground">
            Hoy: <strong className="text-foreground">{hoy}</strong> de {TOPE_DIARIO} (el plan gratuito de Brevo da 300 al día; el resto queda para los de la cuenta).
          </p>
        </Card>
      </section>

      <section>
        <TituloSeccion>Mandarlos todos de prueba</TituloSeccion>
        <Card>
          <Formulario accion={probarTodos} boton={`Mandar los ${muestras.length} correos`} vaciar={false}>
            <Campo etiqueta="A este email" htmlFor="prueba-para" ayuda="Llegan con «[Prueba]» delante, uno de cada tipo.">
              <Input id="prueba-para" name="para" type="email" inputMode="email" required maxLength={200} defaultValue={miEmail} />
            </Campo>
          </Formulario>
        </Card>
      </section>

      <section>
        <TituloSeccion>Últimos 7 días</TituloSeccion>
        {porTipo.size ? (
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="px-3 py-2">Correo</th>
                  <th className="px-3 py-2 text-right">Enviados</th>
                  <th className="px-3 py-2 text-right">Sin mandar</th>
                  <th className="px-3 py-2 text-right">Fallos</th>
                </tr>
              </thead>
              <tbody>
                {[...porTipo].map(([tipo, n]) => (
                  <tr key={tipo} className="border-b last:border-0">
                    <td className="px-3 py-2">{muestras.find((m) => m.clave === tipo)?.nombre ?? tipo}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{n.enviado}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{n.omitido}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{n.error}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        ) : (
          <p className="text-muted-foreground">Todavía no se ha mandado ninguno.</p>
        )}
        {errores.length ? (
          <ul className="mt-2 text-sm text-destructive">
            {errores.map((e, i) => (
              <li key={i}>
                {fechaCorta(e.creado_en)} {hora(e.creado_en)} · {e.tipo}: {e.detalle}
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="flex flex-col gap-6">
        <TituloSeccion>Los diseños</TituloSeccion>
        {muestras.map((m) => (
          <article key={m.clave} aria-label={m.nombre} className="flex flex-col gap-2">
            <h2 className="text-xl font-black">{m.nombre}</h2>
            <p className="text-sm text-muted-foreground">
              {m.cuando} · Asunto: <span className="text-foreground">«{m.asunto}»</span>
            </p>
            {/* El correo tal cual, en un marco sin permisos (no ejecuta nada). */}
            <iframe title={`Correo: ${m.nombre}`} srcDoc={correoHtml(m.correo)} sandbox="" className="h-[760px] w-full rounded-xl border bg-[#0b0908]" />
            <Formulario accion={probarCorreo.bind(null, m.clave)} boton="Mandármelo de prueba" variante="outline" />
          </article>
        ))}
      </section>
    </>
  );
}
