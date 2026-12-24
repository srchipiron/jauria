import Link from "next/link";
import { Check, ChevronRight, Hourglass, Rocket } from "lucide-react";
import { QuedaConTuGente } from "@/components/queda-con-tu-gente";
import { crearCliente } from "@/lib/supabase/server";
import { esClub, palabras, type TipoClub } from "@/lib/tipos";

// «Pon en marcha tu club»: los pasos que hacen que un club o grupo nuevo arranque de verdad (gente, primera salida,
// logo…; lo que más arranca, primero: 10/12/2026). Sale en el inicio a quien lo administra hasta que estén todos hechos; cada paso lleva a donde se hace.
// Para el plan de negocio: un club que arranca es un club que en abril confirma.

type Props = {
  slug: string;
  club: { id: string; tipo: TipoClub; logo_ruta: string | null; portada_ruta: string | null; descripcion: string | null };
};

export async function PuestaEnMarcha({ slug, club }: Props) {
  const supabase = await crearCliente();
  const pal = palabras(club.tipo);
  const deClub = esClub(club.tipo);
  // Se cuenta por una columna que todos pueden leer (`miembros` no deja leer todas: ver la migración 25).
  const contar = (tabla: string, columna = "id") => supabase.from(tabla).select(columna, { count: "exact", head: true }).eq("club_id", club.id);
  const [miembros, salidas, noticias, radio, revision] = await Promise.all([
    contar("miembros", "usuario_id").eq("activo", true),
    contar("salidas"),
    deClub ? contar("noticias") : Promise.resolve({ count: 1 }),
    supabase.from("radio_del_club").select("club_id").eq("club_id", club.id).maybeSingle(),
    supabase.from("clubes").select("revisado").eq("id", club.id).maybeSingle(),
  ]);
  // Creado desde «Crea tu club» y aún sin revisar (migración 142): se puede usar todo, solo falta abrir la web.
  const sinRevisar = (revision.data as { revisado?: boolean } | null)?.revisado === false;
  const aviso = sinRevisar ? (
    <p role="status" className="flex items-start gap-3 border-l-4 border-amber-400 py-2 pl-4">
      <Hourglass className="mt-0.5 size-5 shrink-0 text-amber-400" />
      <span>
        <span className="block font-bold">Pendiente de revisar</span>
        <span className="block text-sm text-muted-foreground">
          Ya podéis usarlo todo: invitar, crear salidas, el chat… Solo la web pública sigue cerrada hasta que el equipo de Jauría le eche un vistazo (suele ser en el día). Te avisamos por el chat y por correo.
        </span>
      </span>
    </p>
  ) : null;

  const pasos = [
    { hecho: (miembros.count ?? 0) >= 4, texto: "Mete a tu gente", ayuda: "Un solo enlace para el grupo de WhatsApp y cada uno se crea su cuenta.", href: "junta/entrada" },
    { hecho: (salidas.count ?? 0) > 0, texto: "Crea la primera salida", ayuda: "Con punto de encuentro y ruta: es lo que más se usa.", href: deClub ? "junta#salida" : "salidas/nueva" },
    { hecho: Boolean(club.logo_ruta), texto: "Pon el logo y el color", ayuda: `El color sale solo del logo. Así la app y la web se ven como tu ${pal.club}.`, href: "junta/web?modo=pasos" },
    ...(deClub ? [{ hecho: (noticias.count ?? 0) > 0, texto: "Publica una noticia", ayuda: "La bienvenida, las normas o la próxima concentración.", href: "junta#noticia" }] : []),
    { hecho: Boolean(club.portada_ruta && club.descripcion), texto: "Completa la web pública", ayuda: "Foto de portada y «quiénes somos», paso a paso: tu web de verdad, gratis.", href: "junta/web?modo=pasos" },
    { hecho: Boolean(radio.data), texto: "Prepara cómo hablar en ruta", ayuda: "Una llamada de WhatsApp o un grupo de BT Talk con el móvil bloqueado. Si ya usáis intercomunicadores, díselo con un toque.", href: "junta/radio" },
  ];
  const hechos = pasos.filter((p) => p.hecho).length;
  if (hechos === pasos.length) return aviso;
  const siguiente = pasos.find((p) => !p.hecho)!;

  return (
    <>
    {aviso}
    <section aria-labelledby="puesta-en-marcha" className="border-l-4 border-primary py-2 pl-4">
      <div className="flex items-center gap-3">
        <Rocket className="size-6 shrink-0 text-primary" />
        <h2 id="puesta-en-marcha" className="flex-1 text-lg font-black">
          Pon en marcha tu {pal.club}
        </h2>
        <span className="font-black tabular-nums">
          {hechos}/{pasos.length}
        </span>
      </div>
      <span className="mt-3 block h-2.5 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(4, (hechos / pasos.length) * 100)}%` }} />
      </span>
      {(salidas.count ?? 0) === 0 ? <QuedaConTuGente slug={slug} aspirantes={deClub} /> : null}
      <ol className="mt-3 flex flex-col gap-1">
        {pasos.map((p) => (
          <li key={p.texto}>
            <Link
              href={`/c/${slug}/${p.href}`}
              className={`flex items-center gap-3 rounded-xl p-2.5 hover:bg-background/40 ${p === siguiente ? "bg-background/50" : ""}`}
            >
              <span
                className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 ${p.hecho ? "border-exito bg-exito text-background" : "border-primary/60"}`}
                aria-hidden="true"
              >
                {p.hecho ? <Check className="size-4" /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block font-semibold ${p.hecho ? "text-muted-foreground line-through" : ""}`}>
                  {p.texto}
                  <span className="sr-only">{p.hecho ? " (hecho)" : " (pendiente)"}</span>
                </span>
                {p === siguiente ? <span className="block text-sm text-muted-foreground">{p.ayuda}</span> : null}
              </span>
              {p.hecho ? null : <ChevronRight className="size-5 shrink-0 text-muted-foreground" />}
            </Link>
          </li>
        ))}
      </ol>
    </section>
    </>
  );
}
