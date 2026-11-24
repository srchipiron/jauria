import type { Metadata } from "next";
import QRCode from "qrcode";
import { CircleAlert, CircleCheck } from "lucide-react";
import { Vacio } from "@/components/tarjetas";
import { urlDeFoto } from "@/lib/fotos";
import { fechaCorta } from "@/lib/formato";
import { direccionDelSitio, exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { nombresDeRol, type Rol } from "@/lib/tipos";

export const metadata: Metadata = { title: "Mi carné" };

type Carne = {
  club_nombre: string;
  club_color: string;
  club_logo: string | null;
  club_tipo: string;
  nombre: string;
  mote: string | null;
  foto_ruta: string | null;
  moto: string | null;
  rol: Rol;
  cargo: string | null;
  alta_en: string;
  activo: boolean;
  al_dia: boolean;
};

// El carné digital del socio: para enseñarlo en el bar, el taller o la concentración. Quien escanea el QR ve que es
// de verdad (nombre, foto, club y si está al día), sin teléfono ni más datos.
export default async function MiCarne({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club } = await exigirSocio(slug);
  const supabase = await crearCliente();
  const { data: token } = await supabase.rpc("mi_carne", { p_club: club.id });
  if (!token) return <Vacio>El carné es para la gente del club. Si administras Jauría, no tienes carné aquí.</Vacio>;
  const { data } = await supabase.rpc("ver_carne", { p_token: token as string });
  const carne = ((data ?? []) as Carne[])[0];
  if (!carne) return <Vacio>No se encuentra tu carné.</Vacio>;

  const enlace = `${await direccionDelSitio()}/carne/${token as string}`;
  const qr = await QRCode.toString(enlace, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  const foto = urlDeFoto(carne.foto_ruta);
  const logo = urlDeFoto(carne.club_logo);
  const rol = carne.cargo ?? nombresDeRol(club.tipo)[carne.rol];

  return (
    <>
      <h1 className="titular text-3xl">Mi carné</h1>

      <article
        aria-label={`Carné de ${carne.nombre}`}
        className="aparece relative isolate overflow-hidden rounded-3xl border border-white/15 p-5 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)]"
        style={{ background: `linear-gradient(140deg, color-mix(in oklab, ${carne.club_color} 55%, #0b0908) 0%, #120f0d 70%)` }}
      >
        <div aria-hidden="true" className="franjas absolute -top-6 -right-16 -z-10 h-40 w-72 rotate-12 opacity-25" />
        <header className="flex items-center gap-3">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" className="size-12 rounded-xl border border-white/20 bg-black/30 object-contain p-0.5" />
          ) : null}
          <div className="min-w-0">
            <p className="text-xs font-bold tracking-[0.2em] text-white/70 uppercase">{carne.club_tipo === "grupo" ? "Miembro de" : "Socio de"}</p>
            <p className="titular truncate text-xl">{carne.club_nombre}</p>
          </div>
        </header>

        <div className="mt-6 flex items-end gap-4">
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={foto} alt="" className="size-28 shrink-0 rounded-2xl border-2 border-white/30 object-cover" />
          ) : (
            <span className="flex size-28 shrink-0 items-center justify-center rounded-2xl border-2 border-white/30 bg-black/30 text-5xl font-black">
              {carne.nombre.charAt(0)}
            </span>
          )}
          <div className="min-w-0 pb-1">
            <p className="text-2xl leading-tight font-black">{carne.nombre}</p>
            {carne.mote ? <p className="text-lg text-white/80">«{carne.mote}»</p> : null}
            <p className="mt-1 inline-block rounded-full bg-white/15 px-3 py-0.5 text-sm font-bold">{rol}</p>
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-white/60">Desde</dt>
            <dd className="text-base font-bold">{fechaCorta(carne.alta_en)}</dd>
          </div>
          {carne.moto ? (
            <div>
              <dt className="text-white/60">Moto</dt>
              <dd className="truncate text-base font-bold">{carne.moto}</dd>
            </div>
          ) : null}
        </dl>

        <p
          className={`mt-5 flex items-center gap-2 rounded-xl px-3 py-2 text-base font-bold ${carne.al_dia ? "bg-exito/20 text-exito" : "bg-destructive/20 text-destructive"}`}
        >
          {carne.al_dia ? <CircleCheck className="size-5" /> : <CircleAlert className="size-5" />}
          {carne.al_dia ? "Al día con el club" : "Tiene cuotas pendientes"}
        </p>

        <div className="mt-5 flex justify-center">
          <div className="w-52 rounded-2xl bg-white p-3" role="img" aria-label="Código QR del carné" dangerouslySetInnerHTML={{ __html: qr }} />
        </div>
      </article>

      <p className="text-center text-muted-foreground">
        Sube el brillo y enseña el QR: quien lo escanee verá que eres de {carne.club_nombre}. No enseña tu teléfono ni nada más.
      </p>
    </>
  );
}
