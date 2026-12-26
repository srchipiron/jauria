import { Antirrobots } from "@/components/antirrobots";
import { ElegirFecha } from "@/components/elegir-fecha";
import { Euro, Ticket } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { Campo, Input } from "@/components/ui/input";
import { inscribirme, quitarInscripcion } from "@/lib/acciones-inscripciones";
import { fechaLarga, hora, isoAFechaLocal } from "@/lib/formato";
import { TALLAS, eurosInscripcion, textoPlazasInscripcion, type ConfigInscripcion, type EstadoInscripcion, type Inscripcion } from "@/lib/inscripciones";
import type { TipoClub } from "@/lib/tipos";

const opcion = "flex min-h-12 items-center justify-center gap-2 rounded-lg border px-2 font-bold has-checked:border-primary has-checked:bg-primary/15";

/** Lo que cuesta, cómo se paga, plazas y fecha límite. */
function Cabecera({ config, estado }: { config: ConfigInscripcion; estado: EstadoInscripcion }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-center gap-2 text-2xl font-black">
        <Ticket className="size-7 text-primary" />
        {config.inscripcion_precio ? eurosInscripcion(Number(config.inscripcion_precio)) : "Gratis"}
        <span className="text-base font-semibold text-muted-foreground">· {textoPlazasInscripcion(estado)}</span>
      </p>
      {config.inscripcion_pago ? (
        <p className="flex items-start gap-2 rounded-xl bg-muted p-3">
          <Euro className="mt-0.5 size-5 shrink-0 text-primary" />
          <span className="whitespace-pre-line">{config.inscripcion_pago}</span>
        </p>
      ) : null}
      {config.inscripcion_hasta ? (
        <p className="text-muted-foreground">
          Inscripción hasta el {fechaLarga(config.inscripcion_hasta).toLowerCase()} a las {hora(config.inscripcion_hasta)} h.
        </p>
      ) : null}
    </div>
  );
}

/**
 * La inscripción de una salida: para un socio dentro de la app (`deFuera` falso) o para cualquiera en la web pública.
 * Si ya está inscrito, lo dice y deja quitarla (si no está pagada).
 */
export function BloqueInscripcion({
  slug,
  salidaId,
  config,
  estado,
  mia,
  deFuera = false,
  nombre,
  datos,
  empezada = false,
}: {
  slug: string;
  salidaId: string;
  config: ConfigInscripcion;
  estado: EstadoInscripcion;
  mia?: Inscripcion | null;
  deFuera?: boolean;
  nombre?: string;
  /** Desde la web pública, si ya tiene cuenta en Jauría: lo que sabemos, para no preguntárselo otra vez. */
  datos?: { nombre: string; email: string; telefono: string; moto: string; club: string } | null;
  /** La salida ya ha empezado: la inscripción ya no se quita (ni la propia). */
  empezada?: boolean;
}) {
  const completa = estado.plazas !== null && estado.ocupadas >= estado.plazas;
  return (
    <div className="flex flex-col gap-4 rounded-2xl border-2 border-primary/50 bg-card p-4">
      <Cabecera config={config} estado={estado} />

      {mia ? (
        <div className="flex flex-col gap-3">
          <p className={`border-l-4 py-1.5 pl-3 text-lg font-bold ${mia.pagada ? "border-exito text-exito" : "border-amber-400 text-amber-300"}`}>
            {mia.pagada ? "✓ Tienes tu inscripción, ya pagada." : config.inscripcion_precio ? "Tienes tu inscripción. Falta que la organización marque el pago." : "✓ Tienes tu inscripción."}
            {mia.talla ? ` Talla ${mia.talla}.` : ""}
            {mia.comida ? " Te quedas a comer." : ""}
            {mia.acompanantes ? ` Con ${mia.acompanantes} ${mia.acompanantes === 1 ? "acompañante" : "acompañantes"}.` : ""}
          </p>
          {!mia.pagada && !empezada ? (
            <Formulario accion={quitarInscripcion.bind(null, slug, salidaId, mia.id)} boton="Quitar mi inscripción" variante="ghost">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="seguro" className="size-5 shrink-0 accent-(--primary)" />
                Sí, ya no voy a ir
              </label>
            </Formulario>
          ) : null}
        </div>
      ) : !estado.abierta ? (
        <p className="font-semibold text-muted-foreground">La inscripción está cerrada.</p>
      ) : completa ? (
        <p className="font-semibold text-muted-foreground">
          No quedan plazas.{deFuera ? "" : " Más arriba puedes pedir que te avisemos si alguien se borra."}
        </p>
      ) : (
        <Formulario accion={inscribirme.bind(null, slug, salidaId)} boton="Inscribirme" tamano="lg">
          {/* Campo trampa contra programas que rellenan formularios: las personas no lo ven. */}
          <div aria-hidden="true" className="absolute -left-[9999px]">
            <label>
              Web <input name="web" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <Campo etiqueta="Nombre y apellidos" htmlFor="ins-nombre">
            <Input id="ins-nombre" name="nombre" required minLength={2} maxLength={100} defaultValue={nombre ?? datos?.nombre} autoComplete="name" />
          </Campo>
          {deFuera ? (
            <>
              {datos ? <p className="-mt-2 text-sm text-muted-foreground">Lo hemos rellenado con tu cuenta de Jauría: revísalo y listo.</p> : null}
              <div className="grid grid-cols-2 gap-3">
                <Campo etiqueta="Teléfono" htmlFor="ins-telefono">
                  <Input id="ins-telefono" name="telefono" type="tel" maxLength={30} autoComplete="tel" defaultValue={datos?.telefono} />
                </Campo>
                <Campo etiqueta="Email" htmlFor="ins-email">
                  <Input id="ins-email" name="email" type="email" maxLength={160} autoComplete="email" defaultValue={datos?.email} />
                </Campo>
              </div>
              <p className="-mt-2 text-sm text-muted-foreground">Al menos uno de los dos, para que la organización pueda avisarte.</p>
              <Campo etiqueta="Tu club o grupo (si tienes)" htmlFor="ins-club">
                <Input id="ins-club" name="club_de_origen" maxLength={100} defaultValue={datos?.club} />
              </Campo>
              <Campo etiqueta="Tu moto" htmlFor="ins-moto">
                <Input id="ins-moto" name="moto" maxLength={80} placeholder="Honda Africa Twin" defaultValue={datos?.moto} />
              </Campo>
            </>
          ) : null}
          {config.inscripcion_talla ? (
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium">Talla de camiseta</legend>
              <div className="grid grid-cols-4 gap-2">
                {TALLAS.map((t) => (
                  <label key={t} className={opcion}>
                    <input type="radio" name="talla" value={t} required className="size-5 shrink-0 accent-(--primary)" />
                    {t}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          {config.inscripcion_comida ? (
            <label className="flex min-h-12 items-center gap-3 rounded-lg border px-3 has-checked:border-primary has-checked:bg-primary/10">
              <input type="checkbox" name="comida" className="size-5 shrink-0 accent-(--primary)" />
              <span className="font-semibold">Me quedo a comer (o a cenar)</span>
            </label>
          ) : null}
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">¿Vienes con alguien? (acompañantes o paquete)</legend>
            <div className="grid grid-cols-4 gap-2">
              {[0, 1, 2, 3].map((n) => (
                <label key={n} className={opcion}>
                  <input type="radio" name="acompanantes" value={n} defaultChecked={n === 0} className="size-5 shrink-0 accent-(--primary)" />
                  {n === 0 ? "Solo" : `+${n}`}
                </label>
              ))}
            </div>
          </fieldset>
          <Campo etiqueta="Algo que deba saber la organización (opcional)" htmlFor="ins-nota">
            <Input id="ins-nota" name="nota" maxLength={300} placeholder="Alergias, llego más tarde…" />
          </Campo>
          {deFuera ? (
            <p className="text-sm text-muted-foreground">
              Tus datos solo los ve la organización de esta salida y se borran solos seis meses después.
            </p>
          ) : null}
                  {deFuera ? <Antirrobots /> : null}
        </Formulario>
      )}
    </div>
  );
}

/** Para quien organiza: abrir y ajustar la inscripción de una salida. */
export function CamposConfigInscripcion({ config, tipo }: { config: ConfigInscripcion; tipo?: TipoClub }) {
  const grupo = tipo === "grupo";
  return (
    <>
      <label className="flex items-start gap-3 rounded-lg border p-3 has-checked:border-primary has-checked:bg-primary/10">
        <input type="checkbox" name="inscripcion" defaultChecked={config.inscripcion} className="mt-0.5 size-5 shrink-0 accent-(--primary)" />
        <span>
          <span className="block font-semibold">Esta salida lleva inscripción</span>
          <span className="text-sm text-muted-foreground">
            Para concentraciones, comidas o eventos con precio. Los {grupo ? "miembros" : "socios"} se inscriben desde la app y, si la salida es abierta, cualquiera desde la web del {grupo ? "grupo" : "club"}.
          </span>
        </span>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Precio por persona (€)" htmlFor="ins-precio" ayuda="Vacío: gratis.">
          <Input id="ins-precio" name="precio" inputMode="decimal" maxLength={10} defaultValue={config.inscripcion_precio ?? ""} placeholder="25" />
        </Campo>
        <Campo etiqueta="Plazas" htmlFor="ins-plazas" ayuda="Vacío: sin límite.">
          <Input id="ins-plazas" name="plazas" inputMode="numeric" maxLength={6} defaultValue={config.inscripcion_plazas ?? ""} />
        </Campo>
      </div>
      <Campo etiqueta="Cómo se paga" htmlFor="ins-pago" ayuda="La app no cobra: di cómo pagar y marca después quién ha pagado.">
        <Input id="ins-pago" name="pago" maxLength={300} defaultValue={config.inscripcion_pago ?? ""} placeholder="Bizum al 600 000 000 con tu nombre" />
      </Campo>
      <Campo etiqueta="Inscripción hasta (opcional)" htmlFor="ins-hasta">
        <ElegirFecha id="ins-hasta" name="hasta" horaPorDefecto="22:00" horas={["12:00", "14:00", "20:00", "22:00"]} defaultValue={config.inscripcion_hasta ? isoAFechaLocal(config.inscripcion_hasta) : ""} />
      </Campo>
      <label className="flex min-h-12 items-center gap-3 rounded-lg border px-3 has-checked:border-primary has-checked:bg-primary/10">
        <input type="checkbox" name="talla" defaultChecked={config.inscripcion_talla} className="size-5 shrink-0 accent-(--primary)" />
        <span className="font-semibold">Pedir talla de camiseta</span>
      </label>
      <label className="flex min-h-12 items-center gap-3 rounded-lg border px-3 has-checked:border-primary has-checked:bg-primary/10">
        <input type="checkbox" name="comida" defaultChecked={config.inscripcion_comida} className="size-5 shrink-0 accent-(--primary)" />
        <span className="font-semibold">Preguntar si se quedan a comer o cenar</span>
      </label>
    </>
  );
}
