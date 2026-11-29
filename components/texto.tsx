import { Fragment } from "react";
import { cn } from "@/lib/utils";

const ENLACE = /(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)])/g;

/** Texto escrito por la junta, pintado con sus párrafos, saltos de línea y enlaces que se pueden tocar. */
export function Texto({ children, className }: { children: string; className?: string }) {
  const parrafos = children.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return (
    <div className={cn("flex flex-col gap-4 leading-relaxed text-foreground/90", className)}>
      {parrafos.map((parrafo, i) => (
        <p key={i} className="whitespace-pre-line">
          <ConEnlaces>{parrafo}</ConEnlaces>
        </p>
      ))}
    </div>
  );
}

/** Principio de un texto, para las tarjetas. */
export function resumen(texto: string, largo = 180) {
  const plano = texto.replace(/\s+/g, " ").trim();
  return plano.length <= largo ? plano : `${plano.slice(0, largo).replace(/\s+\S*$/, "")}…`;
}

/** Un trozo de texto (un mensaje, un dato) con sus direcciones convertidas en enlaces que se pueden tocar. */
export function ConEnlaces({ children }: { children: string }) {
  return (
    <>
      {children.split(ENLACE).map((trozo, j) =>
        j % 2 ? (
          <a key={j} href={trozo} target="_blank" rel="noreferrer nofollow" className="font-medium break-all text-primary underline underline-offset-2">
            {trozo.replace(/^https?:\/\/(www\.)?/, "")}
          </a>
        ) : (
          <Fragment key={j}>{trozo}</Fragment>
        ),
      )}
    </>
  );
}
