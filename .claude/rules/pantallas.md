---
paths:
  - "app/**"
  - "components/**"
---

# Al tocar pantallas

Antes de cambiar una pantalla, buscar su historia: `grep -n "nombre-del-fichero" docs/memoria/historia.md`.

- Tema: lo claro va bajo `:root[data-claro]`; `.siempre-oscuro` para lo que va sobre una foto; `text-primary` y
  `.tinta` ya se oscurecen solos en claro. Colores fijos con texto encima: 4,5:1 (la prueba de accesibilidad lo mira).
- Fotos: `urlDeFoto(ruta, "pequena")` en listas y avatares; para ampliar, `<a data-foto href={grande}>` dentro de
  `<Visor>`. No subir de 1920 px.
- Formularios: `Formulario` (con `confirmar` si borra o cancela), `SelectorDeFotos`, `ElegirFecha`, teléfonos con
  `esTelefono`, euros con `leerEuros`.
- `ElegirFecha` es para quedar (día y hora de algo que viene: salidas, cierres de encuesta o de inscripción). Para un
  día suelto lejano o pasado (vencimientos de Mi taller, cuotas, cuentas, actas, robo) va el `type="date"` del móvil:
  `ElegirFecha` no deja días pasados y para años vista habría que pasar meses uno a uno (decidido el 7/12/2026).
- Grupos y clubes: `esClub(tipo)`, `usaCuotas(club)`, `palabras(tipo)`, `nombresDeRol(tipo, genero)`,
  `papelEnElClub(p, tipo, genero)`, `nombreVisible(p)`.
- Listas de salidas piden `COLUMNAS_SALIDA` (sin el trazado); el detalle pide `ruta`.
- Ordenador: menú lateral desde `lg`, dos columnas en `xl` (`data-pantalla-ancha`); en el móvil, el orden de siempre.
- Algo nuevo que haya que aprender: guía en `lib/guias.ts` y pregunta en `lib/ayuda.ts`.
- Tras cambiar `next.config.ts`, reiniciar `npm run dev`.
- Una foto de fondo (difuminada o bajo un degradado) siempre con `urlDeFoto(ruta, "pequena")`: la grande (hasta 2048 px) solo para leerla o verla en grande.
- Móvil primero (375 px): botones grandes, letra de 16 px en campos, menú abajo; mirar también las dos columnas de `xl`.
  Cuantos menos toques mejor; nada escondido en desplegables (salvo las listas larguísimas por temas: ayuda y «Lo que ya trae Jauría»).
- En pantallas que ve un grupo, nada de «socios», «club» o «junta» a mano (funciones de arriba).
- Fechas siempre en hora peninsular (`lib/formato.ts`).
- Nada recarga la página para cambiar algo dentro de ella (pestañas y filtros con estado en la pantalla).
- Diseño sin «pinta de IA»: sin halos, degradados decorativos, pastillas ni un icono por línea. Rayas con
  `border-tono/10`, nunca `white/…`.
- Sin `loading.tsx` y sin importar CSS desde componentes de pantallas.
- Tema claro u oscuro; el color de cada club es `--primary` en sus pantallas.
- En las rejillas de dos botones, más de unas 12 letras parten la línea: mirar la captura a 375 px antes de cambiar el texto.
