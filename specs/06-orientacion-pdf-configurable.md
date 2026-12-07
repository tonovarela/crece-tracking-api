# SPEC 06 — Orientación de los PDF configurable por variable de entorno

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 03
> **Fecha:** 2026-12-07
> **Objetivo:** Que los PDF de campaña y de oportunidad salgan en la orientación que indique `PDF_ORIENTACION` (`horizontal` o `vertical`, por defecto `horizontal`).

## Por qué existe esta spec

Las SPEC 01 y 03 eligieron carta vertical para ser fieles a las maquetas. En la práctica:

- Los nombres largos de compañía, sucursal o contacto se parten en varias líneas.
- Los reportes se imprimen y se ven mejor en horizontal.

Al implementarla se midió que en horizontal salen **más** páginas, no menos (la campaña 1207 pasa de 5 a 7). Se acepta: ver Decisiones y Riesgos.

Esta spec revierte esa decisión, pero no la cierra: la orientación queda en el `.env` para poder volver a vertical sin desplegar otra versión.

## Alcance

**Entra:**

- Variable `PDF_ORIENTACION` en `src/config/env.ts`, con los valores `horizontal` o `vertical` y `horizontal` por defecto. Un valor inválido hace que la app no arranque, con el error de zod.
- La misma variable aplica a los dos reportes: campaña y oportunidad.
- Aplica a todas las rutas que generan esos PDF: endpoint 4 (y el visor de la SPEC 04) y los adjuntos de los correos de los endpoints 1, 2, 3 y 5.
- `pdfTrackingCampania` y `pdfTrackingOportunidad` reciben la orientación como tercer parámetro, con `'landscape'` por defecto.
- El ancho útil (`ANCHO`) se calcula en cada llamada según la orientación, en lugar de ser una constante del módulo.
- Las tarjetas, la barra y el panel ya se reparten el ancho útil. En las tablas, el ancho extra lo toma la columna flexible (`'*'`): Compañía en campaña, y Sucursal o Contacto en oportunidad. Las columnas de ancho fijo no cambian.
- `CampaniasService` y `OportunidadesService` leen `PDF_ORIENTACION` de `ConfigService` y la pasan a los PDF.
- Pruebas: `src/config/env.spec.ts` (nuevo), `src/common/pdf.spec.ts` y las de los dos servicios.
- `.env.example` y `README.md` documentan la variable. El README deja de decir "carta vertical".

**Fuera de alcance (para specs futuras):**

- Una variable por reporte (`PDF_ORIENTACION_CAMPANIA`, `PDF_ORIENTACION_OPORTUNIDAD`).
- Elegir la orientación por parámetro en la URL o desde el visor.
- Agregar, quitar o reacomodar columnas para aprovechar el ancho horizontal.
- Recalcular los anchos fijos de las columnas.
- Cambiar el tamaño de hoja (carta) o los márgenes.
- Cambios en los Excel.
- Quitar la opción `orientacion` de `generarPdf`.

## Modelo de datos

Variable nueva en `envSchema` (`src/config/env.ts`):

```ts
/** Orientación de los PDF de campaña y de oportunidad (carta). */
PDF_ORIENTACION: z.enum(['horizontal', 'vertical']).default('horizontal'),
```

Traducción al valor de pdfmake. Vive en `src/common/pdf.ts`, junto al tipo `Orientacion` que ya existe:

```ts
// 'horizontal' → 'landscape', 'vertical' → 'portrait'
export const orientacionPdf = (valor: 'horizontal' | 'vertical'): Orientacion => …
```

Firmas de los PDF (tercer parámetro nuevo; los dos primeros no cambian):

```ts
pdfTrackingCampania(r: ReporteCampania, ahora = new Date(), orientacion: Orientacion = 'landscape')
pdfTrackingOportunidad(r: ReporteOportunidad, ahora = new Date(), orientacion: Orientacion = 'landscape')
```

Anchos útiles con los márgenes actuales de 36 pt:

| Orientación | Hoja (pt) | `MediaBox` | Ancho útil |
| --- | --- | --- | --- |
| `horizontal` | 792 × 612 | `[0 0 792 612]` | 720 pt |
| `vertical` | 612 × 792 | `[0 0 612 792]` | 540 pt |

## Plan de implementación

1. **Variable de entorno.** Agregar `PDF_ORIENTACION` a `envSchema` y la función `orientacionPdf` a `src/common/pdf.ts`. Crear `src/config/env.spec.ts` con tres pruebas: sin la variable da `horizontal`, `vertical` se acepta y `apaisado` hace fallar `validarEnv`. Agregar la variable comentada a `.env.example`. Nada la usa todavía, así que los PDF siguen igual.
2. **PDF de campaña.** En `tracking-campania.pdf.ts`, cambiar la constante `ANCHO` por `anchoUtil(orientacion)` calculado en cada llamada, y pasarlo a `cuerpo`. Agregar el tercer parámetro y pasarlo a `generarPdf`. En `pdf.spec.ts`, la muestra de campaña sin orientación sale `[0 0 792 612]`, y con `'portrait'` sale `[0 0 612 792]`. Ajustar las pruebas que hoy exigen `CARTA_VERTICAL`.
3. **PDF de oportunidad.** Lo mismo en `tracking-oportunidad.pdf.ts`: `ANCHO` por llamada, pasado a `seccion`, y el tercer parámetro. Mismas pruebas de `MediaBox` en `pdf.spec.ts`.
4. **Servicios.** `CampaniasService` (`pdf` y los dos envíos) y `OportunidadesService` (el envío con adjuntos) pasan `orientacionPdf(config.get('PDF_ORIENTACION'))`. En `campanias.service.spec.ts`, ajustar `toHaveBeenLastCalledWith` al nuevo argumento. En cada spec de servicio, agregar una prueba: con `PDF_ORIENTACION=vertical` el PDF se pide con `'portrait'`.
5. **README.** Documentar `PDF_ORIENTACION` en "Configuración". En "Cambios respecto a CRECE" y "Reportes PDF", cambiar "carta vertical" por "carta horizontal por defecto, configurable con `PDF_ORIENTACION`".

## Criterios de aceptación

- [ ] Sin `PDF_ORIENTACION` en el `.env`, el PDF de campaña y el de oportunidad tienen `MediaBox [0 0 792 612]`. Lo comprueba `pdf.spec.ts`.
- [ ] Con orientación `'portrait'`, los dos PDF tienen `MediaBox [0 0 612 792]`. Lo comprueba `pdf.spec.ts`.
- [ ] `validarEnv` sin la variable devuelve `PDF_ORIENTACION: 'horizontal'`, y con `vertical` devuelve `'vertical'`. Lo comprueba `env.spec.ts`.
- [ ] Con `PDF_ORIENTACION=apaisado` la app no arranca, y el error menciona `PDF_ORIENTACION`.
- [ ] Con `PDF_ORIENTACION=vertical`, `CampaniasService.pdf` y `OportunidadesService` llaman a sus PDF con `'portrait'`. Lo comprueban sus specs.
- [ ] Con la app corriendo sin la variable, el visor (`/`) con la campaña 1207 muestra el PDF en horizontal.
- [ ] Al reiniciar con `PDF_ORIENTACION=vertical`, la misma campaña sale en vertical, igual que antes de esta spec.
- [ ] `PDF_MUESTRA=1 npm test` genera `var/pdf/campania-muestra.pdf` y `var/pdf/oportunidad-muestra.pdf` en horizontal. Las tarjetas, la barra con su panel y la tabla ocupan todo el ancho, sin salirse del margen.
- [ ] En la muestra horizontal, la columna Compañía (campaña) y la columna Sucursal (oportunidad) son más anchas que en vertical. Los anchos de Guía, Orden, Recolec., Entrega y Días no cambian.
- [ ] En horizontal salen más páginas que en vertical y se acepta. No hay prueba que lo limite.
- [ ] Las rutas, los nombres de archivo de los adjuntos y los Excel no cambian.
- [ ] `npm run lint` no agrega avisos nuevos, y `npm test` no agrega fallos nuevos. La prueba de `api-key.guard.spec.ts` ya fallaba antes.
- [ ] `.env.example` y el README documentan `PDF_ORIENTACION` con sus dos valores y el valor por defecto.

## Decisiones

- **Sí:** orientación configurable por variable de entorno. Se cambia en el `.env` del servidor y un reinicio basta, sin construir otra imagen.
- **No:** fija en horizontal. Era la recomendación, pero se descartó para poder volver a vertical sin desplegar.
- **No:** parámetro en la URL. Solo serviría al endpoint 4; los correos necesitarían otro mecanismo.
- **Sí:** una sola variable, `PDF_ORIENTACION`, para los dos reportes. Es más simple, y los dos reportes comparten el mismo diseño.
- **No:** una variable por reporte. Se descartó por simplicidad; queda fuera de alcance si algún día hace falta.
- **Sí:** valores `horizontal` y `vertical`, en español como el resto del proyecto. Se traducen a `landscape` y `portrait` en un solo lugar (`orientacionPdf`).
- **Sí:** `horizontal` por defecto. Al desplegar, el cambio se ve sin tocar el `.env` del servidor.
- **Sí:** un valor inválido detiene el arranque (zod). El error se ve al desplegar, no en el PDF que recibe un cliente.
- **Sí:** el ancho extra lo toma la columna flexible. Es justo la columna que hoy se parte en varias líneas, y no hay que recalcular los anchos fijos, que se ajustaron a mano en las SPEC 01 y 03 (p. ej. Guía de 58 pt para 12 dígitos de Roboto Mono).
- **No:** escalar todas las columnas, porque obligaría a revisar cada ancho fijo. **No:** agregar columnas, porque eso es rediseño.
- **Sí:** conservar `orientacion` en `generarPdf`. La vertical sigue siendo una opción válida.
- **Sí:** tercer parámetro en `pdfTrackingCampania` y `pdfTrackingOportunidad`, con valor por defecto. Las llamadas actuales de las pruebas, `(r, AHORA)`, siguen funcionando.
- **No:** que los PDF lean `process.env` directo. Se mantienen como funciones puras y la configuración entra por los servicios, igual que `OPORTUNIDADES_VALIDAR_ESTADO_TERMINADO`.
- **Sí:** se revierte la decisión de carta vertical de las SPEC 01 y 03, por dos motivos: los nombres largos se parten, y los reportes se imprimen y se ven mejor en horizontal.
- **No:** "menos páginas" como motivo. Era el tercero, pero la medición lo desmintió: las filas ya ocupan dos líneas y la hoja horizontal es 180 pt más baja. Horizontal da entre 20 y 40 % más páginas (30 órdenes: 3 contra 2; 300 órdenes: 21 contra 17; campaña 1207: 7 contra 5). Se acepta.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| En horizontal, la columna flexible queda muy ancha y las filas se ven vacías | Es lo acordado. Si se ve mal, una spec futura reacomoda columnas. Se revisa con `PDF_MUESTRA=1`. |
| El panel de pendientes o de atención (40 % del ancho) se ve demasiado ancho en horizontal | Las tarjetas, la barra y el panel ya se reparten el ancho útil. Se revisa en la muestra; cambiar la proporción queda fuera de alcance. |
| Quien recibe el correo espera la hoja vertical | Solo cambia la presentación del adjunto. Para volver basta con `PDF_ORIENTACION=vertical` y reiniciar. |
| En horizontal salen entre 20 y 40 % más páginas | Se acepta. Si molesta, `PDF_ORIENTACION=vertical`, o una spec futura que compacte las filas a una línea aprovechando el ancho. |
| Alguien escribe `landscape` en el `.env` | La app no arranca y zod indica los valores válidos (`horizontal`, `vertical`). |
| El servidor con Docker Compose no tiene la variable | Toma `horizontal` por defecto. `deploy/docker-compose.yml` ya pasa todo el `.env` y no cambia. |

## Lo que **no** entra en esta spec

- Una variable por reporte.
- Orientación por URL o desde el visor.
- Reacomodar, agregar o redimensionar columnas fijas.
- Otro tamaño de hoja o márgenes.
- Cambios en los Excel.
