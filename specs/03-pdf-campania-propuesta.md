# SPEC 03 — PDF de tracking de campaña según la propuesta visual

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-07
> **Objetivo:** Rediseñar el PDF de tracking de campaña para que se parezca lo más posible a `references/campaña.png`.

## Por qué existe esta spec

La SPEC 02 solo le llevó al PDF de campaña la tipografía y la cabecera del de oportunidad, y dejó el cuerpo igual porque no había maqueta. Ahora sí la hay: `references/campaña.png`. Esa maqueta cambia todo el cuerpo:

- tarjetas con notas de contexto;
- una sola barra de avance;
- un panel de "Pendientes de entrega";
- una tabla que dice, por orden, cuántos días lleva desde la recolección.

Como en la SPEC 01, calcular los días exige fechas reales y hoy la consulta `tracking` solo devuelve texto (`FORMAT(..., 'dd-MM-yyyy')`).

Esta spec revierte dos decisiones de la SPEC 02: la hoja pasa a **carta vertical** y la cifra "Órdenes" de la cabecera sale del **detalle**, ya no de la suma de `resumen`.

## Alcance

**Entra:**

- Hoja carta **vertical** para el PDF de campaña.
- Cabecera con tres datos: `Campaña {id}`, `Órdenes {N}` y `Recolección {fecha o rango}`, con "Corte al {fecha larga}" bajo el logo.
- Fila de 4 tarjetas: Órdenes, Entregadas, En tránsito e Incidencias. La de En tránsito lleva fondo ámbar si es mayor que 0 y la de Incidencias, fondo rojo si es mayor que 0.
- Barra "Avance de entrega" 100 % apilada, con "Base: N órdenes" y una leyenda de conteo, porcentaje y etiqueta por segmento.
- Panel "Pendientes de entrega" en ámbar a la derecha de la barra, oculto cuando no hay pendientes.
- Tabla "Detalle de órdenes" con las columnas Estado, Compañía, Guía, Orden, Recolec., Entrega · Recibió y Días, con todas las órdenes y los pendientes primero.
- Columnas de fecha sin formato (`DATE`) en la consulta `tracking`.
- Todas las cifras (cabecera, tarjetas, barra, panel y tabla) se calculan desde las filas de `detalle`.
- Módulo puro `src/campanias/avance-campania.ts` con su prueba.
- Las utilidades de fecha de `puntualidad.ts` pasan a `src/common/fechas.ts`.
- Componentes nuevos en `src/common/pdf.ts`: tono ámbar para tarjeta y pastilla, y panel de pendientes.
- Pruebas, PDF de muestra y la sección "Reportes PDF" del README.

**Fuera de alcance (para specs futuras):**

- Cambios al Excel (`tracking-campania.xlsx.ts`) y al cuerpo HTML del correo (`reporte-campania.mail.ts`). El Excel sigue usando las columnas de texto.
- Quitar la consulta `resumen` o dejar de llamarla. Se sigue consultando aunque el PDF ya no la use.
- Cambiar la regla de cierre (`CAMPANIAS_ESTADOS_ENTREGADO`) del endpoint 5.
- Días hábiles o calendarios de días festivos.
- Mostrar la tienda de la campaña en la cabecera.
- Cambios al PDF de oportunidad más allá de importar las fechas desde su nueva ubicación.

## Modelo de datos

### Columnas nuevas en la consulta `tracking` (`campanias.repository.ts`)

Se agregan sin quitar ninguna de las existentes, en las dos ramas del `union`:

```sql
-- rama con guía
CAST(a.fecha_recoleccion       AS date) fechaRecoleccion,
CAST(a.fecha_entregaPaqueteria AS date) fechaEntrega,

-- rama sin guía (guia_generada = 0)
CAST(NULL AS date) fechaRecoleccion,
CAST(NULL AS date) fechaEntrega,
```

```ts
// campania.types.ts: se agregan a OrdenCampaniaRow
fechaRecoleccion: Date | null;
fechaEntrega: Date | null;
```

### Fechas compartidas (`src/common/fechas.ts`, nuevo)

`hoyEnCdmx`, `diferenciaDias` y `formatoFechaCorta` se mueven sin cambios desde `src/oportunidades/puntualidad.ts`, que pasa a importarlas desde aquí. Se agrega `formatoFechaLarga(fecha)` → `dd-mm-yyyy` para la cabecera. `nombrePaqueteria` también deja `puntualidad.ts` y pasa a `src/common/pdf.ts`, porque la usan los dos reportes.

### Clasificación de una orden (`src/campanias/avance-campania.ts`, nuevo)

Es un módulo puro, sin pdfmake. Los nombres de las funciones no están fijos.

```ts
type GrupoCampania =
  | 'entregada'   // esEntregado(descripcionEstado)
  | 'incidencia'  // esIncidencia(descripcionEstado)
  | 'transito'    // descripción normalizada 'en transito'
  | 'otro';       // sin guía, Empacado, Recogió, Enviado, etc.

interface OrdenClasificada {
  orden: OrdenCampaniaRow;
  grupo: GrupoCampania;
  pastilla: { texto: string; tono: 'verde' | 'ambar' | 'rojo' | 'gris' };
  subestado: string;
  paqueteria: string;            // nombrePaqueteria(); '' si no tiene guía
  dias: { valor: number; contando: boolean } | null;
  pendiente: boolean;            // grupo !== 'entregada'
}
```

### Reglas

- **Hoy** es la fecha calendario en `America/Mexico_City`. Todos los días son **naturales**. `pdfTrackingCampania` recibe `ahora` opcional, como `pdfTrackingOportunidad`.
- **Grupo:** la incidencia se revisa antes que el tránsito. Si una descripción dijera las dos cosas, gana incidencia.
- **Pastilla y subestado:**
  - entregada → "Entregada", verde; subestado "Sin incidencia";
  - en tránsito → "En tránsito", ámbar, con punto; subestado "Sin incidencia";
  - incidencia → "Incidencia", roja; el subestado es la `descripcionEstado` original;
  - otro → la `descripcionEstado` original, gris; el subestado es "Sin guía" si `numero_guia` está vacío, o "Sin incidencia" si lo tiene.
- **Días:**
  - entregada → `fechaEntrega − fechaRecoleccion`;
  - no entregada → `hoy − fechaRecoleccion`, con la leyenda "y contando";
  - si falta la fecha necesaria → `null`, que se muestra como "—".
- **Rango de días** (`rangoDias(valores)`): con un solo valor distinto, "2 días" (o "1 día"); con varios, "1–3 días"; sin valores, `null`.
- **Cabecera:** `Órdenes` es `detalle.length`. `Recolección` muestra una sola fecha `dd-mm-yyyy` si todas las órdenes con fecha coinciden, "dd-mm-yyyy – dd-mm-yyyy" (mínima y máxima) si varían, y no aparece si ninguna tiene fecha.
- **Tarjetas** (`total` = `detalle.length`):
  - Órdenes: el valor es `total`. La nota son las 3 paqueterías con más órdenes, como "FedEx 20 · DHL 10", y "Otras N" si hay más. Las órdenes sin guía se cuentan al final como "Sin guía N".
  - Entregadas: el valor es el número de entregadas y su porcentaje sobre `total`. La nota es "Tardaron {rango} en llegar" con los días de las entregadas. Si no hay rango, "Ninguna entregada aún" (con 0) o "Sin fechas de entrega".
  - En tránsito: el valor es el número de órdenes en tránsito y su porcentaje. La nota es "{rango} desde recolección", o "Ninguna en tránsito" con 0. Lleva fondo ámbar si es mayor que 0.
  - Incidencias: el valor es el número de órdenes con incidencia; el porcentaje solo aparece si es mayor que 0. La nota es "Ninguna reportada" con 0, o "Ver detalle de órdenes". Lleva fondo rojo si es mayor que 0.
- **Barra de avance:** tiene estos segmentos, en este orden:
  - entregadas (verde);
  - en tránsito (ámbar);
  - con incidencia (rojo);
  - otros (gris).

  La barra omite los segmentos en 0 y siempre suma `total`. La leyenda siempre muestra Entregadas, En tránsito y Con incidencia, aunque sean 0 (como "0 0%" en la maqueta). "Otros" solo aparece si es mayor que 0.
- **Panel "Pendientes de entrega"** (pendientes = todas las órdenes no entregadas):
  - En el encabezado van un icono de reloj, "PENDIENTES DE ENTREGA" y "N órdenes" (o "1 orden").
  - El titular es "{rango} desde la recolección", con los días de los pendientes que tienen fecha de recolección. Si ninguno tiene fecha, "Sin fecha de recolección".
  - La línea secundaria dice "Las N entregadas tardaron {rango}" (se omite si no hay rango), y luego, separado con " · ", los pendientes por paquetería en orden alfabético, como "DHL 3 · FedEx 5". Los que no tienen guía aparecen como "Sin guía N".
  - Las pastillas ámbar agrupan los pendientes por `company`, de más a menos órdenes y, en empate, por nombre. Se muestran hasta 3 y, si hay más, una pastilla "+N más".
  - **Nombre de cada pastilla:** si todas las compañías pendientes empiezan con la misma palabra (sin contar mayúsculas ni acentos) y les queda texto después, esa palabra se quita y la siguiente letra pasa a mayúscula ("Llantera del Bajío" → "Del Bajío"). Si no, va el nombre completo. Sin compañía, "Sin compañía".
  - Sin pendientes, el panel no se dibuja y la barra ocupa todo el ancho.
- **Orden de la tabla:**
  1. incidencias;
  2. en tránsito, de más a menos días (sin días al final);
  3. otros;
  4. entregadas.

  Los empates se ordenan por `company` y luego por `numero_orden`. La nota a la derecha del título dice "Pendientes primero · N órdenes".
- **Celdas de la tabla:**
  - Estado: la pastilla y debajo el subestado en gris.
  - Compañía: `company` en negritas y debajo "BillTo {billTo}" en gris.
  - Guía: `numero_guia` en Roboto Mono y debajo la paquetería en gris. Sin guía, "—".
  - Orden: `numero_orden` en Roboto Mono.
  - Recolec.: `dd-mm-yy` en Roboto Mono, o "—".
  - Entrega · Recibió: en las entregadas, la fecha `dd-mm-yy` en Roboto Mono y debajo `recibio` (o "—"). En las demás, "Sin entregar" en ámbar y negritas, y debajo "—".
  - Días: "N d" alineado a la derecha. Si está contando, va en ámbar y negritas con "y contando" debajo. Sin días, "—".

### Piezas de `src/common/pdf.ts`

- `COLOR` suma los tonos ámbar de la maqueta: fondo de la tarjeta y del panel, borde del panel, fondo de la pastilla y texto. Los valores hex exactos se toman de `references/campaña.png` al implementar.
- `TonoPastilla` suma `'ambar'`.
- `TarjetaIndicador.acento` acepta también el tono: `boolean | 'rojo' | 'ambar'`, donde `true` sigue siendo rojo. El PDF de oportunidad no cambia.
- Componente nuevo `panelPendientes` (caja ámbar con icono de reloj, encabezado con conteo, titular, línea secundaria y fila de pastillas). `panelAtencion` no cambia.
- La leyenda de `barraConConteo` puede mostrar segmentos en 0 cuando se le pide. Su comportamiento por defecto no cambia.

## Plan de implementación

1. **Fechas sin formato.** Agregar `fechaRecoleccion` y `fechaEntrega` a las dos ramas de `tracking` y a `OrdenCampaniaRow`. Comparar con `Orden::trackingPorCampania` del DAO de CRECE (`app/Http/DAO/Orden.php`): solo se agregan columnas. Actualizar los fixtures de `campanias.service.spec.ts` y `pdf.spec.ts`. Prueba: `npm test` pasa y el Excel no cambia.
2. **`src/common/fechas.ts`.** Mover `hoyEnCdmx`, `diferenciaDias` y `formatoFechaCorta`, agregar `formatoFechaLarga` y mover `nombrePaqueteria` a `pdf.ts`. `puntualidad.ts` y `tracking-oportunidad.pdf.ts` importan desde ahí. Prueba: `puntualidad.spec.ts` pasa sin cambios en sus expectativas.
3. **Módulo `avance-campania.ts`.** Clasificación, días, rango de días, cabecera, tarjetas, segmentos, panel (incluido el nombre corto de las pastillas) y orden de tabla, con `hoy` inyectable. Agregar `avance-campania.spec.ts` con un caso por regla, incluidas las fechas nulas, las órdenes sin guía y el prefijo común. Todavía no lo usa nadie.
4. **Componentes en `pdf.ts`.** Agregar el tono ámbar, el acento con tono, `panelPendientes` y la opción de leyenda con ceros. Prueba: el PDF de oportunidad se renderiza igual que antes.
5. **Rediseño de `tracking-campania.pdf.ts`.** Carta vertical, cabecera con los tres datos, tarjetas, barra con panel y tabla, usando el paso 3. Se quitan la dona y las barras por paquetería. Sin órdenes, el PDF se genera sin error con el texto "Sin órdenes".
6. **Pruebas, muestra y README.**
   - El fixture `campaniaMuestra` agrega las fechas DATE (recolección 2026-12-01, entrega 2026-12-03). El PDF se genera con `ahora` = 2026-12-07 y, con `PDF_MUESTRA=1`, escribe `var/pdf/campania-muestra.pdf`.
   - Las pruebas que exigían carta horizontal pasan a exigir carta vertical (`MediaBox [0 0 612 792]`).
   - Actualizar el párrafo "Campaña" de la sección "Reportes PDF" del README.

## Criterios de aceptación

- [ ] `npm test` y `npm run lint` pasan. Las fallas previas de `api-key.guard.spec.ts` y de la e2e de 401 no cuentan.
- [ ] El PDF de campaña es carta vertical (`MediaBox [0 0 612 792]`).
- [ ] Con el fixture de muestra (`ahora` = 2026-12-07), la cabecera muestra "Campaña 31", "Órdenes 30" y "Recolección 01-12-2026", y "Corte al 7 de diciembre de 2026" bajo el logo.
- [ ] Con el mismo fixture, las tarjetas muestran: Órdenes 30 con "FedEx 20 · DHL 10"; Entregadas 22 73.3 % con "Tardaron 2 días en llegar"; En tránsito 8 26.7 % con "6 días desde recolección" y fondo ámbar; Incidencias 0 con "Ninguna reportada" y sin fondo de color.
- [ ] La barra tiene 2 segmentos (22 y 8), el texto "Base: 30 órdenes" y una leyenda con 73.3 %, 26.7 % y "0 0 %" para Con incidencia.
- [ ] El panel muestra "8 órdenes", "6 días desde la recolección", "Las 22 entregadas tardaron 2 días · DHL 3 · FedEx 5" y las pastillas "Del Bajío 3", "Monterrey Centro 3" y "Puebla Sur 2".
- [ ] La tabla tiene las 30 órdenes. Las 8 en tránsito van primero, con la pastilla "En tránsito", "Sin incidencia", "Sin entregar", "6 d" y "y contando". La nota dice "Pendientes primero · 30 órdenes".
- [ ] Las entregadas muestran la fecha de entrega en `dd-mm-yy`, quién recibió y "2 d" sin "y contando".
- [ ] Número de orden, número de guía y fechas se ven en Roboto Mono. Una orden de 11 caracteres (`011_1594139`) y una guía de 12 dígitos ocupan una sola línea.
- [ ] Sin pendientes, el panel no aparece y la barra ocupa todo el ancho.
- [ ] Con más de 3 compañías pendientes, el panel muestra 3 pastillas y una "+N más".
- [ ] Si las compañías pendientes no comparten la primera palabra, las pastillas llevan el nombre completo.
- [ ] Con órdenes de recolección en días distintos, las notas muestran un rango ("5–6 días") y la cabecera "Recolección dd-mm-yyyy – dd-mm-yyyy".
- [ ] Una orden sin guía aparece con pastilla gris y su descripción de estado, el subestado "Sin guía", "—" en Guía, Recolec. y Días, y cuenta en el panel como "Sin guía N". La barra agrega el segmento gris "Otros".
- [ ] Una orden con incidencia tiene la pastilla roja "Incidencia", va primero en la tabla, cuenta como pendiente y pone la tarjeta Incidencias con fondo rojo.
- [ ] Órdenes con `fechaRecoleccion` o `fechaEntrega` nulas generan el PDF sin error y muestran "—" donde falta el dato.
- [ ] La consulta `tracking` solo agrega columnas respecto a la de CRECE, y el Excel generado es idéntico al de antes.
- [ ] El PDF de oportunidad no cambia: `var/pdf/oportunidad-muestra.pdf` se renderiza igual que antes del paso 2.
- [ ] `PDF_MUESTRA=1 npm test` deja `var/pdf/campania-muestra.pdf`. Comparado a ojo con `references/campaña.png`, tiene las mismas piezas en el mismo orden.
- [ ] La sección "Reportes PDF" del README describe el nuevo PDF de campaña.

## Decisiones

- **Sí:** carta vertical. Es lo más fiel a la maqueta y lo que usa oportunidad. Revierte la SPEC 02.
- **No:** carta horizontal. El diseño se estiraría y se alejaría de la maqueta.
- **Sí:** todas las cifras desde `detalle`, incluida "Órdenes" en la cabecera. Así tarjetas, barra, panel y tabla cuadran entre sí, como en la SPEC 01. Revierte la SPEC 02, que usaba la suma de `resumen` (incluye el estado 2).
- **No:** usar `resumen` para el PDF. Puede no cuadrar con la tabla.
- **Sí:** rango mín–máx cuando los días varían. Con días iguales se ve igual que la maqueta y no oculta extremos.
- **No:** promedio ni máximo. El promedio esconde los extremos y el máximo exagera.
- **Sí:** las pastillas quitan la primera palabra solo si todas las compañías pendientes la comparten. Reproduce la maqueta sin una lista fija de prefijos.
- **No:** nombre completo siempre, ni agrupar por BillTo.
- **Sí:** "pendiente" es todo lo no entregado: tránsito, incidencias, sin guía y otros estados. El panel habla de entregas pendientes, no solo de tránsito.
- **No:** solo en tránsito. Las órdenes sin guía o con incidencia quedarían fuera del panel.
- **Sí:** pastilla gris con la descripción de estado y segmento "Otros" solo si hay alguno. La barra siempre suma la base y las tarjetas de la maqueta no cambian.
- **No:** contar los otros estados como en tránsito. Mezclaría estados.
- **Sí:** columnas `DATE` nuevas en SQL y cálculo en TS, como en la SPEC 01.
- **No:** parsear el texto `dd-MM-yyyy`. Es frágil si cambia el formato.
- **Sí:** cabecera "Recolección" con una fecha, un rango o nada.
- **No:** solo la fecha más antigua. Ocultaría que hubo varias recolecciones.
- **Sí:** la tabla lista todas las órdenes, pendientes primero. "7 de 30" en la maqueta se toma como un recorte de la imagen, igual que en la SPEC 01.
- **No:** listar solo pendientes. Se perdería quién recibió lo entregado.
- **Sí:** fechas como la maqueta: `dd-mm-yy` en la tabla y `dd-mm-yyyy` en la cabecera, formateadas en TS. Revierte la SPEC 02, que dejaba el texto de SQL.
- **Sí:** módulo puro `avance-campania.ts` y fechas en `src/common/fechas.ts`. Se prueba sin pdfmake y campaña no importa desde `oportunidades/`.
- **No:** meter la lógica en `tracking-campania.pdf.ts`. Sería más difícil de probar.
- **Sí:** tarjeta En tránsito ámbar y tarjeta Incidencias roja cuando son mayores que 0.
- **Sí:** se quitan la dona y las barras por paquetería. No están en la maqueta; el desglose por paquetería queda en la nota de la tarjeta Órdenes y en el panel.
- **Sí:** incidencia antes que tránsito al clasificar. Una incidencia es lo más urgente.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `mssql` entrega los `DATE` a medianoche UTC; mezclarlos con "hoy" en CDMX puede desfasar un día | Se reutilizan `hoyEnCdmx` y `diferenciaDias` de la SPEC 01, que ya tienen prueba del cambio de día. |
| Agregar columnas a un `union` (sin `all`) podría cambiar qué filas se consideran duplicadas | Las columnas nuevas equivalen 1 a 1 a las de texto ya existentes, así que no cambian la deduplicación. El criterio del Excel idéntico lo confirma. |
| Mover las fechas y `nombrePaqueteria` altera sin querer el PDF de oportunidad | Se mueven sin cambios; `puntualidad.spec.ts` y el render de `oportunidad-muestra.pdf` lo confirman. |
| Los cambios en `indicadoresConAcento` o `barraConConteo` cambian el PDF de oportunidad | Las opciones nuevas tienen valores por defecto que conservan el resultado actual (`acento: true` sigue siendo rojo). |
| Nombres largos de compañía o de quien recibió en carta vertical | Se parten en dos líneas, como en la maqueta ("Llantera Monterrey Centro"). `dontBreakRows` evita filas cortadas entre páginas. Las pastillas del panel se recortan a una línea. |
| Campañas grandes (cientos de órdenes) generan muchas páginas en vertical | Se acepta: la tabla ya listaba todo. Encabezado de tabla repetido en cada página. |
| El proceso externo o quien recibe el correo espera la hoja horizontal | Solo cambia la presentación del adjunto; la ruta y el nombre del archivo no cambian. |

## Lo que **no** entra en esta spec

- Cambios al Excel o al cuerpo del correo de campaña.
- Retirar la consulta `resumen`.
- Cambiar la regla de cierre del endpoint 5.
- Días hábiles.
- Tienda en la cabecera.

Cada uno de esos, si llega, va en su propia spec.
