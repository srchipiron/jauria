import Link from "next/link";
import { Globe, MapPin, Pencil, Phone, Tag } from "lucide-react";
import { SelectorDeFotos } from "@/components/selector-de-fotos";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { CATEGORIAS_COMERCIO, categoriaDe, type Comercio } from "@/lib/comercios";
import { urlDeFoto } from "@/lib/fotos";

/** Tarjeta de un comercio amigo: logo, nombre, descuento y cómo llegar o llamar. Sirve dentro y en la web pública. */
export function TarjetaComercio({ comercio, editar }: { comercio: Comercio; editar?: string }) {
  const categoria = categoriaDe(comercio.categoria);
  const logo = urlDeFoto(comercio.logo_ruta, "pequena");
  const telefono = comercio.telefono?.replace(/[^\d+]/g, "");
  return (
    <li className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
      <div className="flex items-start gap-3">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" className="size-14 shrink-0 rounded-xl border bg-white object-contain" />
        ) : (
          <span className="flex size-14 shrink-0 items-center justify-center rounded-xl border bg-muted text-2xl" aria-hidden="true">
            {categoria.emoji}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-lg leading-tight font-bold">{comercio.nombre}</p>
          <p className="text-sm text-muted-foreground">{categoria.nombre}</p>
        </div>
        {editar ? (
          <Link href={editar} aria-label={`Editar ${comercio.nombre}`} className="-m-1 rounded-full p-2 text-muted-foreground hover:bg-muted">
            <Pencil className="size-5" />
          </Link>
        ) : null}
      </div>
      {comercio.descuento ? (
        <p className="flex items-start gap-2 border-l-4 border-primary py-1.5 pl-3 text-lg font-black text-primary">
          <Tag className="mt-1 size-5 shrink-0" />
          {comercio.descuento}
        </p>
      ) : null}
      {comercio.descripcion ? <p className="whitespace-pre-line text-foreground/90">{comercio.descripcion}</p> : null}
      <div className="flex flex-wrap gap-2">
        {comercio.direccion ? (
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(comercio.direccion)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center gap-2 rounded-full border px-4 font-semibold hover:bg-muted"
          >
            <MapPin className="size-4" />
            Cómo llegar
          </a>
        ) : null}
        {telefono ? (
          <a href={`tel:${telefono}`} className="inline-flex h-11 items-center gap-2 rounded-full border px-4 font-semibold hover:bg-muted">
            <Phone className="size-4" />
            Llamar
          </a>
        ) : null}
        {comercio.enlace ? (
          <a href={comercio.enlace} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full border px-4 font-semibold hover:bg-muted">
            <Globe className="size-4" />
            Web
          </a>
        ) : null}
      </div>
      {comercio.direccion ? <p className="-mt-1 text-sm text-muted-foreground">{comercio.direccion}</p> : null}
    </li>
  );
}

/** Los campos para dar de alta o cambiar un comercio. */
export function CamposComercio({ comercio }: { comercio?: Comercio }) {
  const logo = urlDeFoto(comercio?.logo_ruta, "pequena");
  return (
    <>
      <Campo etiqueta="Nombre" htmlFor="comercio-nombre">
        <Input id="comercio-nombre" name="nombre" required maxLength={80} defaultValue={comercio?.nombre} placeholder="Taller Motos Paco" />
      </Campo>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Qué es</legend>
        <div className="grid grid-cols-2 gap-2">
          {CATEGORIAS_COMERCIO.map((c) => (
            <label key={c.valor} className="flex min-h-12 items-center gap-2 rounded-lg border px-3 has-checked:border-primary has-checked:bg-primary/10">
              <input type="radio" name="categoria" value={c.valor} defaultChecked={(comercio?.categoria ?? "taller") === c.valor} className="size-5 shrink-0 accent-(--primary)" />
              <span aria-hidden="true">{c.emoji}</span>
              <span className="text-sm font-semibold">{c.nombre}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Campo etiqueta="Descuento para socios" htmlFor="comercio-descuento" ayuda="Se consigue enseñando el carné digital del club.">
        <Input id="comercio-descuento" name="descuento" maxLength={120} defaultValue={comercio?.descuento ?? ""} placeholder="10 % en mano de obra" />
      </Campo>
      <Campo etiqueta="Algo más (opcional)" htmlFor="comercio-descripcion">
        <Textarea id="comercio-descripcion" name="descripcion" maxLength={600} defaultValue={comercio?.descripcion ?? ""} placeholder="Abierto de lunes a sábado. Pregunta por Paco." />
      </Campo>
      <Campo etiqueta="Dirección" htmlFor="comercio-direccion">
        <Input id="comercio-direccion" name="direccion" maxLength={160} defaultValue={comercio?.direccion ?? ""} placeholder="Calle Mayor 12, Almería" />
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Teléfono" htmlFor="comercio-telefono">
          <Input id="comercio-telefono" name="telefono" type="tel" inputMode="tel" autoComplete="off" maxLength={30} defaultValue={comercio?.telefono ?? ""} />
        </Campo>
        <Campo etiqueta="Web" htmlFor="comercio-enlace">
          <Input id="comercio-enlace" name="enlace" inputMode="url" maxLength={300} defaultValue={comercio?.enlace ?? ""} placeholder="tallerpaco.es" />
        </Campo>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium">Logo (opcional)</p>
        <SelectorDeFotos
          key={`logo-${comercio?.logo_ruta ?? "nuevo"}`}
          nombre="logo"
          maximo={1}
          etiqueta="Subir logo"
          lado={512}
          formato="image/webp"
          actuales={comercio?.logo_ruta && logo ? [{ ruta: comercio.logo_ruta, url: logo }] : []}
        />
      </div>
      <label className="flex items-start gap-3 rounded-lg border p-3">
        <input type="checkbox" name="publico" defaultChecked={comercio?.publico ?? true} className="mt-0.5 size-5 shrink-0 accent-(--primary)" />
        <span>
          <span className="block font-semibold">Que salga también en la web del club</span>
          <span className="text-sm text-muted-foreground">Así el descuento anima a hacerse socio. Si no, solo lo ven los socios.</span>
        </span>
      </label>
    </>
  );
}
