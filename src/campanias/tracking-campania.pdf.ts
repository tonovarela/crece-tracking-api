import type { Content, TableCell } from 'pdfmake/interfaces.js';
import { formatoFechaCorta, hoyEnCdmx } from '../common/fechas.js';
import {
  anchoUtil,
  barraConConteo,
  celdaDoble,
  COLOR,
  formatoPct,
  generarPdf,
  indicadoresConAcento,
  panelPendientes,
  pastilla,
  porcentaje,
  recortar,
  tablaDetalleConFondo,
  texto,
  textoMono,
  tituloBloque,
  type Orientacion,
  type Segmento,
} from '../common/pdf.js';
import {
  clasificarOrden,
  ordenarParaTabla,
  panelPendientes as datosPanelPendientes,
  recoleccionCabecera,
  segmentosAvance,
  tarjetasCampania,
  type ClaveSegmentoCampania,
  type OrdenClasificada,
  type TonoCampania,
} from './avance-campania.js';
import type { ReporteCampania } from './campania.types.js';

const COLOR_SEGMENTO: Record<ClaveSegmentoCampania, string> = {
  entregadas: COLOR.verde,
  transito: COLOR.ambar,
  incidencia: COLOR.rojo,
  otros: COLOR.gris,
};

const plural = (n: number, uno: string, varios: string) =>
  n === 1 ? uno : varios;

/**
 * PDF de tracking de una campaña (antes impresion/campanias/reporteTracking.blade.php), con el
 * diseño de references/campaña.png (SPEC 03). Todas las cifras salen de las filas de detalle.
 * La orientación viene de PDF_ORIENTACION (SPEC 06).
 */
export function pdfTrackingCampania(
  r: ReporteCampania,
  ahora: Date = new Date(),
  orientacion: Orientacion = 'landscape',
): Promise<Buffer> {
  const hoy = hoyEnCdmx(ahora);
  const ordenes = r.detalle.map((o) => clasificarOrden(o, hoy));

  const datos: Array<[string, string]> = [
    ['Campaña', String(r.id_campania)],
    ['Órdenes', String(ordenes.length)],
  ];
  const recoleccion = recoleccionCabecera(r.detalle);
  if (recoleccion) datos.push(['Recolección', recoleccion]);

  return generarPdf({
    tipo: 'Reporte de tracking · Campaña',
    titulo: texto(r.nombre),
    datos,
    content:
      ordenes.length > 0
        ? cuerpo(ordenes, anchoUtil(orientacion))
        : [{ text: 'Sin órdenes', color: COLOR.suave, italics: true }],
    orientacion,
    leyendaFecha: (fecha) => `Corte al ${fecha}`,
  });
}

/** Tarjetas, barra de avance con el panel de pendientes y tabla de detalle. */
function cuerpo(ordenes: OrdenClasificada[], ancho: number): Content[] {
  const t = tarjetasCampania(ordenes);
  const panel = datosPanelPendientes(ordenes);

  const segmentos = segmentosAvance(ordenes);
  const siempre = new Set(
    segmentos.filter((s) => s.siempreEnLeyenda).map((s) => s.etiqueta),
  );
  const separacion = 14;
  const anchoPanel = Math.round(ancho * 0.4);
  const anchoBarra = panel ? ancho - anchoPanel - separacion : ancho;
  const barra = barraConConteo(
    'Avance de entrega',
    `Base: ${t.total} ${plural(t.total, 'orden', 'órdenes')}`,
    segmentos.map((s): Segmento => ({
      etiqueta: s.etiqueta,
      valor: s.valor,
      color: COLOR_SEGMENTO[s.clave],
    })),
    anchoBarra,
    { enLeyenda: (s) => s.valor > 0 || siempre.has(s.etiqueta) },
  );

  return [
    indicadoresConAcento(
      [
        { etiqueta: 'Órdenes', valor: String(t.total), nota: t.notaOrdenes },
        {
          etiqueta: 'Entregadas',
          valor: String(t.entregadas),
          complemento: formatoPct(porcentaje(t.entregadas, t.total)),
          color: COLOR.verdeTexto,
          nota: t.notaEntregadas,
        },
        {
          etiqueta: 'En tránsito',
          valor: String(t.enTransito),
          complemento: formatoPct(porcentaje(t.enTransito, t.total)),
          color: t.enTransito > 0 ? COLOR.ambarTexto : undefined,
          nota: t.notaTransito,
          acento: t.enTransito > 0 ? 'ambar' : false,
        },
        {
          etiqueta: 'Incidencias',
          valor: String(t.incidencias),
          complemento:
            t.incidencias > 0
              ? formatoPct(porcentaje(t.incidencias, t.total))
              : undefined,
          color: t.incidencias > 0 ? COLOR.rojo : undefined,
          nota: t.notaIncidencias,
          acento: t.incidencias > 0 ? 'rojo' : false,
        },
      ],
      ancho,
    ),
    panel
      ? {
          columnGap: separacion,
          columns: [
            { width: anchoBarra, stack: [barra] },
            {
              width: anchoPanel,
              stack: [
                panelPendientes(
                  {
                    titulo: 'Pendientes de entrega',
                    conteo: `${panel.conteo} ${plural(panel.conteo, 'orden', 'órdenes')}`,
                    titular: panel.titular,
                    secundaria: panel.secundaria,
                    pastillas: panel.pastillas,
                  },
                  anchoPanel,
                ),
              ],
            },
          ],
          margin: [0, 0, 0, 18],
        }
      : { stack: [barra], margin: [0, 0, 0, 18] },
    tituloBloque(
      'Detalle de órdenes',
      `Pendientes primero · ${t.total} ${plural(t.total, 'orden', 'órdenes')}`,
    ),
    tabla(ordenarParaTabla(ordenes)),
  ];
}

// Anchos de contenido: pdfmake suma aparte el relleno de cada celda (5 + 6 pt).
const ANCHO_ESTADO = 60;

function celdaEstado(o: OrdenClasificada): TableCell {
  // Relleno de la pastilla (2 × 5.2) y su punto (6.6): lo demás es texto.
  const anchoTextoPastilla = ANCHO_ESTADO - 10.4 - 6.6;
  const tono: TonoCampania = o.pastilla.tono;
  return celdaDoble(
    pastilla(
      recortar(o.pastilla.texto, anchoTextoPastilla, 6.5, { bold: true }),
      tono,
      { punto: true },
    ),
    o.subestado,
  );
}

function celdaEntrega(o: OrdenClasificada): TableCell {
  if (o.grupo === 'entregada') {
    return celdaDoble(
      textoMono(formatoFechaCorta(o.orden.fechaEntrega)),
      texto(o.orden.recibio).trim() || '—',
    );
  }
  return celdaDoble(
    { text: 'Sin entregar', color: COLOR.ambarTexto, bold: true },
    '—',
  );
}

function celdaDias(o: OrdenClasificada): TableCell {
  if (!o.dias) return { text: '—', color: COLOR.tenue };
  if (!o.dias.contando) return { text: `${o.dias.valor} d` };
  return celdaDoble(
    { text: `${o.dias.valor} d`, bold: true, color: COLOR.ambarTexto },
    'y contando',
  );
}

function tabla(ordenes: OrdenClasificada[]): Content {
  return tablaDetalleConFondo<OrdenClasificada>(
    [
      { titulo: 'Estado', ancho: ANCHO_ESTADO, valor: celdaEstado },
      {
        titulo: 'Compañía',
        ancho: '*',
        valor: (o) => {
          const billTo = texto(o.orden.billTo).trim();
          return celdaDoble(
            { text: texto(o.orden.company).trim() || '—', bold: true },
            billTo ? `BillTo ${billTo}` : undefined,
          );
        },
      },
      {
        titulo: 'Guía',
        // 12 dígitos de Roboto Mono a 7.5 pt miden 54 pt.
        ancho: 58,
        valor: (o) =>
          o.paqueteria
            ? celdaDoble(
                textoMono(texto(o.orden.numero_guia).trim()),
                o.paqueteria,
              )
            : { text: '—', color: COLOR.tenue },
      },
      {
        titulo: 'Orden',
        // 12 caracteres de Roboto Mono (p. ej. 011_1594139) sin partirse.
        ancho: 58,
        valor: (o) => textoMono(texto(o.orden.numero_orden)),
      },
      {
        titulo: 'Recolec.',
        ancho: 40,
        valor: (o) => textoMono(formatoFechaCorta(o.orden.fechaRecoleccion)),
      },
      { titulo: 'Entrega · Recibió', ancho: 74, valor: celdaEntrega },
      { titulo: 'Días', ancho: 34, alineacion: 'right', valor: celdaDias },
    ],
    ordenes,
    () => undefined,
  );
}
