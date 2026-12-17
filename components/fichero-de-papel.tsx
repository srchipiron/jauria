"use client";

import { useState, type ChangeEvent } from "react";
import { Input } from "@/components/ui/input";

const LADO = 2400;
const SIN_TOCAR = 1.5 * 1024 * 1024;

/**
 * El fichero de un papel de la moto. Las fotos del móvil pesan a menudo más de los 4 MB que caben: antes de enviarla,
 * si es una foto grande, se achica aquí mismo (lado mayor de 2400 px, en JPG), que para leer un papel sobra.
 */
export function FicheroDePapel({ id }: { id: string }) {
  const [aviso, setAviso] = useState<string | null>(null);

  async function alElegir(evento: ChangeEvent<HTMLInputElement>) {
    const campo = evento.target;
    const elegido = campo.files?.[0];
    setAviso(null);
    if (!elegido || !elegido.type.startsWith("image/") || elegido.size <= SIN_TOCAR) return;
    try {
      const imagen = await createImageBitmap(elegido);
      const escala = Math.min(1, LADO / Math.max(imagen.width, imagen.height));
      const lienzo = document.createElement("canvas");
      lienzo.width = Math.round(imagen.width * escala);
      lienzo.height = Math.round(imagen.height * escala);
      lienzo.getContext("2d")!.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
      const blob = await new Promise<Blob | null>((hecho) => lienzo.toBlob(hecho, "image/jpeg", 0.85));
      if (!blob) return;
      const nombre = elegido.name.replace(/\.[^.]+$/, "") + ".jpg";
      const pasar = new DataTransfer();
      pasar.items.add(new File([blob], nombre, { type: "image/jpeg" }));
      campo.files = pasar.files;
    } catch {
      setAviso("No hemos podido preparar esa foto. Prueba con otra, o con un PDF.");
    }
  }

  return (
    <>
      <Input id={id} name="fichero" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required onChange={alElegir} className="h-auto py-3" />
      {aviso ? <p className="mt-1.5 text-sm text-destructive">{aviso}</p> : null}
    </>
  );
}
