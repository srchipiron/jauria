import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { Phone } from "lucide-react";
import { Simbolo } from "@/components/marca";
import type { MotoRobada } from "@/lib/antirrobo";
import { urlDeFoto } from "@/lib/fotos";
import { fechaConAnio } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/server";
import { NOMBRE_TIPO_MOTO, type TipoMoto } from "@/lib/tipos";

// El cartel de «moto robada» (migración 118): lo ve cualquiera con el enlace, sin cuenta, mientras la moto sigue
// robada. Pensado para pasarlo por WhatsApp y para imprimirlo.

const leer = cache(async (cartel: string): Promise<MotoRobada | null> => {
  if (!/^[0-9a-f]{32}$/.test(cartel)) return null;
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("moto_robada", { p_cartel: cartel });
  if (error) throw new Error(error.message);
  return (data as MotoRobada | null) ?? null;
});

export async function generateMetadata({ params }: { params: Promise<{ cartel: string }> }): Promise<Metadata> {
  const moto = await leer((await params).cartel);
  if (!moto) return { title: "Cartel retirado", robots: { index: false, follow: false } };
  const titulo = `Moto robada${moto.moto ? `: ${moto.moto}` : ""}`;
  const descripcion = [moto.color, moto.matricula ? `matrícula ${moto.matricula}` : null, moto.donde ? `robada en ${moto.donde}` : null].filter(Boolean).join(" · ");
  const foto = urlDeFoto(moto.foto);
  return {
    title: titulo,
    description: `${descripcion}. Si la ves, avisa.`,
    robots: { index: false, follow: false },
    openGraph: { title: `🚨 ${titulo}`, description: `${descripcion}. Si la ves, avisa.`, ...(foto ? { images: [foto] } : {}) },
  };
}

export default async function CartelDeMotoRobada({ params }: { params: Promise<{ cartel: string }> }) {
  const moto = await leer((await params).cartel);
  if (!moto) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-5 py-10 text-center">
        <Simbolo className="size-14 text-primary" />
        <h1 className="titular text-3xl">Este cartel ya no está</h1>
        <p className="text-lg text-muted-foreground">O la moto ha aparecido, o el enlace no está bien copiado. Gracias por mirar.</p>
        <Link href="/" className="font-semibold text-primary underline underline-offset-4">Ir a Jauría</Link>
      </main>
    );
  }
  const foto = urlDeFoto(moto.foto);
  const datos: [string, string | null][] = [
    ["Moto", moto.moto],
    ["Tipo", moto.tipo ? (NOMBRE_TIPO_MOTO[moto.tipo as TipoMoto] ?? null) : null],
    ["Color", moto.color],
    ["Matrícula", moto.matricula],
    ["Bastidor", moto.bastidor],
    ["Señas", moto.senas],
  ];
  const telefono = moto.contacto?.replace(/[^\d+]/g, "") ?? "";

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-5 px-4 py-8">
      <header className="border-b-4 border-destructive pb-3">
        <p className="titular text-5xl text-destructive sm:text-6xl">Moto robada</p>
        <p className="mt-2 text-lg">
          El {fechaConAnio(`${moto.robada_en}T12:00:00Z`)}
          {moto.donde ? <>, en <strong>{moto.donde}</strong></> : null}.
        </p>
      </header>

      {foto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={foto} alt={moto.moto ? `La moto robada: ${moto.moto}` : "La moto robada"} className="aspect-[4/3] w-full rounded-lg border border-tono/10 object-cover" />
      ) : null}

      <dl className="border-t border-tono/10">
        {datos.filter(([, valor]) => valor).map(([etiqueta, valor]) => (
          <div key={etiqueta} className="grid grid-cols-[7rem_1fr] gap-3 border-b border-tono/10 py-2.5">
            <dt className="text-muted-foreground">{etiqueta}</dt>
            <dd className={etiqueta === "Matrícula" || etiqueta === "Bastidor" ? "font-mono text-lg font-bold tracking-wide break-all" : "font-semibold"}>{valor}</dd>
          </div>
        ))}
      </dl>

      {moto.aviso ? <p className="text-lg whitespace-pre-line">{moto.aviso}</p> : null}

      {telefono ? (
        <a href={`tel:${telefono}`} className="flex min-h-14 items-center justify-center gap-3 rounded-lg bg-destructive px-5 py-2 text-center text-xl font-black text-background">
          <Phone className="size-6 shrink-0" /> <span>Si la ves, llama al <span className="whitespace-nowrap">{moto.contacto}</span></span>
        </a>
      ) : null}
      <p className="text-muted-foreground">
        No te acerques ni intentes recuperarla tú: llama al dueño y avisa a la Guardia Civil (062) o a la Policía (091). Pasa este cartel a tus grupos.
      </p>

      <footer className="mt-auto flex items-center gap-2 border-t border-tono/10 pt-4 text-sm text-muted-foreground">
        <Simbolo className="size-6 text-primary" />
        <span>
          Cartel hecho con <Link href="/" className="font-semibold underline underline-offset-4">Jauría</Link>
          {moto.club ? <>, la app que usa {moto.club}</> : null}.
        </span>
      </footer>
    </main>
  );
}
