"use client";

import { Children, useState, type ReactNode } from "react";

/** Las primeras de una lista larga y un botón para ver otras tantas (dentro de un `<ul>`). */
export function VerMas({ de, children }: { de: number; children: ReactNode }) {
  const [cuantas, setCuantas] = useState(de);
  const todas = Children.toArray(children);
  return (
    <>
      {todas.slice(0, cuantas)}
      {todas.length > cuantas ? (
        <li>
          <button type="button" onClick={() => setCuantas((n) => n + de)} className="min-h-12 w-full px-1 text-left font-semibold text-primary">
            Ver más ({todas.length - cuantas})
          </button>
        </li>
      ) : null}
    </>
  );
}
