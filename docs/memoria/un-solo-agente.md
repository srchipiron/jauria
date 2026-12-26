# De la «empresa» de agentes a un solo agente (25/12/2026)

Pedido por el dueño: «Quiero pasar a un solo agente principal con skills, y dejar subagentes solo donde aporten algo real».
Hasta ese día había una guía, ocho papeles, once tareas programadas y una conversación fija para casi cada uno. Aquí está dónde
quedó cada regla. Los textos antiguos siguen en git: `git show 4677aad:docs/auditoria/GUIA.md` (y `papeles/`, `LECCIONES.md`, `MEJORA.md`).

| Estaba en | Regla | Ahora en |
|---|---|---|
| Guía | Repositorio público; agujeros sin arreglar, solo al dueño | `CLAUDE.md`, `auditar` |
| Guía | La mejora de cada noche; qué se hace y qué se propone; «no hay ninguna pequeña» no vale | `auditar` |
| Guía | Lo nuevo, en toda la app; portada al día; sin frases de anuncio | `cerrar-tanda` |
| Guía | Pensar en tres líneas, una causa y no un parche | `auditar` |
| Guía | Comprobar antes de decir «hecho» | `CLAUDE.md` |
| Guía | Números libres, renumerar, fallos compartidos, rama nueva tras juntar | `publicar`, `cerrar-tanda` |
| Guía | Permisos: si no hay nadie para aceptar, saltarse ese paso y decirlo | texto de cada tarea programada |
| Guía | Créditos: descansar si no es `allowed` o se paga uso extra | texto de cada tarea programada |
| Guía | No cambiar pruebas a mano | `CLAUDE.md`, guardia |
| Papel auditoría (Nico, Dominga) | Personas, bloques por día, cómo se mira | `auditar/referencias/personas-y-bloques.md` |
| Papel auditoría | Informe, gravedades, tres arreglos por noche, resumen del domingo | `auditar` |
| Papel trampas (Toni) | Qué se intenta y cómo crece el banco | `auditar/referencias/ataques.md`, `e2e/ataques/README.md` |
| Papel trampas | Pasar el banco entero | GitHub en cada petición y `scripts/comprobar-todo.sh` |
| Papel publicar (Puri) | Orden, solo ramas de este repositorio, mensaje a mano, ver el commit en el aire | `publicar` |
| Papel de día (Toñi) | Errores de las métricas; de dónde sacar una mejora | `auditar` |
| Papel pregones (Paco) | Buscar clubes, mensajes, Facebook, imágenes, estreno | `clubes/referencias/captacion.md` |
| Papel social (Sole) | Revisar clubes, bienvenida, seguimiento, límites | `clubes/referencias/bienvenida.md`, `clubes` |
| Papel social | Contestar en foros y apuntar lo que piden | `clubes` |
| Lecciones | Base de datos, pantallas, pruebas y Android | `.claude/rules/` de cada cosa |
| Lecciones | Vercel (100 al día), pedir lo de fuera como lo pide él | `publicar`, `cerrar-tanda` |
| Lecciones | El `next-server` viejo que sigue sirviendo | lo para `scripts/comprobar-todo.sh` |
| `CLAUDE.md` | Reglas de base de datos y de pantallas | `.claude/rules/base-de-datos.md` y `pantallas.md` |
| `CLAUDE.md` | Usuarios de ejemplo | `docs/memoria/estructura.md` |

**Se quita sin sustituto**, porque solo servía a la plantilla: mesas, parte y pizarra del taller, trofeos y collejas, supervisar,
contratar y despedir, encadenar turnos, horarios para no pisarse, mensajes entre agentes y la orden del dueño del 3/12. El cuaderno
de Remedios (`MEJORA.md`) era el historial de todo eso.

**Repaso del 26/12/2026** (Javi volvió a pasar el encargo; auditado con lo que había ese día): la guardia frena también lo
prohibido con algo delante (`timeout`, `nohup`, `git -C`, `bash -c`); esperar, juntar y comprobar es un script de `publicar`; fuera
`find-skills` (un uso en un mes; instalar habilidades sigue siendo con el sí del dueño, en `CLAUDE.md`); y cinco sitios que se
contradecían o repetían. `publicar` se sigue activando sola: lo necesita la tarea de la mañana.

**Lo que cambia de verdad:**

- El agente principal también junta y publica. A cambio, un `revisor` que no ha escrito el cambio lo lee antes.
- Con más de 40 clubes por escribir no se buscan más: había unos 50 mensajes listos y ninguno apuntado como enviado.
- `/admin/taller` y la página del taller se quedan paradas: son código de la app. La colección `social` de esa página sí se usa
  (a quién se ha dado ya la bienvenida), así que la página no se borra.
