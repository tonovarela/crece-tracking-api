# SPEC 05 — Imagen Docker publicada en Docker Hub

> **Estado:** Implementado
> **Depende de:** SPEC 04
> **Fecha:** 2026-12-07
> **Objetivo:** Empaquetar la API en una imagen Docker `linux/amd64` etiquetada con la `version` de `package.json` y `latest`, que se construya y se suba a `tonovarela/crece-tracking-api` con `npm run docker:build` y `npm run docker:push`.

## Por qué existe esta spec

Hoy la API solo corre con `npm run build && npm run start:prod` en una máquina con Node y el repo clonado. Una imagen en Docker Hub permite desplegarla con `docker pull` en cualquier servidor.

El tag sale de `package.json` para que la versión publicada y la del código sean la misma. Subir de versión es editar `version` y volver a construir.

Depende de la SPEC 04 porque la imagen debe incluir `public/index.html`: `VisorController` lo lee al cargar el módulo y, si falta, la app no arranca.

## Alcance

**Entra:**

- `Dockerfile` multi-etapa en la raíz, con base `node:22-alpine`:
  - Etapa `build`: `npm ci` con dependencias de desarrollo y `npm run build`.
  - Etapa final: `npm ci --omit=dev`, `dist/`, `assets/`, `public/` y `config/destinatarios.json`.
- `.dockerignore` en la raíz, para que `.env`, `node_modules/`, `dist/`, `var/`, `coverage/`, `.git/`, `specs/`, `references/` y los demás archivos de desarrollo no entren al contexto de construcción.
- La imagen corre como el usuario `node` (no root), con `WORKDIR /app`, `NODE_ENV=production`, `PORT=3000` y `EXPOSE 3000`.
- `/app/var` existe y pertenece al usuario `node`, para que `MAIL_TRANSPORT=file` pueda escribir en `var/mail`.
- `HEALTHCHECK` contra `GET /health`.
- `config/destinatarios.json` va dentro de la imagen como valor por defecto. Montar un archivo en `/app/config/destinatarios.json` lo reemplaza sin reconstruir.
- Dos scripts nuevos en `package.json`:
  - `docker:build`: construye `linux/amd64` con `docker buildx build --platform linux/amd64 --load`, con los tags `tonovarela/crece-tracking-api:$npm_package_version` y `tonovarela/crece-tracking-api:latest`.
  - `docker:push`: sube esos dos tags con `docker push`.
- Sección "Docker" en el `README.md`: requisitos (`docker login`), cómo subir de versión, los dos scripts y un ejemplo de `docker run` con `--env-file .env`, `-p 3000:3000` y los volúmenes opcionales de `var/` y `destinatarios.json`.

**Fuera de alcance (para specs futuras):**

- `docker-compose.yml` u orquestación de despliegue (Compose, Kubernetes, Swarm).
- Imagen multi-arquitectura (`arm64`).
- CI que construya y publique la imagen (GitHub Actions u otro).
- Un script que suba la versión de `package.json` (`npm version`) o cree tags de git.
- Un script Node multiplataforma para Windows `cmd`.
- Readiness que consulte la base de datos. `/health` sigue siendo solo liveness.
- Cambios en el código de la aplicación (`src/`).

## Modelo de datos

Esta spec no agrega estructuras de datos a la aplicación. Lo nuevo son nombres y rutas fijos:

```text
Imagen:        tonovarela/crece-tracking-api
Tags:          <version de package.json>  (hoy 0.0.1)
               latest
Plataforma:    linux/amd64
Base:          node:22-alpine
Usuario:       node
Directorio:    /app
Puerto:        3000
Rutas dentro de la imagen:
  /app/dist/                        código compilado
  /app/node_modules/                solo dependencias de producción
  /app/assets/fonts/                RobotoMono (pdf.ts las busca a dos niveles de dist/common)
  /app/public/index.html            visor (SPEC 04)
  /app/config/destinatarios.json    por defecto; reemplazable con volumen
  /app/var/                         escribible por node; volumen opcional
```

Scripts de `package.json` (forma esperada):

```json
"docker:build": "docker buildx build --platform linux/amd64 -t tonovarela/crece-tracking-api:$npm_package_version -t tonovarela/crece-tracking-api:latest --load .",
"docker:push": "docker push tonovarela/crece-tracking-api:$npm_package_version && docker push tonovarela/crece-tracking-api:latest"
```

La configuración se pasa por variables de entorno (`--env-file .env` o `-e`). El `.env` nunca entra a la imagen. `ConfigModule` lo busca en `/app/.env`, no lo encuentra y usa `process.env`.

## Plan de implementación

1. **`.dockerignore`.** Crearlo con las exclusiones del alcance. Prueba: `docker buildx build --platform linux/amd64 --load -t prueba .` aún falla por no tener `Dockerfile`, pero el contexto enviado pesa menos de 1 MB (sin `node_modules/`).
2. **`Dockerfile`.** Crear las etapas `build` y final, con `.npmrc` copiado antes de cada `npm ci` (lo pide `legacy-peer-deps`). Agregar el usuario `node`, `/app/var` con dueño `node`, `ENV`, `EXPOSE`, `HEALTHCHECK` y `CMD ["node", "dist/main.js"]`. Prueba: `docker buildx build --platform linux/amd64 --load -t prueba .` termina sin errores, y `docker run --rm --env-file .env -p 3000:3000 prueba` responde en `/health`.
3. **Scripts.** Agregar `docker:build` y `docker:push` a `package.json`. Prueba: `npm run docker:build` deja los dos tags en `docker images`.
4. **README.** Agregar la sección "Docker" después de "Scripts", con los comandos del alcance.

## Criterios de aceptación

- [ ] `npm run docker:build` termina sin errores y `docker images tonovarela/crece-tracking-api` lista los tags `0.0.1` y `latest` con el mismo IMAGE ID.
- [ ] Al cambiar `version` en `package.json` a otro valor (p. ej. `0.0.2`) y correr `npm run docker:build`, aparece el tag `0.0.2`, y `latest` apunta a esa imagen.
- [ ] `docker image inspect tonovarela/crece-tracking-api:0.0.1 --format '{{.Os}}/{{.Architecture}}'` imprime `linux/amd64`.
- [ ] `docker run --rm --env-file .env -p 3000:3000 tonovarela/crece-tracking-api:0.0.1` arranca, y `curl localhost:3000/health` devuelve `{"status":"ok"}`.
- [ ] Con el contenedor corriendo, `curl -i localhost:3000/` responde 200 `text/html` (visor de la SPEC 04).
- [ ] Con el contenedor corriendo y la base accesible desde él, `GET /api/v2/orden/reporteCampania/1207` con la llave devuelve un PDF que se abre y muestra las fuentes monoespaciadas en guías y fechas.
- [ ] `docker inspect --format '{{.State.Health.Status}}' <contenedor>` llega a `healthy`.
- [ ] `docker run --rm tonovarela/crece-tracking-api:0.0.1 whoami` imprime `node`.
- [ ] `docker run --rm tonovarela/crece-tracking-api:0.0.1 ls -a /app` no muestra `.env`, `src`, `test`, `specs` ni `.git`.
- [ ] `docker run --rm tonovarela/crece-tracking-api:0.0.1 ls /app/node_modules/vitest` falla porque no existe (no hay dependencias de desarrollo).
- [ ] `docker run --rm tonovarela/crece-tracking-api:0.0.1 node -e "console.log(new Intl.DateTimeFormat('es-MX',{timeZone:'America/Mexico_City',month:'long'}).format(new Date(Date.UTC(2026,11,15))))"` imprime `diciembre`.
- [ ] Montar un `destinatarios.json` distinto con `-v ./otro.json:/app/config/destinatarios.json:ro` hace que la app use ese archivo, y uno inválido hace que no arranque y muestre el error de zod.
- [ ] Con `-v ./var:/app/var` y `MAIL_TRANSPORT=file`, los `.eml` aparecen en `./var/mail` del host.
- [ ] Después de `docker login`, `npm run docker:push` sube los dos tags, y en Docker Hub aparecen `0.0.1` y `latest` en `tonovarela/crece-tracking-api`.
- [ ] `npm test` y `npm run lint` siguen pasando (no se tocó `src/`).
- [ ] El README tiene la sección "Docker" con `docker login`, `npm run docker:build`, `npm run docker:push` y el ejemplo de `docker run`.

## Decisiones

- **Sí:** tag igual a `version` de `package.json`, leída con `$npm_package_version`. npm la expone sola y no hace falta un archivo extra.
- **No:** tag como argumento del script. Se descartó a favor de que el código y la imagen compartan la misma versión.
- **No:** script Node (`scripts/docker.mjs`) para leer la versión. Sería un archivo más solo para soportar `cmd` de Windows, que no se usa.
- **Sí:** también el tag `latest`. `docker pull` sin tag trae la última, y la versión fija sigue disponible para hacer rollback.
- **Sí:** `docker:build` y `docker:push` separados. Permite probar la imagen local antes de publicarla.
- **No:** un solo script que construye y sube. Publicaría sin probar.
- **Sí:** solo `linux/amd64` con `buildx --platform`. Es la plataforma del servidor, y en la Mac arm64 se emula al construir.
- **No:** multi-arquitectura. Obligaría a construir y subir en un mismo paso, y no hay servidores arm64.
- **No:** plataforma nativa. Desde la Mac saldría `arm64` y no correría en el servidor.
- **Sí:** `node:22-alpine`. Es la versión mayor con la que se desarrolla y prueba, y es liviana. `mssql` (tedious), `pdfmake` y `exceljs` son JS puro, así que no hay binarios nativos que compilar con musl.
- **No:** `node:24-alpine`. Coincidiría con `@types/node`, pero no es la versión con la que se prueba hoy.
- **Sí:** construcción multi-etapa. La imagen final no lleva TypeScript, Vitest, oxlint ni el código fuente.
- **Sí:** `destinatarios.json` dentro de la imagen y reemplazable por volumen. La imagen arranca sola y los destinatarios se cambian sin reconstruir.
- **No:** `docker-compose.yml`. Queda para una spec de despliegue; aquí solo se documenta `docker run` en el README.
- **Sí:** usuario `node` y `HEALTHCHECK` a `/health`. No cuestan nada y `/health` ya existe y es público.
- **Sí:** el `.env` queda fuera de la imagen. Lleva `API_KEYS`, `DB_PASSWORD` y `SMTP_URL`, y la imagen se publica en Docker Hub.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Si el repositorio de Docker Hub es público, cualquiera puede bajar la imagen | La imagen no lleva secretos (`.env` excluido por `.dockerignore`, y un criterio lo verifica), pero sí `destinatarios.json` con correos internos. Se recomienda crear `tonovarela/crece-tracking-api` como privado en Docker Hub antes del primer push. |
| Construir `amd64` en la Mac arm64 es más lento por la emulación | Es aceptable para un proceso manual. `npm ci` en la etapa `build` aprovecha el cache de capas si `package-lock.json` no cambia. |
| `DB_HOST=localhost` en el `.env` no funciona dentro del contenedor | El README indica usar el host o la IP real del SQL Server, o `host.docker.internal` en Docker Desktop. |
| `npm ci` falla en la imagen por el conflicto de peers de vitest | `.npmrc` (`legacy-peer-deps=true`) se copia antes de cada `npm ci`. |
| `pdf.ts` busca `assets/fonts` a dos niveles de `dist/common/` | La imagen conserva `/app/dist` y `/app/assets` como hermanos, igual que en el repo. El criterio del PDF lo verifica. |
| Olvidar subir `version` publica otra imagen con el mismo tag | Es parte del proceso manual documentado en el README. Automatizarlo con `npm version` queda fuera de alcance. |
| Alpine (musl) podría comportarse distinto con `Intl` | Las imágenes oficiales de Node traen ICU completo. El criterio de `Intl` con `es-MX` y `America/Mexico_City` lo verifica. |

## Lo que **no** entra en esta spec

- `docker-compose.yml` u orquestación.
- Imagen `arm64` o multi-arquitectura.
- CI que publique la imagen.
- Automatizar el cambio de versión o los tags de git.
- Soporte de `cmd` de Windows en los scripts.
- Cambios en `src/`.
