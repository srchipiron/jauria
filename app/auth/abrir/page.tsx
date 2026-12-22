import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Formulario } from "@/components/formulario";
import { Marca } from "@/components/marca";
import { abrirEnlaceDeCuenta } from "@/lib/acciones";

export const metadata: Metadata = { title: "Un toque más", robots: { index: false, follow: false } };

const TEXTOS: Record<string, { titulo: string; texto: string; boton: string }> = {
  recovery: { titulo: "Pon tu contraseña nueva", texto: "Toca el botón y escribes la nueva.", boton: "Poner contraseña nueva" },
  email_change: { titulo: "Confirma tu correo nuevo", texto: "Toca el botón y ya entras con él.", boton: "Confirmar el correo" },
};
const DE_SERIE = { titulo: "Confirma tu correo", texto: "Toca el botón y entras.", boton: "Confirmar y entrar" };

// A donde llevan los enlaces de los correos de la cuenta. El enlace vale una sola vez y se gasta al tocar el botón, no
// al abrirlo: muchos antivirus y programas de correo abren los enlaces solos para revisarlos y la persona se encontraba
// siempre con «ese enlace ya no vale».
export default async function AbrirEnlace({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = await searchParams;
  const uno = (k: string) => (typeof p[k] === "string" ? (p[k] as string) : "");
  const hash = uno("token_hash");
  const tipo = uno("type");
  if (!hash) redirect("/recuperar?caducado=1");
  const t = TEXTOS[tipo] ?? DE_SERIE;
  return (
    <main className="fondo-club mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 py-8">
      <Marca />
      <div>
        <h1 className="titular text-4xl">{t.titulo}</h1>
        <p className="mt-3 text-lg text-foreground/85">{t.texto}</p>
      </div>
      <Formulario accion={abrirEnlaceDeCuenta.bind(null, hash, tipo, uno("siguiente"))} boton={t.boton} tamano="lg" vaciar={false}>
        {null}
      </Formulario>
    </main>
  );
}
