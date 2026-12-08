import type { Content, TableCell } from 'pdfmake/interfaces.js';
import {
  ALTO_CABECERA_COLUMNAS,
  ALTO_INDICADORES_UNIDOS,
  ALTO_TITULO_SECCION,
  altoColumnaResumen,
  altoUtil,
  anchoUtil,
  celdaDoble,
  COLOR,
  columnasCuadros,
  cuadrosPuntualidad,
  encabezadoDetalle,
  etiquetaVersalitas,
  filaTransportista,
  formatoPct,
  generarPdf,
  indicadoresUnidos,
  LADOS_CUADRO,
  nombrePaqueteria,
  notaResumen,
  panelAtencionConLinea,
  pastilla,
  porcentaje,
  separador,
  tablaDetalleAgrupada,
  texto,
  textoMono,
  tituloSeccion,
  type DatoCabecera,
  type Orientacion,
  type TarjetaAtencion,
} from '../common/pdf.js';
import { formatoFechaDiaMes, hoyEnCdmx } from '../common/fechas.js';
import type { ReporteOportunidad } from './oportunidad.types.js';
import {
  clasificarGuia,
  diasRetraso,
  gruposTabla,
  guiasAtencion,
  lineasTiempo,
  notaRetrasos,
  porTransportista,
  repartirCuadros,
  segmentosPuntualidad,
  tarjetas,
  type ClaveSegmento,
  type GrupoTabla,
  type GuiaClasificada,
  type GuiaOportunidad,
  type LineaTiempo,
} from './puntualidad.js';

const COLOR_SEGMENTO: Record<ClaveSegmento, string> = {
  'entregada-a-tiempo': COLOR.verde,
  'entregada-atrasada': COLOR.ambar,
  'transito-a-tiempo': COLOR.azul,
  'transito-atrasada': COLOR.rojo,
  otros: COLOR.gris,
};

const COLOR_GRUPO: Record<GrupoTabla, string> = {
  incidencia: COLOR.rojoTexto,
  'con-atraso': COLOR.rojoTexto,
  'a-tiempo': COLOR.verdeTexto,
  otros: COLOR.suave,
};

/** Tarjetas de atención que caben en la portada; el resto va en "y N más". */
const MAX_ATENCION = 3;
/** Separación entre las dos columnas de la portada. */
const SEPARACION_COLUMNAS = 24;

const plural = (n: number, uno: string, varios: string) =>
  n === 1 ? uno : varios;

/**
 * PDF de tracking de una oportunidad (antes impresion/reporteTracking.blade.php), con el diseño
 * de references/nuevo/ (SPEC 07): por cada tipo de guía, una portada de resumen y el detalle
 * agrupado en página aparte. Todas las cifras salen de las filas de detalle (SPEC 01).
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
  // Alto para la columna de resumen de cada portada: la hoja menos tarjetas, cabecera y título.
  const disponible = (conCabecera: boolean) =>
    altoUtil(orientacion) -
    ALTO_INDICADORES_UNIDOS -
    (conCabecera ? ALTO_CABECERA_COLUMNAS : 0) -
    (conTitulos ? ALTO_TITULO_SECCION : 0);

  const nombre = texto(r.oportunidad.nombre);
  const cliente = texto(r.oportunidad.cliente);
  const orden = texto(r.oportunidad.orden_metrics);
  const subtitulo: Array<{ text: string; bold?: boolean; mono?: boolean }> = [
    { text: [nombre, cliente].filter(Boolean).join(' · ') },
    ...(orden
      ? [
          { text: nombre || cliente ? ' · Orden ' : 'Orden ' },
          { text: orden, bold: true, mono: true },
        ]
      : []),
  ];

  if (hayCrece) {
    contenido.push(
      ...seccion(r.guiasCrece, {
        hoy,
        ancho,
        tipo: 'crece',
        titulo: conTitulos ? 'Envíos CRECE' : undefined,
        subtitulo,
        altoResumen: disponible(true),
      }),
    );
  }
  if (hayExternas) {
    contenido.push(
      ...seccion(r.guiasExternas, {
        hoy,
        ancho,
        tipo: 'externa',
        titulo: conTitulos ? 'Envíos externos' : undefined,
        subtitulo,
        saltoDePagina: conTitulos,
        // Solo la primera portada lleva la cabecera de generarPdf.
        altoResumen: disponible(!hayCrece),
      }),
    );
  }
  if (!hayCrece && !hayExternas) {
    contenido.push({
      text: 'La oportunidad no tiene guías registradas.',
      color: COLOR.suave,
      italics: true,
    });
  }

  const datos: DatoCabecera[] = [['Cliente', cliente || '—']];
  if (orden) datos.push(['Orden', orden, { mono: true }]);
  datos.push(['Vendedor', texto(r.vendedor.nombre)]);

  return generarPdf({
    tipo: 'Reporte de tracking · Oportunidad',
    titulo: nombre,
    datos,
    content: contenido,
    orientacion,
    estiloDatos: 'columnas',
    corte: hoy,
  });
}

type TipoGuia = 'crece' | 'externa';

interface OpcionesSeccion {
  hoy: Date;
  ancho: number;
  tipo: TipoGuia;
  /** "Envíos CRECE" / "Envíos externos" cuando hay ambos tipos. */
  titulo?: string;
  /** "{oportunidad} · {cliente} · Orden {orden}" del encabezado del detalle. */
  subtitulo: Array<{ text: string; bold?: boolean; mono?: boolean }>;
  saltoDePagina?: boolean;
  /** Alto (pt) del que dispone la columna de resumen para que la portada quepa en una página. */
  altoResumen: number;
}

/** Portada de resumen y detalle de un tipo de guía. */
function seccion(
  filas: readonly GuiaOportunidad[],
  opciones: OpcionesSeccion,
): Content[] {
  const guias = filas.map((g) => clasificarGuia(g, opciones.hoy));
  return [...portada(guias, opciones), ...detalle(guias, opciones)];
}

function portada(
  guias: GuiaClasificada[],
  {
    hoy,
    ancho,
    tipo,
    titulo,
    saltoDePagina = false,
    altoResumen,
  }: OpcionesSeccion,
): Content[] {
  const t = tarjetas(guias);
  const atencion = guiasAtencion(guias);
  const hayAtencion = atencion.length > 0;
  const anchoColumna = hayAtencion ? (ancho - SEPARACION_COLUMNAS) / 2 : ancho;

  const notaEntregadas = [
    `${t.enTransito} ${plural(t.enTransito, 'sigue', 'siguen')} en tránsito`,
    ...(t.otrosEstados > 0 ? [`${t.otrosEstados} en otros estados`] : []),
  ].join(' · ');

  const izquierda = columnaResumen(
    guias,
    anchoColumna,
    ladoCuadros(guias, anchoColumna, altoResumen),
  );
  const cuerpo: Content = hayAtencion
    ? {
        columnGap: SEPARACION_COLUMNAS,
        columns: [
          { width: anchoColumna, stack: izquierda },
          {
            width: anchoColumna,
            stack: [columnaAtencion(atencion, hoy, tipo, anchoColumna)],
          },
        ],
      }
    : { stack: izquierda };

  return [
    ...(titulo
      ? [tituloSeccion(titulo, `${t.total} guías`, saltoDePagina)]
      : []),
    indicadoresUnidos(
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
          nota: `${t.aTiempo} de ${t.total} guías`,
          fondo: 'verde',
        },
        {
          etiqueta: 'Con atraso',
          valor: String(t.conAtraso),
          complemento: formatoPct(porcentaje(t.conAtraso, t.total)),
          nota: `${t.atrasoEntregadas} ${plural(t.atrasoEntregadas, 'entregada', 'entregadas')} · ${t.atrasoTransito} en tránsito`,
          fondo: t.conAtraso > 0 ? 'rojo' : undefined,
        },
      ],
      ancho,
    ),
    cuerpo,
  ];
}

/** Cuadros de la gráfica principal y de cada transportista con un lado dado (misma escala). */
function repartoCuadros(
  guias: readonly GuiaClasificada[],
  ancho: number,
  lado: number,
) {
  const segmentos = segmentosPuntualidad(guias);
  const columnas = columnasCuadros(ancho, lado);
  const cuadros = repartirCuadros(segmentos, columnas);
  const transportistas = porTransportista(guias).map((p) => ({
    ...p,
    cuadros: repartirCuadros(p.segmentos, columnas, cuadros.guiasPorCuadro),
  }));
  return { segmentos, cuadros, transportistas };
}

/**
 * Lado de los cuadros: el mayor de LADOS_CUADRO con el que la columna de resumen cabe en
 * `disponible` pt; si ni el menor cabe, el menor (SPEC 07, Riesgos).
 */
export function ladoCuadros(
  guias: readonly GuiaClasificada[],
  ancho: number,
  disponible: number,
): number {
  const nota = notaRetrasos(guias);
  const total = guias.length;
  for (const lado of LADOS_CUADRO) {
    const { segmentos, cuadros, transportistas } = repartoCuadros(
      guias,
      ancho,
      lado,
    );
    const alto = altoColumnaResumen({
      ancho,
      lado,
      cuadros: cuadros.segmentos.reduce((s, x) => s + x.cuadros, 0),
      leyenda: segmentos.map((s) => ({
        conteo: `${s.valor}  ${formatoPct(porcentaje(s.valor, total))}`,
        etiqueta: s.etiqueta,
      })),
      transportistas: transportistas.map((p) =>
        p.cuadros.segmentos.reduce((s, x) => s + x.cuadros, 0),
      ),
      nota,
    });
    if (alto <= disponible) return lado;
  }
  return LADOS_CUADRO[LADOS_CUADRO.length - 1];
}

/** Puntualidad en cuadros, desglose por transportista y nota de retrasos. */
function columnaResumen(
  guias: GuiaClasificada[],
  ancho: number,
  lado: number,
): Content[] {
  const { segmentos, cuadros, transportistas } = repartoCuadros(
    guias,
    ancho,
    lado,
  );
  const nota = notaRetrasos(guias);

  return [
    cuadrosPuntualidad(
      'Puntualidad de entrega',
      segmentos.map((s, i) => ({
        etiqueta: s.etiqueta,
        valor: s.valor,
        color: COLOR_SEGMENTO[s.clave],
        cuadros: cuadros.segmentos[i].cuadros,
      })),
      cuadros.guiasPorCuadro,
      ancho,
      lado,
    ),
    separador(ancho, [0, 12, 0, 10]),
    etiquetaVersalitas('Por transportista'),
    ...transportistas.map((p) =>
      filaTransportista(
        {
          nombre: p.nombre,
          guias: p.guias,
          pctATiempo: p.pctATiempo,
          colorPct: p.conAtraso === 0 ? COLOR.verdeTexto : COLOR.rojoTexto,
          segmentos: p.segmentos.map((s, i) => ({
            color: COLOR_SEGMENTO[s.clave],
            cuadros: p.cuadros.segmentos[i].cuadros,
          })),
        },
        ancho,
        lado,
      ),
    ),
    ...(nota ? [notaResumen(nota, ancho)] : []),
  ];
}

/** "Requiere atención": hasta 3 tarjetas con línea de tiempo y la leyenda de la escala. */
function columnaAtencion(
  atencion: GuiaClasificada[],
  hoy: Date,
  tipo: TipoGuia,
  ancho: number,
): Content {
  const visibles = atencion.slice(0, MAX_ATENCION);
  const lineas = lineasTiempo(visibles, hoy);
  const escala = lineas.find((l) => l !== null)?.escala;
  return panelAtencionConLinea(
    'Requiere atención',
    `${atencion.length} ${plural(atencion.length, 'guía', 'guías')} sin confirmar entrega`,
    visibles.map((g, i) => tarjetaAtencion(g, lineas[i], hoy, tipo)),
    ancho,
    { restantes: atencion.length - visibles.length, escala },
  );
}

function tarjetaAtencion(
  g: GuiaClasificada,
  linea: LineaTiempo | null,
  hoy: Date,
  tipo: TipoGuia,
): TarjetaAtencion {
  const retraso = diasRetraso(g);
  const lugar = tipo === 'crece' && g.tienda ? `Tienda ${g.tienda} · ` : '';
  return {
    nombre: g.lugar || 'Sin dato',
    etiqueta:
      retraso > 0
        ? {
            texto: `+${retraso} ${plural(retraso, 'día', 'días')}`,
            tono: 'rojoSolido',
          }
        : { texto: 'Incidencia', tono: 'rojoSolido' },
    detalle: [
      { text: `${lugar}${nombrePaqueteria(g.paqueteria)} ` },
      { text: g.numeroGuia || '—', mono: true },
    ],
    linea: linea && {
      ...linea,
      recoleccion: formatoFechaDiaMes(g.fechaRecoleccion),
      programada: g.fechaProgramada
        ? formatoFechaDiaMes(g.fechaProgramada)
        : null,
      hoy: formatoFechaDiaMes(hoy),
    },
    resumen: [
      ...(linea
        ? [
            {
              text: `${linea.diasTransito} ${plural(linea.diasTransito, 'día', 'días')} en tránsito`,
              bold: true,
            },
            { text: ' · ' },
          ]
        : []),
      { text: 'Sin confirmación de entrega', color: COLOR.rojoTexto },
    ],
  };
}

/** Página de detalle: encabezado propio y tabla agrupada por estado. */
function detalle(
  guias: GuiaClasificada[],
  { ancho, tipo, titulo, subtitulo }: OpcionesSeccion,
): Content[] {
  return [
    encabezadoDetalle(
      titulo ? `Detalle de guías · ${titulo}` : 'Detalle de guías',
      subtitulo,
      `${guias.length} ${plural(guias.length, 'guía', 'guías')} · incidencias primero`,
      ancho,
    ),
    tablaDetalleAgrupada<GuiaClasificada>(
      columnasTabla(tipo),
      gruposTabla(guias).map((g) => ({
        titulo: g.titulo,
        color: COLOR_GRUPO[g.grupo],
        filas: g.guias,
      })),
      (g) => (g.requiereAtencion ? COLOR.rojoFila : undefined),
    ),
  ];
}

function celdaEstado(g: GuiaClasificada): TableCell {
  const entregada = g.grupo === 'entregada-atrasada';
  const p =
    g.pastilla.texto === 'Atrasada'
      ? entregada
        ? pastilla('Atrasada', 'ambarSuave', { borde: COLOR.ambar })
        : pastilla('Atrasada', 'rojoSolido')
      : g.pastilla.texto === 'Incidencia'
        ? pastilla('Incidencia', 'rojoSolido')
        : pastilla(g.pastilla.texto, g.pastilla.tono);
  return celdaDoble(p, g.subestado);
}

function celdaVsProgramada(g: GuiaClasificada): TableCell {
  const vs = g.vsProgramada;
  if (!vs) return { text: '—', color: COLOR.tenue };
  switch (vs.tipo) {
    case 'retraso':
      return celdaDoble(
        {
          text: `+${vs.dias} d`,
          bold: true,
          color:
            g.grupo === 'entregada-atrasada' ? COLOR.ambarTexto : COLOR.rojo,
        },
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
  if (g.fechaEntrega) {
    return celdaDoble(
      { text: formatoFechaDiaMes(g.fechaEntrega), bold: true },
      g.recibio ? g.recibio.toUpperCase() : '—',
    );
  }
  return g.requiereAtencion
    ? celdaDoble(
        { text: 'Sin entregar', color: COLOR.rojo, bold: true },
        'Sin confirmación',
      )
    : celdaDoble({ text: 'Sin entregar', color: COLOR.suave }, '—');
}

function columnasTabla(tipo: TipoGuia) {
  return [
    { titulo: 'Estado', ancho: 64, valor: celdaEstado },
    {
      titulo: tipo === 'crece' ? 'Sucursal' : 'Contacto',
      ancho: '*' as const,
      valor: (g: GuiaClasificada) =>
        celdaDoble(
          { text: g.lugar || '—', bold: true },
          tipo === 'crece' && g.tienda ? `Tienda ${g.tienda}` : undefined,
        ),
    },
    {
      titulo: 'Guía',
      ancho: 66,
      valor: (g: GuiaClasificada) =>
        celdaDoble(
          textoMono(g.numeroGuia || '—'),
          nombrePaqueteria(g.paqueteria),
        ),
    },
    {
      titulo: 'Recolec.',
      ancho: 44,
      valor: (g: GuiaClasificada) => ({
        text: formatoFechaDiaMes(g.fechaRecoleccion),
      }),
    },
    {
      titulo: 'Program.',
      ancho: 44,
      valor: (g: GuiaClasificada) => ({
        text: formatoFechaDiaMes(g.fechaProgramada),
      }),
    },
    { titulo: 'Entrega · Recibió', ancho: 84, valor: celdaEntrega },
    {
      titulo: 'Días',
      ancho: 42,
      alineacion: 'right' as const,
      valor: (g: GuiaClasificada): TableCell =>
        g.dias
          ? celdaDoble(
              { text: String(g.dias.valor), bold: true },
              g.dias.contando ? 'en curso' : undefined,
            )
          : { text: '—', color: COLOR.tenue },
    },
    {
      titulo: 'Vs. Prog.',
      ancho: 48,
      alineacion: 'right' as const,
      valor: celdaVsProgramada,
    },
  ];
}
