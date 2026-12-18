import { urlDeFoto } from "@/lib/fotos";
import { cn } from "@/lib/utils";
import { inicial } from "@/lib/formato";

type Props = {
  nombre: string | null | undefined;
  /** Ruta de su foto en el almacén, si tiene. */
  foto?: string | null;
  /** Tamaño y letra, con clases: por defecto 44 px. */
  className?: string;
};

/** La cara del socio: su foto, o su inicial sobre el color del club si aún no ha subido ninguna. */
export function Avatar({ nombre, foto, className }: Props) {
  const url = urlDeFoto(foto, "pequena");
  const caja = cn("size-11 shrink-0 rounded-full text-lg", className);
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" loading="lazy" className={cn(caja, "border bg-muted object-cover")} />
  ) : (
    <span aria-hidden="true" className={cn(caja, "flex items-center justify-center bg-primary/15 font-bold text-primary")}>
      {inicial(nombre)}
    </span>
  );
}
