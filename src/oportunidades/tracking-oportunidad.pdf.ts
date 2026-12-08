import type { Content, TableCell } from 'pdfmake/interfaces.js';
import {
  ALTO_BANNER,
  ALTO_CABECERA_OSCURA,
  ALTO_TARJETAS_BORDE,
  ALTO_TITULO_SECCION,
  altoColumnaResumenMarca,
  altoPanelAtencionMarca,
  altoUtil,
  anchoUtil,
  bannerResumen,
  barraTransportista,
  celdaDoble,
  COLOR,
  COLUMNAS_CUADROS_MARCA,
  cuadrosPuntualidadMarca,
  encabezadoDetalle,
  etiquetaMono,
  formatoPct,
  generarPdf,
  indicadoresConBorde,
  LADOS_CUADRO_MARCA,
  ladoCuadroMarca,
  MARCA,
  nombrePaqueteria,
  notaLecturaRapida,
  panelAtencionMarca,
  pastilla,
  porcentaje,
  separadorMarca,
  tablaDetalleAgrupada,
  texto,
  textoMono,
  tituloSeccion,
  type DatoCabecera,
  type Orientacion,
  type Relleno,
  type TarjetaAtencionMarca,
} from '../common/pdf.js';
import {
  formatoFechaCorte,
  formatoFechaDiaMes,
  hoyEnCdmx,
} from '../common/fechas.js';
import type { ReporteOportunidad } from './oportunidad.types.js';
import {
  clasificarGuia,
  diasRetraso,
  escalaComun,
  gruposTabla,
  guiasAtencion,
  lineasTiempo,
  notaRetrasos,
  porTransportista,
  repartirCuadros,
  segmentosPuntualidad,
  siguientePaso,
  subtituloBanner,
  tarjetas,
  titularBanner,
  type ClaveSegmento,
  type GrupoTabla,
  type GuiaClasificada,
  type GuiaOportunidad,
  type LineaTiempo,
} from './puntualidad.js';

/** Colores de los segmentos con la paleta de marca (SPEC 08); "en tránsito atrasada" va rayada. */
const RELLENO_SEGMENTO: Record<ClaveSegmento, Relleno> = {
  'entregada-a-tiempo': MARCA.verde,
  'entregada-atrasada': MARCA.amarillo,
  'transito-a-tiempo': MARCA.marino,
  'transito-atrasada': 'rayado',
  otros: COLOR.gris,
};

const COLOR_GRUPO: Record<GrupoTabla, string> = {
  incidencia: MARCA.rojoTexto,
  'con-atraso': MARCA.rojoTexto,
  'a-tiempo': MARCA.verdeTexto,
  otros: COLOR.suave,
};

/** Tarjetas de atención que caben en la portada; el resto va en "y N más". */
const MAX_ATENCION = 3;
/** Separación entre las dos columnas de la portada. */
const SEPARACION_COLUMNAS = 24;

const plural = (n: number, uno: string, varios: string) =>
  n === 1 ? uno : varios;

/**
 * PDF de tracking de una oportunidad (antes impresion/reporteTracking.blade.php). Por cada tipo de
 * guía, una portada de resumen y el detalle agrupado en página aparte (SPEC 07), con el diseño de
 * references/nuevo/propuesta_dark.png (SPEC 08): cabecera oscura en la página 1, paleta de marca y
 * pie de marca en todas. Todas las cifras salen de las filas de detalle (SPEC 01).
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
  // Alto para la columna de resumen de cada portada: la hoja menos banner, tarjetas, cabecera y título.
  const disponible = (conCabecera: boolean) =>
    altoUtil(orientacion) -
    ALTO_BANNER -
    ALTO_TARJETAS_BORDE -
    (conCabecera ? ALTO_CABECERA_OSCURA : 0) -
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
        // Solo la primera portada lleva la cabecera oscura.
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
    corte: hoy,
    tema: 'oscuro',
    pieDerecho: [
      ...(orden ? [`Orden ${orden}`] : []),
      `Corte ${formatoFechaCorte(hoy)}`,
    ].join(' · '),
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
    medidaResumen(guias, anchoColumna, altoResumen),
  );
  const cuerpo: Content = hayAtencion
    ? {
        columnGap: SEPARACION_COLUMNAS,
        columns: [
          { width: anchoColumna, stack: izquierda },
          {
            width: anchoColumna,
            stack: [
              columnaAtencion(atencion, hoy, tipo, anchoColumna, altoResumen),
            ],
          },
        ],
      }
    : { stack: izquierda };

  return [
    ...(titulo
      ? [tituloSeccion(titulo, `${t.total} guías`, saltoDePagina)]
      : []),
    bannerResumen(
      {
        titular: titularBanner(guias),
        subtitulo: subtituloBanner(guias),
        alerta: hayAtencion
          ? `${atencion.length} ${plural(atencion.length, 'guía', 'guías')} sin confirmar entrega`
          : undefined,
      },
      ancho,
    ),
    indicadoresConBorde(
      [
        {
          etiqueta: 'Guías',
          valor: String(t.total),
          nota: t.paqueterias.map((p) => `${p.nombre} ${p.guias}`).join(' · '),
          acento: 'marino',
        },
        {
          etiqueta: 'Entregadas',
          valor: String(t.entregadas),
          complemento: formatoPct(porcentaje(t.entregadas, t.total)),
          nota: notaEntregadas,
          acento: 'marino',
        },
        {
          etiqueta: 'A tiempo',
          valor: formatoPct(porcentaje(t.aTiempo, t.total)),
          nota: `${t.aTiempo} de ${t.total} guías`,
          acento: 'verde',
        },
        {
          etiqueta: 'Con atraso',
          valor: String(t.conAtraso),
          complemento: formatoPct(porcentaje(t.conAtraso, t.total)),
          nota: `${t.atrasoEntregadas} ${plural(t.atrasoEntregadas, 'entregada', 'entregadas')} · ${t.atrasoTransito} en tránsito`,
          acento: t.conAtraso > 0 ? 'rojo' : 'gris',
        },
      ],
      ancho,
    ),
    cuerpo,
  ];
}

/**
 * Lado de los cuadros y si va la caja "Lectura rápida" para que la columna de resumen quepa en
 * `disponible` pt (SPEC 07, Riesgos; SPEC 08):
 * 1. el lado que llena 10 columnas (con tope) o, si no cabe, el mayor de LADOS_CUADRO_MARCA;
 * 2. si ni con el menor cabe la caja, se omite (el subtítulo del banner ya resume los retrasos);
 * 3. si aun así no cabe, el lado menor sin caja.
 */
export function medidaResumen(
  guias: readonly GuiaClasificada[],
  ancho: number,
  disponible: number,
): { lado: number; conNota: boolean } {
  const segmentos = segmentosPuntualidad(guias);
  const cuadros = repartirCuadros(segmentos, COLUMNAS_CUADROS_MARCA);
  const maximo = ladoCuadroMarca(ancho);
  const lados = [maximo, ...LADOS_CUADRO_MARCA.filter((l) => l < maximo)];
  const nota = notaRetrasos(guias);
  const medidas = {
    ancho,
    cuadros: cuadros.segmentos.reduce((s, x) => s + x.cuadros, 0),
    etiquetas: segmentos.map((s) => s.etiqueta),
    transportistas: porTransportista(guias).length,
  };
  for (const conNota of nota ? [true, false] : [false]) {
    for (const lado of lados) {
      const alto = altoColumnaResumenMarca({
        ...medidas,
        lado,
        nota: conNota ? nota : null,
      });
      if (alto <= disponible) return { lado, conNota };
    }
  }
  return { lado: lados[lados.length - 1], conNota: false };
}

/** Puntualidad en cuadros, barras por transportista y "Lectura rápida". */
function columnaResumen(
  guias: GuiaClasificada[],
  ancho: number,
  { lado, conNota }: { lado: number; conNota: boolean },
): Content[] {
  const segmentos = segmentosPuntualidad(guias);
  const cuadros = repartirCuadros(segmentos, COLUMNAS_CUADROS_MARCA);
  const nota = conNota ? notaRetrasos(guias) : null;

  return [
    cuadrosPuntualidadMarca(
      'Puntualidad de entrega',
      segmentos.map((s, i) => ({
        etiqueta: s.etiqueta,
        valor: s.valor,
        relleno: RELLENO_SEGMENTO[s.clave],
        cuadros: cuadros.segmentos[i].cuadros,
      })),
      cuadros.guiasPorCuadro,
      ancho,
      lado,
    ),
    separadorMarca(ancho),
    etiquetaMono('Por transportista'),
    ...porTransportista(guias).map((p) =>
      barraTransportista(
        {
          nombre: p.nombre,
          guias: p.guias,
          pctATiempo: p.pctATiempo,
          colorPct: p.conAtraso === 0 ? MARCA.verdeTexto : MARCA.rojoTexto,
          segmentos: p.segmentos.map((s) => ({
            valor: s.valor,
            relleno: RELLENO_SEGMENTO[s.clave],
          })),
        },
        ancho,
      ),
    ),
    ...(nota ? [notaLecturaRapida(nota, ancho)] : []),
  ];
}

/**
 * "Requiere atención": hasta 3 tarjetas con línea de tiempo y la leyenda de la escala común.
 * Solo van las tarjetas que caben en `disponible` pt (al menos una); las demás se suman a
 * "y N más" y siguen en la tabla con fondo rojo (SPEC 08, Riesgos).
 */
function columnaAtencion(
  atencion: GuiaClasificada[],
  hoy: Date,
  tipo: TipoGuia,
  ancho: number,
  disponible: number,
): Content {
  const panel = (visibles: GuiaClasificada[]) => {
    const lineas = lineasTiempo(visibles, hoy);
    const escala = escalaComun(visibles, hoy);
    return {
      tarjetas: visibles.map((g, i) =>
        tarjetaAtencion(g, lineas[i], hoy, tipo),
      ),
      opciones: {
        restantes: atencion.length - visibles.length,
        escala: escala && {
          desde: formatoFechaDiaMes(escala.desde),
          hasta: formatoFechaDiaMes(escala.hasta),
          dias: escala.dias,
        },
      },
    };
  };
  let elegido = panel(atencion.slice(0, 1));
  for (let n = Math.min(MAX_ATENCION, atencion.length); n > 1; n--) {
    const p = panel(atencion.slice(0, n));
    if (altoPanelAtencionMarca(p.tarjetas, ancho, p.opciones) <= disponible) {
      elegido = p;
      break;
    }
  }
  return panelAtencionMarca(
    'Requiere atención',
    'Ordenadas por días de retraso',
    elegido.tarjetas,
    ancho,
    elegido.opciones,
  );
}

function tarjetaAtencion(
  g: GuiaClasificada,
  linea: LineaTiempo | null,
  hoy: Date,
  tipo: TipoGuia,
): TarjetaAtencionMarca {
  const retraso = diasRetraso(g);
  const lugar = tipo === 'crece' && g.tienda ? `Tienda ${g.tienda} · ` : '';
  return {
    nombre: g.lugar || 'Sin dato',
    etiqueta:
      retraso > 0
        ? { valor: `+${retraso}`, unidad: plural(retraso, 'día', 'días') }
        : { valor: 'Incidencia' },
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
    resumen: linea
      ? [
          {
            text: `${linea.diasTransito} ${plural(linea.diasTransito, 'día', 'días')} en tránsito`,
            bold: true,
          },
          { text: ' · ' },
          { text: 'sin confirmación de entrega', color: MARCA.rojoTexto },
        ]
      : [{ text: 'Sin confirmación de entrega', color: MARCA.rojoTexto }],
    accion: siguientePaso(g),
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
      (g) => (g.requiereAtencion ? MARCA.rojoFondo : undefined),
    ),
  ];
}

function celdaEstado(g: GuiaClasificada): TableCell {
  const entregada = g.grupo === 'entregada-atrasada';
  const p =
    g.pastilla.texto === 'Atrasada'
      ? entregada
        ? pastilla('Atrasada', 'marcaAmarillo', { borde: MARCA.amarilloBorde })
        : pastilla('Atrasada', 'marcaRojo')
      : g.pastilla.texto === 'Incidencia'
        ? pastilla('Incidencia', 'marcaRojo')
        : g.pastilla.texto === 'A tiempo'
          ? pastilla('A tiempo', 'marcaVerde')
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
            g.grupo === 'entregada-atrasada' ? MARCA.amarilloTexto : MARCA.rojo,
        },
        'retraso',
      );
    case 'antes':
      return celdaDoble(
        {
          text: `−${Math.abs(vs.dias)} d`,
          bold: true,
          color: MARCA.verdeTexto,
        },
        'antes',
      );
    case 'en fecha':
      return celdaDoble(
        { text: '0 d', bold: true, color: COLOR.suave },
        'en fecha',
      );
    case 'faltan':
      return { text: `faltan ${vs.dias} d`, bold: true, color: MARCA.marino };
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
        { text: 'Sin entregar', color: MARCA.rojo, bold: true },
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
