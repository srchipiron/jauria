# Copias de la base de datos

Supabase gratis no hace copias. Por eso GitHub saca una cada noche (`.github/workflows/copia.yml`), la cifra con una contraseña y la guarda 30 días en la pestaña **Actions** del repositorio (tarea «Copia de la base de datos», abajo de cada ejecución, en «Artifacts»).

Cada copia es un fichero `jauria-AAAA-MM-DD.tar.gz.gpg` con tres partes:

| Fichero | Qué tiene |
|---|---|
| `roles.sql` | Los permisos propios de la base de datos |
| `esquema.sql` | Las tablas, reglas y funciones de Jauría |
| `datos.sql` | Todos los datos: clubes, socios, salidas, chat… y las cuentas de los usuarios (con su contraseña cifrada y su segundo paso) |

Las fotos no van aquí: están en el almacén aparte (R2), que no se borra al tocar la base de datos.

## Ponerla en marcha (el dueño, una vez, unos 10 minutos)

1. **La contraseña de la base de datos.** En Supabase, proyecto del sitio real (mientras no exista, `jauria-pruebas` para probar): Project Settings > Database > «Reset database password». Copiarla.
2. **La dirección.** Botón **Connect** arriba > pestaña «Session pooler» (no la «Direct connection»: GitHub no llega a ella). Copiar la dirección y poner la contraseña donde dice `[YOUR-PASSWORD]`. Tiene esta forma (con datos inventados):
   `postgresql://postgres.abcdefghijklmnop:LaContraseña@aws-0-eu-west-1.pooler.supabase.com:5432/postgres`
3. **Una contraseña para cifrar las copias.** Larga e inventada. **Guardarla también en el gestor de contraseñas**: sin ella, las copias no se pueden abrir.
4. **Ponerlas en GitHub.** Repositorio `srchipiron/jauria` > Settings > Secrets and variables > Actions > «New repository secret», dos veces:
   - `COPIA_DB_URL` = la dirección del paso 2.
   - `COPIA_CLAVE` = la contraseña del paso 3.
5. **Probarla.** Actions > «Copia de la base de datos» > «Run workflow». A los 2-3 minutos tiene que salir en verde con su fichero en «Artifacts».

Si un día falla, GitHub manda un correo. Sin los secretos, la tarea no hace nada y lo avisa en amarillo.

## Abrir una copia

En un ordenador con `gpg` (en Windows viene con Git; se usa desde «Git Bash»):

```
gpg -d jauria-2027-05-01.tar.gz.gpg | tar -xzf -
```

Pide la contraseña de las copias y deja los tres ficheros `.sql`.

## Recuperar la base de datos

Se recupera en un **proyecto de Supabase nuevo** (así no se pisa nada si algo sale mal) y después se apunta la app a él.

1. Crear un proyecto nuevo en Supabase, en la misma región (Irlanda), y apuntar su dirección «Session pooler» con su contraseña.
2. Con los tres ficheros abiertos, en una consola con `psql` (o desde el contenedor de Supabase local):

```
psql --single-transaction --variable ON_ERROR_STOP=1 \
  --file roles.sql \
  --file esquema.sql \
  --command "SET session_replication_role = replica" \
  --file datos.sql \
  --dbname "postgresql://postgres.NUEVO:CONTRASEÑA@aws-0-eu-west-1.pooler.supabase.com:5432/postgres"
```

3. En el proyecto nuevo, repetir lo que no va en la base de datos: la configuración de Auth (`npx supabase config push --project-ref <nuevo>`), el registro libre apagado y las direcciones permitidas.
4. Marcar las migraciones como aplicadas (`npx supabase migration repair --status applied …`) para que las siguientes entren solas.
5. En Vercel, cambiar `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` por las del proyecto nuevo y volver a publicar.
6. Cambiar `COPIA_DB_URL` en GitHub por la del proyecto nuevo.

**Comprobado el 25/11/2026:** que la copia sale completa (también las cuentas de usuario), que se cifra, que se descifra igual y que con otra contraseña no se abre. **Sin comprobar todavía:** una recuperación entera en un proyecto nuevo de Supabase. Conviene hacer un simulacro con el sitio de pruebas antes de que entren datos reales.
