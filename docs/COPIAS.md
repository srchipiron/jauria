# Copias de la base de datos

Supabase gratis no hace copias. Por eso GitHub saca una cada noche (`.github/workflows/copia.yml` → `scripts/copia.sh`): la cifra con una contraseña, la guarda en un **cubo privado de Cloudflare R2** (gratis) y la baja para comprobar que se abre. Quedan las de los últimos 30 días y, pase lo que pase, siempre las 7 últimas.

No se guardan en «Artifacts» de GitHub: el repositorio es público y cualquiera con una cuenta podría descargarlas (cifradas, pero con los datos de todos dentro).

Cada copia es `pruebas/jauria-AAAA-MM-DD.tar.gz.gpg` y lleva:

| Fichero | Qué tiene |
|---|---|
| `datos.sql` | Todos los datos: clubes, socios, salidas, chat… y las cuentas (con su contraseña cifrada y su segundo paso). Es lo que se recupera |
| `migracion.txt` | La última migración de ese día, para recuperarla con el mismo código |
| `esquema.sql`, `roles.sql` | Las tablas y funciones, solo para consultar |

**No van en la copia:** las fotos (están en R2) y la caja fuerte de Supabase (Vault): la clave de los avisos del móvil, que la app vuelve a crear sola (cada uno tendrá que encender otra vez los avisos), y la **firma de la app de Android**, que hay que guardar aparte (ver `docs/APK.md`).

## Ponerla en marcha (el dueño, una vez, unos 10 minutos)

La contraseña de la base de datos no hace falta: GitHub ya la tiene para publicar.

1. **El cubo.** Cloudflare > R2 > «Create bucket». Nombre: `jauria-copias`. En «Location», dejar «Automatic» y elegir **Western Europe** si lo ofrece. No usar «Specify jurisdiction»: cambia la dirección del cubo y la tarea no lo encontraría. No activar «Public access» ni ponerle dominio.
2. **La llave.** R2 > «Manage API tokens» > «Create API token». Permiso **Object Read & Write**, «Apply to specific buckets only» y elegir **solo `jauria-copias`**. Al crearla salen «Access Key ID» y «Secret Access Key» (el secreto solo se ve una vez).
3. **Una contraseña para cifrar.** Larga e inventada. **Guardarla también en el gestor de contraseñas**: sin ella, las copias no se pueden abrir.
4. **Ponerlas en GitHub.** `srchipiron/jauria` > Settings > Secrets and variables > Actions > «New repository secret», tres veces:
   - `COPIA_LLAVE_ID` = el «Access Key ID».
   - `COPIA_LLAVE_SECRETA` = el «Secret Access Key».
   - `COPIA_CLAVE` = la contraseña del paso 3.
5. **Probarla.** Actions > «Copia de la base de datos» > «Run workflow». A los 3-4 minutos, en verde y con «guardada y comprobada» en el último paso.

Nunca por el chat. Si un día falla, GitHub manda un correo. Mientras falten las claves, falla cada lunes para que no se olvide (los demás días lo dice en amarillo).

## Abrir una copia

Se descarga desde Cloudflare > R2 > `jauria-copias` > `pruebas`. En un ordenador con `gpg` (en Windows viene con Git; se usa desde «Git Bash»):

```
mkdir copia && gpg -d jauria-2027-05-01.tar.gz.gpg | tar -xzf - -C copia
```

## Recuperar la base de datos

Siempre en un **proyecto de Supabase nuevo** (así no se pisa nada si algo sale mal); después se apunta la app a él.

1. Crear el proyecto en Supabase, en la misma región (Irlanda).
2. Poner el código del día de la copia: `git log --oneline -- supabase/migrations`, buscar la migración que dice `migracion.txt` y pasar a ese commit en una carpeta aparte.
3. Crear las tablas con las migraciones: `npx supabase link --project-ref <nuevo>` y `npx supabase db push`.
4. Meter los datos (la dirección «Session pooler» sale en el botón «Connect»):

```
bash scripts/recuperar-copia.sh copia "postgresql://postgres.NUEVO:CONTRASEÑA@aws-0-eu-west-1.pooler.supabase.com:5432/postgres"
```

   Entra todo o nada, y se niega si faltan las migraciones, si la copia es de otra versión o si esa base ya tiene cuentas.
5. Repetir lo que no va en la base: la configuración de Auth (`npx supabase config push --project-ref <nuevo>`), el registro libre apagado, las direcciones permitidas y Google.
6. En Vercel, cambiar `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` por las del nuevo y volver a publicar.
7. En GitHub, `SUPABASE_REF_PRUEBAS` y `SUPABASE_DB_PASSWORD_PRUEBAS`.

**No recuperar con `esquema.sql`.** Es lo que decía antes esta guía y no vale: probado el 22/12/2026, falla al meter los datos y, aunque no fallara, deja tablas y funciones con permisos de más y sin las tareas de cada noche ni el alta de cuentas.

**Comprobado el 22/12/2026, en local y con datos de ejemplo:** copia, cifrado, guardado, limpieza de las viejas y recuperación en un Supabase vacío: las 96 tablas con el mismo contenido y los mismos permisos, reglas y tareas. **Sin comprobar:** contra R2 y contra un proyecto de Supabase en la nube (hace falta que estén puestas las claves).
