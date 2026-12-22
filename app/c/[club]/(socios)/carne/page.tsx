import type { Metadata } from "next";
import Link from "next/link";
import { ScrollText, Store } from "lucide-react";
import QRCode from "qrcode";
import { ajustesManada } from "@/lib/ajustes-manada";
import { CarneHolografico } from "@/components/carne-holografico";
import { Vacio } from "@/components/tarjetas";
import { urlDeFoto } from "@/lib/fotos";
import { fechaConAnio } from "@/lib/formato";
import { rangoDe, type Progreso } from "@/lib/manada";
import { direccionDelSitio, exigirSocio } from "@/lib/sesion";
import { SinPlan } from "@/components/sin-plan";
import { crearCliente } from "@/lib/supabase/server";
import { esClub, palabras, papelEnElClub, type Rol } from "@/lib/tipos";

export const metadata: Metadata = { title: "Mi carné" };

type Carne = {
  club_nombre: string;
  club_color: string;
  club_logo: string | null;
  nombre: string;
  mote: string | null;
  foto_ruta: string | null;
  moto: string | null;
  rol: Rol;
  cargo: string | null;
  alta_en: string;
  al_dia: boolean;
};

// El carné digital del socio, con holograma que se mueve con el móvil, su foto, la de su moto, el logo del club y su
// rango de la manada. Por detrás, el QR: quien lo escanea ve que es de verdad, sin teléfono ni más datos.
export default async function MiCarne({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const [{ club, miClub, usuario, fotoDeMoto, puede }, aj] = await Promise.all([exigirSocio(slug), ajustesManada()]);
  const supabase = await crearCliente();
  const conNormas = esClub(club.tipo) && club.normas_activas;
  const [{ data: token, error }, { data: manada }, { data: completa }, { data: misPuntos }] = await Promise.all([
    supabase.rpc("mi_carne", { p_club: club.id }),
    supabase.rpc("manada_con_rango", { p_club: club.id }),
    supabase.rpc("web_completa", { p_club: club.id }),
    conNormas ? supabase.rpc("puntos_del_carne", { p_club: club.id }) : Promise.resolve({ data: null }),
  ]);
  // Desde mayo de 2027, el carné va con el plan en un club (en un grupo, siempre).
  if (completa === false && esClub(club.tipo)) return <SinPlan titulo="Mi carné" que="El carné" slug={slug} administra={puede("club.administrar")} />;
  if (error) throw new Error(error.message);
  if (!token) return <Vacio>El carné es para la gente del {palabras(club.tipo).club}. Si administras Jauría, no tienes carné aquí.</Vacio>;
  const { data, error: sinCarne } = await supabase.rpc("ver_carne", { p_token: token as string });
  if (sinCarne) throw new Error(sinCarne.message);
  const carne = ((data ?? []) as Carne[])[0];
  if (!carne) return <Vacio>No se encuentra tu carné.</Vacio>;

  const yo = ((manada ?? []) as Progreso[]).find((p) => p.usuario_id === usuario.id);
  const enlace = `${await direccionDelSitio()}/carne/${token as string}`;
  const qr = await QRCode.toString(enlace, { type: "svg", margin: 1, errorCorrectionLevel: "M" });

  return (
    <>
      <h1 className="titular text-3xl">Mi carné</h1>
      <CarneHolografico
        club={{ nombre: carne.club_nombre, color: carne.club_color, logo: urlDeFoto(carne.club_logo, "pequena"), esGrupo: club.tipo === "grupo", sinCuotas: !!club.sin_cuotas }}
        persona={{
          nombre: carne.nombre,
          mote: carne.mote,
          foto: urlDeFoto(carne.foto_ruta, "pequena"),
          fotoMoto: urlDeFoto(fotoDeMoto),
          moto: carne.moto,
          rol: papelEnElClub(carne, club.tipo, miClub.genero),
          genero: miClub.genero,
        }}
        desde={fechaConAnio(carne.alta_en)}
        alDia={carne.al_dia}
        qr={qr}
        rango={rangoDe(yo?.puntos ?? 0, aj, yo?.rango_max).actual}
      />
      {/* Los puntos de las normas del club: solo los ve su dueño (y la junta, en «Normas»), no van en el QR. */}
      {typeof misPuntos === "number" ? (
        <Link href={`/c/${slug}/normas`} className="flex items-center justify-between gap-3 self-center rounded-xl border border-tono/10 bg-card px-5 py-3">
          <ScrollText className="size-6 text-primary" aria-hidden="true" />
          <span className="text-lg font-bold">
            {misPuntos}/{club.puntos_carne} puntos
          </span>
        </Link>
      ) : null}
      <p className="text-center text-muted-foreground">
        {/* Lo de moverlo lo dice el propio carné, y solo si el móvil manda el movimiento. */}
        Toca el carné para darle la vuelta y enseñar el QR: quien lo escanee verá que eres de {carne.club_nombre}, sin tu
        teléfono ni nada más.
        {!carne.foto_ruta && !fotoDeMoto
          ? " Pon tu foto y la de tu moto en «Perfil» y lucirá mucho más."
          : !carne.foto_ruta
            ? " Pon tu foto en «Perfil» y lucirá mucho más."
            : !fotoDeMoto
              ? " Pon la foto de tu moto en «Mis motos» y lucirá mucho más."
              : ""}
      </p>
      {/* Los descuentos con el carné son de clubes, no de un grupo de amigos. */}
      {esClub(club.tipo) ? (
        <Link
          href={`/c/${slug}/comercios`}
          className="flex h-12 items-center justify-center gap-2 self-center rounded-full border px-5 font-semibold hover:bg-muted"
        >
          <Store className="size-5 text-primary" />
          Descuentos con el carné
        </Link>
      ) : null}
    </>
  );
}
