import { createRequire } from 'node:module';
import { dirname, resolve, sep } from 'node:path';
import pdfmake from 'pdfmake';
import type {
  CanvasElement,
  Content,
  ContentTable,
  CustomTableLayout,
  TableCell,
  TDocumentDefinitions,
} from 'pdfmake/interfaces.js';
import { LOGO_LITOPROCESS_DATA_URL } from './logo.js';

const require = createRequire(import.meta.url);
const rutaFuentes = require.resolve('pdfmake/fonts/Roboto.js');
const carpetaFuentes = dirname(rutaFuentes) + sep;
// assets/fonts en la raíz del proyecto: src/common/ y dist/common/ quedan a la misma profundidad.
const carpetaAssets =
  resolve(import.meta.dirname, '..', '..', 'assets', 'fonts') + sep;
pdfmake.addFonts({
  ...require(rutaFuentes),
  // Monoespaciada para números de guía y fechas (licencia OFL, ver assets/fonts/OFL.txt).
  RobotoMono: {
    normal: carpetaAssets + 'RobotoMono-Regular.ttf',
    bold: carpetaAssets + 'RobotoMono-Bold.ttf',
    italics: carpetaAssets + 'RobotoMono-Regular.ttf',
    bolditalics: carpetaAssets + 'RobotoMono-Bold.ttf',
  },
});
// Los reportes no cargan imágenes ni archivos externos (el logo va embebido): solo las fuentes.
pdfmake.setUrlAccessPolicy(() => false);
pdfmake.setLocalAccessPolicy((ruta) => {
  const absoluta = resolve(ruta);
  return (
    absoluta.startsWith(carpetaFuentes) || absoluta.startsWith(carpetaAssets)
  );
});

/** Paleta del reporte: neutros y un solo color de marca. */
export const COLOR = {
  texto: '#111827',
  suave: '#6b7280',
  tenue: '#9ca3af',
  borde: '#e5e7eb',
  lineaTabla: '#eef0f3',
  fondo: '#f6f7f9',
  marca: '#1a237e',
  // Tonos de references/propuesta.png (SPEC 01).
  verde: '#2e7d4f',
  verdeTexto: '#1e7a46',
  verdeFondo: '#e3f2e8',
  ambar: '#e2a43b',
  rojo: '#c2410c',
  rojoTexto: '#b4380a',
  rojoFondo: '#fdf0e9',
  rojoFila: '#fdf3ee',
  rojoBorde: '#f4c7b0',
  rojoPastilla: '#fbe3d6',
  azul: '#3b82f6',
  gris: '#a3a9b3',
  grisFondo: '#eceef1',
  tarjeta: '#f2f3f5',
  // Tonos ámbar de references/campaña.png (SPEC 03).
  ambarTexto: '#8a5a0b',
  ambarFondo: '#fdf5e4',
  ambarBorde: '#f2d79c',
  ambarPastilla: '#f8e2b0',
} as const;

export type Orientacion = 'portrait' | 'landscape';

/** Traduce `PDF_ORIENTACION` del .env al valor de pdfmake (SPEC 06). */
export const orientacionPdf = (
  valor: 'horizontal' | 'vertical',
): Orientacion => (valor === 'vertical' ? 'portrait' : 'landscape');

/** Ancho útil de la hoja carta con márgenes de 36 pt. */
export const anchoUtil = (orientacion: Orientacion): number =>
  (orientacion === 'portrait' ? 612 : 792) - 36 * 2;

/** Ancho útil de la hoja carta horizontal con márgenes de 36 pt. */
export const ANCHO_UTIL = anchoUtil('landscape');

export interface DocumentoReporte {
  /** Texto pequeño sobre el título, p. ej. "Reporte de tracking · Oportunidad". */
  tipo: string;
  titulo: string;
  /** Pares etiqueta/valor bajo el título (cliente, orden...). */
  datos?: Array<[string, string]>;
  content: Content[];
  /** Por defecto carta horizontal. */
  orientacion?: Orientacion;
  /** Texto de la fecha bajo el logo, p. ej. `Corte al ${fecha}`. Por defecto la fecha sola. */
  leyendaFecha?: (fecha: string) => string;
}

/** Genera el PDF en memoria: hoja carta horizontal, encabezado con logo y pie con número de página. */
export function generarPdf({
  tipo,
  titulo,
  datos = [],
  content,
  orientacion = 'landscape',
  leyendaFecha = (f) => f,
}: DocumentoReporte): Promise<Buffer> {
  const fecha = new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'long',
    timeZone: 'America/Mexico_City',
  }).format(new Date());
  const definicion: TDocumentDefinitions = {
    pageSize: 'LETTER',
    pageOrientation: orientacion,
    pageMargins: [36, 32, 36, 40],
    defaultStyle: {
      font: 'Roboto',
      fontSize: 8,
      color: COLOR.texto,
      lineHeight: 1.15,
    },
    footer: (pagina, paginas) => ({
      margin: [36, 12, 36, 0],
      fontSize: 7,
      color: COLOR.tenue,
      columns: [
        { text: `${titulo} · Generado el ${fecha}` },
        {
          text: `Página ${pagina} de ${paginas}`,
          alignment: 'right',
          width: 80,
        },
      ],
    }),
    content: [
      cabecera(
        tipo,
        titulo,
        datos,
        leyendaFecha(fecha),
        anchoUtil(orientacion),
      ),
      ...content,
    ],
  };
  return pdfmake.createPdf(definicion).getBuffer();
}

function cabecera(
  tipo: string,
  titulo: string,
  datos: Array<[string, string]>,
  fecha: string,
  ancho: number,
): Content {
  return {
    stack: [
      {
        columns: [
          {
            width: '*',
            stack: [
              {
                text: tipo.toUpperCase(),
                fontSize: 7,
                color: COLOR.suave,
                characterSpacing: 0.8,
              },
              { text: titulo, fontSize: 16, bold: true, margin: [0, 3, 0, 4] },
              ...(datos.length > 0
                ? [
                    {
                      // Como en la propuesta: valores en negritas separados por espacio, sin puntos.
                      text: datos.flatMap(([etiqueta, valor], i) => [
                        ...(i > 0 ? [{ text: '      ' }] : []),
                        { text: `${etiqueta} `, color: COLOR.suave },
                        { text: valor, bold: true },
                      ]),
                      fontSize: 9,
                    },
                  ]
                : []),
            ],
          },
          {
            width: 130,
            stack: [
              {
                image: LOGO_LITOPROCESS_DATA_URL,
                fit: [120, 24],
                alignment: 'right',
              },
              {
                text: fecha,
                fontSize: 7,
                color: COLOR.tenue,
                alignment: 'right',
                margin: [0, 6, 0, 0],
              },
            ],
          },
        ],
      },
      linea(COLOR.borde, [0, 12, 0, 16], ancho),
    ],
  };
}

const linea = (
  color: string,
  margin: [number, number, number, number],
  ancho = ANCHO_UTIL,
): Content => ({
  canvas: [
    {
      type: 'line',
      x1: 0,
      y1: 0,
      x2: ancho,
      y2: 0,
      lineWidth: 0.75,
      lineColor: color,
    },
  ],
  margin,
});

export const texto = (valor: string | number | null | undefined): string =>
  valor == null ? '' : String(valor);

const normalizar = (valor: string) =>
  valor.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Color de cada estado de envío. Se decide por la descripción porque el resumen trae solo la
 * descripción y el detalle la parte en "a tiempo" / "con atraso".
 */
export function colorEstado(descripcion: string): string {
  const d = normalizar(descripcion);
  if (d.includes('incidencia')) return '#dc2626';
  if (d.includes('entregado'))
    return d.includes('atras') ? '#86c99a' : '#16a34a';
  if (d.includes('transito'))
    return d.includes('atras') ? '#f97316' : '#facc15';
  if (d.includes('empacado')) return '#818cf8';
  if (d.includes('cerrado')) return '#475569';
  if (d.includes('recogio')) return '#0ea5e9';
  if (d.includes('enviado')) return '#38bdf8';
  if (d.includes('cancelado')) return '#d1d5db';
  return '#94a3b8';
}

export const esEntregado = (descripcion: string) =>
  normalizar(descripcion).includes('entregado');
export const esIncidencia = (descripcion: string) =>
  normalizar(descripcion).includes('incidencia');

const punto = (color: string, tamano = 6): Content =>
  ({
    canvas: [
      {
        type: 'ellipse',
        x: tamano / 2,
        y: tamano / 2 + 1.5,
        r1: tamano / 2,
        r2: tamano / 2,
        color,
      },
    ],
    width: tamano + 4,
  }) as Content;

/** Celda de estado: punto de color y texto. */
export const celdaEstado = (descripcion: string): TableCell => ({
  columns: [punto(colorEstado(descripcion)), { text: descripcion, width: '*' }],
});

const porcentaje = (parte: number, total: number) =>
  total > 0 ? Math.round((parte / total) * 1000) / 10 : 0;
const formatoPct = (valor: number) =>
  `${valor.toLocaleString('es-MX', { maximumFractionDigits: 1 })}%`;

/** Título de sección con una nota opcional a la derecha. */
export function tituloSeccion(
  titulo: string,
  nota?: string,
  saltoDePagina = false,
): Content {
  return {
    columns: [
      { text: titulo, fontSize: 11, bold: true },
      ...(nota
        ? [
            {
              text: nota,
              fontSize: 8,
              color: COLOR.suave,
              alignment: 'right' as const,
            },
          ]
        : []),
    ],
    margin: [0, 0, 0, 10],
    ...(saltoDePagina && { pageBreak: 'before' as const }),
  };
}

/** Fila de indicadores: etiqueta pequeña y número grande sobre fondo gris claro. */
export function indicadores(
  items: Array<{
    etiqueta: string;
    valor: string;
    nota?: string;
    color?: string;
  }>,
): Content {
  return {
    columnGap: 10,
    columns: items.map((item) => ({
      width: '*',
      table: {
        widths: ['*'],
        body: [
          [
            {
              fillColor: COLOR.fondo,
              margin: [10, 8, 10, 8],
              stack: [
                {
                  text: item.etiqueta.toUpperCase(),
                  fontSize: 6.5,
                  color: COLOR.suave,
                  characterSpacing: 0.6,
                },
                {
                  text: item.valor,
                  fontSize: 18,
                  bold: true,
                  color: item.color ?? COLOR.texto,
                  margin: [0, 3, 0, 0],
                },
                // Siempre hay renglón de nota para que todas las tarjetas midan lo mismo.
                { text: item.nota ?? ' ', fontSize: 7, color: COLOR.suave },
              ],
            },
          ],
        ],
      },
      layout: 'noBorders',
    })),
    margin: [0, 0, 0, 16],
  };
}

export interface Segmento {
  etiqueta: string;
  valor: number;
  color: string;
}

/** Gráfica de dona (SVG) con el total al centro y la leyenda a la derecha. */
export function dona(
  titulo: string,
  segmentos: Segmento[],
  unidad: string,
): Content {
  const datos = segmentos.filter((s) => s.valor > 0);
  const total = datos.reduce((suma, s) => suma + s.valor, 0);
  const tamano = 120;
  const c = tamano / 2;
  const [rExterno, rInterno] = [c - 2, c - 22];

  let angulo = -Math.PI / 2;
  const trazos = datos.flatMap((s) => {
    const barrido = (s.valor / total) * Math.PI * 2;
    const inicio = angulo;
    angulo += barrido;
    // Un arco SVG no puede cerrar 360°: un segmento del 100% se dibuja en dos mitades.
    const partes =
      barrido >= Math.PI * 2 - 1e-6
        ? [
            [inicio, inicio + Math.PI],
            [inicio + Math.PI, angulo],
          ]
        : [[inicio, angulo]];
    return partes.map(
      ([a0, a1]) =>
        `<path d="${sector(c, c, rInterno, rExterno, a0, a1)}" fill="${s.color}" stroke="#ffffff" stroke-width="1.2"/>`,
    );
  });
  if (trazos.length === 0) {
    trazos.push(
      `<circle cx="${c}" cy="${c}" r="${(rExterno + rInterno) / 2}" fill="none" stroke="${COLOR.borde}" stroke-width="${rExterno - rInterno}"/>`,
    );
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tamano}" height="${tamano}" viewBox="0 0 ${tamano} ${tamano}">${trazos.join('')}</svg>`;

  return {
    stack: [
      {
        text: titulo,
        fontSize: 8,
        bold: true,
        color: COLOR.suave,
        margin: [0, 0, 0, 8],
      },
      {
        columnGap: 16,
        columns: [
          {
            width: tamano,
            stack: [
              { svg, width: tamano },
              {
                relativePosition: { x: 0, y: -(c + 14) },
                stack: [
                  {
                    text: String(total),
                    fontSize: 16,
                    bold: true,
                    alignment: 'center',
                  },
                  {
                    text: unidad,
                    fontSize: 7,
                    color: COLOR.suave,
                    alignment: 'center',
                  },
                ],
              },
            ],
          },
          { width: 190, margin: [0, 10, 0, 0], stack: [leyenda(datos, total)] },
        ],
      },
    ],
  };
}

function sector(
  cx: number,
  cy: number,
  r0: number,
  r1: number,
  a0: number,
  a1: number,
): string {
  const grande = a1 - a0 > Math.PI ? 1 : 0;
  const p = (r: number, a: number) =>
    `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  return `M ${p(r1, a0)} A ${r1} ${r1} 0 ${grande} 1 ${p(r1, a1)} L ${p(r0, a1)} A ${r0} ${r0} 0 ${grande} 0 ${p(r0, a0)} Z`;
}

const SIN_DATOS: Content = {
  text: 'Sin datos',
  color: COLOR.tenue,
  italics: true,
};

// pdfmake no acepta tablas sin filas: sin datos se muestra un texto.
function leyenda(segmentos: Segmento[], total: number): Content {
  if (segmentos.length === 0) return SIN_DATOS;
  return {
    table: {
      widths: [10, '*', 'auto', 'auto'],
      body: segmentos.map((s): TableCell[] => [
        punto(s.color, 7),
        { text: s.etiqueta },
        { text: String(s.valor), bold: true, alignment: 'right' },
        {
          text: formatoPct(porcentaje(s.valor, total)),
          color: COLOR.suave,
          alignment: 'right',
        },
      ]),
    },
    layout: {
      hLineWidth: () => 0,
      vLineWidth: () => 0,
      paddingLeft: () => 0,
      paddingRight: (i: number) => (i === 3 ? 0 : 8),
      paddingTop: () => 2.5,
      paddingBottom: () => 2.5,
    },
  };
}

/** Barra 100% apilada (p. ej. a tiempo / con atraso) con su leyenda debajo. */
export function barraApilada(
  titulo: string,
  segmentos: Segmento[],
  ancho: number,
): Content {
  const datos = segmentos.filter((s) => s.valor > 0);
  const total = datos.reduce((suma, s) => suma + s.valor, 0);
  let x = 0;
  const rects: CanvasElement[] =
    total === 0
      ? [
          {
            type: 'rect',
            x: 0,
            y: 0,
            w: ancho,
            h: 12,
            r: 3,
            color: COLOR.borde,
          },
        ]
      : datos.map((s) => {
          const w = (s.valor / total) * ancho;
          const rect: CanvasElement = {
            type: 'rect',
            x,
            y: 0,
            w,
            h: 12,
            color: s.color,
          };
          x += w;
          return rect;
        });

  return {
    stack: [
      {
        text: titulo,
        fontSize: 8,
        bold: true,
        color: COLOR.suave,
        margin: [0, 0, 0, 8],
      },
      { canvas: rects },
      {
        margin: [0, 7, 0, 0],
        fontSize: 7.5,
        columnGap: 14,
        columns: datos.map((s) => ({
          width: 'auto',
          columnGap: 0,
          columns: [
            punto(s.color, 7),
            {
              width: 'auto',
              text: [
                { text: `${s.etiqueta} ` },
                { text: formatoPct(porcentaje(s.valor, total)), bold: true },
              ],
            },
          ],
        })),
      },
    ],
  };
}

/** Barras horizontales (p. ej. guías por paquetería), de mayor a menor. */
export function barras(
  titulo: string,
  valores: Map<string, number>,
  ancho: number,
  maximo = 6,
): Content {
  const filas = [...valores.entries()].sort((a, b) => b[1] - a[1]);
  const visibles = filas.slice(0, maximo);
  const resto = filas.slice(maximo).reduce((suma, [, v]) => suma + v, 0);
  if (resto > 0) visibles.push(['Otras', resto]);
  const mayor = Math.max(1, ...visibles.map(([, v]) => v));
  const anchoEtiqueta = 80;
  const anchoBarra = ancho - anchoEtiqueta - 30;

  return {
    stack: [
      {
        text: titulo,
        fontSize: 8,
        bold: true,
        color: COLOR.suave,
        margin: [0, 0, 0, 6],
      },
      visibles.length === 0
        ? SIN_DATOS
        : {
            table: {
              widths: [anchoEtiqueta, anchoBarra, 22],
              body: visibles.map(([etiqueta, valor]): TableCell[] => [
                { text: etiqueta || 'Sin dato', noWrap: true, fontSize: 7.5 },
                {
                  canvas: [
                    {
                      type: 'rect',
                      x: 0,
                      y: 2,
                      w: Math.max(2, (valor / mayor) * anchoBarra),
                      h: 7,
                      r: 1.5,
                      color: COLOR.marca,
                    },
                  ],
                },
                {
                  text: String(valor),
                  bold: true,
                  alignment: 'right',
                  fontSize: 7.5,
                },
              ]),
            },
            layout: {
              hLineWidth: () => 0,
              vLineWidth: () => 0,
              paddingLeft: () => 0,
              paddingRight: () => 4,
              paddingTop: () => 2,
              paddingBottom: () => 2,
            },
          },
    ],
  };
}

/** Cuenta las filas por una columna (vacíos como "Sin dato"). */
export function contar<T>(
  filas: readonly T[],
  clave: (fila: T) => string | null | undefined,
): Map<string, number> {
  const conteo = new Map<string, number>();
  for (const fila of filas) {
    const k = clave(fila)?.trim() || 'Sin dato';
    conteo.set(k, (conteo.get(k) ?? 0) + 1);
  }
  return conteo;
}

/** Segmentos de dona a partir de un resumen "estado → total". */
export const segmentosPorEstado = (
  filas: ReadonlyArray<{ descripcionEstado: string; Total: number }>,
): Segmento[] =>
  filas
    .map((f) => ({
      etiqueta: texto(f.descripcionEstado),
      valor: Number(f.Total ?? 0),
      color: colorEstado(texto(f.descripcionEstado)),
    }))
    .sort((a, b) => b.valor - a.valor);

export interface Columna<T> {
  titulo: string;
  ancho: number | '*' | 'auto';
  valor: (fila: T, indice: number) => TableCell;
  alineacion?: 'left' | 'center' | 'right';
}

/** Tabla de detalle sin rejilla: encabezado gris en mayúsculas y separadores tenues. */
export function tablaDetalle<T>(
  columnas: Columna<T>[],
  filas: readonly T[],
): Content {
  return {
    table: {
      headerRows: 1,
      dontBreakRows: true,
      widths: columnas.map((c) => c.ancho),
      body: [
        columnas.map((c) => ({
          text: c.titulo.toUpperCase(),
          fontSize: 6.5,
          bold: true,
          color: COLOR.suave,
          characterSpacing: 0.4,
          alignment: c.alineacion ?? 'left',
        })),
        ...filas.map((fila, i) =>
          columnas.map((c) => {
            const celda = c.valor(fila, i);
            const base =
              typeof celda === 'string' ? { text: celda } : (celda as object);
            return { alignment: c.alineacion ?? 'left', ...base } as TableCell;
          }),
        ),
      ],
    },
    layout: {
      hLineWidth: (i: number, nodo: { table: { body: unknown[] } }) =>
        i === 0 || i === nodo.table.body.length ? 0 : i === 1 ? 0.75 : 0.5,
      hLineColor: (i: number) => (i === 1 ? COLOR.borde : COLOR.lineaTabla),
      vLineWidth: () => 0,
      paddingLeft: (i: number) => (i === 0 ? 0 : 6),
      paddingRight: () => 6,
      paddingTop: () => 5,
      paddingBottom: () => 5,
    },
    fontSize: 7.5,
  };
}

// ---------------------------------------------------------------------------
// Piezas de la propuesta visual (SPEC 01): pastillas, tarjetas con acento,
// barra de puntualidad con conteo, panel de atención y tabla con fondo por fila.
// ---------------------------------------------------------------------------

const CARACTERES =
  ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~áéíóúñÁÉÍÓÚÑü·—−…';
// Avance de cada carácter de CARACTERES en milésimas de em (Roboto-Regular y Roboto-Medium de pdfmake).
const ANCHOS_REGULAR = [
  248, 258, 320, 616, 562, 732, 622, 175, 342, 348, 431, 567, 197, 276, 264,
  413, 562, 562, 562, 562, 562, 562, 562, 562, 562, 562, 242, 211, 508, 549,
  523, 473, 898, 652, 623, 651, 656, 568, 553, 681, 713, 272, 552, 627, 539,
  873, 713, 688, 631, 688, 616, 594, 597, 648, 637, 887, 627, 601, 599, 265,
  411, 265, 418, 451, 309, 544, 562, 523, 564, 530, 348, 562, 551, 243, 239,
  507, 243, 877, 552, 570, 562, 568, 339, 516, 327, 551, 484, 751, 496, 473,
  496, 338, 244, 338, 680, 544, 530, 248, 570, 551, 552, 652, 568, 272, 688,
  648, 713, 551, 261, 781, 572, 669,
];
const ANCHOS_MEDIUM = [
  249, 265, 319, 603, 568, 736, 641, 167, 346, 350, 443, 555, 224, 340, 278,
  390, 568, 568, 568, 568, 568, 568, 568, 568, 568, 568, 264, 240, 509, 563,
  520, 486, 897, 663, 631, 653, 653, 565, 551, 681, 709, 283, 556, 632, 540,
  875, 709, 689, 638, 689, 629, 605, 609, 654, 646, 880, 631, 611, 603, 271,
  417, 271, 429, 448, 320, 539, 562, 522, 563, 536, 353, 567, 556, 255, 251,
  521, 255, 871, 557, 567, 562, 566, 354, 515, 333, 556, 496, 742, 503, 490,
  503, 333, 249, 333, 663, 539, 536, 261, 567, 556, 557, 663, 565, 283, 689,
  654, 709, 556, 283, 771, 563, 708,
];
const INDICE_CARACTER = new Map(Array.from(CARACTERES).map((c, i) => [c, i]));
const INDICE_N = INDICE_CARACTER.get('n') ?? 0;

interface OpcionesTexto {
  bold?: boolean;
  mono?: boolean;
  characterSpacing?: number;
}

/** Ancho en pt de un texto de una línea (Roboto; RobotoMono mide 0.6 em por carácter). */
export function anchoTexto(
  valor: string,
  fontSize: number,
  opciones: OpcionesTexto = {},
): number {
  const tabla = opciones.bold ? ANCHOS_MEDIUM : ANCHOS_REGULAR;
  const caracteres = Array.from(valor);
  const unidades = caracteres.reduce(
    (suma, c) =>
      suma + (opciones.mono ? 600 : tabla[INDICE_CARACTER.get(c) ?? INDICE_N]),
    0,
  );
  return (
    (unidades / 1000) * fontSize +
    caracteres.length * (opciones.characterSpacing ?? 0)
  );
}

/** Recorta un texto con "…" para que quepa en una línea de `ancho` pt. */
export function recortar(
  valor: string,
  ancho: number,
  fontSize: number,
  opciones: OpcionesTexto = {},
): string {
  if (anchoTexto(valor, fontSize, opciones) <= ancho) return valor;
  const caracteres = Array.from(valor);
  while (
    caracteres.length > 0 &&
    anchoTexto(caracteres.join('') + '…', fontSize, opciones) > ancho
  ) {
    caracteres.pop();
  }
  return caracteres.join('').trimEnd() + '…';
}

/** Alto de una línea de Roboto: (ascendente − descendente) = 1.172 em, por el lineHeight 1.15 del documento. */
const altoLinea = (fontSize: number) => fontSize * 1.172 * 1.15;

/** Tamaño de letra (hasta `minimo`) con el que el texto cabe en una línea; si ni así cabe, `minimo`. */
function tamanoQueCabe(
  valor: string,
  ancho: number,
  fontSize: number,
  minimo: number,
): number {
  for (let t = fontSize; t > minimo; t -= 0.25) {
    if (anchoTexto(valor, t) <= ancho) return t;
  }
  return minimo;
}

/**
 * Desplazamiento vertical para centrar texto de una línea dentro de una caja de `alto` dibujada
 * justo antes en el mismo stack (el texto con relativePosition no ocupa espacio).
 */
const centrarEn = (alto: number, fontSize: number) =>
  -alto / 2 - fontSize * 0.6;

export type TonoPastilla =
  'verde' | 'rojo' | 'gris' | 'rojoSolido' | 'rojoSuave' | 'ambar';

const TONOS: Record<
  TonoPastilla,
  { fondo: string; texto: string; punto?: string }
> = {
  verde: {
    fondo: COLOR.verdeFondo,
    texto: COLOR.verdeTexto,
    punto: COLOR.verde,
  },
  rojo: {
    fondo: COLOR.rojoPastilla,
    texto: COLOR.rojoTexto,
    punto: COLOR.rojo,
  },
  gris: { fondo: COLOR.grisFondo, texto: COLOR.suave, punto: COLOR.gris },
  rojoSolido: { fondo: COLOR.rojo, texto: '#ffffff' },
  rojoSuave: { fondo: COLOR.rojoPastilla, texto: COLOR.rojoTexto },
  ambar: {
    fondo: COLOR.ambarPastilla,
    texto: COLOR.ambarTexto,
    punto: COLOR.ambar,
  },
};

/** Pastilla redondeada con texto y, opcionalmente, un punto del mismo tono a la izquierda. */
export function pastilla(
  valor: string,
  tono: TonoPastilla,
  {
    fontSize = 6.5,
    punto = false,
    bold = true,
  }: { fontSize?: number; punto?: boolean; bold?: boolean } = {},
): Content {
  const t = TONOS[tono];
  const alto = fontSize + 5;
  const relleno = fontSize * 0.8;
  const diametro = fontSize * 0.55;
  const conPunto = punto && t.punto !== undefined;
  const separacion = conPunto ? diametro + 3 : 0;
  const ancho =
    relleno * 2 + separacion + anchoTexto(valor, fontSize, { bold });
  const canvas: CanvasElement[] = [
    {
      type: 'rect',
      x: 0,
      y: 0,
      w: ancho,
      h: alto,
      r: alto / 2,
      color: t.fondo,
    },
  ];
  if (conPunto) {
    canvas.push({
      type: 'ellipse',
      x: relleno + diametro / 2,
      y: alto / 2,
      r1: diametro / 2,
      r2: diametro / 2,
      color: t.punto,
    });
  }
  return {
    width: ancho,
    stack: [
      { canvas },
      {
        text: valor,
        fontSize,
        bold,
        color: t.texto,
        lineHeight: 1,
        noWrap: true,
        relativePosition: {
          x: relleno + separacion,
          y: centrarEn(alto, fontSize),
        },
      },
    ],
  } as Content;
}

/** Varias pastillas en una línea. */
export const filaPastillas = (
  pastillas: Content[],
  separacion = 5,
): Content => ({
  columnGap: separacion,
  columns: pastillas,
});

export interface TarjetaIndicador {
  etiqueta: string;
  valor: string;
  /** Texto pequeño junto al valor, p. ej. el porcentaje. */
  complemento?: string;
  nota?: string;
  color?: string;
  /**
   * Fondo de color y etiqueta del mismo tono: `true` o 'rojo' (p. ej. "Con atraso" mayor que 0),
   * 'ambar' (p. ej. "En tránsito" en campaña).
   */
  acento?: boolean | 'rojo' | 'ambar';
}

const ACENTOS = {
  rojo: {
    fondo: COLOR.rojoFondo,
    texto: COLOR.rojoTexto,
    complemento: COLOR.rojo,
  },
  ambar: {
    fondo: COLOR.ambarFondo,
    texto: COLOR.ambarTexto,
    complemento: COLOR.ambarTexto,
  },
} as const;

const acentoDe = (acento: TarjetaIndicador['acento']) =>
  acento === 'ambar' ? ACENTOS.ambar : acento ? ACENTOS.rojo : undefined;

/** Nota de tarjeta en una línea: primero reduce la letra (7 → 6 pt) y solo si no basta, recorta. */
function notaTarjeta(
  nota: string,
  ancho: number,
): { text: string; fontSize: number } {
  const fontSize = tamanoQueCabe(nota, ancho, 7, 6);
  return { text: recortar(nota, ancho, fontSize), fontSize };
}

/** Fila de tarjetas redondeadas de alto fijo, como en la propuesta. */
export function indicadoresConAcento(
  items: TarjetaIndicador[],
  ancho: number,
  separacion = 9,
): Content {
  const anchoTarjeta = (ancho - separacion * (items.length - 1)) / items.length;
  const alto = 58;
  const relleno = 10;
  return {
    columnGap: separacion,
    columns: items.map((item) => {
      const acento = acentoDe(item.acento);
      return {
        width: anchoTarjeta,
        stack: [
          {
            canvas: [
              {
                type: 'rect',
                x: 0,
                y: 0,
                w: anchoTarjeta,
                h: alto,
                r: 5,
                color: acento ? acento.fondo : COLOR.tarjeta,
              },
            ],
          },
          {
            relativePosition: { x: relleno, y: -alto + 9 },
            stack: [
              {
                text: item.etiqueta.toUpperCase(),
                fontSize: 6.5,
                bold: acento !== undefined,
                color: acento ? acento.texto : COLOR.suave,
                characterSpacing: 0.6,
              },
              {
                margin: [0, 4, 0, 3],
                lineHeight: 1,
                text: [
                  {
                    text: item.valor,
                    fontSize: 17,
                    bold: true,
                    color: item.color ?? COLOR.texto,
                  },
                  ...(item.complemento
                    ? [
                        {
                          text: `  ${item.complemento}`,
                          fontSize: 8.5,
                          color: acento ? acento.complemento : COLOR.suave,
                        },
                      ]
                    : []),
                ],
              },
              {
                ...notaTarjeta(item.nota ?? ' ', anchoTarjeta - relleno * 2),
                color: COLOR.suave,
                noWrap: true,
              },
            ],
          },
        ],
      };
    }),
    margin: [0, 0, 0, 16],
  } as Content;
}

const cuadro = (color: string, tamano = 6): Content =>
  ({
    width: tamano + 4,
    canvas: [{ type: 'rect', x: 0, y: 1.5, w: tamano, h: tamano, r: 1, color }],
  }) as Content;

/**
 * Barra 100% apilada con título, nota a la derecha (p. ej. "Base: 49 guías") y leyenda con
 * conteo, porcentaje y etiqueta por segmento.
 */
export function barraConConteo(
  titulo: string,
  nota: string,
  segmentos: Segmento[],
  ancho: number,
  {
    enLeyenda = (s) => s.valor > 0,
  }: {
    /** Qué segmentos van en la leyenda; por defecto los que no están en 0. La barra omite los 0. */
    enLeyenda?: (s: Segmento) => boolean;
  } = {},
): Content {
  const datos = segmentos.filter((s) => s.valor > 0);
  const leyendaBarra = segmentos.filter(enLeyenda);
  const total = datos.reduce((suma, s) => suma + s.valor, 0);
  const alto = 13;
  const hueco = 1.5;
  let x = 0;
  const rects: CanvasElement[] =
    total === 0
      ? [
          {
            type: 'rect',
            x: 0,
            y: 0,
            w: ancho,
            h: alto,
            r: 2,
            color: COLOR.borde,
          },
        ]
      : datos.map((s, i) => {
          const w = (s.valor / total) * ancho;
          const rect: CanvasElement = {
            type: 'rect',
            x,
            y: 0,
            w: Math.max(1, w - (i < datos.length - 1 ? hueco : 0)),
            h: alto,
            r: 2,
            color: s.color,
          };
          x += w;
          return rect;
        });

  return {
    stack: [
      tituloBloque(titulo, nota),
      { canvas: rects, margin: [0, 2, 0, 0] },
      {
        margin: [0, 8, 0, 0],
        columnGap: 10,
        columns: leyendaBarra.map((s) => ({
          width: '*',
          stack: [
            {
              columns: [
                cuadro(s.color),
                {
                  width: '*',
                  text: [
                    { text: String(s.valor), bold: true, fontSize: 9 },
                    {
                      text: ` ${formatoPct(porcentaje(s.valor, total))}`,
                      fontSize: 7.5,
                      color: COLOR.suave,
                    },
                  ],
                },
              ],
            },
            {
              text: s.etiqueta,
              fontSize: 7,
              color: COLOR.suave,
              margin: [10, 1, 0, 0],
            },
          ],
        })),
      },
    ],
  } as Content;
}

export interface ElementoAtencion {
  /** Texto principal en negritas, p. ej. la sucursal. */
  nombre: string;
  /** Texto suave junto al nombre, p. ej. "Tienda 38520". */
  complemento?: string;
  /** Segunda línea (puede mezclar fuentes, p. ej. guía en monoespaciada). */
  detalle: Array<{ text: string; mono?: boolean }>;
  etiquetas: Array<{ texto: string; tono: TonoPastilla }>;
}

const ICONO_ALERTA = `<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9" viewBox="0 0 9 9"><path d="M4.5 0.9 L8.4 8 H0.6 Z" fill="none" stroke="${COLOR.rojo}" stroke-width="0.9" stroke-linejoin="round"/><path d="M4.5 3.4 V5.5" stroke="${COLOR.rojo}" stroke-width="0.9" stroke-linecap="round"/><circle cx="4.5" cy="6.7" r="0.5" fill="${COLOR.rojo}"/></svg>`;

/**
 * Panel "Requiere atención": caja redondeada con borde rojo claro. Muestra hasta `maximo`
 * elementos y una línea "y N más"; cada línea va recortada a una sola línea para que el alto
 * del panel se pueda calcular.
 */
export function panelAtencion(
  titulo: string,
  conteo: string,
  elementos: ElementoAtencion[],
  ancho: number,
  maximo = 3,
): Content {
  const visibles = elementos.slice(0, maximo);
  const restantes = elementos.length - visibles.length;
  const relleno = 10;
  const interior = ancho - relleno * 2;
  // Alto de cada pieza (todas de una línea): encabezado, nombre + detalle + pastillas, "y N más".
  const encabezado = Math.max(9.5, altoLinea(7)) + 7;
  const altoElemento = altoLinea(9) + 3 + altoLinea(7) + 5 + 6.5 + 5;
  const alto =
    relleno * 2 +
    encabezado +
    visibles.length * altoElemento +
    Math.max(0, visibles.length - 1) * 6 +
    (restantes > 0 ? 4 + altoLinea(7) : 0);

  const elemento = (e: ElementoAtencion, i: number): Content => {
    const complemento = e.complemento ? ` · ${e.complemento}` : '';
    const anchoNombre = Math.max(20, interior - anchoTexto(complemento, 7.5));
    const detalle = e.detalle.map((d) => d.text).join('');
    const detalleCabe =
      anchoTexto(detalle, 7, { mono: e.detalle.some((d) => d.mono) }) <=
      interior;
    return {
      margin: [0, i === 0 ? 0 : 6, 0, 0],
      stack: [
        {
          noWrap: true,
          text: [
            {
              text: recortar(e.nombre, anchoNombre, 9, { bold: true }),
              fontSize: 9,
              bold: true,
            },
            { text: complemento, fontSize: 7.5, color: COLOR.suave },
          ],
        },
        {
          noWrap: true,
          margin: [0, 3, 0, 5],
          fontSize: 7,
          color: COLOR.suave,
          text: detalleCabe
            ? e.detalle.map((d) => ({
                text: d.text,
                ...(d.mono && { font: 'RobotoMono' }),
              }))
            : recortar(detalle, interior, 7),
        },
        filaPastillas(
          e.etiquetas.map((p) => pastilla(p.texto, p.tono, { fontSize: 6.5 })),
        ),
      ],
    } as Content;
  };

  return {
    stack: [
      {
        canvas: [
          {
            type: 'rect',
            x: 0,
            y: 0,
            w: ancho,
            h: alto,
            r: 6,
            color: COLOR.rojoFondo,
            lineColor: COLOR.rojoBorde,
            lineWidth: 0.75,
          },
        ],
      },
      {
        relativePosition: { x: relleno, y: -alto + relleno },
        // Una columna de ancho fijo: el contenido posicionado no hereda el ancho del panel.
        columns: [
          {
            width: interior,
            stack: [
              {
                columns: [
                  { svg: ICONO_ALERTA, width: 9, margin: [0, 0.5, 4, 0] },
                  {
                    width: '*',
                    text: titulo.toUpperCase(),
                    fontSize: 7,
                    bold: true,
                    color: COLOR.rojoTexto,
                    characterSpacing: 0.6,
                  },
                  {
                    width: 'auto',
                    text: conteo,
                    fontSize: 7,
                    color: COLOR.suave,
                    alignment: 'right',
                  },
                ],
                margin: [0, 0, 0, 7],
              },
              ...visibles.map(elemento),
              ...(restantes > 0
                ? [
                    {
                      text: `y ${restantes} más`,
                      fontSize: 7,
                      color: COLOR.rojoTexto,
                      margin: [0, 4, 0, 0],
                    },
                  ]
                : []),
            ],
          },
        ],
      },
    ],
  } as Content;
}

const ICONO_RELOJ = `<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9" viewBox="0 0 9 9"><circle cx="4.5" cy="4.5" r="3.8" fill="none" stroke="${COLOR.ambarTexto}" stroke-width="0.9"/><path d="M4.5 2.4 V4.6 L6 5.6" fill="none" stroke="${COLOR.ambarTexto}" stroke-width="0.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/**
 * Ancho máximo del texto de cada pastilla para que todas quepan en `disponible` pt: las que caben
 * conservan su ancho natural y el sobrante se reparte por igual entre las más largas.
 */
function limitesPastillas(
  textos: readonly string[],
  disponible: number,
  fontSize: number,
): number[] {
  const relleno = fontSize * 1.6; // 0.8 em por lado, como en pastilla()
  const naturales = textos.map((t) => anchoTexto(t, fontSize, { bold: true }));
  const limites = naturales.map(() => Number.POSITIVE_INFINITY);
  let restante = disponible - relleno * textos.length;
  let pendientes = naturales
    .map((ancho, i) => ({ ancho, i }))
    .sort((a, b) => a.ancho - b.ancho);
  while (pendientes.length > 0) {
    const parte = restante / pendientes.length;
    const caben = pendientes.filter((p) => p.ancho <= parte);
    if (caben.length === 0) {
      for (const p of pendientes) limites[p.i] = Math.max(0, parte);
      break;
    }
    for (const p of caben) restante -= p.ancho;
    pendientes = pendientes.filter((p) => p.ancho > parte);
  }
  return limites;
}

export interface ContenidoPendientes {
  /** Encabezado en mayúsculas, p. ej. "Pendientes de entrega". */
  titulo: string;
  /** A la derecha del encabezado, p. ej. "8 órdenes". */
  conteo: string;
  /** Línea grande, p. ej. "6 días desde la recolección". */
  titular: string;
  /** Línea suave, p. ej. "Las 22 entregadas tardaron 2 días · DHL 3 · FedEx 5". */
  secundaria: string;
  /** Textos de las pastillas ámbar, p. ej. "Del Bajío 3". */
  pastillas: string[];
}

/**
 * Panel "Pendientes de entrega" de campaña (SPEC 03): caja ámbar con icono de reloj, encabezado
 * con conteo, titular, línea secundaria y una fila de pastillas. Cada línea va recortada a una
 * sola línea para que el alto del panel se pueda calcular.
 */
export function panelPendientes(
  { titulo, conteo, titular, secundaria, pastillas }: ContenidoPendientes,
  ancho: number,
): Content {
  const relleno = 10;
  const interior = ancho - relleno * 2;
  const tamanoPastilla = 7;
  const separacionPastillas = 5;
  const limites = limitesPastillas(
    pastillas,
    interior - separacionPastillas * Math.max(0, pastillas.length - 1),
    tamanoPastilla,
  );
  const encabezado = Math.max(9.5, altoLinea(7)) + 7;
  const alto =
    relleno * 2 +
    encabezado +
    altoLinea(10) +
    4 +
    altoLinea(7) +
    (pastillas.length > 0 ? 7 + tamanoPastilla + 5 : 0);

  return {
    stack: [
      {
        canvas: [
          {
            type: 'rect',
            x: 0,
            y: 0,
            w: ancho,
            h: alto,
            r: 6,
            color: COLOR.ambarFondo,
            lineColor: COLOR.ambarBorde,
            lineWidth: 0.75,
          },
        ],
      },
      {
        relativePosition: { x: relleno, y: -alto + relleno },
        // Una columna de ancho fijo: el contenido posicionado no hereda el ancho del panel.
        columns: [
          {
            width: interior,
            stack: [
              {
                columns: [
                  { svg: ICONO_RELOJ, width: 9, margin: [0, 0.5, 4, 0] },
                  {
                    width: '*',
                    text: titulo.toUpperCase(),
                    fontSize: 7,
                    bold: true,
                    color: COLOR.ambarTexto,
                    characterSpacing: 0.6,
                  },
                  {
                    width: 'auto',
                    text: conteo,
                    fontSize: 7,
                    color: COLOR.suave,
                    alignment: 'right',
                  },
                ],
                margin: [0, 0, 0, 7],
              },
              {
                text: recortar(titular, interior, 10, { bold: true }),
                fontSize: 10,
                bold: true,
                noWrap: true,
                margin: [0, 0, 0, 4],
              },
              {
                text: recortar(secundaria, interior, 7),
                fontSize: 7,
                color: COLOR.suave,
                noWrap: true,
              },
              ...(pastillas.length > 0
                ? [
                    {
                      margin: [0, 7, 0, 0],
                      stack: [
                        filaPastillas(
                          pastillas.map((p, i) =>
                            pastilla(
                              recortar(p, limites[i], tamanoPastilla, {
                                bold: true,
                              }),
                              'ambar',
                              { fontSize: tamanoPastilla },
                            ),
                          ),
                          separacionPastillas,
                        ),
                      ],
                    },
                  ]
                : []),
            ],
          },
        ],
      },
    ],
  } as Content;
}

/** Título de bloque en 9 pt con nota a la derecha (como "Puntualidad de entrega" en la propuesta). */
export function tituloBloque(titulo: string, nota?: string): Content {
  return {
    columns: [
      { text: titulo, fontSize: 9, bold: true },
      ...(nota
        ? [
            {
              text: nota,
              fontSize: 7,
              color: COLOR.suave,
              alignment: 'right' as const,
              margin: [0, 1.5, 0, 0],
            },
          ]
        : []),
    ],
    margin: [0, 0, 0, 6],
  } as Content;
}

/**
 * Tabla de detalle con fondo opcional por fila (p. ej. rojo claro para incidencias) y un poco
 * de relleno a la izquierda para que el texto no toque el borde del fondo.
 */
export function tablaDetalleConFondo<T>(
  columnas: Columna<T>[],
  filas: readonly T[],
  fondo: (fila: T, indice: number) => string | undefined,
): Content {
  const tabla = tablaDetalle(columnas, filas) as ContentTable;
  return {
    ...tabla,
    layout: {
      ...(tabla.layout as CustomTableLayout),
      paddingLeft: () => 5,
      paddingTop: () => 6,
      paddingBottom: () => 6,
      fillColor: (fila: number) =>
        fila === 0 ? null : (fondo(filas[fila - 1], fila - 1) ?? null),
    },
  };
}

const PAQUETERIAS: Record<string, string> = {
  FEDEX: 'FedEx',
  DHL: 'DHL',
  UPS: 'UPS',
};

/** Nombre de paquetería para mostrar: la consulta lo trae en mayúsculas ('FEDEX' → 'FedEx', 'ESTAFETA' → 'Estafeta'). */
export function nombrePaqueteria(p: string | null | undefined): string {
  const v = (p ?? '').trim();
  if (!v) return 'Sin dato';
  const conocido = PAQUETERIAS[v.toUpperCase()];
  if (conocido) return conocido;
  return v.length <= 3
    ? v.toUpperCase()
    : v.charAt(0).toUpperCase() + v.slice(1).toLowerCase();
}

/** Texto en Roboto Mono, para números de orden y guía y fechas. */
export const textoMono = (valor: string): Content => ({
  text: valor,
  font: 'RobotoMono',
});

/** Celda de dos líneas: texto principal y texto suave debajo. */
export function celdaDoble(
  principal: Content | string,
  secundario?: string,
  { alineacion }: { alineacion?: 'left' | 'right' | 'center' } = {},
): TableCell {
  return {
    stack: [
      typeof principal === 'string' ? { text: principal } : principal,
      ...(secundario
        ? [
            {
              text: secundario,
              fontSize: 6.5,
              color: COLOR.suave,
              margin: [0, 1.5, 0, 0],
            },
          ]
        : []),
    ],
    ...(alineacion && { alignment: alineacion }),
  } as TableCell;
}

export { formatoPct, porcentaje };
