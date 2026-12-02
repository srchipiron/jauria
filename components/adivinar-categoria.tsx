"use client";

// Al elegir el fichero de un documento, marca su categoría si el nombre lo dice («estatutos.pdf» → Estatutos).
// No pisa lo que haya elegido la persona a mano.
import { useEffect, useRef, useState } from "react";
import { adivinarCategoria, CATEGORIAS_DOCUMENTO } from "@/lib/documentos";

export function AdivinarCategoria({ fichero }: { fichero: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    const form = ref.current?.closest("form");
    const input = form?.querySelector<HTMLInputElement>(`#${fichero}`);
    if (!form || !input) return;
    let marcadaPorNosotros: string | null = null;

    const alElegirFichero = () => {
      const nombre = input.files?.[0]?.name ?? "";
      const categoria = nombre ? adivinarCategoria(nombre) : null;
      const elegida = form.querySelector<HTMLInputElement>('input[name="categoria"]:checked');
      if (elegida && elegida.value !== marcadaPorNosotros) return setAviso("");
      if (!categoria) {
        if (elegida) elegida.checked = false;
        marcadaPorNosotros = null;
        return setAviso("");
      }
      const radio = form.querySelector<HTMLInputElement>(`input[name="categoria"][value="${categoria}"]`);
      if (!radio) return;
      radio.checked = true;
      marcadaPorNosotros = categoria;
      const nombreCategoria = CATEGORIAS_DOCUMENTO.find((c) => c.valor === categoria)?.nombre ?? categoria;
      setAviso(`Por el nombre parece «${nombreCategoria}»: lo hemos marcado. Cámbialo si no es.`);
    };
    const alElegirAMano = (e: Event) => {
      const t = e.target as HTMLInputElement;
      if (t.name === "categoria" && t.value !== marcadaPorNosotros) {
        marcadaPorNosotros = null;
        setAviso("");
      }
    };
    const alVaciar = () => {
      marcadaPorNosotros = null;
      setAviso("");
    };
    input.addEventListener("change", alElegirFichero);
    form.addEventListener("change", alElegirAMano);
    form.addEventListener("reset", alVaciar);
    return () => {
      input.removeEventListener("change", alElegirFichero);
      form.removeEventListener("change", alElegirAMano);
      form.removeEventListener("reset", alVaciar);
    };
  }, [fichero]);

  return (
    <p ref={ref} aria-live="polite" className="text-sm text-muted-foreground empty:hidden">
      {aviso}
    </p>
  );
}
