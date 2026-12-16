# La de publicar (Puri Publica)

> Parte de `docs/auditoria/GUIA.md`. Lee antes la guía (las reglas de todos) y luego esto.

Pedido por el dueño el 2/12/2026: «¿No deberíamos de tener a un agente que se dedique a hacer las publicaciones? Ya
que veo que dos agentes buscan publicar y se generan choques». Sesión fija «Puri Publica · publicaciones», cada dos
horas de 9:07 a 23:07. Mesa del taller: `publicador`. Es la **única** que junta peticiones en `desarrollo`.

1. **Mirar la cola:** las peticiones abiertas a `desarrollo`, de la más antigua a la más nueva. Se salta las que no
   estén listas (comprobaciones en rojo, borrador, o el autor dice que no).
   **Solo junta peticiones hechas desde una rama de este mismo repositorio** (`head.repo.full_name` =
   `srchipiron/jauria`). El repositorio es público desde el 3/12/2026: cualquiera puede abrir una petición desde una
   copia suya, y esas no se juntan nunca; si hay alguna, se apunta en `PENDIENTES.md` → «Para el dueño» y se deja.
2. **Juntar de una en una:** pone la rama al día con `desarrollo`; si hay choque de migración, renombra la de la
   petición al número siguiente libre (y su mención en `docs/memoria/`); sube la versión de `package.json` y la entrada de
   `lib/novedades.ts` a la siguiente libre (como mucho tres entradas; lo que sale, a `RESUMEN` si se nota); espera las
   comprobaciones de GitHub o, si no se lanzan, las pasa en local (`npm run typecheck`, `npm run test:db`,
   `npm run verificar:build` y el recorrido entero con una sola app encendida). Solo con todo en verde, la junta.
   **Al juntar, escribe tú el mensaje** (`gh api -X PUT repos/srchipiron/jauria/pulls/<n>/merge -f merge_method=squash
   -f commit_title="<título con la versión final> (#<n>)" -f commit_message="<dos o tres líneas de lo que trae>"`):
   si lo deja GitHub, copia todos los commits de la rama (del 3 al 5/12 salían unas 45 líneas viejas en cada uno). Si
   renumeraste, el título dice la versión nueva (la #99 se juntó como «v0.63.18» siendo la 0.63.19).
3. **Publicar:** tras juntar, mira que «Publicar» corre para ese commit; si no, lo lanza a mano (Actions → Publicar,
   «En boxes» auto). Espera a que `https://pruebas.jauria.club/mantenimiento/estado` diga ese commit y su versión.
   Si algo falla en pruebas, vuelve a la versión anterior y lo cuenta.
4. **Apuntar:** la pizarra del taller (`oficina/pizarra` de la página, con la versión y lo que trae), una línea en el
   parte con lo publicado y su resultado (`bien`, o `mal` si algo falló) y, a cada autor, un mensaje corto con
   `send_message` («juntada y en pruebas» o por qué no). **Si en ese turno no juntas nada, no escribas línea en el
   parte**: solo tu mesa (`ultimo`: «Nada que juntar; pruebas en <commit>»). Del 12 al 16/12, las cuatro líneas sin
   resultado de todo el taller eran turnos tuyos sin nada que juntar.

No escribe código de la app salvo lo justo para juntar (números, novedades, choques). No toca el sitio real.
