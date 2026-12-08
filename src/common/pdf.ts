import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve, sep } from 'node:path';
import { Logger } from '@nestjs/common';
import pdfmake from 'pdfmake';
import type {
  CanvasElement,
  Content,
  ContentTable,
  CustomTableLayout,
  TableCell,
  TDocumentDefinitions,
} from 'pdfmake/interfaces.js';
import { formatoFechaCorte } from './fechas.js';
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
/**
 * Logo blanco para la cabecera oscura (SPEC 08): assets/logo-litoprocess-blanco.png (isotipo
 * negativo de la marca), leído una sola vez como data URL. Sin el archivo se dibuja un recuadro
 * con "Litoprocess" y se avisa en el log.
 */
const rutaLogoBlanco = resolve(
  import.meta.dirname,
  '..',
  '..',
  'assets',
  'logo-litoprocess-blanco.png',
);
export const LOGO_BLANCO_DATA_URL: string | null = existsSync(rutaLogoBlanco)
  ? `data:image/png;base64,${readFileSync(rutaLogoBlanco).toString('base64')}`
  : null;
if (LOGO_BLANCO_DATA_URL === null) {
  new Logger('Pdf').warn(
    `No existe ${rutaLogoBlanco}: el PDF de oportunidad usa un recuadro en lugar del logo blanco (SPEC 08).`,
  );
}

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
  // Tonos de references/nuevo/ (SPEC 07).
  verdeTarjeta: '#eef6f0',
  tramoGris: '#e7e2df',
  notaFondo: '#f2f3f6',
} as const;

/**
 * Paleta de references/nuevo/propuesta_dark.png (SPEC 08), tomada con cuentagotas de la maqueta.
 * Solo la usa el PDF de oportunidad; campaña sigue con COLOR.
 */
export const MARCA = {
  /** Fondo de la cabecera y botón "Siguiente paso". */
  negro: '#151515',
  /** Recuadro del logo y divisores sobre negro. */
  negroSuave: '#2a2a2a',
  divisor: '#3a3a3a',
  /** Etiquetas sobre negro. */
  grisCabecera: '#9a9a9a',
  /** Título sobre negro. */
  crema: '#fdfadb',
  marino: '#28327a',
  /** Caja "Lectura rápida". */
  marinoFondo: '#eef0f8',
  amarillo: '#ffe400',
  amarilloFondo: '#fff6bf',
  amarilloBorde: '#e8cf00',
  amarilloTexto: '#7a6200',
  rojo: '#e73034',
  /** Franjas del rayado y texto rojo. */
  rojoOscuro: '#b3171d',
  rojoTexto: '#b3171d',
  /** Alerta del banner y filas de atención. */
  rojoFondo: '#fdecec',
  verde: '#70b62c',
  verdeTexto: '#3f7a12',
  verdeFondo: '#eaf5df',
  /** Banner y cabecera de las tarjetas de atención. */
  grisFondo: '#fafaf6',
  borde: '#dcdad0',
  /** Tramo de la línea de tiempo antes de la recolección. */
  tramoGris: '#efeee8',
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
  /** Pares etiqueta/valor bajo el título (cliente, orden...); el tercer elemento pide Roboto Mono. */
  datos?: DatoCabecera[];
  content: Content[];
  /** Por defecto carta horizontal. */
  orientacion?: Orientacion;
  /** Texto de la fecha bajo el logo, p. ej. `Corte al ${fecha}`. Por defecto la fecha sola. */
  leyendaFecha?: (fecha: string) => string;
  /** Fecha de corte en negritas bajo el logo ("Corte al 7 dic 2026"). Sin ella, se usa leyendaFecha. */
  corte?: Date;
  /**
   * 'claro' (por defecto, campaña): cabecera y pie actuales. 'oscuro' (oportunidad, SPEC 08):
   * cabecera negra con franja de marca en la página 1 y pie de marca en todas.
   */
  tema?: 'claro' | 'oscuro';
  /** Texto del pie derecho antes de "Pág. n/N" en el tema oscuro, p. ej. "Orden L39634 · Corte 8 dic 2026". */
  pieDerecho?: string;
}

export type DatoCabecera = [string, string, { mono?: boolean }?];

/** Genera el PDF en memoria: hoja carta horizontal, encabezado con logo y pie con número de página. */
export function generarPdf({
  tipo,
  titulo,
  datos = [],
  content,
  orientacion = 'landscape',
  leyendaFecha = (f) => f,
  corte,
  tema = 'claro',
  pieDerecho,
}: DocumentoReporte): Promise<Buffer> {
  const fecha = new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'long',
    timeZone: 'America/Mexico_City',
  }).format(new Date());
  if (tema === 'oscuro') {
    return pdfmake
      .createPdf(
        documentoOscuro({
          tipo,
          titulo,
          datos,
          content,
          orientacion,
          corte: corte ?? new Date(),
          pieDerecho,
        }),
      )
      .getBuffer();
  }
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
        datosEnLinea(datos),
        corte
          ? [
              { text: 'Corte al ' },
              {
                text: formatoFechaCorte(corte),
                bold: true,
                color: COLOR.texto,
              },
            ]
          : leyendaFecha(fecha),
        anchoUtil(orientacion),
        corte ? 7.5 : 7,
      ),
      ...content,
    ],
  };
  return pdfmake.createPdf(definicion).getBuffer();
}

/** Como en la propuesta (SPEC 01): valores en negritas separados por espacio, sin puntos. */
function datosEnLinea(datos: DatoCabecera[]): Content[] {
  if (datos.length === 0) return [];
  return [
    {
      text: datos.flatMap(([etiqueta, valor], i) => [
        ...(i > 0 ? [{ text: '      ' }] : []),
        { text: `${etiqueta} `, color: COLOR.suave },
        { text: valor, bold: true },
      ]),
      fontSize: 9,
    },
  ];
}

function cabecera(
  tipo: string,
  titulo: string,
  datos: Content[],
  fecha: string | Content[],
  ancho: number,
  tamanoFecha = 7,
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
              ...datos,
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
                fontSize: tamanoFecha,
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
// barra de puntualidad con conteo y tabla con fondo por fila.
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
  | 'verde'
  | 'rojo'
  | 'gris'
  | 'rojoSolido'
  | 'rojoSuave'
  | 'ambar'
  | 'ambarSuave'
  | 'marcaVerde'
  | 'marcaRojo'
  | 'marcaAmarillo';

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
  // "Atrasada" entregada del detalle de references/nuevo/ (SPEC 07), con borde ámbar.
  ambarSuave: { fondo: COLOR.ambarFondo, texto: COLOR.ambarTexto },
  // Paleta de marca del PDF de oportunidad (SPEC 08).
  marcaVerde: { fondo: MARCA.verdeFondo, texto: MARCA.verdeTexto },
  marcaRojo: { fondo: MARCA.rojo, texto: '#ffffff' },
  marcaAmarillo: { fondo: MARCA.amarilloFondo, texto: MARCA.amarilloTexto },
};

/**
 * Pastilla redondeada con texto y, opcionalmente, un punto del mismo tono a la izquierda o un
 * borde de color.
 */
export function pastilla(
  valor: string,
  tono: TonoPastilla,
  {
    fontSize = 6.5,
    punto = false,
    bold = true,
    borde,
  }: {
    fontSize?: number;
    punto?: boolean;
    bold?: boolean;
    borde?: string;
  } = {},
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
      ...(borde && { lineColor: borde, lineWidth: 0.75 }),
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

// ---------------------------------------------------------------------------
// Piezas de references/nuevo/ (SPEC 07) que siguen en uso: medición de renglones, altos de la
// hoja, encabezado del detalle y tabla agrupada. Las de la portada las sustituyó la SPEC 08.
// ---------------------------------------------------------------------------

export interface ParteTexto {
  texto: string;
  negritas?: boolean;
}

/** Renglones que ocupa un texto con partes en negritas al partirlo por palabras en `ancho` pt. */
export function renglones(
  partes: readonly ParteTexto[],
  ancho: number,
  fontSize: number,
): number {
  const palabras = partes.flatMap((p) =>
    p.texto
      .split(/(\s+)/)
      .filter((t) => t.length > 0)
      .map((t) => ({ t, bold: p.negritas ?? false })),
  );
  let lineas = 1;
  let actual = 0;
  for (const { t, bold } of palabras) {
    const w = anchoTexto(t, fontSize, { bold });
    const espacio = /^\s+$/.test(t);
    if (!espacio && actual > 0 && actual + w > ancho) {
      lineas++;
      actual = w;
    } else if (!(espacio && actual === 0)) {
      actual += w;
    }
  }
  return lineas;
}

/** Alto útil de la hoja carta con los márgenes de generarPdf (32 arriba, 40 abajo). */
export const altoUtil = (orientacion: Orientacion): number =>
  (orientacion === 'portrait' ? 792 : 612) - 32 - 40;

/** Alto aproximado de tituloSeccion con su margen. */
export const ALTO_TITULO_SECCION = 28;

export interface LineaTiempoPdf {
  escala: number;
  inicio: number;
  dentroPlazo: number;
  retraso: number;
  recoleccion: string;
  /** null: sin fecha programada (no hay etiqueta "Programada"). */
  programada: string | null;
  hoy: string;
}

/** Encabezado de la página de detalle: título, subtítulo, logo y nota (references/nuevo/detalle_oportunidad.png). */
export function encabezadoDetalle(
  titulo: string,
  subtitulo: Array<{ text: string; bold?: boolean; mono?: boolean }>,
  nota: string,
  ancho: number,
  saltoDePagina = true,
): Content {
  return {
    stack: [
      {
        columns: [
          {
            width: '*',
            stack: [
              { text: titulo, fontSize: 16, bold: true, margin: [0, 0, 0, 4] },
              {
                fontSize: 8,
                color: COLOR.suave,
                text: subtitulo.map((p) => ({
                  text: p.text,
                  ...(p.bold && { bold: true, color: COLOR.texto }),
                  ...(p.mono && { font: 'RobotoMono' }),
                })),
              },
            ],
          },
          {
            width: 150,
            stack: [
              {
                image: LOGO_LITOPROCESS_DATA_URL,
                fit: [110, 22],
                alignment: 'right',
              },
              {
                text: nota,
                fontSize: 7.5,
                color: COLOR.suave,
                alignment: 'right',
                margin: [0, 6, 0, 0],
              },
            ],
          },
        ],
      },
      linea(COLOR.borde, [0, 10, 0, 8], ancho),
    ],
    ...(saltoDePagina && { pageBreak: 'before' as const }),
  } as Content;
}

/**
 * Tabla de detalle agrupada: cada grupo lleva una fila de título de color ("Con atraso · 3 guías")
 * antes de sus filas, y cada fila puede llevar fondo.
 */
export function tablaDetalleAgrupada<T>(
  columnas: Columna<T>[],
  grupos: ReadonlyArray<{ titulo: string; color: string; filas: readonly T[] }>,
  fondo: (fila: T) => string | undefined,
): Content {
  type Fila = { titulo: string; color: string } | { fila: T };
  const filas: Fila[] = grupos.flatMap((g) => [
    { titulo: g.titulo, color: g.color },
    ...g.filas.map((fila) => ({ fila })),
  ]);
  const esTitulo = (f: Fila): f is { titulo: string; color: string } =>
    'titulo' in f;
  const body: TableCell[][] = [
    columnas.map((c) => ({
      text: c.titulo.toUpperCase(),
      fontSize: 6.5,
      bold: true,
      color: COLOR.suave,
      characterSpacing: 0.4,
      alignment: c.alineacion ?? 'left',
    })),
    ...filas.map((f, i): TableCell[] => {
      if (esTitulo(f)) {
        return [
          {
            text: f.titulo,
            colSpan: columnas.length,
            bold: true,
            fontSize: 7.5,
            color: f.color,
            margin: [0, i === 0 ? 4 : 10, 0, 0],
          },
          ...columnas.slice(1).map(() => ({ text: '' })),
        ];
      }
      return columnas.map((c) => {
        const celda = c.valor(f.fila, i);
        const base =
          typeof celda === 'string' ? { text: celda } : (celda as object);
        return { alignment: c.alineacion ?? 'left', ...base } as TableCell;
      });
    }),
  ];
  return {
    table: {
      headerRows: 1,
      dontBreakRows: true,
      widths: columnas.map((c) => c.ancho),
      body,
    },
    layout: {
      hLineWidth: (i: number) => {
        if (i === 0 || i === body.length) return 0;
        if (i === 1) return 0.75;
        // Sin línea entre el título de un grupo y su primera fila.
        return esTitulo(filas[i - 2]) ? 0 : 0.5;
      },
      hLineColor: (i: number) => (i === 1 ? COLOR.texto : COLOR.borde),
      vLineWidth: () => 0,
      paddingLeft: () => 5,
      paddingRight: () => 6,
      paddingTop: () => 6,
      paddingBottom: () => 6,
      fillColor: (i: number) => {
        if (i === 0) return null;
        const f = filas[i - 1];
        return esTitulo(f) ? null : (fondo(f.fila) ?? null);
      },
    },
    fontSize: 7.5,
  } as Content;
}

// ---------------------------------------------------------------------------
// Piezas de references/nuevo/propuesta_dark.png (SPEC 08): cabecera oscura con franja de marca,
// pie de marca, banner de resumen, tarjetas con borde superior, cuadros con rayado, barras por
// transportista, "Lectura rápida" y tarjetas de atención con "Siguiente paso".
//
// Todas fijan el alto de renglón (lineHeightMode 'css': fontSize × interlínea) para que los altos
// calculados de las cajas no dependan de las métricas de Roboto o Roboto Mono.
// ---------------------------------------------------------------------------

const INTERLINEA = 1.3;
/** Alto de un renglón de las piezas de la SPEC 08. */
const renglon = (fontSize: number, interlinea = INTERLINEA) =>
  fontSize * interlinea;
const CSS = { lineHeight: INTERLINEA, lineHeightMode: 'css' } as const;
const MONO = 'RobotoMono';

/** Desplazamiento para centrar un renglón (estilo CSS) en una caja de `alto` dibujada justo antes. */
const centradoCss = (alto: number, fontSize: number) =>
  -alto + (alto - renglon(fontSize)) / 2;

/** Rojo con franjas diagonales oscuras ("en tránsito atrasada"), como fragmento SVG. */
let siguienteId = 0;
function fragmentoRayado(
  x: number,
  y: number,
  w: number,
  h: number,
  radio = 0,
): string {
  const id = `rayado${++siguienteId}`;
  const paso = 4.2;
  const trazos: string[] = [];
  for (let k = x - h; k < x + w + paso; k += paso) {
    trazos.push(`M${k.toFixed(2)} ${y} L${(k + h).toFixed(2)} ${y + h}`);
  }
  return (
    `<defs><clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radio}"/></clipPath></defs>` +
    `<g clip-path="url(#${id})"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${MARCA.rojo}"/>` +
    `<path d="${trazos.join(' ')}" stroke="${MARCA.rojoOscuro}" stroke-width="1.7"/></g>`
  );
}

const svg = (w: number, h: number, cuerpo: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${cuerpo}</svg>`;

/** SVG de un rectángulo (opcionalmente redondeado) rojo con franjas diagonales rojo oscuro. */
export function rectanguloRayado(
  ancho: number,
  alto: number,
  { radio = 0 }: { radio?: number } = {},
): string {
  return svg(ancho, alto, fragmentoRayado(0, 0, ancho, alto, radio));
}

/** Relleno de una pieza de la SPEC 08: un color o el rayado de "en tránsito atrasada". */
export type Relleno = `#${string}` | 'rayado';

const fragmentoRect = (
  x: number,
  y: number,
  w: number,
  h: number,
  relleno: Relleno,
  radio = 0,
) =>
  relleno === 'rayado'
    ? fragmentoRayado(x, y, w, h, radio)
    : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radio}" fill="${relleno}"/>`;

/** Muestra de color de una leyenda (cuadro o trazo), con rayado si hace falta. */
const muestra = (relleno: Relleno, w: number, h: number, radio = 1.5) =>
  svg(w, h, fragmentoRect(0, 0, w, h, relleno, radio));

/**
 * Anchos de los tramos de una barra, proporcionales a `valores`. Todo tramo con valor mide al
 * menos `minimo` pt; lo que falte se descuenta del tramo más ancho (SPEC 08).
 */
export function anchosTramos(
  valores: readonly number[],
  ancho: number,
  minimo = 3,
): number[] {
  const total = valores.reduce((s, v) => s + v, 0);
  if (total <= 0) return valores.map(() => 0);
  const anchos = valores.map((v) => (v / total) * ancho);
  let faltante = 0;
  anchos.forEach((w, i) => {
    if (valores[i] > 0 && w < minimo) {
      faltante += minimo - w;
      anchos[i] = minimo;
    }
  });
  if (faltante > 0) {
    const mayor = anchos.indexOf(Math.max(...anchos));
    anchos[mayor] -= faltante;
  }
  return anchos;
}

/** Barra redondeada con tramos de color o rayados, uno tras otro. */
function svgBarra(
  tramos: ReadonlyArray<{ ancho: number; relleno: Relleno }>,
  ancho: number,
  alto: number,
  fondo: string = MARCA.tramoGris,
): string {
  const id = `barra${++siguienteId}`;
  let x = 0;
  const cuerpo = tramos
    .filter((t) => t.ancho > 0)
    .map((t) => {
      const parte = fragmentoRect(x, 0, t.ancho, alto, t.relleno);
      x += t.ancho;
      return parte;
    })
    .join('');
  return svg(
    ancho,
    alto,
    `<defs><clipPath id="${id}"><rect x="0" y="0" width="${ancho}" height="${alto}" rx="${alto / 2}"/></clipPath></defs>` +
      `<g clip-path="url(#${id})"><rect x="0" y="0" width="${ancho}" height="${alto}" fill="${fondo}"/>${cuerpo}</g>`,
  );
}

/** Caja con fondo dibujado detrás (fuera del flujo) y contenido con relleno; el alto lo da `alto`. */
function caja(
  fondo: Content,
  contenido: Content,
  margin: [number, number, number, number],
): Content {
  return {
    stack: [
      { ...(fondo as object), relativePosition: { x: 0, y: 0 } } as Content,
      { ...(contenido as object), margin } as Content,
    ],
  } as Content;
}

// --- Cabecera oscura y pie ---------------------------------------------------

const MARGENES: [number, number, number, number] = [36, 32, 36, 40];
const CABECERA = {
  tipo: 6.5,
  titulo: 20,
  tituloMinimo: 13,
  etiqueta: 6,
  valor: 9.5,
  separacionTipo: 5,
  separacionTitulo: 8,
  separacionDato: 3,
  rellenoInferior: 18,
  franja: 4,
  separacionContenido: 14,
} as const;
const altoTextoCabecera =
  renglon(CABECERA.tipo) +
  CABECERA.separacionTipo +
  renglon(CABECERA.titulo) +
  CABECERA.separacionTitulo +
  renglon(CABECERA.etiqueta) +
  CABECERA.separacionDato +
  renglon(CABECERA.valor);
/** Alto del fondo negro de la página 1, desde el borde de la hoja. */
export const ALTO_FONDO_OSCURO =
  MARGENES[1] + altoTextoCabecera + CABECERA.rellenoInferior;
/** Alto que la cabecera oscura ocupa en el contenido: hasta la franja y la separación siguiente. */
export const ALTO_CABECERA_OSCURA =
  altoTextoCabecera +
  CABECERA.rellenoInferior +
  CABECERA.franja +
  CABECERA.separacionContenido;

/** Proporciones de la franja de marca: azul marino la mitad, y amarillo, rojo y verde un sexto. */
const FRANJA: Array<[number, string]> = [
  [1 / 2, MARCA.marino],
  [1 / 6, MARCA.amarillo],
  [1 / 6, MARCA.rojo],
  [1 / 6, MARCA.verde],
];

function fondoOscuro(anchoHoja: number): Content {
  const canvas: CanvasElement[] = [
    {
      type: 'rect',
      x: 0,
      y: 0,
      w: anchoHoja,
      h: ALTO_FONDO_OSCURO,
      color: MARCA.negro,
    },
  ];
  let x = 0;
  for (const [proporcion, color] of FRANJA) {
    const w = anchoHoja * proporcion;
    canvas.push({
      type: 'rect',
      x,
      y: ALTO_FONDO_OSCURO,
      w: w + 0.5,
      h: CABECERA.franja,
      color,
    });
    x += w;
  }
  return { canvas } as Content;
}

function pieMarca(
  pagina: number,
  paginas: number,
  anchoHoja: number,
  pieDerecho?: string,
): Content {
  return {
    stack: [
      {
        canvas: [
          {
            type: 'line',
            x1: 0,
            y1: 0,
            x2: anchoHoja,
            y2: 0,
            lineWidth: 0.75,
            lineColor: MARCA.borde,
          },
        ],
      },
      {
        margin: [MARGENES[0], 11, MARGENES[2], 0],
        color: COLOR.suave,
        columns: [
          {
            width: '*',
            text: 'Litoprocess · impresos + soluciones · Logística',
            fontSize: 7,
          },
          {
            width: 'auto',
            text: [pieDerecho, `Pág. ${pagina}/${paginas}`]
              .filter(Boolean)
              .join(' · '),
            font: MONO,
            fontSize: 6.5,
            alignment: 'right',
            margin: [0, 0.5, 0, 0],
          },
        ],
      },
    ],
  } as Content;
}

/** Tamaño de letra en negritas (hasta `minimo`) con el que el texto cabe en una línea. */
function tamanoQueCabeNegritas(
  valor: string,
  ancho: number,
  fontSize: number,
  minimo: number,
): number {
  for (let t = fontSize; t > minimo; t -= 0.5) {
    if (anchoTexto(valor, t, { bold: true }) <= ancho) return t;
  }
  return minimo;
}

/** Cliente, Orden y Vendedor en columnas con divisores verticales, sobre negro. */
function datosOscuros(datos: DatoCabecera[], ancho: number): Content {
  const alto =
    renglon(CABECERA.etiqueta) +
    CABECERA.separacionDato +
    renglon(CABECERA.valor);
  if (datos.length === 0) return { canvas: [], margin: [0, alto, 0, 0] };
  const separacion = 14;
  const maximo = Math.max(
    40,
    (ancho - (datos.length - 1) * (separacion * 2 + 0.75)) / datos.length,
  );
  const columnas: Content[] = [];
  datos.forEach(([etiqueta, valor, opciones], i) => {
    if (i > 0) {
      columnas.push({
        width: 0.75,
        canvas: [
          {
            type: 'line',
            x1: 0,
            y1: 0,
            x2: 0,
            y2: alto,
            lineWidth: 0.75,
            lineColor: MARCA.divisor,
          },
        ],
      } as Content);
    }
    const mono = opciones?.mono ?? false;
    columnas.push({
      width: 'auto',
      stack: [
        {
          text: etiqueta.toUpperCase(),
          font: MONO,
          fontSize: CABECERA.etiqueta,
          color: MARCA.grisCabecera,
          characterSpacing: 1,
        },
        {
          text: recortar(valor, maximo, CABECERA.valor, { bold: true, mono }),
          fontSize: CABECERA.valor,
          bold: true,
          color: '#ffffff',
          noWrap: true,
          margin: [0, CABECERA.separacionDato, 0, 0],
          ...(mono && { font: MONO }),
        },
      ],
    } as Content);
  });
  return { columns: columnas, columnGap: separacion } as Content;
}

/** Logo blanco a la derecha, o un recuadro con "Litoprocess" si falta el PNG. */
function logoBlanco(ancho: number, alto: number): Content {
  if (LOGO_BLANCO_DATA_URL !== null) {
    return {
      image: LOGO_BLANCO_DATA_URL,
      fit: [ancho, alto],
      alignment: 'right',
    };
  }
  return {
    columns: [
      { width: '*', text: '' },
      {
        width: ancho,
        stack: [
          {
            canvas: [
              {
                type: 'rect',
                x: 0,
                y: 0,
                w: ancho,
                h: alto,
                r: 4,
                color: MARCA.negroSuave,
              },
            ],
          },
          {
            text: 'Litoprocess',
            fontSize: 8,
            bold: true,
            color: '#ffffff',
            alignment: 'center',
            relativePosition: { x: 0, y: centradoCss(alto, 8) },
          },
        ],
      },
    ],
  } as Content;
}

/** Pastilla amarilla "Corte al 8 DIC 2026" (la fecha en Roboto Mono negritas). */
function pastillaCorte(corte: Date): Content {
  const fontSize = 7.5;
  const alto = 16;
  const relleno = 9;
  const fecha = formatoFechaCorte(corte).toUpperCase();
  const ancho =
    relleno * 2 +
    anchoTexto('Corte al ', fontSize) +
    anchoTexto(fecha, fontSize, { mono: true, bold: true });
  return {
    columns: [
      { width: '*', text: '' },
      {
        width: ancho,
        stack: [
          {
            canvas: [
              {
                type: 'rect',
                x: 0,
                y: 0,
                w: ancho,
                h: alto,
                r: alto / 2,
                color: MARCA.amarillo,
              },
            ],
          },
          {
            noWrap: true,
            fontSize,
            color: MARCA.negro,
            relativePosition: { x: relleno, y: centradoCss(alto, fontSize) },
            text: [
              { text: 'Corte al ' },
              { text: fecha, font: MONO, bold: true },
            ],
          },
        ],
      },
    ],
  } as Content;
}

function cabeceraOscura(
  tipo: string,
  titulo: string,
  datos: DatoCabecera[],
  corte: Date,
  ancho: number,
): Content {
  const anchoDerecha = 150;
  const anchoIzquierda = ancho - anchoDerecha - 16;
  const tamano = tamanoQueCabeNegritas(
    titulo,
    anchoIzquierda,
    CABECERA.titulo,
    CABECERA.tituloMinimo,
  );
  return {
    ...CSS,
    columnGap: 16,
    margin: [
      0,
      0,
      0,
      CABECERA.rellenoInferior + CABECERA.franja + CABECERA.separacionContenido,
    ],
    columns: [
      {
        width: anchoIzquierda,
        stack: [
          {
            text: tipo.toUpperCase(),
            font: MONO,
            fontSize: CABECERA.tipo,
            color: MARCA.grisCabecera,
            characterSpacing: 1.2,
          },
          {
            text: recortar(titulo, anchoIzquierda, tamano, { bold: true }),
            fontSize: tamano,
            bold: true,
            color: MARCA.crema,
            noWrap: true,
            // El renglón mide lo mismo aunque el título se reduzca.
            lineHeight: renglon(CABECERA.titulo) / tamano,
            margin: [0, CABECERA.separacionTipo, 0, CABECERA.separacionTitulo],
          },
          datosOscuros(datos, anchoIzquierda),
        ],
      },
      {
        width: anchoDerecha,
        stack: [
          logoBlanco(130, 30),
          { ...(pastillaCorte(corte) as object), margin: [0, 9, 0, 0] },
        ],
      },
    ],
  } as Content;
}

function documentoOscuro({
  tipo,
  titulo,
  datos,
  content,
  orientacion,
  corte,
  pieDerecho,
}: {
  tipo: string;
  titulo: string;
  datos: DatoCabecera[];
  content: Content[];
  orientacion: Orientacion;
  corte: Date;
  pieDerecho?: string;
}): TDocumentDefinitions {
  return {
    pageSize: 'LETTER',
    pageOrientation: orientacion,
    pageMargins: MARGENES,
    defaultStyle: {
      font: 'Roboto',
      fontSize: 8,
      color: COLOR.texto,
      lineHeight: 1.15,
    },
    background: (pagina, tamano) =>
      pagina === 1 ? fondoOscuro(tamano.width) : null,
    footer: (pagina, paginas, tamano) =>
      pieMarca(pagina, paginas, tamano.width, pieDerecho),
    content: [
      cabeceraOscura(tipo, titulo, datos, corte, anchoUtil(orientacion)),
      ...content,
    ],
  };
}

// --- Banner de resumen -------------------------------------------------------

const ICONO_CAMION = svg(
  26,
  26,
  `<circle cx="13" cy="13" r="13" fill="${MARCA.marino}"/>` +
    `<path d="M6 8.6 H14.6 V16.4 H6 Z" fill="#ffffff"/>` +
    `<path d="M15.4 10.8 H18.4 L20.6 13.4 V16.4 H15.4 Z" fill="#ffffff"/>` +
    `<circle cx="9" cy="17.2" r="1.9" fill="#ffffff" stroke="${MARCA.marino}" stroke-width="1.1"/>` +
    `<circle cx="17.6" cy="17.2" r="1.9" fill="#ffffff" stroke="${MARCA.marino}" stroke-width="1.1"/>`,
);

const ICONO_ALERTA_MARCA = svg(
  10,
  10,
  `<path d="M5 1 L9.3 8.8 H0.7 Z" fill="none" stroke="${MARCA.rojoTexto}" stroke-width="1" stroke-linejoin="round"/>` +
    `<path d="M5 3.8 V6" stroke="${MARCA.rojoTexto}" stroke-width="1" stroke-linecap="round"/>` +
    `<circle cx="5" cy="7.3" r="0.55" fill="${MARCA.rojoTexto}"/>`,
);

/** Alto del banner de resumen con su margen inferior. */
export const ALTO_BANNER = 46 + 12;

/** Banner: camión, titular, subtítulo y, a la derecha, la alerta de guías sin confirmar. */
export function bannerResumen(
  {
    titular,
    subtitulo,
    alerta,
  }: { titular: string; subtitulo: string; alerta?: string },
  ancho: number,
): Content {
  const alto = 46;
  const relleno = 14;
  const icono = 26;
  const textoAlto = renglon(11) + 2 + renglon(8);
  const alertaAlto = 20;
  const anchoAlerta = alerta
    ? 10 + 10 + 5 + anchoTexto(alerta, 8, { bold: true }) + 10
    : 0;
  const anchoTexto_ =
    ancho - relleno * 2 - icono - 12 - (alerta ? anchoAlerta + 12 : 0);
  const columnas: Content[] = [
    {
      width: icono,
      svg: ICONO_CAMION,
      margin: [0, (textoAlto - icono) / 2, 0, 0],
    },
    {
      width: '*',
      stack: [
        {
          text: recortar(titular, anchoTexto_, 11, { bold: true }),
          fontSize: 11,
          bold: true,
          noWrap: true,
        },
        {
          text: recortar(subtitulo, anchoTexto_, 8),
          fontSize: 8,
          color: COLOR.suave,
          noWrap: true,
          margin: [0, 2, 0, 0],
        },
      ],
    } as Content,
  ];
  if (alerta) {
    columnas.push({
      width: anchoAlerta,
      margin: [0, (textoAlto - alertaAlto) / 2, 0, 0],
      stack: [
        {
          canvas: [
            {
              type: 'rect',
              x: 0,
              y: 0,
              w: anchoAlerta,
              h: alertaAlto,
              r: 4,
              color: MARCA.rojoFondo,
            },
          ],
        },
        {
          relativePosition: { x: 10, y: -alertaAlto + (alertaAlto - 10) / 2 },
          columnGap: 5,
          columns: [
            { width: 10, svg: ICONO_ALERTA_MARCA },
            {
              width: 'auto',
              text: alerta,
              fontSize: 8,
              bold: true,
              color: MARCA.rojoTexto,
              noWrap: true,
              margin: [0, (10 - renglon(8)) / 2, 0, 0],
            },
          ],
        },
      ],
    } as Content);
  }
  return {
    ...CSS,
    unbreakable: true,
    margin: [0, 0, 0, ALTO_BANNER - alto],
    ...(caja(
      {
        canvas: [
          {
            type: 'rect',
            x: 0,
            y: 0,
            w: ancho,
            h: alto,
            r: 6,
            color: MARCA.grisFondo,
            lineColor: MARCA.borde,
            lineWidth: 0.75,
          },
        ],
      },
      { columns: columnas, columnGap: 12 },
      [relleno, (alto - textoAlto) / 2, relleno, (alto - textoAlto) / 2],
    ) as object),
  } as unknown as Content;
}

// --- Tarjetas con borde superior ----------------------------------------------

export interface TarjetaBorde {
  etiqueta: string;
  valor: string;
  /** Texto pequeño junto al valor, p. ej. el porcentaje. */
  complemento?: string;
  nota?: string;
  /** Color del borde superior; 'verde' y 'rojo' también tiñen la etiqueta y las cifras. */
  acento: 'marino' | 'verde' | 'rojo' | 'gris';
}

const ACENTOS_BORDE = {
  marino: {
    borde: MARCA.marino,
    etiqueta: COLOR.suave,
    valor: COLOR.texto,
    complemento: COLOR.suave,
  },
  verde: {
    borde: MARCA.verde,
    etiqueta: MARCA.verdeTexto,
    valor: MARCA.verdeTexto,
    complemento: MARCA.verdeTexto,
  },
  rojo: {
    borde: MARCA.rojo,
    etiqueta: MARCA.rojoTexto,
    valor: MARCA.rojoTexto,
    complemento: MARCA.rojo,
  },
  gris: {
    borde: COLOR.gris,
    etiqueta: COLOR.suave,
    valor: COLOR.texto,
    complemento: COLOR.suave,
  },
} as const;

/** Borde superior y rellenos de las tarjetas; el alto sale de sus tres renglones. */
const TARJETA_BORDE = {
  borde: 3,
  rellenoSuperior: 9,
  rellenoInferior: 8,
  separacion: 10,
  margenInferior: 12,
} as const;
const altoTarjetaBorde =
  TARJETA_BORDE.borde +
  TARJETA_BORDE.rellenoSuperior +
  renglon(6.5) +
  6 +
  renglon(20) +
  4 +
  renglon(7.5) +
  TARJETA_BORDE.rellenoInferior;
/** Alto de la fila de tarjetas con su margen inferior. */
export const ALTO_TARJETAS_BORDE =
  altoTarjetaBorde + TARJETA_BORDE.margenInferior;

/** Fila de tarjetas separadas con un borde superior grueso de color (propuesta_dark.png). */
export function indicadoresConBorde(
  items: TarjetaBorde[],
  ancho: number,
): Content {
  const { borde, separacion } = TARJETA_BORDE;
  const alto = altoTarjetaBorde;
  const w = (ancho - separacion * (items.length - 1)) / items.length;
  const relleno = 12;
  return {
    ...CSS,
    columnGap: separacion,
    margin: [0, 0, 0, TARJETA_BORDE.margenInferior],
    columns: items.map((item) => {
      const a = ACENTOS_BORDE[item.acento];
      const id = `tarjeta${++siguienteId}`;
      const fondo = svg(
        w,
        alto,
        `<rect x="0.375" y="0.375" width="${w - 0.75}" height="${alto - 0.75}" rx="5" fill="#ffffff" stroke="${MARCA.borde}" stroke-width="0.75"/>` +
          `<defs><clipPath id="${id}"><rect x="0" y="0" width="${w}" height="${alto}" rx="5"/></clipPath></defs>` +
          `<g clip-path="url(#${id})"><rect x="0" y="0" width="${w}" height="${borde}" fill="${a.borde}"/></g>`,
      );
      return {
        width: w,
        ...(caja(
          { svg: fondo, width: w, height: alto },
          {
            stack: [
              {
                text: item.etiqueta.toUpperCase(),
                font: MONO,
                fontSize: 6.5,
                color: a.etiqueta,
                characterSpacing: 1,
                bold: item.acento === 'verde' || item.acento === 'rojo',
              },
              {
                margin: [0, 6, 0, 4],
                noWrap: true,
                text: [
                  {
                    text: item.valor,
                    font: MONO,
                    fontSize: 20,
                    bold: true,
                    color: a.valor,
                  },
                  ...(item.complemento
                    ? [
                        {
                          text: `  ${item.complemento}`,
                          font: MONO,
                          fontSize: 8.5,
                          color: a.complemento,
                        },
                      ]
                    : []),
                ],
              },
              {
                ...notaTarjeta(item.nota ?? ' ', w - relleno * 2),
                lineHeight: renglon(7.5) / 7.5,
                color: COLOR.suave,
                noWrap: true,
              },
            ],
          },
          [
            relleno,
            borde + TARJETA_BORDE.rellenoSuperior,
            relleno,
            TARJETA_BORDE.rellenoInferior,
          ],
        ) as object),
      } as Content;
    }),
  } as Content;
}

// --- Puntualidad en cuadros ----------------------------------------------------

/** Cuadros por fila de la gráfica de la SPEC 08 (máximo 5 filas: 50 cuadros). */
export const COLUMNAS_CUADROS_MARCA = 10;
export const SEPARACION_CUADRO_MARCA = 3;
/** Tope del lado del cuadro, para que la portada quepa en carta horizontal. */
export const LADO_MAX_CUADRO = 22;
/** Lados a probar, de mayor a menor, si la portada no cabe con el lado que da el ancho. */
export const LADOS_CUADRO_MARCA = [22, 20, 18, 16, 14, 12, 10, 8] as const;

/** Lado de los cuadros para que 10 llenen el ancho de la columna, con tope LADO_MAX_CUADRO. */
export const ladoCuadroMarca = (ancho: number): number =>
  Math.min(
    LADO_MAX_CUADRO,
    (ancho - (COLUMNAS_CUADROS_MARCA - 1) * SEPARACION_CUADRO_MARCA) /
      COLUMNAS_CUADROS_MARCA,
  );

const altoRejillaMarca = (cuadros: number, lado: number) => {
  const filas = Math.ceil(cuadros / COLUMNAS_CUADROS_MARCA);
  return filas > 0
    ? filas * (lado + SEPARACION_CUADRO_MARCA) - SEPARACION_CUADRO_MARCA
    : 0;
};

/** Rejilla de 10 cuadros por fila, de izquierda a derecha y de arriba abajo. */
function rejillaMarca(
  grupos: ReadonlyArray<{ relleno: Relleno; cuadros: number }>,
  lado: number,
): Content {
  const total = grupos.reduce((s, g) => s + g.cuadros, 0);
  if (total === 0) return { text: '' };
  const columnas = Math.min(COLUMNAS_CUADROS_MARCA, total);
  const ancho =
    columnas * (lado + SEPARACION_CUADRO_MARCA) - SEPARACION_CUADRO_MARCA;
  const alto = altoRejillaMarca(total, lado);
  const partes: string[] = [];
  let j = 0;
  for (const g of grupos) {
    for (let k = 0; k < g.cuadros; k++, j++) {
      const x = (j % COLUMNAS_CUADROS_MARCA) * (lado + SEPARACION_CUADRO_MARCA);
      const y =
        Math.floor(j / COLUMNAS_CUADROS_MARCA) *
        (lado + SEPARACION_CUADRO_MARCA);
      partes.push(
        fragmentoRect(x, y, lado, lado, g.relleno, Math.min(3, lado / 6)),
      );
    }
  }
  return { svg: svg(ancho, alto, partes.join('')), width: ancho, height: alto };
}

export interface SegmentoMarca {
  etiqueta: string;
  valor: number;
  relleno: Relleno;
  cuadros: number;
}

const ETIQUETA_LEYENDA = 7.5;
const SEPARACION_LEYENDA = 8;
const anchoEtiquetaLeyenda = (ancho: number, segmentos: number) =>
  segmentos > 0
    ? (ancho - SEPARACION_LEYENDA * (segmentos - 1)) / segmentos
    : ancho;

/**
 * "Puntualidad de entrega": título con "■ = N guías", cuadros con rayado para "en tránsito
 * atrasada" y leyenda con conteo y porcentaje en mono. Los porcentajes salen de las guías.
 */
export function cuadrosPuntualidadMarca(
  titulo: string,
  segmentos: SegmentoMarca[],
  guiasPorCuadro: number,
  ancho: number,
  lado: number,
): Content {
  const total = segmentos.reduce((s, x) => s + x.valor, 0);
  const escala = `= ${guiasPorCuadro} ${guiasPorCuadro === 1 ? 'guía' : 'guías'}`;
  return {
    ...CSS,
    stack: [
      {
        columns: [
          { width: '*', text: titulo, fontSize: 11, bold: true },
          {
            width: 'auto',
            fontSize: 6.5,
            color: COLOR.suave,
            margin: [0, (renglon(11) - renglon(6.5)) / 2, 0, 0],
            text: [
              { text: '■ ', color: '#444444' },
              { text: escala, font: MONO },
            ],
          },
        ],
        columnGap: 0,
        margin: [0, 0, 0, 8],
      },
      rejillaMarca(segmentos, lado),
      {
        margin: [0, 10, 0, 0],
        columnGap: SEPARACION_LEYENDA,
        columns: segmentos.map((s) => ({
          width: '*',
          stack: [
            {
              columnGap: 5,
              columns: [
                {
                  width: 7,
                  svg: muestra(s.relleno, 7, 7),
                  margin: [0, (renglon(11) - 7) / 2, 0, 0],
                },
                {
                  width: '*',
                  noWrap: true,
                  text: [
                    {
                      text: String(s.valor),
                      font: MONO,
                      bold: true,
                      fontSize: 11,
                    },
                    {
                      text: `  ${formatoPct(porcentaje(s.valor, total))}`,
                      font: MONO,
                      fontSize: 7,
                      color: COLOR.suave,
                    },
                  ],
                },
              ],
            },
            {
              text: s.etiqueta,
              fontSize: ETIQUETA_LEYENDA,
              color: '#444444',
              margin: [0, 2, 0, 0],
            },
          ],
        })),
      },
    ],
  } as Content;
}

/** Etiqueta en versalitas mono (p. ej. "POR TRANSPORTISTA"). */
export const etiquetaMono = (valor: string): Content =>
  ({
    ...CSS,
    text: valor.toUpperCase(),
    font: MONO,
    fontSize: 6.5,
    color: COLOR.suave,
    characterSpacing: 1,
    margin: [0, 0, 0, 8],
  }) as Content;

/** Línea de separación de la paleta de marca. */
export const separadorMarca = (ancho: number): Content =>
  linea(MARCA.borde, [0, 12, 0, 10], ancho);

const ALTO_BARRA_TRANSPORTISTA = 7;

/** Fila de "Por transportista": nombre, guías, "% a tiempo" y una barra continua por segmento. */
export function barraTransportista(
  {
    nombre,
    guias,
    pctATiempo,
    colorPct,
    segmentos,
  }: {
    nombre: string;
    guias: number;
    pctATiempo: number;
    colorPct: string;
    segmentos: ReadonlyArray<{ valor: number; relleno: Relleno }>;
  },
  ancho: number,
): Content {
  const anchos = anchosTramos(
    segmentos.map((s) => s.valor),
    ancho,
  );
  return {
    ...CSS,
    unbreakable: true,
    stack: [
      {
        columns: [
          {
            width: '*',
            text: [
              { text: nombre, bold: true, fontSize: 9 },
              {
                text: ` · ${guias} ${guias === 1 ? 'guía' : 'guías'}`,
                fontSize: 8.5,
                color: COLOR.suave,
              },
            ],
          },
          {
            width: 'auto',
            text: `${formatoPct(pctATiempo)} a tiempo`,
            font: MONO,
            fontSize: 7.5,
            bold: true,
            color: colorPct,
            margin: [0, (renglon(9) - renglon(7.5)) / 2, 0, 0],
          },
        ],
        columnGap: 8,
        margin: [0, 0, 0, 4],
      },
      {
        svg: svgBarra(
          segmentos.map((s, i) => ({ ancho: anchos[i], relleno: s.relleno })),
          ancho,
          ALTO_BARRA_TRANSPORTISTA,
        ),
        width: ancho,
        height: ALTO_BARRA_TRANSPORTISTA,
      },
    ],
    margin: [0, 0, 0, 9],
  } as Content;
}

const LECTURA = {
  fontSize: 8,
  interlinea: 1.45,
  rellenoX: 12,
  rellenoY: 10,
} as const;

/** Caja azul claro "Lectura rápida: …" con la nota de retrasos. */
export function notaLecturaRapida(
  partes: ParteTexto[],
  ancho: number,
): Content {
  const todas = [{ texto: 'Lectura rápida: ', negritas: true }, ...partes];
  const interior = ancho - LECTURA.rellenoX * 2;
  const alto = altoNotaLecturaRapida(partes, ancho) - 6;
  return {
    lineHeight: LECTURA.interlinea,
    lineHeightMode: 'css',
    unbreakable: true,
    margin: [0, 6, 0, 0],
    ...(caja(
      {
        canvas: [
          {
            type: 'rect',
            x: 0,
            y: 0,
            w: ancho,
            h: alto,
            r: 5,
            color: MARCA.marinoFondo,
          },
        ],
      },
      {
        columns: [
          {
            width: interior - 4,
            fontSize: LECTURA.fontSize,
            color: MARCA.marino,
            text: todas.map((p) => ({ text: p.texto, bold: p.negritas })),
          },
        ],
      },
      [LECTURA.rellenoX, LECTURA.rellenoY, LECTURA.rellenoX, LECTURA.rellenoY],
    ) as object),
  } as unknown as Content;
}

/** Alto de notaLecturaRapida con su margen superior. */
export function altoNotaLecturaRapida(
  partes: ParteTexto[],
  ancho: number,
): number {
  const todas = [{ texto: 'Lectura rápida: ', negritas: true }, ...partes];
  const interior = ancho - LECTURA.rellenoX * 2;
  return (
    6 +
    LECTURA.rellenoY * 2 +
    renglones(todas, interior - 4 - 4, LECTURA.fontSize) *
      renglon(LECTURA.fontSize, LECTURA.interlinea)
  );
}

/**
 * Alto (pt) de la columna de resumen de la portada de la SPEC 08: cuadros con leyenda,
 * separador, "Por transportista" con sus barras y la caja "Lectura rápida".
 */
export function altoColumnaResumenMarca({
  ancho,
  lado,
  cuadros,
  etiquetas,
  transportistas,
  nota,
}: {
  ancho: number;
  lado: number;
  cuadros: number;
  /** Etiquetas de la leyenda (pueden ocupar dos renglones). */
  etiquetas: readonly string[];
  transportistas: number;
  nota: ParteTexto[] | null;
}): number {
  const anchoEtiqueta = anchoEtiquetaLeyenda(ancho, etiquetas.length);
  const renglonesEtiqueta = Math.max(
    1,
    ...etiquetas.map((e) =>
      renglones([{ texto: e }], anchoEtiqueta - 2, ETIQUETA_LEYENDA),
    ),
  );
  const grafica =
    renglon(11) +
    8 +
    altoRejillaMarca(cuadros, lado) +
    10 +
    renglon(11) +
    2 +
    renglonesEtiqueta * renglon(ETIQUETA_LEYENDA);
  const encabezado = 12 + 0.75 + 10 + renglon(6.5) + 8;
  const filas =
    transportistas * (renglon(9) + 4 + ALTO_BARRA_TRANSPORTISTA + 9);
  return (
    grafica +
    encabezado +
    filas +
    (nota ? altoNotaLecturaRapida(nota, ancho) : 0)
  );
}

// --- Requiere atención -----------------------------------------------------------

export interface TarjetaAtencionMarca {
  nombre: string;
  /** "+11" y "días" (dos líneas), o "Incidencia" sin unidad. */
  etiqueta: { valor: string; unidad?: string };
  /** Segunda línea, p. ej. "Tienda LEON · FedEx 385401736299" (la guía en monoespaciada). */
  detalle: Array<{ text: string; mono?: boolean }>;
  linea: LineaTiempoPdf | null;
  /** Última línea, p. ej. "14 días en tránsito · sin confirmación de entrega". */
  resumen: Array<{ text: string; bold?: boolean; color?: string }>;
  /** Texto del botón, p. ej. "Contactar a FedEx". */
  accion: string;
}

const ATENCION = {
  relleno: 10,
  rellenoCabecera: 8,
  nombre: 9.5,
  detalle: 7.5,
  barra: 6,
  etiqueta: 6.5,
  fecha: 7.5,
  resumen: 7.5,
  boton: 7,
  altoBoton: 15,
  separacion: 7,
  margenInferior: 8,
} as const;

/** Pastilla roja de la tarjeta de atención: "+11 / días" en dos líneas, o "Incidencia". */
function pastillaRetraso(e: TarjetaAtencionMarca['etiqueta']): {
  contenido: Content;
  ancho: number;
  alto: number;
} {
  if (!e.unidad) {
    const alto = 16;
    const ancho = anchoTexto(e.valor, 7, { bold: true }) + 14;
    return {
      ancho,
      alto,
      contenido: {
        stack: [
          {
            canvas: [
              {
                type: 'rect',
                x: 0,
                y: 0,
                w: ancho,
                h: alto,
                r: 4,
                color: MARCA.rojo,
              },
            ],
          },
          {
            text: e.valor,
            fontSize: 7,
            bold: true,
            color: '#ffffff',
            alignment: 'center',
            relativePosition: { x: 0, y: centradoCss(alto, 7) },
          },
        ],
      } as Content,
    };
  }
  const alto = 25;
  const ancho = Math.max(
    36,
    Math.max(
      anchoTexto(e.valor, 11, { mono: true, bold: true }),
      anchoTexto(e.unidad, 6),
    ) + 16,
  );
  const textoAlto = renglon(11) + renglon(6);
  return {
    ancho,
    alto,
    contenido: {
      stack: [
        {
          canvas: [
            {
              type: 'rect',
              x: 0,
              y: 0,
              w: ancho,
              h: alto,
              r: 4,
              color: MARCA.rojo,
            },
          ],
        },
        {
          relativePosition: { x: 0, y: -alto + (alto - textoAlto) / 2 },
          stack: [
            {
              text: e.valor,
              font: MONO,
              fontSize: 11,
              bold: true,
              color: '#ffffff',
              alignment: 'center',
            },
            {
              text: e.unidad,
              fontSize: 6,
              color: '#ffffff',
              alignment: 'center',
            },
          ],
        },
      ],
    } as Content,
  };
}

/** Botón negro "Siguiente paso: …". */
function botonSiguientePaso(accion: string): {
  contenido: Content;
  ancho: number;
} {
  const texto_ = `Siguiente paso: ${accion}`;
  const ancho = anchoTexto(texto_, ATENCION.boton, { bold: true }) + 14;
  const alto = ATENCION.altoBoton;
  return {
    ancho,
    contenido: {
      stack: [
        {
          canvas: [
            {
              type: 'rect',
              x: 0,
              y: 0,
              w: ancho,
              h: alto,
              r: 3,
              color: MARCA.negro,
            },
          ],
        },
        {
          text: texto_,
          fontSize: ATENCION.boton,
          bold: true,
          color: '#ffffff',
          noWrap: true,
          relativePosition: { x: 7, y: centradoCss(alto, ATENCION.boton) },
        },
      ],
    } as Content,
  };
}

/** Barra de la línea de tiempo: tramo gris, dentro de plazo (marino) y retraso (rayado). */
function barraLineaMarca(l: LineaTiempoPdf, interior: number): Content {
  const escala = interior / l.escala;
  return {
    svg: svgBarra(
      [
        { ancho: l.inicio * escala, relleno: MARCA.tramoGris },
        { ancho: l.dentroPlazo * escala, relleno: MARCA.marino },
        { ancho: l.retraso * escala, relleno: 'rayado' },
      ],
      interior,
      ATENCION.barra,
    ),
    width: interior,
    height: ATENCION.barra,
  } as Content;
}

/**
 * Etiquetas bajo la línea de tiempo: Recolección al inicio del tramo, Programada en su posición y
 * Hoy (en rojo) a la derecha. Si se enciman, Programada se recorre y, en último caso, se omite.
 */
function etiquetasLineaMarca(l: LineaTiempoPdf, interior: number): Content {
  const escala = interior / l.escala;
  const etiqueta = (titulo: string, fecha: string, rojo = false) => ({
    titulo,
    fecha,
    rojo,
    ancho:
      Math.max(
        anchoTexto(titulo, ATENCION.etiqueta),
        anchoTexto(fecha, ATENCION.fecha, { mono: true, bold: true }),
      ) + 6,
  });
  const rec = etiqueta('Recolección', l.recoleccion);
  const hoy = etiqueta('Hoy', l.hoy, true);
  const xHoy = interior - hoy.ancho;
  const xRec = Math.max(0, Math.min(l.inicio * escala, xHoy - rec.ancho));
  let prog: (ReturnType<typeof etiqueta> & { x: number }) | null = null;
  if (l.programada !== null && l.retraso > 0) {
    const p = etiqueta('Programada', l.programada);
    let x = (l.inicio + l.dentroPlazo) * escala;
    x = Math.max(x, xRec + rec.ancho);
    x = Math.min(x, xHoy - p.ancho);
    if (x >= xRec + rec.ancho) prog = { ...p, x };
  }
  const bloque = (
    e: ReturnType<typeof etiqueta>,
    alineacion: 'left' | 'right' = 'left',
  ) => ({
    stack: [
      {
        text: e.titulo,
        fontSize: ATENCION.etiqueta,
        color: e.rojo ? MARCA.rojoTexto : COLOR.suave,
      },
      {
        text: e.fecha,
        font: MONO,
        fontSize: ATENCION.fecha,
        bold: true,
        color: e.rojo ? MARCA.rojoTexto : COLOR.texto,
        margin: [0, 1, 0, 0],
      },
    ],
    alignment: alineacion,
  });
  const columnas: Content[] = [];
  let x = 0;
  const hueco = (hasta: number) => {
    if (hasta - x > 0.5)
      columnas.push({ width: hasta - x, text: '' } as Content);
    x = Math.max(x, hasta);
  };
  hueco(xRec);
  columnas.push({ width: rec.ancho, ...bloque(rec) } as Content);
  x += rec.ancho;
  if (prog) {
    hueco(prog.x);
    columnas.push({ width: prog.ancho, ...bloque(prog) } as Content);
    x += prog.ancho;
  }
  hueco(xHoy);
  columnas.push({ width: '*', ...bloque(hoy, 'right') } as Content);
  return { columns: columnas, columnGap: 0, margin: [0, 5, 0, 0] } as Content;
}

/** ¿Caben el resumen y el botón en el mismo renglón? */
const resumenYBotonCaben = (t: TarjetaAtencionMarca, interior: number) =>
  anchoTexto(t.resumen.map((r) => r.text).join(''), ATENCION.resumen, {
    bold: true,
  }) +
    10 +
    botonSiguientePaso(t.accion).ancho <=
  interior;

/** Alto (pt) de una tarjeta de atención, sin su margen inferior. */
export function altoTarjetaAtencionMarca(
  t: TarjetaAtencionMarca,
  ancho: number,
): number {
  const interior = ancho - ATENCION.relleno * 2;
  const cabecera =
    ATENCION.rellenoCabecera * 2 +
    Math.max(
      renglon(ATENCION.nombre) + 2 + renglon(ATENCION.detalle),
      pastillaRetraso(t.etiqueta).alto,
    );
  const linea = t.linea
    ? ATENCION.barra +
      5 +
      renglon(ATENCION.etiqueta) +
      1 +
      renglon(ATENCION.fecha) +
      ATENCION.separacion * 2
    : 0;
  const final = resumenYBotonCaben(t, interior)
    ? ATENCION.altoBoton
    : renglon(ATENCION.resumen) + 5 + ATENCION.altoBoton;
  return cabecera + ATENCION.relleno * 2 + linea + final;
}

/** Tarjeta de "Requiere atención" de propuesta_dark.png. */
export function tarjetaAtencionMarca(
  t: TarjetaAtencionMarca,
  ancho: number,
): Content {
  const { relleno } = ATENCION;
  const interior = ancho - relleno * 2;
  const alto = altoTarjetaAtencionMarca(t, ancho);
  const pill = pastillaRetraso(t.etiqueta);
  const textoCabecera =
    renglon(ATENCION.nombre) + 2 + renglon(ATENCION.detalle);
  const altoCabecera =
    ATENCION.rellenoCabecera * 2 + Math.max(textoCabecera, pill.alto);
  const detalle = t.detalle.map((d) => d.text).join('');
  const detalleCabe =
    anchoTexto(detalle, ATENCION.detalle, {
      mono: t.detalle.some((d) => d.mono),
    }) <=
    interior - pill.ancho - 8;
  const boton = botonSiguientePaso(t.accion);
  const resumenTexto = t.resumen.map((r) => r.text).join('');
  const resumen: Content = {
    noWrap: true,
    fontSize: ATENCION.resumen,
    text:
      anchoTexto(resumenTexto, ATENCION.resumen, { bold: true }) <= interior
        ? t.resumen.map((r) => ({
            text: r.text,
            bold: r.bold,
            color: r.color ?? COLOR.texto,
          }))
        : recortar(resumenTexto, interior, ATENCION.resumen),
  } as Content;
  const final: Content[] = resumenYBotonCaben(t, interior)
    ? [
        {
          columns: [
            {
              width: '*',
              ...(resumen as object),
              margin: [
                0,
                (ATENCION.altoBoton - renglon(ATENCION.resumen)) / 2,
                0,
                0,
              ],
            },
            { width: boton.ancho, ...(boton.contenido as object) },
          ],
          columnGap: 10,
        } as Content,
      ]
    : [
        resumen,
        {
          columns: [
            { width: '*', text: '' },
            { width: boton.ancho, ...(boton.contenido as object) },
          ],
          margin: [0, 5, 0, 0],
        } as Content,
      ];
  const id = `atencion${++siguienteId}`;
  const fondo = svg(
    ancho,
    alto,
    `<rect x="0.375" y="0.375" width="${ancho - 0.75}" height="${alto - 0.75}" rx="6" fill="#ffffff"/>` +
      `<defs><clipPath id="${id}"><rect x="0" y="0" width="${ancho}" height="${alto}" rx="6"/></clipPath></defs>` +
      `<g clip-path="url(#${id})"><rect x="0" y="0" width="${ancho}" height="${altoCabecera}" fill="${MARCA.grisFondo}"/></g>` +
      `<path d="M0 ${altoCabecera} H${ancho}" stroke="${MARCA.borde}" stroke-width="0.75"/>` +
      `<rect x="0.375" y="0.375" width="${ancho - 0.75}" height="${alto - 0.75}" rx="6" fill="none" stroke="${MARCA.borde}" stroke-width="0.75"/>`,
  );
  return {
    ...CSS,
    unbreakable: true,
    margin: [0, 0, 0, ATENCION.margenInferior],
    stack: [
      {
        svg: fondo,
        width: ancho,
        height: alto,
        relativePosition: { x: 0, y: 0 },
      } as Content,
      {
        margin: [relleno, ATENCION.rellenoCabecera, relleno, 0],
        columnGap: 8,
        columns: [
          {
            width: '*',
            margin: [
              0,
              (altoCabecera - ATENCION.rellenoCabecera * 2 - textoCabecera) / 2,
              0,
              0,
            ],
            stack: [
              {
                text: recortar(
                  t.nombre,
                  interior - pill.ancho - 8,
                  ATENCION.nombre,
                  {
                    bold: true,
                  },
                ),
                fontSize: ATENCION.nombre,
                bold: true,
                noWrap: true,
              },
              {
                noWrap: true,
                margin: [0, 2, 0, 0],
                fontSize: ATENCION.detalle,
                color: COLOR.suave,
                text: detalleCabe
                  ? t.detalle.map((d) => ({
                      text: d.text,
                      ...(d.mono && { font: MONO, color: COLOR.texto }),
                    }))
                  : recortar(
                      detalle,
                      interior - pill.ancho - 8,
                      ATENCION.detalle,
                    ),
              },
            ],
          },
          {
            width: pill.ancho,
            margin: [
              0,
              (altoCabecera - ATENCION.rellenoCabecera * 2 - pill.alto) / 2,
              0,
              0,
            ],
            ...(pill.contenido as object),
          },
        ],
      } as Content,
      {
        margin: [relleno, ATENCION.rellenoCabecera + relleno, relleno, relleno],
        stack: [
          ...(t.linea
            ? [
                barraLineaMarca(t.linea, interior),
                etiquetasLineaMarca(t.linea, interior),
                {
                  canvas: [
                    {
                      type: 'line',
                      x1: 0,
                      y1: 0,
                      x2: interior,
                      y2: 0,
                      lineWidth: 0.75,
                      lineColor: MARCA.borde,
                      dash: { length: 1.5, space: 1.5 },
                    },
                  ],
                  margin: [0, ATENCION.separacion, 0, ATENCION.separacion],
                } as Content,
              ]
            : []),
          ...final,
        ],
      },
    ],
  } as Content;
}

const FLECHA = svg(
  9,
  6,
  `<path d="M0.5 3 H8 M5.5 0.8 L8 3 L5.5 5.2" fill="none" stroke="${COLOR.suave}" stroke-width="0.8" stroke-linecap="round" stroke-linejoin="round"/>`,
);

const LEYENDA_ATENCION = { fontSize: 7, muestra: 12, separacion: 12 } as const;

type EscalaLeyenda = { desde: string; hasta: string; dias: number } | null;

/** "Escala común: 23 nov" y "8 dic (15 días)", a los lados de la flecha. */
const textosEscala = (escala: EscalaLeyenda) => ({
  desde: escala ? `Escala común: ${escala.desde}` : '',
  hasta: escala
    ? `${escala.hasta} (${escala.dias} ${escala.dias === 1 ? 'día' : 'días'})`
    : '',
});

/** ¿Caben los dos trazos y la escala en un renglón de `ancho` pt? */
function leyendaEnUnRenglon(escala: EscalaLeyenda, ancho: number): boolean {
  if (!escala) return true;
  const { fontSize, muestra: lado, separacion } = LEYENDA_ATENCION;
  const { desde, hasta } = textosEscala(escala);
  const anchoTrazos =
    (lado + 4) * 2 +
    anchoTexto('Dentro de plazo', fontSize) +
    anchoTexto('Días de retraso', fontSize) +
    separacion;
  const anchoEscala =
    anchoTexto(desde, fontSize) + 3 + 9 + 3 + anchoTexto(hasta, fontSize);
  return anchoTrazos + separacion + anchoEscala <= ancho - 2;
}

/**
 * Leyenda bajo las tarjetas de atención: "Dentro de plazo", "Días de retraso" y la escala común.
 * Si no cabe en un renglón de `ancho` pt, la escala va en un segundo renglón.
 */
function leyendaAtencion(escala: EscalaLeyenda, ancho: number): Content {
  const { fontSize, muestra: lado, separacion } = LEYENDA_ATENCION;
  const trazo = (relleno: Relleno, texto_: string) => ({
    width: 'auto',
    columnGap: 4,
    columns: [
      {
        width: lado,
        svg: muestra(relleno, lado, 4, 2),
        margin: [0, (renglon(fontSize) - 4) / 2, 0, 0],
      },
      { width: 'auto', text: texto_, noWrap: true },
    ],
  });
  const { desde, hasta } = textosEscala(escala);
  const escalaContenido = {
    width: 'auto',
    columnGap: 3,
    columns: [
      { width: 'auto', text: desde, noWrap: true },
      {
        width: 9,
        svg: FLECHA,
        margin: [0, (renglon(fontSize) - 6) / 2, 0, 0],
      },
      { width: 'auto', text: hasta, noWrap: true },
    ],
  };
  const trazos = [
    trazo(MARCA.marino, 'Dentro de plazo'),
    trazo('rayado', 'Días de retraso'),
  ];
  const unRenglon = leyendaEnUnRenglon(escala, ancho);
  return {
    fontSize,
    color: COLOR.suave,
    stack: [
      {
        columnGap: separacion,
        columns: unRenglon && escala ? [...trazos, escalaContenido] : trazos,
      },
      ...(!unRenglon ? [{ ...escalaContenido, margin: [0, 3, 0, 0] }] : []),
    ],
  } as Content;
}

/**
 * Alto (pt) de panelAtencionMarca: encabezado, tarjetas con su margen, "y N más" y leyenda.
 * Sirve para decidir cuántas tarjetas caben en la portada (SPEC 08, Riesgos).
 */
export function altoPanelAtencionMarca(
  tarjetas: readonly TarjetaAtencionMarca[],
  ancho: number,
  {
    restantes = 0,
    escala = null,
  }: { restantes?: number; escala?: EscalaLeyenda } = {},
): number {
  const { fontSize } = LEYENDA_ATENCION;
  const encabezado = renglon(11) + 8;
  const cuerpo = tarjetas.reduce(
    (suma, t) =>
      suma + altoTarjetaAtencionMarca(t, ancho) + ATENCION.margenInferior,
    0,
  );
  const mas = restantes > 0 ? renglon(7.5) + 6 : 0;
  const leyenda = tarjetas.some((t) => t.linea !== null)
    ? leyendaEnUnRenglon(escala, ancho)
      ? renglon(fontSize)
      : renglon(fontSize) * 2 + 3
    : 0;
  return encabezado + cuerpo + mas + leyenda;
}

/**
 * Columna "Requiere atención": título rojo con nota, hasta 3 tarjetas, "y N más" y la leyenda
 * "Dentro de plazo · Días de retraso · Escala común: 23 nov → 8 dic (15 días)".
 */
export function panelAtencionMarca(
  titulo: string,
  nota: string,
  tarjetas: TarjetaAtencionMarca[],
  ancho: number,
  {
    restantes = 0,
    escala,
  }: {
    restantes?: number;
    escala?: { desde: string; hasta: string; dias: number } | null;
  } = {},
): Content {
  const conLinea = tarjetas.some((t) => t.linea !== null);
  return {
    ...CSS,
    stack: [
      {
        columns: [
          {
            width: '*',
            text: titulo,
            fontSize: 11,
            bold: true,
            color: MARCA.rojoTexto,
          },
          {
            width: 'auto',
            text: nota,
            fontSize: 7.5,
            color: COLOR.suave,
            margin: [0, (renglon(11) - renglon(7.5)) / 2, 0, 0],
          },
        ],
        columnGap: 8,
        margin: [0, 0, 0, 8],
      },
      ...tarjetas.map((t) => tarjetaAtencionMarca(t, ancho)),
      ...(restantes > 0
        ? [
            {
              text: `y ${restantes} más`,
              fontSize: 7.5,
              color: MARCA.rojoTexto,
              margin: [0, 0, 0, 6],
            },
          ]
        : []),
      ...(conLinea ? [leyendaAtencion(escala ?? null, ancho)] : []),
    ],
  } as Content;
}

export { formatoPct, porcentaje };
