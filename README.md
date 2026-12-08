# crece-tracking-api

API en NestJS que reemplaza los endpoints de CRECE (Laravel) que envían los correos y reportes de tracking de **oportunidades** y **campañas**. Usa la misma base de SQL Server y conserva las mismas rutas, así que quien las invoca hoy solo tiene que cambiar el host y agregar la API key.

Especificación de origen: `crece/docs/api/reporte-oportunidad-correos.md`. Los riesgos R1–R17 que se mencionan abajo vienen de ese documento.

## Endpoints

Todas las rutas piden el header `X-API-Key` (o `?api_key=`, pensado para abrir el PDF desde un navegador), salvo `/health` y el visor en `/`.

| #   | Ruta                                                                            | Qué hace                                                                  |
| --- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 1   | `GET /api/v2/reporte/oportunidad/enviarmail/enTransito`                         | Envía el tracking de todas las oportunidades en `Envio transito`          |
| 2   | `GET /api/v2/reporte/oportunidad/enviarCorreoEstatusTerminado/{id_oportunidad}` | Envía, una sola vez, el correo de entrega completa de una oportunidad     |
| 3   | `GET /api/v2/orden/reporte/trackingCampanias`                                   | Envía el reporte de avance de las campañas pendientes (`id_estado` 3 o 7) |
| 4   | `GET /api/v2/orden/reporteCampania/{id_campania}`                               | Regresa el PDF de tracking de una campaña (en línea)                      |
| 5   | `GET /api/v2/orden/enviarReporteCampania/{id_campania}/terminado[?forzar=true]` | Envía el correo de cierre de una campaña                                  |
| —   | `GET /health`                                                                   | Liveness, sin API key ni base de datos                                    |
| —   | `GET /`                                                                         | Visor del PDF de campaña, sin API key (la llave se escribe en la página)  |

### Respuestas

Los errores de negocio conservan el campo `mensaje` de CRECE, pero ahora usan el código HTTP correcto:

```json
{ "statusCode": 409, "mensaje": "Correo enviado anteriormente" }
```

| Endpoint | Caso                                            | HTTP                                                                              |
| -------- | ----------------------------------------------- | --------------------------------------------------------------------------------- |
| 1        | Lote procesado (aunque haya fallidos)           | 200 `{ total, enviados[], fallidos[] }`                                           |
| 2        | Enviado                                         | 200 `{ mensaje: "mensaje enviado", id_oportunidad, destinatarios }`               |
| 2        | No existe                                       | 404 `Oportunidad no existe`                                                       |
| 2        | Ya enviado (o lo ganó otra llamada simultánea)  | 409 `Correo enviado anteriormente`                                                |
| 2        | No está en `Envio terminado`                    | 409 (se desactiva con `OPORTUNIDADES_VALIDAR_ESTADO_TERMINADO=false`)             |
| 2        | Vendedor sin correo / sin destinatarios válidos | 422                                                                               |
| 3        | Lote procesado                                  | 200 `{ total, enviadas[], omitidas[], fallidas[] }`                               |
| 4        | PDF                                             | 200 `application/pdf`                                                             |
| 4        | Campaña sin órdenes / id no numérico            | 404                                                                               |
| 5        | Enviado                                         | 200 `{ mensaje: "Correo de cierre enviado", ordenes, forzado, destinatarios }`    |
| 5        | No existe                                       | 404 `No existe información de esta campaña`                                       |
| 5        | Órdenes sin entregar                            | 409 con `pendientes` y `pendientesPorEstado` (se puede saltar con `?forzar=true`) |
| 5        | Sin órdenes                                     | 422 (no se envía nada)                                                            |
| 2, 5     | El servidor SMTP rechazó el correo              | 502                                                                               |
| todas    | Sin API key o inválida                          | 401                                                                               |

## Cambios respecto a CRECE

| Riesgo       | Cambio                                                                                                                                                                                                |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1, R11      | API key obligatoria en todas las rutas                                                                                                                                                                |
| R3, R13      | Los lotes (1 y 3) siguen aunque falle un elemento y reportan cada resultado                                                                                                                           |
| R4           | Un vendedor sin correo da 422 (en el lote, un `fallido`) en lugar de un 500                                                                                                                           |
| R5           | El endpoint 1 regresa un resumen, no el DTO completo con datos de clientes                                                                                                                            |
| R6           | Códigos HTTP reales; el campo `mensaje` se conserva                                                                                                                                                   |
| R7           | El endpoint 2 valida el estado `Envio terminado` (configurable)                                                                                                                                       |
| R8, R10, R17 | Remitente, To de campañas, CC y contactos por tienda salen de `.env` y `config/destinatarios.json`                                                                                                    |
| R12          | Una campaña sin órdenes ya no responde "enviado": 422 en el 5, `omitidas` en el 3                                                                                                                     |
| R14          | El cierre exige que todas las órdenes estén entregadas, salvo `?forzar=true`                                                                                                                          |
| R15          | Asuntos distintos para avance y cierre                                                                                                                                                                |
| —            | El endpoint 2 reserva la bandera antes de enviar (evita dobles envíos simultáneos) y la libera si el envío falla                                                                                      |
| —            | Los correos inválidos que vengan de la base se descartan y se reportan, en lugar de tumbar el envío                                                                                                   |
| —            | El Excel ahora es `.xlsx` real (antes era HTML con extensión `.xls`)                                                                                                                                  |
| —            | El PDF de oportunidad tiene un diseño nuevo, con indicadores de puntualidad por guía (ver [Reportes PDF](#reportes-pdf))                                                                              |
| —            | El PDF de campaña tiene un diseño nuevo en carta horizontal por defecto (configurable con `PDF_ORIENTACION`), con días desde la recolección y panel de pendientes (ver [Reportes PDF](#reportes-pdf)) |

Lo que **no** cambia: el endpoint 1 sigue sin bandera de control (es un reporte periódico: cada llamada reenvía), el 5 no guarda que ya se envió el cierre (haría falta una columna nueva en `Campania`), y la relación campaña–órdenes sigue siendo por nombre (R16).

## Reportes PDF

Los PDF se generan en memoria con pdfmake (`src/common/pdf.ts`) y van adjuntos en los correos. El de campaña también lo regresa el endpoint 4.

Los dos salen en carta horizontal por defecto, configurable con `PDF_ORIENTACION` ([SPEC 06](specs/06-orientacion-pdf-configurable.md)). En horizontal, el ancho extra lo toma la columna de compañía, sucursal o contacto; las demás columnas no cambian.

### Oportunidad (endpoints 1 y 2)

Hoja carta horizontal por defecto, configurable con `PDF_ORIENTACION`. La portada tiene el diseño de `references/nuevo/propuesta_dark.png` ([SPEC 08](specs/08-pdf-oportunidad-portada-oscura.md)) y el detalle, el de `references/nuevo/detalle_oportunidad.png` ([SPEC 07](specs/07-pdf-oportunidad-resumen-detalle.md), que sustituye el diseño de la [SPEC 01](specs/01-pdf-oportunidad-propuesta.md)). Todo el PDF usa la paleta de marca (azul marino, amarillo, rojo y verde) y el pie "Litoprocess · impresos + soluciones · Logística" con orden, corte y página. Cada tipo de guía (CRECE y externas) tiene su portada y su detalle, cada uno en página nueva. Cuando hay ambos tipos, el orden es portada CRECE, detalle CRECE, portada externas y detalle externas, y cada parte lleva título.

La página 1 lleva una cabecera negra de lado a lado: el título de la oportunidad, Cliente, Orden y Vendedor en columnas, el logo blanco y la pastilla amarilla "Corte al {fecha}". Debajo va la franja de 4 colores de marca. El logo se lee de `assets/logo-litoprocess-blanco.png` (copia de `https://servicios.litoprocess.com/flujo-caja/brand/isotipo-negativo.png`). Si el archivo no existe, se dibuja un recuadro con "Litoprocess" y el log lo avisa al arrancar.

- **Portada:**
  - Un banner con el titular ("16 de 19 guías llegaron a tiempo", o "van a tiempo" si alguna guía a tiempo sigue en tránsito), un subtítulo con de qué paqueterías son los retrasos y la alerta de guías sin confirmar entrega.
  - Cuatro tarjetas con borde superior de color: Guías, Entregadas, A tiempo y Con atraso.
  - A la izquierda, la puntualidad en cuadros, 10 por fila. Hasta 50 guías, ■ = 1 guía; con más, cada cuadro vale N guías, y si la portada no cabe en una página, los cuadros se hacen más chicos. "En tránsito atrasada" va rayada.
  - Debajo, una barra por transportista y la caja "Lectura rápida".
  - A la derecha, "Requiere atención": hasta 3 guías en tránsito atrasadas o con incidencia, con una línea de tiempo de recolección, programada y hoy en escala común, y el botón "Siguiente paso" ("Contactar a {paquetería}" o "Revisar incidencia"). Si hay más, se agrega la línea "y N más".
  - La portada siempre cabe en una página. En horizontal solo van las tarjetas de atención que caben, y el resto se suma a "y N más". Si la caja "Lectura rápida" no cabe ni con los cuadros al mínimo, se omite.
- **Detalle de guías:** página con encabezado propio y la tabla agrupada en Incidencia, Con atraso, A tiempo y Otros estados (sin los grupos vacíos). Muestra el estado, la sucursal y tienda (en externas, el contacto), la guía y su paquetería, las fechas de recolección y programada, la de entrega con quién recibió, y las columnas **Días** y **Vs. Prog.**

Todas las cifras se calculan desde las filas de detalle (`src/oportunidades/puntualidad.ts`), no desde los SP `sp_resumenTrackingOportunidad`. Así, tarjetas, cuadros, transportistas, panel y tabla siempre cuadran entre sí.

- Que una guía vaya "a tiempo" o "atrasada" lo decide el `CASE` de la consulta, el mismo de CRECE. Las fechas solo sirven para calcular los días que se muestran.
- Los días son naturales. "Hoy" es la fecha en `America/Mexico_City`.
- **Días:** en las entregadas, de la recolección a la entrega. En tránsito, de la recolección a hoy ("en curso").
- **Vs. Prog.:** en las entregadas, la entrega contra la fecha programada ("−N d antes", "0 d en fecha", "+N d retraso"). En tránsito, "+N d retraso" si ya pasó la fecha programada y "faltan N d" si aún no.
- Sin la fecha necesaria se muestra "—".

Las fechas se escriben "23 nov". Los números de guía y de orden, las cifras de las tarjetas y las fechas de las líneas de tiempo usan Roboto Mono (en campaña, también las fechas). Los TTF y su licencia (OFL 1.1) están en `assets/fonts/` y deben desplegarse junto con `dist/`.

### Campaña (endpoints 3, 4 y 5)

Hoja carta horizontal por defecto, configurable con `PDF_ORIENTACION`, con el diseño de `references/campaña.png` ([SPEC 03](specs/03-pdf-campania-propuesta.md)). Todas las cifras se calculan desde las filas de detalle (`src/campanias/avance-campania.ts`).

- **Cabecera:** `Campaña {id}`, `Órdenes {N}` y `Recolección`, que muestra una fecha, un rango si hubo varias recolecciones, o nada si ninguna orden tiene fecha. Bajo el logo, "Corte al {fecha}".
- **Tarjetas:**
  - Órdenes, con el desglose por paquetería.
  - Entregadas, con cuántos días tardaron en llegar.
  - En tránsito, con los días desde la recolección. Lleva fondo ámbar cuando no es 0.
  - Incidencias, con fondo rojo cuando no es 0.
- **Avance de entrega:** una barra 100 % apilada con las entregadas, las que van en tránsito, las que tienen incidencia y, en gris, otros estados (por ejemplo, órdenes sin guía). La leyenda siempre muestra las tres primeras, aunque sean 0.
- **Pendientes de entrega:** todo lo no entregado, con los días desde la recolección, el desglose por paquetería y hasta 3 pastillas por compañía. Si todas las compañías empiezan con la misma palabra ("Llantera"), las pastillas la omiten. Si no hay pendientes, el panel no aparece.
- **Detalle de órdenes:**
  - Lista todas las órdenes: primero las incidencias, luego las que van en tránsito (las de más días primero), después otros estados y al final las entregadas.
  - Muestra el estado, la compañía y su BillTo, la guía y su paquetería, la orden, la recolección, la entrega con quién recibió y los días.

Cuando los días varían entre órdenes, se muestran como rango ("1–3 días"). Son días naturales, contados con la fecha de hoy en CDMX. Las fechas van en `dd-mm-yy` en la tabla y en `dd-mm-yyyy` en la cabecera, formateadas desde las columnas `DATE` de la consulta. El Excel sigue usando las columnas de texto.

## Configuración

```bash
cp .env.example .env   # llena DB_*, API_KEYS y, en producción, SMTP_URL
npm install
```

- `MAIL_TRANSPORT=file` (por defecto) escribe cada correo como `.eml` en `var/mail` y no envía nada. Úsalo para probar contra la base real sin mandar correos.
- `MAIL_TRANSPORT=smtp` con `SMTP_URL=smtps://usuario%40dominio:contraseña@smtp.gmail.com:465` envía de verdad.
- `config/destinatarios.json`: CC de oportunidades, extras por cliente CRM, vendedor por prefijo de id (`E` → Literatura), y To, CC y CC por tienda de campañas. Se valida al arrancar.
- `PDF_ORIENTACION`: `horizontal` (por defecto) o `vertical`, para los PDF de campaña y de oportunidad. Con otro valor la app no arranca. Para cambiarla basta con reiniciar.

## Scripts

```bash
npm run start:dev    # desarrollo con recarga
npm run build && npm run start:prod
npm test             # pruebas unitarias (servicios, guard, destinatarios, puntualidad, PDF)
PDF_MUESTRA=1 npm test   # además escribe en var/pdf/ las muestras de oportunidad y campaña (horizontal y *-vertical.pdf)
npm run test:e2e     # rutas HTTP con repositorios y correo simulados
npm run lint
```

## Docker

La imagen se publica en Docker Hub como `tonovarela/crece-tracking-api`, solo para `linux/amd64`. Cada imagen lleva dos tags: la `version` de `package.json` y `latest`.

Requisitos: Docker con `buildx` (viene con Docker Desktop) y una sesión iniciada en Docker Hub:

```bash
docker login
```

Para publicar una versión nueva:

```bash
# 1. Sube "version" en package.json (p. ej. 0.0.1 → 0.0.2). Si no la cambias, se sobrescribe el tag anterior.
npm run docker:build   # construye tonovarela/crece-tracking-api:<version> y :latest
npm run docker:push    # sube los dos tags
```

Los scripts usan `$npm_package_version`, así que corren en macOS, Linux o Git Bash, pero no en `cmd` de Windows. En una Mac con Apple Silicon la construcción emula `amd64` y tarda más.

La imagen no lleva el `.env`: la configuración se pasa al correr el contenedor.

```bash
docker run -d --name crece-tracking-api \
  --env-file .env \
  -e NODE_ENV=production \
  -p 3000:3000 \
  -v "$PWD/var:/app/var" \
  -v "$PWD/config/destinatarios.json:/app/config/destinatarios.json:ro" \
  tonovarela/crece-tracking-api:0.0.1
```

- La imagen ya trae `NODE_ENV=production` y `PORT=3000`. Si tu `.env` dice `NODE_ENV=development`, `--env-file` lo sobrescribe. Por eso el ejemplo vuelve a pasar `-e NODE_ENV=production`.
- `DB_HOST` debe ser el host o la IP del SQL Server vista desde el contenedor. `localhost` apunta al propio contenedor; para un servidor en tu máquina usa `host.docker.internal` (Docker Desktop).
- Los dos volúmenes son opcionales:
  - `/app/var`: ahí quedan los `.eml` cuando `MAIL_TRANSPORT=file`.
  - `/app/config/destinatarios.json`: reemplaza el archivo que trae la imagen sin reconstruir. Se valida al arrancar; si es inválido, el contenedor no inicia.
- El contenedor corre con el usuario `node` y su `HEALTHCHECK` consulta `GET /health`. Con `docker ps` ves si está `healthy`.

### Despliegue en el servidor con Docker Compose

`deploy/docker-compose.yml` baja la imagen de Docker Hub y no necesita el código fuente en el servidor. La primera vez:

```bash
sudo mkdir -p /opt/crece-tracking-api && cd /opt/crece-tracking-api
# Copia aquí deploy/docker-compose.yml, tu .env y config/destinatarios.json:
#   scp deploy/docker-compose.yml .env config/destinatarios.json usuario@servidor:/opt/crece-tracking-api/
mkdir -p var && sudo chown 1000:1000 var   # el contenedor corre como node (uid 1000)
docker login                               # si el repositorio de Docker Hub es privado
docker compose pull
docker compose up -d
docker compose ps                          # espera STATUS "(healthy)"
```

En el `.env` del servidor:

- `IMAGE_TAG=0.0.1`: la versión publicada que quieres correr. Sin la variable se usa `latest`.
- `HOST_PORT=3000`: el puerto del servidor. Si hay un proxy (nginx, etc.) en la misma máquina, puedes usar `HOST_PORT=127.0.0.1:3000` para no exponerlo hacia afuera.
- `DB_HOST`: la IP o el host del SQL Server visto desde el servidor, nunca `localhost`.
- `MAIL_TRANSPORT=smtp` y `SMTP_URL` para enviar de verdad.
- `NODE_ENV`: no importa lo que diga, el compose lo fija en `production`.

Para actualizar a una versión nueva:

```bash
# 1. En tu máquina: sube version en package.json, npm run docker:build && npm run docker:push
# 2. En el servidor: cambia IMAGE_TAG en .env y luego
docker compose pull && docker compose up -d
```

Para volver a la versión anterior, regresa `IMAGE_TAG` al tag previo y repite el comando.

- Logs: `docker compose logs -f api`. Son JSON y se rotan solos (5 archivos de 10 MB).
- Cambiar destinatarios: edita `destinatarios.json` y corre `docker compose restart api`.
- Si `destinatarios.json` no existe al arrancar, Docker crea una carpeta con ese nombre y la app falla. Bórrala y copia el archivo.

## Migración desde CRECE

1. Levantar esta API con `MAIL_TRANSPORT=file` contra la base real y comparar los `.eml` generados con los correos actuales.
2. Revisar `config/destinatarios.json`, sobre todo `campanias.to`.
3. Cambiar el cron o proceso que invoca las rutas de CRECE: nuevo host y header `X-API-Key`. Ajustarlo para que lea los nuevos códigos HTTP.
4. Pasar a `MAIL_TRANSPORT=smtp` y retirar las rutas de `routes/api.php` en CRECE.
