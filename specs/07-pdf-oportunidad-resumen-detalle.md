# SPEC 07 — PDF de tracking de oportunidad con portada de resumen y detalle agrupado

> **Estado:** Aprobado
> **Depende de:** SPEC 01, SPEC 06
> **Fecha:** 2026-12-07
> **Objetivo:** Rediseñar el PDF de tracking de oportunidad para que se parezca lo más posible a `references/nuevo/oportunidad.png` (portada) y `references/nuevo/detalle_oportunidad.png` (detalle).

## Por qué existe esta spec

La SPEC 01 dejó el PDF de oportunidad con el diseño de `references/propuesta.png`: tarjetas, barra apilada, panel de atención y tabla en la misma página. Las maquetas nuevas lo separan en dos partes:

- **Portada de resumen:** tarjetas unidas en una sola fila; puntualidad en cuadros (1 cuadro = 1 guía); desglose por transportista; una nota de texto generada; y tarjetas de "Requiere atención", cada una con una línea de tiempo de recolección, programada y hoy.
- **Detalle de guías:** página propia con su encabezado, y la tabla agrupada por estado ("Con atraso · 3 guías", "A tiempo · 16 guías").

También cambian detalles menores: los datos de la cabecera van en columnas (etiqueta arriba, valor abajo), las fechas se escriben "23 nov" en letra normal, las pastillas ya no llevan punto y la columna Días dice "en curso" en lugar de "y contando".

La clasificación de guías, las cifras de las tarjetas y las fechas sin formato de la SPEC 01 se reutilizan sin cambios. **El PDF de campaña no debe cambiar.**

## Alcance

**Entra:**

- Cabecera del PDF de oportunidad:
  - Cliente, Orden y Vendedor en columnas: etiqueta en versalitas arriba y valor abajo. Orden va en Roboto Mono, y se omite si la oportunidad no tiene orden.
  - Bajo el logo: "Corte al **7 dic 2026**", con la fecha en negritas y calculada con `hoy` en CDMX.
- **Portada (resumen)**, una por tipo de guía:
  - Fila de 4 tarjetas **unidas**: un solo recuadro con divisiones. "A tiempo" lleva siempre fondo verde claro. "Con atraso" lleva fondo rojo claro cuando su valor es mayor que 0. Los textos y las notas son los de la SPEC 01.
  - Dos columnas bajo las tarjetas. **Izquierda**, en este orden:
    - "Puntualidad de entrega", con la leyenda "1 cuadro = 1 guía" (o "1 cuadro = N guías"), los cuadros por segmento y una leyenda de conteo, porcentaje y etiqueta;
    - "Por transportista": por paquetería, el nombre, "· N guías", sus cuadros y "X % a tiempo";
    - la nota de texto sobre los retrasos.
  - **Derecha:** "Requiere atención", con la nota "N guías sin confirmar entrega":
    - hasta 3 tarjetas con línea de tiempo y la línea "y N más" si hay más;
    - una leyenda al pie: "Dentro de plazo", "Días de retraso" y "Escala común de N días".
  - Si no hay guías que requieran atención, la columna izquierda ocupa todo el ancho.
- **Detalle de guías**, que empieza siempre en página nueva:
  - Encabezado propio. A la izquierda, "Detalle de guías" y debajo "{oportunidad} · {cliente} · Orden {orden}". A la derecha, el logo y debajo "N guías · incidencias primero".
  - Tabla con las mismas columnas de la SPEC 01: Estado, Sucursal (o Contacto), Guía, Recolec., Program., Entrega · Recibió, Días y Vs. Prog.
  - La tabla se agrupa en este orden: **Incidencia · Con atraso · A tiempo · Otros estados**. Cada grupo lleva una fila de título con su color ("Con atraso · 3 guías"), y un grupo sin guías no aparece.
  - Fondo rojo claro solo en las filas que requieren atención (en tránsito atrasada e incidencia).
  - Pastillas sin punto:
    - "Atrasada" en tránsito: roja sólida.
    - "Atrasada" entregada: ámbar, con borde.
    - "A tiempo": verde claro.
    - "Incidencia": roja sólida.
    - "Pendiente": gris.
  - Días: entregada → el número solo. En tránsito → el número y debajo "en curso".
  - Vs. Prog.: "+N d / retraso" va en rojo si la guía sigue en tránsito y en ámbar si ya se entregó. "−N d / antes" va en verde, "0 d / en fecha" en gris y "faltan N d" en azul.
  - Entrega · Recibió: si no hay entrega y la guía requiere atención, "Sin entregar" en rojo y debajo "Sin confirmación".
- Fechas del PDF de oportunidad en formato "23 nov", sin año y en letra normal (tabla y tarjetas de atención). Roboto Mono queda solo para el número de guía y la orden.
- Guías CRECE y externas:
  - Con los dos tipos, el orden es: portada CRECE → detalle CRECE → portada externas → detalle externas. Cada parte empieza en página nueva.
  - Las portadas llevan el título "Envíos CRECE" o "Envíos externos", y el encabezado del detalle dice "Detalle de guías · Envíos CRECE" o "Detalle de guías · Envíos externos".
  - Con un solo tipo no hay títulos.
  - En externas, "Sucursal" se sustituye por "Contacto", igual que en la SPEC 01.
- Se respeta `PDF_ORIENTACION` (SPEC 06): el diseño se reparte el ancho útil en carta horizontal (720 pt) y en vertical (540 pt).
- Funciones puras nuevas en `puntualidad.ts` y en `fechas.ts`, con sus pruebas.
- La muestra `PDF_MUESTRA=1` usa los datos de las maquetas nuevas.
- README: la sección "Reportes PDF" apunta a las maquetas nuevas y a esta spec.

**Fuera de alcance (para specs futuras):**

- Cualquier cambio visual en el PDF de campaña, incluida la cabecera en columnas.
- Cambios en los Excel y en el cuerpo HTML de los correos.
- Cambiar la clasificación de guías (`grupoDe`, `clasificarGuia`) o las cifras de las tarjetas de la SPEC 01.
- Cambiar las consultas SQL: no hacen falta columnas nuevas.
- Elegir la orientación solo para la oportunidad, o cambiar el valor por defecto de `PDF_ORIENTACION`.
- Textos de la nota distintos a las dos frases definidas aquí. Tampoco hay análisis por sucursal ni por fecha.
- Días hábiles o calendarios de días festivos.
- Quitar las consultas `resumenCrece`, `porcentajeCrece`, `resumenExterno` y `porcentajeExterno`.

## Modelo de datos

No hay columnas ni tipos de fila nuevos. Se reutilizan `GuiaClasificada`, `tarjetas()`, `segmentosPuntualidad()`, `guiasAtencion()` y `ordenarParaTabla()` de la SPEC 01. Las estructuras nuevas de abajo son módulos puros, sin pdfmake. Los nombres de las funciones no están fijos.

### Fechas (`src/common/fechas.ts`)

```ts
// '23 nov', o '—' sin fecha. Meses: ene feb mar abr may jun jul ago sep oct nov dic.
export function formatoFechaDiaMes(fecha: Date | null): string;
// '7 dic 2026', para "Corte al".
export function formatoFechaCorte(fecha: Date): string;
```

`formatoFechaCorta` (`dd-mm-yy`) se queda tal cual porque la usa el PDF de campaña.

### Cuadros de puntualidad (`src/oportunidades/puntualidad.ts`)

```ts
interface Cuadros {
  guiasPorCuadro: number;          // 1, o N si no caben en MAX_FILAS
  segmentos: Array<{ clave: ClaveSegmento; cuadros: number }>;
}
// columnas = floor((ancho + separacion) / (lado + separacion)); MAX_FILAS = 5
export function repartirCuadros(
  segmentos: readonly SegmentoPuntualidad[],
  columnas: number,
  guiasPorCuadro?: number,         // para forzar la escala de la gráfica principal
): Cuadros;
```

Reglas:

- Si `total ≤ columnas × 5`, entonces `guiasPorCuadro = 1` y cada segmento tiene tantos cuadros como guías.
- Si no, `guiasPorCuadro = ceil(total / (columnas × 5))` y el total de cuadros es `ceil(total / guiasPorCuadro)`. Los cuadros se reparten entre los segmentos por residuo mayor, y todo segmento con al menos una guía recibe al menos un cuadro.
- La leyenda (conteo y porcentaje) siempre usa las guías reales, no los cuadros.
- "Por transportista" usa el mismo `guiasPorCuadro` que la gráfica principal.

Los colores y las etiquetas de los segmentos son los de la SPEC 01: verde, ámbar, azul, rojo y gris.

### Por transportista

```ts
interface Transportista {
  nombre: string;                  // nombrePaqueteria(); 'Otras' agrupa del 4.º en adelante
  guias: number;
  aTiempo: number;                 // entregada-a-tiempo + transito-a-tiempo
  conAtraso: number;               // entregada-atrasada + transito-atrasada
  pctATiempo: number;              // aTiempo / guias
  segmentos: SegmentoPuntualidad[];
}
export function porTransportista(guias: readonly GuiaClasificada[]): Transportista[];
```

- Las paqueterías van ordenadas por número de guías, de mayor a menor, y luego por nombre. Se muestran las 3 primeras y "Otras" con el resto, igual que la nota de la tarjeta Guías.
- "X % a tiempo" va en **verde si `conAtraso === 0`** y en **rojo si `conAtraso > 0`**.

### Nota de retrasos

```ts
// null cuando conAtraso === 0 (la caja no se dibuja). Partes en negritas marcadas.
export function notaRetrasos(guias: readonly GuiaClasificada[]): Array<{ texto: string; negritas?: boolean }> | null;
```

- **Frase 1** (los retrasos son entregadas atrasadas + en tránsito atrasadas):
  - todos de una paquetería → "Los **N retrasos** son guías de X."; con N = 1 → "El **retraso** es una guía de X.";
  - de varias → "Los **N retrasos**: FedEx 2 · DHL 1.", ordenados de más a menos.
- **Frase 2**, solo para las paqueterías sin retrasos cuyas guías están **todas** entregadas a tiempo:
  - una → "Las N guías de X llegaron antes o en la fecha programada." Con N = 1 → "La guía de X llegó antes o en la fecha programada.";
  - varias → "Las guías de Flete (11) y DHL (4) llegaron antes o en la fecha programada.";
  - ninguna → se omite la frase 2.

### Línea de tiempo de una tarjeta de atención

```ts
interface LineaTiempo {
  escala: number;                  // días; común a todas las tarjetas mostradas
  diasTransito: number;            // hoy − fechaRecoleccion
  inicio: number;                  // escala − diasTransito (tramo gris a la izquierda)
  dentroPlazo: number;             // min(programada, hoy) − recolección (azul marino)
  retraso: number;                 // max(0, hoy − programada) (rojo)
}
export function lineasTiempo(guias: readonly GuiaClasificada[], hoy: Date): Array<LineaTiempo | null>;
```

- `escala` es el mayor `diasTransito` de las tarjetas mostradas, con mínimo 1. Todas las barras terminan alineadas a la derecha en "Hoy".
- Bajo la barra van tres etiquetas: "Recolección" con su fecha al inicio del tramo, "Programada" en su posición y "Hoy" en rojo a la derecha.
- Sin `fechaRecoleccion` la línea es `null` y la tarjeta solo lleva texto. Sin `fechaProgramada`, toda la barra es azul marino y no hay etiqueta "Programada".
- Contenido de la tarjeta:
  - nombre (sucursal o contacto) en negritas;
  - una pastilla a la derecha: "+N días" con el retraso, o "Incidencia" si la guía no tiene retraso;
  - "Tienda X · Paquetería {guía en mono}";
  - la línea de tiempo;
  - "**N días en tránsito** · Sin confirmación de entrega" (la segunda parte en rojo).

### Grupos de la tabla

```ts
type GrupoTabla = 'incidencia' | 'con-atraso' | 'a-tiempo' | 'otros';
// incidencia ← 'incidencia'
// con-atraso ← 'transito-atrasada', 'entregada-atrasada'
// a-tiempo   ← 'entregada-a-tiempo', 'transito-a-tiempo'
// otros      ← 'otro'
export function gruposTabla(guias: readonly GuiaClasificada[]): Array<{ grupo: GrupoTabla; titulo: string; guias: GuiaClasificada[] }>;
```

- Los títulos son "Incidencia", "Con atraso", "A tiempo" y "Otros estados", seguidos de " · N guías" (o " · 1 guía"). Los colores: rojo, rojo, verde y gris.
- Dentro de cada grupo se respeta el orden de `ordenarParaTabla`.

### Opciones nuevas de `generarPdf` (`src/common/pdf.ts`)

```ts
interface DocumentoReporte {
  // ...existentes
  /** 'linea' (por defecto, campaña): "Cliente X  Orden Y". 'columnas': etiqueta arriba, valor abajo. */
  estiloDatos?: 'linea' | 'columnas';
  /** Fecha de corte en negritas bajo el logo ("Corte al 7 dic 2026"). Sin ella, se usa leyendaFecha como hoy. */
  corte?: Date;
}
```

Sin estas opciones, `generarPdf` produce exactamente lo mismo que hoy.

## Plan de implementación

1. **Fechas.** Agregar `formatoFechaDiaMes` y `formatoFechaCorte` a `fechas.ts`, con pruebas en `fechas.spec.ts` (nuevo): fecha nula, los 12 meses, día de un dígito y una fecha a medianoche UTC. Todavía no las usa nadie.
2. **Cálculos puros.** Agregar a `puntualidad.ts` las funciones `repartirCuadros`, `porTransportista`, `notaRetrasos`, `lineasTiempo` y `gruposTabla`. En `puntualidad.spec.ts` va un caso por regla:
   - escala 1 y escala N con residuo mayor;
   - un segmento de una sola guía que conserva su cuadro;
   - las variantes de las frases 1 y 2;
   - escala común y tramo gris de las líneas de tiempo;
   - recolección y programada nulas;
   - grupos vacíos omitidos.

   Todavía no las usa nadie.
3. **Cabecera.** Agregar `estiloDatos` y `corte` a `generarPdf`, con los valores por defecto actuales. Las pruebas de campaña de `pdf.spec.ts` siguen pasando sin tocarlas.
4. **Componentes nuevos en `pdf.ts`.** Se agregan sin modificar los existentes:
   - `indicadoresUnidos`, las tarjetas unidas;
   - `cuadrosPuntualidad`, cuadros con leyenda;
   - `filaTransportista`;
   - `notaResumen`, la caja gris;
   - `tarjetaAtencionConLinea` y la leyenda del panel;
   - `encabezadoDetalle`;
   - fila de título de grupo en la tabla;
   - opción `borde` en `pastilla` para la ámbar.

   Si `panelAtencion` queda sin uso al final del paso 5, se quita.
5. **Rediseño de `tracking-oportunidad.pdf.ts`.** Armar por tipo de guía la portada (paso 4) y el detalle con salto de página. Pasar `estiloDatos: 'columnas'` y `corte: hoy`, y cambiar las fechas a `formatoFechaDiaMes`. Con CRECE y externas va el orden portada → detalle por tipo, con títulos. Sin guías se mantiene el texto actual.
6. **Muestra.** En `pdf.spec.ts`, sustituir el fixture de la propuesta de la SPEC 01 por el de las maquetas nuevas, con `AHORA` el 7 dic 2026:
   - 19 guías: 11 de Flete y 8 de FedEx.
   - 16 entregadas a tiempo: las 11 de Flete y 5 de FedEx.
   - 1 de FedEx entregada con atraso (Guadalajara: programada 30 nov, entregada 1 dic).
   - 2 de FedEx en tránsito atrasadas: Querétaro (recolección 23 nov, programada 27 nov) y León (recolección 24 nov, programada 30 nov).

   Agregar dos casos: uno con 300 guías (cuadros escalados) y otro con 6 paqueterías ("Otras"). `PDF_MUESTRA=1` escribe la muestra horizontal y la vertical.
7. **README.** En "Reportes PDF", apuntar a `references/nuevo/` y a esta spec, y describir la portada y el detalle en una línea cada uno.

## Criterios de aceptación

- [ ] `npm run lint` no agrega avisos nuevos. `npm test` y `npm run test:e2e` no agregan fallos nuevos.
- [ ] El PDF de campaña no cambia: sus pruebas pasan sin modificarse, y la muestra de campaña se ve igual que antes de esta spec.
- [ ] Con el fixture de las maquetas, la cabecera muestra CLIENTE, ORDEN y VENDEDOR en columnas y "Corte al 7 dic 2026" con la fecha en negritas.
- [ ] Las tarjetas muestran:
  - Guías: 19, con la nota "Flete 11 · FedEx 8".
  - Entregadas: 17 y 89.5 %, con la nota "2 siguen en tránsito".
  - A tiempo: 84.2 % sobre fondo verde, con la nota "16 de 19 guías".
  - Con atraso: 3 y 15.8 % sobre fondo rojo, con la nota "1 entregada · 2 en tránsito".
- [ ] La gráfica dice "1 cuadro = 1 guía" y dibuja 19 cuadros: 16 verdes, 1 ámbar y 2 rojos. La leyenda muestra 16 (84.2 %), 1 (5.3 %) y 2 (10.5 %).
- [ ] "Por transportista" muestra "Flete · 11 guías" con "100 % a tiempo" en verde y "FedEx · 8 guías" con "62.5 % a tiempo" en rojo.
- [ ] La nota dice "Los **3 retrasos** son guías de FedEx. Las 11 guías de Flete llegaron antes o en la fecha programada."
- [ ] "Requiere atención" dice "2 guías sin confirmar entrega" y lleva 2 tarjetas, primero Querétaro y luego León:
  - Querétaro: "+10 días", 14 días en tránsito y la barra completa.
  - León: "+7 días", 13 días en tránsito y un tramo gris de 1 día a la izquierda.
  - La leyenda dice "Escala común de 14 días".
- [ ] El detalle empieza en la página 2, con el encabezado "Detalle de guías", el subtítulo "{oportunidad} · {cliente} · Orden {orden}" y "19 guías · incidencias primero".
- [ ] La tabla tiene dos grupos: "Con atraso · 3 guías", con Querétaro, León y Guadalajara en ese orden, y "A tiempo · 16 guías". No aparecen los grupos "Incidencia" ni "Otros estados".
- [ ] Querétaro y León tienen fondo rojo claro, la pastilla "Atrasada" roja sólida, "Sin entregar / Sin confirmación", "14 / en curso" (o "13 / en curso") y "+10 d / retraso" (o "+7 d") en rojo.
- [ ] Guadalajara no tiene fondo. Lleva la pastilla "Atrasada" ámbar con borde, "1 dic" y quién recibió, "7" y "+1 d / retraso" en ámbar.
- [ ] Las fechas de la tabla y de las tarjetas de atención se ven como "23 nov", en letra normal. El número de guía va en Roboto Mono.
- [ ] Con 300 guías, la leyenda dice "1 cuadro = N guías" con N > 1, no hay más de 5 filas de cuadros, y la leyenda de conteo suma 300.
- [ ] Con 6 paqueterías, "Por transportista" muestra 3 y "Otras".
- [ ] Sin guías con retraso no se dibuja la caja de la nota. Sin guías que requieran atención no se dibuja la columna derecha, y la izquierda ocupa todo el ancho.
- [ ] Con más de 3 guías que requieren atención, se ven 3 tarjetas y la línea "y N más".
- [ ] Una guía con incidencia aparece en el grupo "Incidencia", al inicio de la tabla, con la pastilla "Incidencia".
- [ ] Con guías CRECE y externas, el orden es: portada CRECE, detalle CRECE, portada externas y detalle externas, cada parte en página nueva y con su título. La tabla de externas tiene la columna "Contacto".
- [ ] Las guías con `fechaRecoleccion`, `fechaProgramada` o `fechaEntrega` nulas generan el PDF sin error y muestran "—". Una tarjeta de atención sin recolección no tiene línea de tiempo.
- [ ] La portada del fixture de las maquetas cabe en una página, tanto en horizontal como en vertical.
- [ ] `PDF_MUESTRA=1 npm test` deja `var/pdf/oportunidad-muestra.pdf` (horizontal) y `var/pdf/oportunidad-muestra-vertical.pdf`.
- [ ] Las rutas, los nombres de los adjuntos, las consultas SQL y los Excel no cambian.

## Decisiones

- **Sí:** respetar `PDF_ORIENTACION`. La SPEC 06 sigue vigente y el diseño se reparte el ancho útil.
- **No:** forzar vertical solo en oportunidad, aunque la maqueta sea vertical. Se reabriría la SPEC 06.
- **No:** cambiar el valor por defecto de la variable, porque afectaría también a campaña.
- **Sí:** cuadros de tamaño fijo en varias filas, con un máximo de 5. Si no caben, se escala a "1 cuadro = N guías". Así la gráfica conserva la lectura de la maqueta y su altura tiene tope.
- **No:** volver a la barra apilada por encima de un umbral, porque serían dos diseños para el mismo dato. **No:** encoger los cuadros, porque con cientos de guías dejan de verse.
- **Sí:** reparto de cuadros por residuo mayor, con al menos un cuadro por segmento con guías. Una sola guía atrasada no desaparece de la gráfica al escalar.
- **Sí:** cuatro grupos en la tabla (Incidencia · Con atraso · A tiempo · Otros estados), y se omiten los vacíos. Así se conserva "incidencias primero" de la SPEC 01 sin esconder los otros estados dentro de "A tiempo".
- **No:** solo los dos grupos de la maqueta. Ahí no caben las incidencias ni los otros estados.
- **Sí:** nota de texto generada con dos frases fijas, y oculta sin retrasos. Explica la causa sin inventar análisis.
- **No:** omitir la nota. La maqueta la trae y aporta la lectura principal.
- **Sí:** la frase 2 solo para paqueterías con **todas** sus guías entregadas a tiempo. Si hubiera guías en tránsito, "llegaron" sería falso.
- **Sí:** portada y detalle por tipo de guía, cada parte en página nueva. Las cifras de CRECE y externas no se mezclan, igual que en la SPEC 01.
- **No:** un resumen conjunto. Sumaría `fecha_aprox_entrega` con `fecha_limite`, que no significan lo mismo.
- **Sí:** máximo 3 tarjetas de atención y "y N más". Es la regla de la SPEC 01, y las demás guías se ven en la tabla con fondo rojo.
- **No:** mostrarlas todas, porque la portada dejaría de caber en una página.
- **Sí:** escala común en las líneas de tiempo, alineadas a la derecha en "Hoy". Así lo hace la maqueta, y se pueden comparar las tarjetas a simple vista.
- **Sí:** fechas "23 nov" sin año y en letra normal. Es fiel a la maqueta, y el año ya está en "Corte al".
- **No:** agregar el año cuando difiere del corte. Se descartó por simplicidad.
- **No:** mantener `dd-mm-yy` en mono. Se aleja de la maqueta.
- **Sí:** `formatoFechaCorta` se queda para campaña. El PDF de campaña no cambia.
- **Sí:** "% a tiempo" en verde sin retrasos y en rojo con al menos uno. La regla es binaria y coincide con la nota de texto.
- **No:** umbrales del 90 % o de tres niveles. Son arbitrarios y podrían contradecir la nota.
- **Sí:** etiquetas de segmento de la SPEC 01 ("Entregadas con atraso", "En tránsito atrasada"…), en lugar del "Con atraso" de la maqueta. "Con atraso" ya es el nombre de una tarjeta que incluye las guías en tránsito, y repetirlo para otro número confunde.
- **Sí:** opciones nuevas en `generarPdf` (`estiloDatos`, `corte`) cuyo valor por defecto deja todo igual. La cabecera cambia sin tocar la de campaña.
- **Sí:** componentes nuevos en `pdf.ts` en lugar de modificar los existentes, que comparte campaña.
- **Sí:** se sustituye la muestra de la SPEC 01 por la de las maquetas nuevas. Una sola muestra que comparar a ojo; los casos borde de la SPEC 01 (sin atención, más de 3, externas, fechas nulas) se conservan como pruebas.
- **No:** cambios en SQL. Las fechas sin formato de la SPEC 01 alcanzan para todos los cálculos.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| En horizontal (612 pt de alto) la portada no cabe en una página con 3 tarjetas de atención y 4 filas de transportista | Tope de 5 filas de cuadros, 4 transportistas y 3 tarjetas. Hay un criterio de aceptación para la muestra en las dos orientaciones; si no cabe, se reduce el lado del cuadro, no el contenido. |
| Las etiquetas "Recolección", "Programada" y "Hoy" se enciman cuando las fechas están a 1 o 2 días | Si dos etiquetas quedan a menos del ancho de su texto, "Programada" se alinea a la izquierda de "Hoy" o, en último caso, se omite su etiqueta; el tramo azul sigue mostrando el plazo. Se cubre con un caso en las pruebas. |
| `guiasPorCuadro` y los cuadros de "Por transportista" redondean distinto que la gráfica principal | Se usa el mismo `guiasPorCuadro` y el mismo reparto por residuo mayor; los porcentajes siempre salen de las guías reales. |
| Una guía en tránsito con `fechaRecoleccion` posterior a hoy (dato erróneo) da `diasTransito` negativo | Se toma `max(0, …)`; la tarjeta muestra "0 días en tránsito" sin romper la barra. |
| Las fechas sin año confunden en oportunidades que cruzan de un año a otro | Se acepta: el año está en "Corte al" y las guías de una oportunidad abarcan pocas semanas. |
| La fila de título de grupo queda sola al final de una página | La fila del grupo se marca `unbreakable` junto con su primera fila, o se usa `headlineLevel`/`pageBreakBefore` de pdfmake. Se revisa en la muestra de 300 guías. |

## Lo que **no** entra en esta spec

- Cambios visuales en el PDF de campaña.
- Cambios en los Excel, en el HTML de los correos o en las consultas SQL.
- Cambiar la clasificación de guías o las cifras de la SPEC 01.
- Orientación propia para la oportunidad o cambiar el valor por defecto de `PDF_ORIENTACION`.
- Notas de texto más allá de las dos frases definidas.
- Días hábiles o festivos.
