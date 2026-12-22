import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, CircleAlert, CircleX } from "lucide-react";
import { Simbolo } from "@/components/marca";
import { urlDeFoto } from "@/lib/fotos";
import { fechaConAnio } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/server";
import { papelEnElClub, type Rol, type TipoClub } from "@/lib/tipos";

export const metadata: Metadata = { title: "Comprobar carné", robots: { index: false, follow: false } };

type Carne = {
  club_nombre: string;
  club_slug: string;
  club_color: string;
  club_logo: string | null;
  club_tipo: TipoClub;
  nombre: string;
  mote: string | null;
  foto_ruta: string | null;
  rol: Rol;
  cargo: string | null;
  alta_en: string;
  activo: boolean;
  al_dia: boolean;
  genero: "m" | "f" | null;
};

// Lo que ve quien escanea el QR de un carné (sin cuenta): si es de verdad, de qué club, y si está al día.
export default async function ComprobarCarne({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await crearCliente();
  const { data, error } = /^[0-9a-f]{64}$/.test(token) ? await supabase.rpc("ver_carne", { p_token: token }) : { data: null, error: null };
  // Un fallo no es «este carné no vale».
  if (error) throw new Error(error.message);
  const carne = ((data ?? []) as Carne[])[0];
  const foto = carne ? urlDeFoto(carne.foto_ruta, "pequena") : null;
  // Un club que no lleva cuotas (`sin_cuotas`) tampoco dice «al día» ni «pendientes» en su carné.
  const { data: delClub } = carne
    ? await supabase.from("clubes").select("sin_cuotas").eq("slug", carne.club_slug).maybeSingle()
    : { data: null };
  // De un club privado no se lee nada (`delClub` vacío): sin «al día» ni «pendientes».
  const conCuotas = carne?.club_tipo !== "grupo" && !!delClub && !delClub.sin_cuotas;

  return (
    <main
      className="fondo-club mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-5 py-10 text-center"
      style={carne ? ({ "--primary": carne.club_color } as React.CSSProperties) : undefined}
    >
      {carne ? (
        <>
          {carne.activo ? <BadgeCheck className="size-16 text-exito" /> : <CircleX className="size-16 text-destructive" />}
          <h1 className="titular text-3xl">{carne.activo ? "Carné válido" : `Ya no es del ${carne.club_tipo === "grupo" ? "grupo" : "club"}`}</h1>
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={foto} alt="" className="size-36 rounded-3xl border-2 border-primary object-cover" />
          ) : null}
          <div>
            <p className="text-3xl font-black">{carne.nombre}</p>
            {carne.mote ? <p className="text-xl text-muted-foreground">«{carne.mote}»</p> : null}
            <p className="mt-2 text-xl">
              {papelEnElClub(carne, carne.club_tipo)} de <strong>{carne.club_nombre}</strong>
            </p>
            <p className="text-muted-foreground">Desde el {fechaConAnio(carne.alta_en)}</p>
          </div>
          {/* En un grupo de amigos, o en un club sin cuotas, «al día» no viene a cuento. */}
          {carne.activo && conCuotas ? (
            <p className={`flex items-center gap-2 rounded-xl px-4 py-2 text-lg font-bold ${carne.al_dia ? "bg-exito/15 text-exito" : "bg-destructive/15 text-destructive"}`}>
              {carne.al_dia ? <BadgeCheck className="size-6" /> : <CircleAlert className="size-6" />}
              {carne.al_dia ? "Al día con el club" : "Tiene cuotas pendientes"}
            </p>
          ) : null}
          <Link href={`/c/${carne.club_slug}`} className="font-semibold text-primary">
            Ver la web de {carne.club_nombre}
          </Link>
        </>
      ) : (
        <>
          <CircleX className="size-16 text-destructive" />
          <h1 className="titular text-3xl">Carné no válido</h1>
          <p className="text-lg text-muted-foreground">Este código no corresponde a ningún carné de Jauría.</p>
        </>
      )}
      <Link href="/" className="mt-6 inline-flex items-center gap-2 text-sm text-muted-foreground">
        <Simbolo className="size-5" />
        Comprobado con Jauría
      </Link>
    </main>
  );
}
