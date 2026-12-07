# SPEC 01 — PDF de tracking de oportunidad según la propuesta visual

> **Estado:** Aprobado
> **Depende de:** —
> **Fecha:** 2026-12-07
> **Objetivo:** Rediseñar el cuerpo del PDF de tracking de oportunidad para que se parezca lo más posible a `references/propuesta.png`.

## Por qué existe esta spec

El PDF actual (`src/oportunidades/tracking-oportunidad.pdf.ts`) lleva una dona por estado, barras por paquetería y una tabla plana con las fechas en texto. La propuesta lleva otras piezas:

- tarjetas con notas de contexto;
- una sola barra de puntualidad;
- un panel de "Requiere atención";
- una tabla que dice, por guía, cuántos días lleva y cuánto se desvió de la fecha programada.

Para calcular esos días hacen falta fechas reales. Hoy la consulta solo devuelve texto ya formateado (`dbo.fn_FechaFormateada`).

El PDF de campaña también se rediseñará, pero en otra spec (SPEC 02, sin escribir aún). Esta spec deja en `src/common/pdf.ts` las piezas reutilizables y **no debe cambiar cómo se ve el PDF de campaña**.

## Alcance

**Entra:**

- Hoja carta **vertical** para el PDF de oportunidad. El PDF de campaña sigue en carta horizontal.
- Encabezado del PDF de oportunidad con "Corte al {fecha larga}" bajo el logo, en lugar de solo la fecha.
- Fila de 4 tarjetas: Guías, Entregadas, A tiempo y Con atraso. La de atraso lleva fondo de color cuando es mayor que 0.
- Barra de puntualidad 100 % apilada, con "Base: N guías" y una leyenda de conteo, porcentaje y etiqueta por segmento.
- Panel "Requiere atención" a la derecha de la barra, oculto cuando no hay guías que lo ameriten.
- Tabla "Detalle de guías" con las columnas nuevas: Estado, Sucursal, Guía, Recolec., Program., Entrega · Recibió, Días y Vs. Prog.
- Pastillas de estado, fila con fondo rojo claro para las guías del panel y orden "incidencias primero".
- Tipografía Roboto Mono embebida para número de guía y fechas.
- Columnas de fecha sin formato (`DATE`) en las consultas `guiasCrece` y `guiasExternas`.
- Todas las cifras (tarjetas, barra, panel y tabla) se calculan desde las filas de detalle, no desde los SP.
- Guías externas con el mismo diseño, en su propia sección. Ahí "Sucursal" se sustituye por "Contacto" y "Program." usa `fecha_limite`.
- Pruebas unitarias de la clasificación y de los cálculos, y un PDF de muestra generado desde un fixture.

**Fuera de alcance (para specs futuras):**

- Rediseño del PDF de campaña (SPEC 02).
- Cambios al Excel (`tracking-oportunidad.xlsx.ts`) y al cuerpo HTML del correo (`tracking-oportunidad.mail.ts`).
- Quitar las consultas `resumenCrece`, `porcentajeCrece`, `resumenExterno` y `porcentajeExterno`, o los SP. Se siguen consultando aunque el PDF ya no los use.
- Días hábiles o calendarios de días festivos.
- Plan de cron para disparar los endpoints.

## Modelo de datos

### Columnas nuevas en las consultas (`oportunidades.repository.ts`)

Se agregan sin quitar ninguna de las existentes. El Excel sigue usando las columnas formateadas.

```sql
-- guiasCrece
CAST(a.fecha_recoleccion   AS date) fechaRecoleccion,
CAST(a.fecha_aprox_entrega AS date) fechaProgramada,
CAST(a.fecha_entrega       AS date) fechaEntrega,

-- guiasExternas
CAST(a.fecha_recoleccion AS date) fechaRecoleccion,
CAST(a.fecha_limite      AS date) fechaProgramada,
CAST(a.fecha_entrega     AS date) fechaEntrega,
```

```ts
// oportunidad.types.ts: se agregan a GuiaCreceRow y GuiaExternaRow
fechaRecoleccion: Date | null;
fechaProgramada: Date | null;
fechaEntrega: Date | null;
```

### Clasificación de una guía (`src/oportunidades/puntualidad.ts`, nuevo)

Es un módulo puro, sin pdfmake, para probarlo aislado. Los nombres de las funciones no están fijos.

```ts
type GrupoPuntualidad =
  | 'entregada-a-tiempo'   // descripcionEstado 'Entregado a tiempo'
  | 'entregada-atrasada'   // 'Entregado con atraso'
  | 'transito-a-tiempo'    // 'En transito'
  | 'transito-atrasada'    // 'En transito atrasado'
  | 'incidencia'           // la descripción contiene 'incidencia'
  | 'otro';                // Empacado, Recogió, Enviado, Cerrado, etc.

interface GuiaClasificada {
  grupo: GrupoPuntualidad;
  pastilla: { texto: 'A tiempo' | 'Atrasada' | 'Incidencia' | 'Pendiente'; tono: 'verde' | 'rojo' | 'gris' };
  subestado: string;            // 'Entregada' | 'En tránsito' | descripcionEstado original
  lugar: string;                // CRECE: nombreEmpresa · externas: nombreContacto
  tienda: string | null;        // CRECE: tienda · externas: null
  dias: { valor: number; contando: boolean } | null;
  vsProgramada: { dias: number; tipo: 'antes' | 'en fecha' | 'retraso' | 'faltan' } | null;
  requiereAtencion: boolean;    // transito-atrasada o incidencia
}
```

### Reglas

- **Hoy** es la fecha calendario en `America/Mexico_City`. Todos los días son **naturales**.
- **Días:**
  - entregada → `fechaEntrega − fechaRecoleccion`;
  - en tránsito → `hoy − fechaRecoleccion`, con la leyenda "y contando";
  - si falta la fecha necesaria → `null`, que se muestra como "—".
- **Vs. Prog.:**
  - entregada → `fechaEntrega − fechaProgramada`. Si es menor que 0 se muestra "−N d antes", si es 0 "0 d en fecha" y si es mayor que 0 "+N d retraso".
  - en tránsito → si `hoy > fechaProgramada` se muestra "+N d retraso". Si no, "faltan N d".
  - otros grupos, o sin fecha → "—".
- **Pastilla:**
  - entregada a tiempo y en tránsito a tiempo → "A tiempo", verde;
  - entregada atrasada y en tránsito atrasada → "Atrasada", roja;
  - incidencia → "Incidencia", roja;
  - otro → "Pendiente", gris.
- **Tarjetas** (`total` = número de guías de la sección):
  - Guías: el valor es `total`. La nota son las 3 paqueterías con más guías, como "FedEx 45 · DHL 4", y "Otras N" si hay más.
  - Entregadas: el valor es el número de entregadas y su porcentaje sobre `total`. La nota es "N sigue(n) en tránsito" y, si hay guías en otro estado, "· M en otros estados".
  - A tiempo: el valor es el porcentaje (entregadas a tiempo + en tránsito a tiempo) / `total`. La nota es "N de {total} guías".
  - Con atraso: el valor es (entregadas atrasadas + en tránsito atrasadas) y su porcentaje. La nota es "N entregadas · M en tránsito". Lleva fondo de color si el valor es mayor que 0.
- **Barra de puntualidad:** tiene los segmentos que se listan abajo, en ese orden. Los segmentos en 0 se omiten y la barra siempre suma `total`.
  - entregadas a tiempo (verde);
  - entregadas con atraso (ámbar);
  - en tránsito a tiempo (azul);
  - en tránsito atrasada (rojo);
  - incidencia y otros (gris).
- **Panel "Requiere atención":**
  - Entran las guías con `requiereAtencion`, de la que lleva más días de retraso a la que lleva menos.
  - Muestra hasta 3 y, si hay más, la línea "y N más".
  - Cada elemento lleva: lugar · Tienda N; paquetería, guía y "Programada {fecha}"; la pastilla "+N días de retraso" en rojo, o "Incidencia"; y la etiqueta "Sin confirmación de entrega".
  - En el encabezado van "REQUIERE ATENCIÓN" y "N guía(s)".
  - Sin guías, el panel no se dibuja y la barra ocupa todo el ancho.
- **Orden de la tabla:**
  1. `requiereAtencion`, de mayor a menor retraso;
  2. entregadas atrasadas;
  3. el resto, por `fechaProgramada` ascendente, y sin fecha al final.

  La nota a la derecha del título dice "Incidencias primero · N guías".
- **Fechas en el PDF:** se muestran como `dd-mm-yy` (p. ej. `18-11-26`) y se formatean en TS desde las columnas `Date`.

### Piezas de `src/common/pdf.ts`

- `generarPdf` recibe dos opciones nuevas: `orientacion: 'portrait' | 'landscape'` (por defecto `'landscape'`) y `leyendaFecha` (por defecto la fecha sola). Con los valores por defecto el PDF de campaña queda igual. El ancho útil se calcula según la orientación, en lugar de la constante `ANCHO_UTIL` fija.
- Se agregan componentes reutilizables por SPEC 02: `pastilla`, la variante de `indicadores` con fondo de acento, `barraApilada` con leyenda de conteo y porcentaje, `panelAtencion` y una `tablaDetalle` con fondo por fila. Las funciones actuales que usa campaña (`dona`, `barras`, `barraApilada`, `indicadores`, `tablaDetalle`) conservan su firma y su resultado.
- Fuente `RobotoMono`, con Regular y Bold, en `assets/fonts/`. Se registra en pdfmake. `setLocalAccessPolicy` permite también esa carpeta. La ruta se resuelve desde `import.meta.dirname`, de modo que sirve igual desde `src/` y desde `dist/`.
- Paleta: se agregan a `COLOR` los tonos de la propuesta: verde, ámbar, rojo, el fondo rojo claro de la tarjeta, la fila y el panel, y el azul de tránsito. Los valores hex exactos se toman de `references/propuesta.png` al implementar.

## Plan de implementación

1. **Fechas sin formato.** Agregar `fechaRecoleccion`, `fechaProgramada` y `fechaEntrega` a las dos consultas y a los tipos. Comparar con el DAO de CRECE (`app/Http/DAO/Oportunidad.php`): solo se agregan columnas. Actualizar los fixtures de las pruebas existentes. Prueba: `npm test` pasa y el Excel no cambia.
2. **Módulo `puntualidad.ts`.** Clasificación, días, vs. programada, tarjetas, segmentos de barra, selección del panel y orden de tabla, con `hoy` inyectable. Agregar `puntualidad.spec.ts` con un caso por regla, incluidas las fechas nulas y el cambio de día en CDMX. Todavía no lo usa nadie.
3. **Fuente monoespaciada.** Agregar los TTF de Roboto Mono (licencia Apache 2.0, con su archivo de licencia) en `assets/fonts/`, registrarlos y ampliar la política de acceso local. Prueba: `pdf.spec.ts` sigue pasando.
4. **Orientación y leyenda de fecha en `generarPdf`.** Agregar las opciones con valores por defecto que no cambien el PDF de campaña, y calcular el ancho útil según la orientación.
5. **Componentes nuevos en `pdf.ts`.** Pastilla, tarjeta con acento, barra con leyenda de conteo, panel de atención y tabla con fondo por fila. Se agregan sin cambiar los existentes.
6. **Rediseño de `tracking-oportunidad.pdf.ts`.** Armar una sección por tipo de guía con las piezas anteriores, en carta vertical y con "Corte al". Si hay CRECE y externas, cada una lleva título ("Envíos CRECE" / "Envíos externos") y externas empieza en página nueva. Si hay una sola, no lleva título. Sin guías se mantiene el texto actual.
7. **PDF de muestra.** Agregar a `pdf.spec.ts` un fixture con los datos de la propuesta: 49 guías (45 FedEx y 4 DHL), 43 a tiempo, 5 entregadas con atraso y 1 en tránsito atrasada con 13 días de retraso. Con `PDF_MUESTRA=1` la prueba escribe `var/pdf/oportunidad-muestra.pdf` para compararlo a ojo con la propuesta.

## Criterios de aceptación

- [ ] `npm test`, `npm run test:e2e` y `npm run lint` pasan.
- [ ] El PDF de oportunidad es carta vertical; el de campaña sigue siendo carta horizontal y su contenido no cambió.
- [ ] Con el fixture de la propuesta, las tarjetas muestran: Guías 49 con "FedEx 45 · DHL 4"; Entregadas 48 98 % con "1 sigue en tránsito"; A tiempo 87.8 % con "43 de 49 guías"; Con atraso 6 12.2 % con "5 entregadas · 1 en tránsito" y fondo de color.
- [ ] Con el mismo fixture, la barra tiene 3 segmentos: 43, 5 y 1. La leyenda muestra 87.8 %, 10.2 % y 2 %, y el texto "Base: 49 guías".
- [ ] El panel "Requiere atención" muestra "1 guía", la sucursal con su tienda, paquetería, guía y fecha programada, y las etiquetas "+13 días de retraso" y "Sin confirmación de entrega".
- [ ] Con un fixture sin guías atrasadas ni con incidencia, el panel no aparece y la barra ocupa todo el ancho.
- [ ] Con más de 3 guías que requieren atención, el panel muestra 3 y la línea "y N más".
- [ ] La primera fila de la tabla es la guía en tránsito atrasada, con fondo rojo claro, la pastilla "Atrasada", el subestado "En tránsito", "Sin entregar", "19 y contando" y "+13 d retraso".
- [ ] Una guía entregada 3 días antes de lo programado muestra "−3 d antes". Una entregada en la fecha programada muestra "0 d en fecha".
- [ ] Una guía en tránsito que aún no vence muestra "faltan N d" en Vs. Prog.
- [ ] Número de guía y fechas se ven en Roboto Mono; las fechas tienen formato `dd-mm-yy`.
- [ ] Una oportunidad con guías externas tiene su sección con el mismo diseño, la columna "Contacto" y "Program." tomada de `fecha_limite`.
- [ ] Guías con `fechaRecoleccion`, `fechaProgramada` o `fechaEntrega` nulas generan el PDF sin error y muestran "—" donde falta el dato.
- [ ] Las consultas `guiasCrece` y `guiasExternas` solo agregan columnas respecto a las de CRECE, y el Excel generado es idéntico al de antes.
- [ ] `PDF_MUESTRA=1 npm test` deja `var/pdf/oportunidad-muestra.pdf`.

## Decisiones

- **Sí:** dos specs, oportunidad (esta) y campaña (SPEC 02). La propuesta solo cubre oportunidad, y campaña no tiene fecha programada, así que necesita sus propias decisiones.
- **Sí:** columnas `DATE` nuevas en SQL y cálculo en TS. Se mantiene el SQL cerca del DAO de CRECE.
- **No:** `DATEDIFF` en SQL. Aleja más la consulta del DAO.
- **No:** parsear el texto de `fn_FechaFormateada`. Es frágil si cambia el formato.
- **Sí:** cifras desde las filas de detalle. Tarjetas, barra, panel y tabla cuadran entre sí.
- **No:** usar `sp_resumenTrackingOportunidad` para el PDF. Puede no cuadrar con la tabla.
- **Sí:** las guías en tránsito que aún no vencen cuentan como "A tiempo", tanto en la pastilla como en la tarjeta. Es coherente con la clasificación que ya hace la consulta.
- **Sí:** guías externas con el mismo diseño y columna "Contacto".
- **No:** unificar CRECE y externas en una sola tabla.
- **Sí:** carta vertical. Es lo más fiel a la propuesta.
- **No:** carta horizontal. Da más espacio, pero se pierde la proporción de la maqueta.
- **Sí:** Roboto Mono embebida para guías y fechas.
- **No:** todo en Roboto. Sería menos fiel.
- **Sí:** el panel muestra solo lo que sigue abierto (en tránsito atrasadas e incidencias) y se oculta si no hay nada.
- **No:** un panel verde de "Sin pendientes".
- **No:** incluir las entregadas con atraso en el panel. Ya no se pueden corregir.
- **Sí:** la barra lleva todos los grupos y omite los vacíos, así que siempre suma la base.
- **No:** solo los 3 segmentos de la maqueta. Con guías en otros estados no sumaría la base.
- **Sí:** la tabla lista todas las guías, incidencias primero. "7 de 49" en la maqueta se toma como un recorte de la imagen.
- **Sí:** días naturales. Cuadran con el `DATEDIFF` que ya decide "a tiempo" o "atrasado" en la consulta.
- **No:** días hábiles.
- **Sí:** `generarPdf` gana opciones con valores por defecto, en lugar de una copia para oportunidad. El PDF de campaña no se toca.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `mssql` entrega los `DATE` como `Date` a medianoche UTC; mezclarlos con "hoy" en CDMX puede desfasar un día | Comparar solo fechas calendario (año, mes, día), tomando "hoy" con `Intl` en `America/Mexico_City`. Hay una prueba específica en el paso 2. |
| Los cambios en `pdf.ts` alteran sin querer el PDF de campaña | Componentes nuevos en lugar de modificar los existentes; opciones de `generarPdf` con valores por defecto; criterio de aceptación explícito. |
| La regla de "a tiempo" en TS no coincide con el `CASE` de la consulta | La clasificación usa `descripcionEstado` (el `CASE` de SQL) para decidir el grupo. Las fechas solo se usan para los días que se muestran. |
| Nombres largos de sucursal o de quien recibió en carta vertical | Se parten en dos líneas, como en la propuesta. `dontBreakRows` evita filas cortadas entre páginas. |
| Los TTF de Roboto Mono no llegan al despliegue | Van en `assets/fonts/`, versionados en el repo. Si faltan, el PDF falla en el arranque de pdfmake y la prueba lo detecta. |

## Lo que **no** entra en esta spec

- Rediseño del PDF de campaña (SPEC 02).
- Cambios al Excel o al cuerpo del correo.
- Retirar los SP o las consultas de resumen.
- Días hábiles.
- Cron de los endpoints.

Cada uno de esos, si llega, va en su propia spec.
