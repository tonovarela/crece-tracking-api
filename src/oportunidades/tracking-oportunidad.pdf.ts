import type { Content, TableCell } from 'pdfmake/interfaces.js';
import {
  anchoUtil,
  barraConConteo,
  celdaDoble,
  COLOR,
  formatoPct,
  generarPdf,
  indicadoresConAcento,
  nombrePaqueteria,
  panelAtencion,
  pastilla,
  porcentaje,
  tablaDetalleConFondo,
  texto,
  textoMono,
  tituloBloque,
  tituloSeccion,
  type ElementoAtencion,
  type Orientacion,
  type Segmento,
} from '../common/pdf.js';
import { formatoFechaCorta, hoyEnCdmx } from '../common/fechas.js';
import type { ReporteOportunidad } from './oportunidad.types.js';
import {
  clasificarGuia,
  diasRetraso,
  guiasAtencion,
  ordenarParaTabla,
  segmentosPuntualidad,
  tarjetas,
  type ClaveSegmento,
  type GuiaClasificada,
  type GuiaOportunidad,
} from './puntualidad.js';

const COLOR_SEGMENTO: Record<ClaveSegmento, string> = {
  'entregada-a-tiempo': COLOR.verde,
  'entregada-atrasada': COLOR.ambar,
  'transito-a-tiempo': COLOR.azul,
  'transito-atrasada': COLOR.rojo,
  otros: COLOR.gris,
};

/**
 * PDF de tracking de una oportunidad (antes impresion/reporteTracking.blade.php), con el diseño
 * de references/propuesta.png (SPEC 01). Todas las cifras salen de las filas de detalle.
 * La orientación viene de PDF_ORIENTACION (SPEC 06).
 */
export function pdfTrackingOportunidad(
  r: ReporteOportunidad,
  ahora: Date = new Date(),
  orientacion: Orientacion = 'landscape',
): Promise<Buffer> {
  const hoy = hoyEnCdmx(ahora);
  const ancho = anchoUtil(orientacion);
  const contenido: Content[] = [];
  const hayCrece = r.guiasCrece.length > 0;
  const hayExternas = r.guiasExternas.length > 0;
  const conTitulos = hayCrece && hayExternas;

  if (hayCrece) {
    contenido.push(
      ...seccion(
        r.guiasCrece,
        hoy,
        ancho,
        'crece',
        conTitulos ? 'Envíos CRECE' : undefined,
      ),
    );
  }
  if (hayExternas) {
    contenido.push(
      ...seccion(
        r.guiasExternas,
        hoy,
        ancho,
        'externa',
        conTitulos ? 'Envíos externos' : undefined,
        conTitulos,
      ),
    );
  }
  if (!hayCrece && !hayExternas) {
    contenido.push({
      text: 'La oportunidad no tiene guías registradas.',
      color: COLOR.suave,
      italics: true,
    });
  }

  const datos: Array<[string, string]> = [
    ['Cliente', texto(r.oportunidad.cliente) || '—'],
  ];
  if (r.oportunidad.orden_metrics)
    datos.push(['Orden', r.oportunidad.orden_metrics]);
  datos.push(['Vendedor', texto(r.vendedor.nombre)]);

  return generarPdf({
    tipo: 'Reporte de tracking · Oportunidad',
    titulo: texto(r.oportunidad.nombre),
    datos,
    content: contenido,
    orientacion,
    leyendaFecha: (fecha) => `Corte al ${fecha}`,
  });
}

type TipoGuia = 'crece' | 'externa';

/** Tarjetas, barra de puntualidad, panel de atención y tabla de un tipo de guía. */
function seccion(
  filas: readonly GuiaOportunidad[],
  hoy: Date,
  ancho: number,
  tipo: TipoGuia,
  titulo?: string,
  saltoDePagina = false,
): Content[] {
  const guias = filas.map((g) => clasificarGuia(g, hoy));
  const t = tarjetas(guias);
  const atencion = guiasAtencion(guias);
  const plural = (n: number, uno: string, varios: string) =>
    n === 1 ? uno : varios;

  const notaEntregadas = [
    `${t.enTransito} ${plural(t.enTransito, 'sigue', 'siguen')} en tránsito`,
    ...(t.otrosEstados > 0 ? [`${t.otrosEstados} en otros estados`] : []),
  ].join(' · ');

  const cabecera: Content[] = titulo
    ? [tituloSeccion(titulo, `${t.total} guías`, saltoDePagina)]
    : [];

  const segmentos: Segmento[] = segmentosPuntualidad(guias).map((s) => ({
    etiqueta: s.etiqueta,
    valor: s.valor,
    color: COLOR_SEGMENTO[s.clave],
  }));
  const separacion = 14;
  const anchoPanel = Math.round(ancho * 0.4);
  const anchoBarra =
    atencion.length > 0 ? ancho - anchoPanel - separacion : ancho;
  const barra = barraConConteo(
    'Puntualidad de entrega',
    `Base: ${t.total} guías`,
    segmentos,
    anchoBarra,
  );

  return [
    ...cabecera,
    indicadoresConAcento(
      [
        {
          etiqueta: 'Guías',
          valor: String(t.total),
          nota: t.paqueterias.map((p) => `${p.nombre} ${p.guias}`).join(' · '),
        },
        {
          etiqueta: 'Entregadas',
          valor: String(t.entregadas),
          complemento: formatoPct(porcentaje(t.entregadas, t.total)),
          nota: notaEntregadas,
        },
        {
          etiqueta: 'A tiempo',
          valor: formatoPct(porcentaje(t.aTiempo, t.total)),
          color: COLOR.verdeTexto,
          nota: `${t.aTiempo} de ${t.total} guías`,
        },
        {
          etiqueta: 'Con atraso',
          valor: String(t.conAtraso),
          complemento: formatoPct(porcentaje(t.conAtraso, t.total)),
          color: t.conAtraso > 0 ? COLOR.rojo : undefined,
          nota: `${t.atrasoEntregadas} ${plural(t.atrasoEntregadas, 'entregada', 'entregadas')} · ${t.atrasoTransito} en tránsito`,
          acento: t.conAtraso > 0,
        },
      ],
      ancho,
    ),
    atencion.length > 0
      ? {
          columnGap: separacion,
          columns: [
            { width: anchoBarra, stack: [barra] },
            {
              width: anchoPanel,
              stack: [
                panelAtencion(
                  'Requiere atención',
                  `${atencion.length} ${plural(atencion.length, 'guía', 'guías')}`,
                  atencion.map((g) => elementoAtencion(g, tipo)),
                  anchoPanel,
                ),
              ],
            },
          ],
          margin: [0, 0, 0, 18],
        }
      : { stack: [barra], margin: [0, 0, 0, 18] },
    tituloBloque('Detalle de guías', `Incidencias primero · ${t.total} guías`),
    tabla(ordenarParaTabla(guias), tipo),
  ];
}

function elementoAtencion(
  g: GuiaClasificada,
  tipo: TipoGuia,
): ElementoAtencion {
  const retraso = diasRetraso(g);
  return {
    nombre: g.lugar || 'Sin dato',
    complemento:
      tipo === 'crece' && g.tienda ? `Tienda ${g.tienda}` : undefined,
    detalle: [
      { text: `${nombrePaqueteria(g.paqueteria)} ` },
      { text: g.numeroGuia || '—', mono: true },
      { text: ' · Programada ' },
      { text: formatoFechaCorta(g.fechaProgramada), mono: true },
    ],
    etiquetas: [
      g.grupo === 'incidencia'
        ? { texto: 'Incidencia', tono: 'rojoSolido' }
        : {
            texto: `+${retraso} ${retraso === 1 ? 'día' : 'días'} de retraso`,
            tono: 'rojoSolido',
          },
      { texto: 'Sin confirmación de entrega', tono: 'rojoSuave' },
    ],
  };
}

function celdaVsProgramada(g: GuiaClasificada): TableCell {
  const vs = g.vsProgramada;
  if (!vs) return { text: '—', color: COLOR.tenue };
  switch (vs.tipo) {
    case 'retraso':
      return celdaDoble(
        { text: `+${vs.dias} d`, bold: true, color: COLOR.rojo },
        'retraso',
      );
    case 'antes':
      return celdaDoble(
        {
          text: `−${Math.abs(vs.dias)} d`,
          bold: true,
          color: COLOR.verdeTexto,
        },
        'antes',
      );
    case 'en fecha':
      return celdaDoble(
        { text: '0 d', bold: true, color: COLOR.suave },
        'en fecha',
      );
    case 'faltan':
      return { text: `faltan ${vs.dias} d`, bold: true, color: COLOR.azul };
  }
}

function celdaEntrega(g: GuiaClasificada): TableCell {
  const quien = g.recibio ? g.recibio.toUpperCase() : '—';
  if (g.fechaEntrega)
    return celdaDoble(textoMono(formatoFechaCorta(g.fechaEntrega)), quien);
  return celdaDoble(
    {
      text: 'Sin entregar',
      color: g.requiereAtencion ? COLOR.rojo : COLOR.suave,
      bold: g.requiereAtencion,
    },
    '—',
  );
}

function tabla(guias: GuiaClasificada[], tipo: TipoGuia): Content {
  return tablaDetalleConFondo<GuiaClasificada>(
    [
      {
        titulo: 'Estado',
        ancho: 64,
        valor: (g) =>
          celdaDoble(
            pastilla(g.pastilla.texto, g.pastilla.tono, { punto: true }),
            g.subestado,
          ),
      },
      {
        titulo: tipo === 'crece' ? 'Sucursal' : 'Contacto',
        ancho: '*',
        valor: (g) =>
          celdaDoble(
            { text: g.lugar || '—', bold: true },
            tipo === 'crece' && g.tienda ? `Tienda ${g.tienda}` : undefined,
          ),
      },
      {
        titulo: 'Guía',
        ancho: 66,
        valor: (g) =>
          celdaDoble(
            textoMono(g.numeroGuia || '—'),
            nombrePaqueteria(g.paqueteria),
          ),
      },
      {
        titulo: 'Recolec.',
        ancho: 44,
        valor: (g) => textoMono(formatoFechaCorta(g.fechaRecoleccion)),
      },
      {
        titulo: 'Program.',
        ancho: 44,
        valor: (g) => textoMono(formatoFechaCorta(g.fechaProgramada)),
      },
      { titulo: 'Entrega · Recibió', ancho: 84, valor: celdaEntrega },
      {
        titulo: 'Días',
        ancho: 42,
        alineacion: 'right',
        valor: (g) =>
          g.dias
            ? celdaDoble(
                { text: String(g.dias.valor) },
                g.dias.contando ? 'y contando' : undefined,
              )
            : { text: '—', color: COLOR.tenue },
      },
      {
        titulo: 'Vs. Prog.',
        ancho: 48,
        alineacion: 'right',
        valor: celdaVsProgramada,
      },
    ],
    guias,
    (g) => (g.requiereAtencion ? COLOR.rojoFila : undefined),
  );
}
