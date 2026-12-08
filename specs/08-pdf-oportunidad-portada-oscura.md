# SPEC 08 — Portada oscura del PDF de oportunidad con la paleta de marca

> **Estado:** Aprobado
> **Depende de:** SPEC 06, SPEC 07
> **Fecha:** 2026-12-08
> **Objetivo:** Que la primera página del PDF de tracking de oportunidad se parezca lo más posible a `references/nuevo/propuesta_dark.png`, y que el resto del PDF de oportunidad use la misma paleta y el mismo pie.

## Por qué existe esta spec

La SPEC 07 dejó la portada con el diseño de `references/nuevo/oportunidad.png`. La maqueta nueva (`propuesta_dark.png`) tiene la misma información, pero otra presentación:

- **Cabecera oscura de lado a lado:** fondo casi negro y título en crema. Cliente, Orden y Vendedor van en columnas separadas por líneas verticales. A la derecha, el logo en versión blanca y una pastilla amarilla "Corte al 8 DIC 2026".
- **Franja de marca** de 4 colores bajo la cabecera: azul marino, amarillo, rojo y verde.
- **Banner de resumen:** un icono de camión, el titular "16 de 19 guías llegaron a tiempo", un subtítulo generado y la alerta "2 guías sin confirmar entrega".
- **Tarjetas separadas**, cada una con un borde de color arriba. Las cifras y las etiquetas van en mono.
- **Cuadros grandes**, 10 por fila. "En tránsito, atrasadas" va con rayado rojo.
- **Por transportista** con una barra continua en lugar de cuadros.
- La nota pasa a una caja azul claro que empieza con **"Lectura rápida:"**.
- **Tarjetas de atención** con la cabecera gris, una pastilla "+11 / días", fechas en mono y el botón negro "Siguiente paso: …".
- **Pie nuevo:** "Litoprocess · impresos + soluciones · Logística" y "Orden … · Corte … · Pág. n/N".

La paleta nueva (verde lima, amarillo, rojo vivo y azul marino) se aplica a **todo** el PDF de oportunidad, también a la página de detalle, para que no convivan dos paletas. La estructura del detalle no cambia. **El PDF de campaña no debe cambiar.**

## Alcance

**Entra:**

- **Cabecera oscura** (solo en la página 1 del PDF de oportunidad):
  - Fondo `negro` de lado a lado, sin márgenes laterales ni superior, dibujado con `background` de pdfmake solo cuando `currentPage === 1`.
  - Arriba, "REPORTE DE TRACKING · OPORTUNIDAD" en mono, versalitas y gris claro. Abajo, el título de la oportunidad en negritas y color `crema`.
  - CLIENTE, ORDEN y VENDEDOR en columnas: la etiqueta en mono versalitas gris y el valor en blanco y negritas. Orden va en Roboto Mono y se omite si no hay orden. Entre columnas va una línea vertical gris oscuro.
  - A la derecha, el logo blanco (`assets/logo-litoprocess-blanco.png`). Si el archivo no existe, se dibuja un recuadro gris oscuro redondeado con "Litoprocess" en blanco, y se escribe un aviso en el log al arrancar.
  - Bajo el logo, una pastilla `amarillo` con "Corte al " en Roboto y "8 DIC 2026" en Roboto Mono negritas, en mayúsculas y en color `negro`.
- **Franja de marca** bajo la cabecera, de lado a lado y de unos 4 pt de alto. Proporciones de la maqueta: azul marino 50 %, amarillo 1/6, rojo 1/6 y verde 1/6.
- **Banner de resumen**, uno por portada, con un recuadro claro de borde gris redondeado:
  - Icono de camión blanco en un círculo `marino` (SVG).
  - Titular en negritas (ver `titularBanner`) y subtítulo gris debajo (ver `subtituloBanner`).
  - A la derecha, la alerta en fondo rojo claro, con el icono de advertencia y "N guías sin confirmar entrega" en rojo. Se omite si no hay guías que requieran atención.
- **Tarjetas**: 4 recuadros separados con borde gris redondeado y un borde superior grueso de color:
  - Guías y Entregadas en `marino`. A tiempo en `verde`, con la etiqueta y la cifra en verde oscuro. Con atraso en `rojo` (etiqueta y cifra en rojo) si es mayor que 0; si no, en gris y con texto normal.
  - Etiqueta en mono versalitas. Cifra grande en Roboto Mono negritas, el complemento (89.5 %) en Roboto Mono normal más pequeño, y la nota en Roboto. Los textos y las notas son los de la SPEC 07.
- **Puntualidad de entrega** (columna izquierda):
  - Título; a la derecha, la leyenda en mono "■ = 1 guía" (o "■ = N guías").
  - 10 cuadros por fila con un máximo de 5 filas (ver Modelo de datos). Colores de la paleta nueva. "En tránsito atrasada" va **rayada**: franjas rojo oscuro sobre rojo, como en la maqueta.
  - Leyenda de conteo con un cuadro de color (el rayado para tránsito atrasada), el conteo en Roboto Mono negritas, el porcentaje en Roboto Mono gris y la etiqueta debajo.
- **Por transportista:** etiqueta en mono versalitas. Por paquetería: "**Flete** · 11 guías" y, a la derecha, "100% a tiempo" en Roboto Mono negritas (verde si no hay retrasos y rojo si los hay, regla de la SPEC 07). Debajo va una **barra continua** redondeada de ancho completo, con tramos proporcionales a las guías reales.
- **Lectura rápida:** caja `marinoFondo` (azul muy claro) con texto `marino`. Empieza con "**Lectura rápida:** " y sigue con las frases de `notaRetrasos` (SPEC 07). Sin retrasos no se dibuja.
- **Requiere atención** (columna derecha):
  - Título en rojo, sin icono. A la derecha, "Ordenadas por días de retraso" en gris. El orden ya es el de `guiasAtencion`.
  - Tarjetas con borde gris redondeado:
    - **Cabecera** con fondo gris muy claro: el nombre en negritas, "Tienda X · Paquetería" y la guía en mono. A la derecha, una pastilla `rojo` sólida de dos líneas: "+11" en Roboto Mono negritas y "días" debajo. Si es incidencia sin retraso, la pastilla dice "Incidencia".
    - **Cuerpo**:
      - la línea de tiempo de la SPEC 07, con los colores nuevos (`marino` dentro de plazo, `rojo` rayado de retraso, gris claro de inicio);
      - las etiquetas "Recolección", "Programada" y "Hoy" en gris, con las fechas debajo en Roboto Mono ("23 nov"); "Hoy" y su fecha van en rojo;
      - una línea punteada;
      - "**15 días en tránsito** · sin confirmación de entrega" (la segunda parte en rojo y en minúsculas);
      - a la derecha, el botón negro "Siguiente paso: {acción}" (ver `siguientePaso`).
  - Siguen el máximo de 3 tarjetas y la línea "y N más" de la SPEC 07, pero solo van las tarjetas que caben en la página (al menos una). Las demás se suman a "y N más" y siguen en la tabla con fondo rojo.
  - Leyenda al pie: un trazo `marino` "Dentro de plazo", un trazo rojo rayado "Días de retraso" y "Escala común: 23 nov → 8 dic (15 días)" (ver `escalaComun`).
  - Sin guías que requieran atención no hay columna derecha, igual que en la SPEC 07.
- **Pie nuevo en todas las páginas del PDF de oportunidad**, sobre una línea gris de lado a lado. A la izquierda, "Litoprocess · impresos + soluciones · Logística" en Roboto gris. A la derecha, "Orden L39634 · Corte 8 dic 2026 · Pág. 1/2" en Roboto Mono gris; sin orden, se omite "Orden … · ".
- **Paleta nueva en el detalle** (misma estructura que la SPEC 07):
  - Pastillas: "Atrasada" en tránsito e "Incidencia" en `rojo` sólido; "Atrasada" entregada en `amarillo` claro con borde `amarillo`; "A tiempo" en `verde` claro.
  - Títulos de grupo: Incidencia y Con atraso en rojo, A tiempo en verde oscuro.
  - Fondo de las filas que requieren atención en rojo claro de la paleta nueva.
  - Vs. Prog.: rojo en tránsito, ámbar oscuro si ya se entregó, verde oscuro "antes" y `marino` "faltan".
- Con guías CRECE y externas, la cabecera oscura y la franja van solo en la página 1. La portada de externas empieza con su título de sección ("Envíos externos") y sigue con su banner, sus tarjetas y sus columnas.
- Se respeta `PDF_ORIENTACION` (SPEC 06): la portada del fixture cabe en una página en horizontal y en vertical.
- Funciones puras nuevas en `puntualidad.ts`, con sus pruebas.
- La muestra `PDF_MUESTRA=1` usa los datos de `propuesta_dark.png`, con corte el 8 dic 2026.
- README: "Reportes PDF" apunta a `propuesta_dark.png` y a esta spec.

**Fuera de alcance (para specs futuras):**

- Cualquier cambio visual en el PDF de campaña, incluidos su cabecera, su pie y su paleta.
- Cambiar la estructura de la página de detalle (columnas, grupos, encabezado). Solo cambian los colores.
- Fuentes nuevas (Inter u otras): se queda Roboto + Roboto Mono.
- Acciones de "Siguiente paso" configurables o guardadas en base de datos.
- Cambios en la clasificación de guías, en las cifras de las tarjetas, en las consultas SQL, en los Excel o en el HTML de los correos.
- Cambiar el valor por defecto de `PDF_ORIENTACION` o forzar vertical solo en oportunidad.
- Crear el logo blanco: lo entrega el usuario.

## Modelo de datos

No hay columnas ni tipos de fila nuevos. Se reutilizan `GuiaClasificada`, `tarjetas()`, `segmentosPuntualidad()`, `guiasAtencion()`, `porTransportista()`, `notaRetrasos()`, `lineasTiempo()`, `gruposTabla()` y `repartirCuadros()` de las SPEC 01 y 07. Los nombres de las funciones nuevas no están fijos.

### Paleta de marca (`src/common/pdf.ts`)

`COLOR` no cambia porque lo usa campaña. Se agrega un objeto aparte:

```ts
/** Paleta de references/nuevo/propuesta_dark.png (SPEC 08). Solo el PDF de oportunidad. */
export const MARCA = {
  negro: '#161616', // fondo de cabecera, botón "Siguiente paso"
  crema: '#fdf3cf', // título sobre negro
  marino: '#262c78',
  marinoFondo: '#eceef7', // caja "Lectura rápida"
  amarillo: '#ffe500',
  amarilloFondo: '#fff8c2',
  rojo: '#e3262d',
  rojoTexto: '#b51a20',
  rojoFondo: '#fdecec', // alerta del banner, filas de atención
  verde: '#6cb52d',
  verdeTexto: '#3d7a12',
  verdeFondo: '#eaf5df',
  grisFondo: '#f7f7f5', // banner, cabecera de tarjeta de atención
} as const;
```

Los hex son aproximados. En el paso 1 se toman con un cuentagotas de `propuesta_dark.png` y se ajustan.

Colores de los segmentos en oportunidad: entregada a tiempo `verde`, entregada atrasada `amarillo`, tránsito a tiempo `marino`, tránsito atrasada `rojo` rayado y otros gris (`COLOR.gris`).

### Rayado

```ts
// SVG de un rectángulo (opcionalmente redondeado) rojo con franjas diagonales rojo oscuro (`rojoOscuro`).
export function rectanguloRayado(
  ancho: number,
  alto: number,
  opciones?: { radio?: number },
): string;
```

Se usa en los cuadros, en el tramo de la barra por transportista, en el tramo de retraso de la línea de tiempo y en las muestras de las leyendas. Las pastillas de la tabla no llevan rayado.

### Cuadros de puntualidad

- `columnas = 10` (fijo). El lado es `min(LADO_MAX, (ancho − 9 × separacion) / 10)`.
- `repartirCuadros(segmentos, 10)` sin cambios: con hasta 50 guías, 1 cuadro = 1 guía; con más, `guiasPorCuadro = ceil(total / 50)`.
- Si la portada no cabe en la página, el lado se reduce como en la SPEC 07 (`LADOS_CUADRO`/`altoColumnaResumen`), pero siguen siendo 10 columnas.
- "Por transportista" ya no usa cuadros, así que no depende de `guiasPorCuadro`.

### Barra por transportista

- Ancho = ancho de la columna. Cada segmento mide `guías del segmento / guías de la paquetería × ancho`.
- Todo segmento con al menos una guía mide como mínimo 3 pt. Lo que falte se descuenta del segmento más ancho.

### Titular del banner

```ts
export function titularBanner(guias: readonly GuiaClasificada[]): string;
```

- Con `a = aTiempo` y `n = total` de `tarjetas()`:
  - si ninguna guía a tiempo sigue en tránsito → "{a} de {n} guías llegaron a tiempo"; con a = 1, "1 de {n} guías llegó a tiempo";
  - si alguna guía a tiempo sigue en tránsito → "{a} de {n} guías van a tiempo"; con a = 1, "1 de {n} guías va a tiempo".
- Con n = 1, "guía" en lugar de "guías".

### Subtítulo del banner

```ts
export function subtituloBanner(guias: readonly GuiaClasificada[]): string;
```

Son dos partes unidas con " · ". Usa las mismas cuentas que `notaRetrasos`:

- **Parte 1 (retrasos):**
  - de una sola paquetería → "Los N retrasos son de X"; con N = 1, "El retraso es de X";
  - de varias → "Retrasos: FedEx 2 · DHL 1", de más a menos.
- **Parte 2:** paqueterías con **todas** sus guías entregadas a tiempo.
  - una → "X entregó el 100% en fecha";
  - varias → "Flete y DHL entregaron el 100% en fecha", con "," y "y" para tres o más;
  - ninguna → se omite.
- **Sin retrasos:** "Sin retrasos · {pct} entregadas", con `pct` = entregadas / total en el formato de `formatoPct`.

### Siguiente paso

```ts
export function siguientePaso(g: GuiaClasificada): string;
```

- `transito-atrasada` → "Contactar a {nombrePaqueteria(g.paqueteria)}". Sin paquetería → "Contactar a la paquetería".
- `incidencia` → "Revisar incidencia".
- No se llama para otros grupos: solo hay tarjetas de atención para esos dos.

### Escala común

```ts
// Fecha de la recolección más antigua de las tarjetas visibles con línea de tiempo, y días hasta hoy.
export function escalaComun(
  guias: readonly GuiaClasificada[],
  hoy: Date,
): { desde: Date; hasta: Date; dias: number } | null;
```

- `dias` coincide con `LineaTiempo.escala` de la SPEC 07.
- Se dibuja "Escala común: {formatoFechaDiaMes(desde)} → {formatoFechaDiaMes(hasta)} ({dias} días)". Si es `null` (ninguna tarjeta tiene recolección), la leyenda no lleva la escala.

### Opciones nuevas de `generarPdf`

```ts
interface DocumentoReporte {
  // ...existentes (SPEC 06 y 07)
  /**
   * 'claro' (por defecto, campaña): cabecera y pie actuales.
   * 'oscuro' (oportunidad, SPEC 08): cabecera negra con franja de marca en la página 1 y pie de marca.
   */
  tema?: 'claro' | 'oscuro';
  /** Texto del pie derecho antes de "Pág. n/N" en el tema oscuro, p. ej. "Orden L39634 · Corte 8 dic 2026". */
  pieDerecho?: string;
}
```

Sin estas opciones, `generarPdf` produce exactamente lo mismo que hoy. Con `tema: 'oscuro'`, el margen superior de la página 1 lo define la cabecera, y las páginas siguientes conservan el margen actual.

### Logo blanco

- Archivo: `assets/logo-litoprocess-blanco.png` (700×136, fondo transparente). Es una copia de `https://servicios.litoprocess.com/flujo-caja/brand/isotipo-negativo.png`, el isotipo negativo de la marca.
- `pdf.ts` lo lee una sola vez al cargar el módulo (`existsSync` + `readFileSync`, con la ruta resuelta igual que `carpetaAssets`). Lo guarda como data URL en `LOGO_BLANCO_DATA_URL` y se dibuja con `fit: [130, 30]`, alineado a la derecha. Si no existe, queda en `null`, se usa el placeholder y se escribe un aviso con `Logger` de Nest.
- `assets/` ya se copia en la imagen de Docker (`Dockerfile`).

## Plan de implementación

1. **Paleta y rayado.** Tomar los hex de `propuesta_dark.png` y agregar `MARCA` y `rectanguloRayado` a `pdf.ts`. Todavía no los usa nadie. Una prueba comprueba que el SVG rayado se genera con las medidas pedidas.
2. **Funciones puras.** Agregar `titularBanner`, `subtituloBanner`, `siguientePaso` y `escalaComun` a `puntualidad.ts`. En `puntualidad.spec.ts` va un caso por regla:
   - titular con "llegaron", con "van" y en singular;
   - subtítulo con una paquetería, con varias, sin la parte 2 y sin retrasos;
   - siguiente paso en tránsito atrasada, en incidencia y sin paquetería;
   - escala con recolecciones nulas.

   Todavía no las usa nadie.

3. **Logo blanco.** Agregar la carga de `assets/logo-litoprocess-blanco.png` con su placeholder, y el archivo al repo.
4. **Tema oscuro en `generarPdf`.** Agregar `tema` y `pieDerecho`:
   - `background` dibuja el fondo negro y la franja solo en la página 1;
   - la cabecera oscura va dentro de `content`, con márgenes negativos o `absolutePosition` para llegar al borde;
   - el pie de marca va en todas las páginas.

   Las pruebas de campaña de `pdf.spec.ts` siguen pasando sin tocarlas.

5. **Componentes nuevos en `pdf.ts`.** Se agregan sin modificar los existentes, que comparte campaña:
   - `bannerResumen`;
   - `indicadoresConBorde`, las tarjetas separadas con borde superior;
   - `cuadrosPuntualidadMarca`, con 10 columnas, rayado y leyenda mono;
   - `barraTransportista`;
   - `notaLecturaRapida`;
   - `tarjetaAtencionMarca`, con cabecera gris, pastilla de dos líneas, fechas mono y botón "Siguiente paso";
   - la leyenda con la escala común;
   - los tonos de pastilla de la paleta nueva, agregados a `TONOS` sin cambiar los existentes.

   Si un componente de la SPEC 07 queda sin uso al final del paso 6, se quita.

6. **Rediseño de `tracking-oportunidad.pdf.ts`.**
   - Pasar `tema: 'oscuro'` y `pieDerecho`.
   - Armar la portada con banner, tarjetas, cuadros, transportistas, lectura rápida y atención.
   - Cambiar `COLOR_SEGMENTO`, `COLOR_GRUPO`, las pastillas, el fondo de fila y Vs. Prog. a `MARCA`.
   - Ajustar `ladoCuadros` a 10 columnas y a los altos nuevos (cabecera oscura y banner).
7. **Muestra.** En `pdf.spec.ts`, mover `AHORA` al 8 dic 2026 y cambiar el nombre de la oportunidad a "Envío La Gaceta · Diciembre", como en `propuesta_dark.png`. Actualizar las aserciones de la SPEC 07 que dependen de la fecha: +11 y +8 días, 15 y 14 días en tránsito, escala de 15 días. `PDF_MUESTRA=1` sigue escribiendo la muestra horizontal y la vertical.
8. **README.** En "Reportes PDF", apuntar a `references/nuevo/propuesta_dark.png` y a esta spec, y mencionar el logo blanco en `assets/`.

## Criterios de aceptación

- [ ] `npm run lint` no agrega avisos nuevos. `npm test` y `npm run test:e2e` no agregan fallos nuevos.
- [ ] El PDF de campaña no cambia: sus pruebas pasan sin modificarse, y la muestra de campaña se ve igual que antes de esta spec (cabecera, pie y colores).
- [ ] En la muestra, la página 1 tiene:
  - el fondo negro de lado a lado, sin margen arriba ni a los lados;
  - "REPORTE DE TRACKING · OPORTUNIDAD" y el título "Envío La Gaceta · Diciembre" en color crema;
  - CLIENTE, ORDEN y VENDEDOR en columnas con divisores verticales;
  - la pastilla amarilla "Corte al 8 DIC 2026";
  - debajo, la franja de 4 colores.
- [ ] Con `assets/logo-litoprocess-blanco.png`, el logo se dibuja sobre el fondo negro. Sin el archivo, el PDF se genera sin error, con el placeholder, y el log muestra el aviso.
- [ ] El banner dice "16 de 19 guías llegaron a tiempo" y debajo "Los 3 retrasos son de FedEx · Flete entregó el 100% en fecha". A la derecha, "2 guías sin confirmar entrega".
- [ ] Las tarjetas están separadas y llevan un borde superior marino, marino, verde y rojo. Los valores son los de la SPEC 07 (19; 17 y 89.5 %; 84.2 %; 3 y 15.8 %), con las cifras en Roboto Mono.
- [ ] La gráfica dibuja 19 cuadros en 2 filas de 10 y 9: 16 verdes, 1 amarillo y 2 rojos rayados. La leyenda dice "■ = 1 guía" y muestra 16 (84.2 %), 1 (5.3 %) y 2 (10.5 %).
- [ ] "Por transportista" dibuja barras continuas:
  - Flete: todo verde, con "100% a tiempo" en verde.
  - FedEx: 5/8 verde, 1/8 amarillo y 2/8 rojo rayado, con "62.5% a tiempo" en rojo.
- [ ] La caja azul claro dice "**Lectura rápida:** Los **3 retrasos** son guías de FedEx. Las 11 guías de Flete llegaron antes o en la fecha programada."
- [ ] "Requiere atención" va en rojo, con "Ordenadas por días de retraso" a la derecha, y tiene 2 tarjetas:
  - Querétaro: "+11 / días", recolección 23 nov, programada 27 nov, hoy 8 dic en rojo, "15 días en tránsito · sin confirmación de entrega" y el botón "Siguiente paso: Contactar a FedEx".
  - León: "+8 / días", tramo gris de 1 día a la izquierda, "14 días en tránsito" y el mismo botón.
  - La leyenda dice "Escala común: 23 nov → 8 dic (15 días)".
- [ ] El pie de todas las páginas dice "Litoprocess · impresos + soluciones · Logística" y "Orden L39634 · Corte 8 dic 2026 · Pág. n/N". Sin orden no aparece "Orden".
- [ ] La página de detalle conserva la estructura de la SPEC 07, sin cabecera oscura. Usa la paleta nueva: "Atrasada" roja sólida en Querétaro y León, "Atrasada" amarilla con borde en Guadalajara y "A tiempo" verde claro.
- [ ] Con 60 guías, la leyenda dice "■ = 2 guías", hay como máximo 5 filas de 10 cuadros y la leyenda de conteo suma 60.
- [ ] Con 300 guías y una sola en tránsito atrasada, el tramo rayado de su paquetería mide al menos 3 pt.
- [ ] Sin retrasos:
  - el subtítulo dice "Sin retrasos · {pct} entregadas";
  - no hay caja de "Lectura rápida";
  - el borde de "Con atraso" es gris.
- [ ] Sin guías que requieran atención, el banner no lleva la alerta y la columna izquierda ocupa todo el ancho.
- [ ] Con una guía a tiempo en tránsito, el titular dice "van a tiempo".
- [ ] Una incidencia sin retraso tiene la pastilla "Incidencia" y el botón "Siguiente paso: Revisar incidencia".
- [ ] Con guías CRECE y externas, la cabecera oscura aparece solo en la página 1. La portada de externas empieza con "Envíos externos", su banner y sus tarjetas.
- [ ] La portada del fixture cabe en una página, en horizontal y en vertical.
- [ ] Con 5 guías que requieren atención, la portada cabe en una página en las dos orientaciones: van las tarjetas que caben y el resto en "y N más".
- [ ] Con 300 guías de 6 paqueterías en horizontal, la portada cabe en una página, sin la caja "Lectura rápida".
- [ ] `PDF_MUESTRA=1 npm test` deja `var/pdf/oportunidad-muestra.pdf` y `var/pdf/oportunidad-muestra-vertical.pdf`.
- [ ] Las rutas, los nombres de los adjuntos, las consultas SQL y los Excel no cambian.

## Decisiones

- **Sí:** la paleta nueva y el pie en todo el PDF de oportunidad, incluido el detalle. Un mismo documento no debe mezclar dos rojos ni dos verdes.
- **No:** cambiar solo la página 1. El detalle se vería de otro documento.
- **Sí:** `MARCA` como objeto aparte de `COLOR`. Campaña sigue con `COLOR` sin cambios.
- **Sí:** cabecera oscura solo en la página 1. Así es la maqueta, y el detalle ya tiene su encabezado propio (SPEC 07).
- **Sí:** el logo blanco lo da el usuario. Se usa el PNG oficial de la marca (`https://servicios.litoprocess.com/flujo-caja/brand/isotipo-negativo.png`), copiado a `assets/`. Así es fiel a la marca. Con 700 px de ancho dibujado a 130 pt queda a ~390 ppp, suficiente para imprimir.
- **No:** SVG. Se planteó al principio, pero la marca ya publica el isotipo negativo en PNG y no hay que redibujarlo.
- **No:** derivar una silueta blanca del PNG actual, porque podría no ser el logo oficial.
- **Sí:** placeholder mientras falte el SVG, para que la implementación no se bloquee. El aviso en el log evita que se olvide.
- **Sí:** el titular cambia entre "llegaron" y "van" según haya guías a tiempo en tránsito. El número sigue siendo el de la tarjeta A tiempo, y no se afirma que llegó una guía que no ha llegado (misma razón que la frase 2 de la SPEC 07).
- **No:** contar solo las entregadas a tiempo en el titular, porque no coincidiría con la tarjeta.
- **Sí:** subtítulo corto generado con las mismas cuentas que `notaRetrasos`. Resume y no contradice la caja "Lectura rápida".
- **Sí:** "Siguiente paso" con texto fijo por caso ("Contactar a {paquetería}", "Revisar incidencia"). No necesita datos nuevos ni SQL.
- **No:** quitar el botón ni dejar un texto genérico para todas.
- **Sí:** 10 cuadros por fila y máximo 5 filas (50 cuadros), escalando con "■ = N guías". Es fiel a la maqueta y la altura tiene tope.
- **Sí (decidido durante la implementación):** la portada siempre cabe en una página. En carta horizontal no caben 3 tarjetas de atención, ni 4 transportistas con la caja "Lectura rápida". Por eso:
  - van solo las tarjetas de atención que caben (de 1 a 3), y el resto se suma a "y N más";
  - si la caja "Lectura rápida" no cabe ni con los cuadros al mínimo, se omite, porque el subtítulo del banner ya resume los retrasos.
- **No:** dejar que la portada ocupe 2 páginas en horizontal, ni un modo compacto solo para horizontal que se aleje de la maqueta.
- **No:** el lado fijo de la SPEC 07, porque con 19 guías se ve muy distinto de la maqueta.
- **Sí:** barra continua por transportista, con tramos proporcionales a las guías reales y un mínimo de 3 pt. Una sola guía atrasada no desaparece.
- **Sí:** se quedan Roboto y Roboto Mono, con mono para las cifras, las etiquetas, las fechas de la línea de tiempo y el pie. No hay que recalcular `anchoTexto`.
- **No:** agregar Inter.
- **Sí:** rayado con SVG para "en tránsito atrasada" en cuadros, barras y líneas de tiempo. Distingue "atrasada en tránsito" de "entregada con atraso" sin depender solo del color.
- **No:** rayado en las pastillas de la tabla, porque a ese tamaño no se lee.
- **Sí:** se sigue respetando `PDF_ORIENTACION` (SPEC 06 y 07 vigentes).
- **Sí:** mover la muestra al 8 dic 2026. Las cifras quedan iguales a las de la maqueta y se pueden comparar a ojo.
- **Sí:** las etiquetas de segmento de la SPEC 07 ("Entregadas a tiempo", "Entregadas con atraso", "En tránsito atrasada"), aunque la maqueta diga "Entregada con atraso" y "En tránsito, atrasadas". No se cambia el texto de una regla de la SPEC 07 por una diferencia de redacción.
- **Sí:** opciones nuevas en `generarPdf` (`tema`, `pieDerecho`) cuyo valor por defecto deja todo igual. Es el mismo patrón que `estiloDatos` y `corte` de la SPEC 07.

## Riesgos

| Riesgo                                                                                                       | Mitigación                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| En horizontal (612 pt de alto), la cabecera oscura, la franja y el banner restan altura y la portada no cabe | `medidaResumen` descuenta los altos nuevos y reduce el lado de los cuadros (siempre 10 columnas). Si aun así no cabe, omite la caja "Lectura rápida". La columna de atención muestra solo las tarjetas que caben (`altoPanelAtencionMarca`). Todos los altos salen de renglones con `lineHeightMode: 'css'` y se comprobaron contra pdfmake. |
| pdfmake no dibuja de lado a lado dentro de `content`, por los márgenes                                       | El fondo negro y la franja van en `background` (sin márgenes). Solo el texto va en `content`, alineado sobre ese fondo.                                                                                                                                                                                                                      |
| El PNG del logo cambia en el servidor de marca y el de `assets/` queda viejo                                 | El archivo se copia al repo: el PDF no depende de la red. Si la marca cambia, se reemplaza el archivo. Hay una prueba con el archivo real.                                                                                                                                                                                                   |
| Los hex aproximados de `MARCA` no coinciden con la marca oficial                                             | Se toman de la maqueta en el paso 1. Si Litoprocess tiene un manual de marca, se ajustan solo en `MARCA`.                                                                                                                                                                                                                                    |
| Mover `AHORA` rompe aserciones de la SPEC 07                                                                 | Es un cambio esperado y está en el paso 7. Las reglas de la SPEC 07 no cambian, solo sus valores de ejemplo.                                                                                                                                                                                                                                 |
| El rayado hace más pesado el PDF con cientos de cuadros                                                      | Como máximo hay 50 cuadros por gráfica y un tramo rayado por barra. Si pesa, el patrón se define una vez por tamaño y se reutiliza.                                                                                                                                                                                                          |

## Lo que **no** entra en esta spec

- Cambios visuales en el PDF de campaña.
- Cambiar la estructura del detalle de guías (solo cambian sus colores).
- Fuentes nuevas.
- Acciones de "Siguiente paso" configurables o guardadas.
- Cambios en la clasificación, las cifras, el SQL, los Excel o los correos.
- Orientación propia para oportunidad.
