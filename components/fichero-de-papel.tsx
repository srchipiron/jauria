"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Input } from "@/components/ui/input";
import { useEsperarAlPreparar } from "@/lib/preparando";

const LADO = 2400;
const SIN_TOCAR = 1.5 * 1024 * 1024;

/**
 * El fichero de un papel de la moto. Las fotos del móvil pesan a menudo más de los 4 MB que caben: antes de enviarla,
 * si es una foto grande, se achica aquí mismo (lado mayor de 2400 px, en JPG), que para leer un papel sobra.
 */
export function FicheroDePapel({ id }: { id: string }) {
  const [aviso, setAviso] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const vez = useRef(0);
  // «Guardar» antes de que acabe de achicarla: espera, en vez de mandar la grande y decir que pesa demasiado.
  useEsperarAlPreparar(ref, trabajando);

  async function alElegir(evento: ChangeEvent<HTMLInputElement>) {
    const campo = evento.target;
    const elegido = campo.files?.[0];
    setAviso(null);
    // Si se elige otra mientras se achica la primera, vale la última.
    const esta = ++vez.current;
    setTrabajando(false);
    if (!elegido || !elegido.type.startsWith("image/") || elegido.size <= SIN_TOCAR) return;
    setTrabajando(true);
    try {
      const imagen = await createImageBitmap(elegido);
      const escala = Math.min(1, LADO / Math.max(imagen.width, imagen.height));
      const lienzo = document.createElement("canvas");
      lienzo.width = Math.round(imagen.width * escala);
      lienzo.height = Math.round(imagen.height * escala);
      lienzo.getContext("2d")!.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
      const blob = await new Promise<Blob | null>((hecho) => lienzo.toBlob(hecho, "image/jpeg", 0.85));
      if (!blob || esta !== vez.current) return;
      const nombre = elegido.name.replace(/\.[^.]+$/, "") + ".jpg";
      const pasar = new DataTransfer();
      pasar.items.add(new File([blob], nombre, { type: "image/jpeg" }));
      campo.files = pasar.files;
    } catch {
      if (esta === vez.current) setAviso("No hemos podido preparar esa foto. Prueba con otra, o con un PDF.");
    } finally {
      if (esta === vez.current) setTrabajando(false);
    }
  }

  return (
    <>
      <Input ref={ref} id={id} name="fichero" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required aria-busy={trabajando} onChange={alElegir} className="h-auto py-3" />
      {trabajando ? <p role="status" className="mt-1.5 text-sm text-muted-foreground">Preparando la foto…</p> : null}
      {aviso ? <p className="mt-1.5 text-sm text-destructive">{aviso}</p> : null}
    </>
  );
}
