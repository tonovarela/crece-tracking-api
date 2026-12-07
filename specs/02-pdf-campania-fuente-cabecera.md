# SPEC 02 — PDF de campaña con la tipografía y la cabecera del de oportunidad

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-07
> **Objetivo:** Llevar al PDF de tracking de campaña la tipografía monoespaciada y los elementos de cabecera del PDF de oportunidad, sin cambiar su cuerpo.

## Por qué existe esta spec

La SPEC 01 rediseñó el PDF de oportunidad y, a propósito, dejó intacto el de campaña. Esta spec iguala solo lo que se nota al ver los dos reportes juntos: la fuente de los números y fechas, y la cabecera. Al cuerpo del reporte de campaña no se le aplica la propuesta visual, porque sus datos son otros y no tienen fecha programada.

## Alcance

**Entra:**

- "Corte al {fecha larga}" bajo el logo, en lugar de solo la fecha, como en oportunidad.
- Línea de datos bajo el título, con el mismo estilo que oportunidad (etiqueta en gris y valor en negritas, sin puntos separadores): `Campaña {id_campania}      Órdenes {N}`.
- Roboto Mono en las columnas Orden, Guía, Recolección y Entrega de la tabla "Detalle de órdenes".
- La columna Orden pasa de 48 a 62 pt, tomando el espacio de Compañía, para que los números de orden reales quepan en Roboto Mono.
- Campo `id_campania` en `ReporteCampania`, lleno en `CampaniasService.armarReporte`.
- Pruebas y PDF de muestra de campaña.
- Actualizar la sección "Reportes PDF" del README.

**Fuera de alcance (para specs futuras):**

- Cualquier cambio al cuerpo: tarjetas, dona, barra de avance, barras por paquetería, columnas y orden de la tabla, títulos de sección y tamaños de letra.
- Orientación de la hoja: sigue en carta horizontal.
- Formato de fechas: sigue `dd-MM-yyyy`, tal como lo entrega el `FORMAT` de la consulta.
- Mostrar la tienda de la campaña en la cabecera. Requeriría consultar `Campania` también en el endpoint 4.
- Cambios a SQL, al Excel o al cuerpo del correo de campaña.

## Modelo de datos

```ts
// src/campanias/campania.types.ts
export interface ReporteCampania {
  id_campania: number; // nuevo: lo recibe armarReporte(id)
  nombre: string;
  detalle: OrdenCampaniaRow[];
  resumen: ResumenCampaniaRow[];
}
```

- **Órdenes `{N}` en la cabecera:** es el mismo número que la tarjeta "Órdenes" del cuerpo, la suma de `resumen[].Total`. Así cabecera y tarjeta nunca difieren.
- **Texto monoespaciado:** el helper `mono` que hoy es local en `src/oportunidades/tracking-oportunidad.pdf.ts` pasa a `src/common/pdf.ts` como `textoMono(valor)`, que devuelve `{ text, font: 'RobotoMono' }`. Lo usan los dos reportes.

No hay consultas nuevas ni columnas nuevas.

## Plan de implementación

1. **`id_campania` en el reporte.** Agregar el campo a `ReporteCampania` y llenarlo en `CampaniasService.armarReporte(id)`. Actualizar los fixtures de `pdf.spec.ts` y `campanias.service.spec.ts`. Prueba: `npx vitest run src/campanias src/common` pasa.
2. **`textoMono` compartido.** Mover el helper `mono` de oportunidad a `src/common/pdf.ts` como `textoMono` y usarlo desde `tracking-oportunidad.pdf.ts`. El PDF de oportunidad no cambia.
3. **Cabecera de campaña.** En `pdfTrackingCampania`, pasar a `generarPdf` las opciones `datos: [['Campaña', String(id_campania)], ['Órdenes', String(total)]]` y `leyendaFecha: (f) => `Corte al ${f}``. No se pasa `orientacion`, así que la hoja sigue horizontal.
4. **Fuente de la tabla.** En las columnas Orden, Guía, Recolección y Entrega, envolver el valor con `textoMono`. Títulos y alineación de las columnas no cambian. Orden pasa a 62 pt y Compañía (`*`) absorbe la diferencia; los demás anchos no cambian.
5. **Pruebas, muestra y README.**
   - Agregar a `pdf.spec.ts` un fixture de campaña con 30 órdenes. Con `PDF_MUESTRA=1`, la prueba escribe `var/pdf/campania-muestra.pdf`.
   - Agregar una prueba que confirme que el PDF de campaña sigue en carta horizontal y contiene la fuente RobotoMono.
   - Actualizar el párrafo "Campaña" de la sección "Reportes PDF" del README.

## Criterios de aceptación

- [ ] El PDF de campaña sigue siendo carta horizontal (`MediaBox [0 0 792 612]`).
- [ ] La cabecera muestra "Corte al {fecha}" bajo el logo.
- [ ] Bajo el título aparece "Campaña {id}" y "Órdenes {N}", con los valores en negritas y sin puntos separadores.
- [ ] El valor de "Órdenes" en la cabecera es igual al de la tarjeta "Órdenes" del cuerpo.
- [ ] En la tabla, número de orden, número de guía, recolección y entrega se ven en Roboto Mono; Compañía, BillTo, Paquetería, Estado y Recibió siguen en Roboto.
- [ ] Las fechas de la tabla conservan el formato `dd-MM-yyyy` (p. ej. `01-12-2026`).
- [ ] Con un número de orden real de 11 caracteres (p. ej. `011_1594139`), la celda Orden ocupa una sola línea.
- [ ] Tarjetas, dona, barra de avance, barras por paquetería y las columnas de la tabla (títulos, orden y anchos, salvo Orden y Compañía) son las mismas que antes. Se comprueba comparando `var/pdf/campania-muestra.pdf` contra uno generado con el código de la SPEC 01.
- [ ] El PDF de oportunidad no cambia: `var/pdf/oportunidad-muestra.pdf` se renderiza igual que antes del paso 2.
- [ ] `PDF_MUESTRA=1 npm test` deja `var/pdf/campania-muestra.pdf`.
- [ ] Las pruebas de `src/common/pdf.spec.ts`, `src/campanias/campanias.service.spec.ts` y `src/oportunidades/puntualidad.spec.ts` pasan, y `npm run lint` no reporta advertencias en los archivos tocados.
- [ ] La sección "Reportes PDF" del README describe la cabecera y la fuente de campaña.

## Decisiones

- **Sí:** solo fuente y cabecera; el cuerpo queda igual. Así lo pidió el usuario y evita rediseñar sin una maqueta de campaña.
- **No:** aplicar la propuesta visual completa (tarjetas redondeadas, panel, pastillas). Campaña no tiene fecha programada, y sin maqueta habría que inventar el diseño.
- **Sí:** Roboto Mono en Orden, Guía, Recolección y Entrega. Son los equivalentes a "guía y fechas" de oportunidad.
- **Sí:** Orden de 48 a 62 pt (decidido al implementar). Con los datos reales (`011_1594139`), el número se partía en dos líneas, cada fila quedaba al doble de alto y la campaña 1207 pasaba a 7 páginas.
- **No:** quitar Mono de Orden. Sería menos coherente con oportunidad.
- **No:** Mono más pequeña solo en Orden. Se vería desigual en la fila.
- **No:** cambiar la escala tipográfica (títulos de 9 pt). Cuenta como cambio de cuerpo.
- **Sí:** cabecera "Campaña {id}" y "Órdenes {N}". Son datos que ya se tienen, sin consultas nuevas.
- **No:** "Tienda {id}" en la cabecera. El endpoint 4 tendría que consultar `Campania`.
- **No:** solo "Corte al", sin línea de datos. Quedaría menos parecido a oportunidad.
- **Sí:** "Órdenes" en la cabecera es la suma del resumen, igual que la tarjeta. Así no se contradicen (el detalle excluye el estado 2 y el resumen no).
- **Sí:** carta horizontal. La tabla de 9 columnas y la dona no se reacomodan.
- **No:** carta vertical. Sería un rediseño del cuerpo.
- **Sí:** fechas `dd-MM-yyyy` tal como vienen de SQL.
- **No:** convertirlas a `dd-mm-yy`. Habría que parsear texto, y el formato no forma parte de lo pedido.
- **Sí:** `textoMono` en `src/common/pdf.ts`. Un solo helper para los dos reportes.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La SPEC 01 está implementada pero sin commit en la rama `spec-01-pdf-oportunidad-propuesta`; esta spec depende de `leyendaFecha`, del estilo de `datos` y de Roboto Mono | Hacer commit (y merge) de la SPEC 01 antes de crear la rama de esta spec. |
| Roboto Mono es más ancha que Roboto; un número de guía o de orden largo podría partirse en dos líneas | Guía (72 pt) admite 12 dígitos: a 7.5 pt miden 54 pt. Orden se amplió a 62 pt, que admite 12 caracteres (54 pt más el relleno). Verificado con la campaña 1207 real. |
| Mover `mono` a `pdf.ts` altera sin querer el PDF de oportunidad | Criterio explícito: comparar el render de `oportunidad-muestra.pdf` antes y después del paso 2. |
| Las pruebas de `api-key.guard.spec.ts` y la e2e de 401 fallan desde antes (guard desactivado) | Fuera de alcance. Los criterios nombran las pruebas que sí cubren esta spec. |

## Lo que **no** entra en esta spec

- Rediseño del cuerpo del PDF de campaña (tarjetas, gráficas, tabla).
- Carta vertical.
- Cambio de formato de fechas.
- Tienda en la cabecera.
- Cambios a SQL, al Excel o al correo.

Cada uno de esos, si llega, va en su propia spec.
