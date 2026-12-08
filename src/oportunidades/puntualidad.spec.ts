import {
  diferenciaDias,
  formatoFechaCorta,
  hoyEnCdmx,
} from '../common/fechas.js';
import { nombrePaqueteria } from '../common/pdf.js';
import type { GuiaCreceRow, GuiaExternaRow } from './oportunidad.types.js';
import {
  clasificarGuia,
  escalaComun,
  gruposTabla,
  guiasAtencion,
  lineasTiempo,
  notaRetrasos,
  ordenarParaTabla,
  porTransportista,
  repartirCuadros,
  segmentosPuntualidad,
  siguientePaso,
  subtituloBanner,
  tarjetas,
  titularBanner,
  type ParteNota,
  type SegmentoPuntualidad,
} from './puntualidad.js';

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const HOY = d('2026-12-07');

const crece = (cambios: Partial<GuiaCreceRow> = {}): GuiaCreceRow => ({
  id_estado: 8,
  tienda: '38997',
  nombreContacto: 'Ana',
  nombreEmpresa: 'San Juan del Río II DT',
  numero_guia: '385031951697',
  codigo_postal: '76800',
  nombrePaqueteria: 'FEDEX',
  nombreServicio: 'Express',
  fecha_registro: null,
  fecha_recoleccion: null,
  fecha_entrega: null,
  fecha_aprox_entrega: null,
  descripcionEstado: 'Entregado a tiempo',
  recibio: 'J.AZMIN PINA',
  fechaRecoleccion: d('2026-11-18'),
  fechaProgramada: d('2026-11-24'),
  fechaEntrega: d('2026-11-21'),
  ...cambios,
});

const transitoAtrasada = (cambios: Partial<GuiaCreceRow> = {}) =>
  crece({
    id_estado: 7,
    descripcionEstado: 'En transito atrasado',
    nombreEmpresa: 'Celaya Campestre',
    tienda: '38520',
    numero_guia: '385031948142',
    fechaEntrega: null,
    recibio: null,
    ...cambios,
  });

describe('fechas', () => {
  it('toma "hoy" en CDMX aunque en UTC ya sea el día siguiente', () => {
    // 2026-12-08 03:00 UTC = 2026-12-07 21:00 en CDMX (UTC−6)
    expect(hoyEnCdmx(new Date('2026-12-08T03:00:00Z'))).toEqual(
      d('2026-12-07'),
    );
    expect(hoyEnCdmx(new Date('2026-12-08T07:00:00Z'))).toEqual(
      d('2026-12-08'),
    );
  });

  it('cuenta días naturales sin importar la hora', () => {
    expect(diferenciaDias(d('2026-11-18'), d('2026-12-07'))).toBe(19);
    expect(
      diferenciaDias(new Date('2026-11-18T23:59:00Z'), d('2026-11-19')),
    ).toBe(1);
  });

  it('formatea dd-mm-yy y "—" sin fecha', () => {
    expect(formatoFechaCorta(d('2026-11-18'))).toBe('18-11-26');
    expect(formatoFechaCorta(null)).toBe('—');
  });
});

describe('clasificarGuia', () => {
  it('entregada antes de lo programado: −3 d antes', () => {
    const g = clasificarGuia(crece(), HOY);
    expect(g.grupo).toBe('entregada-a-tiempo');
    expect(g.pastilla).toEqual({ texto: 'A tiempo', tono: 'verde' });
    expect(g.subestado).toBe('Entregada');
    expect(g.dias).toEqual({ valor: 3, contando: false });
    expect(g.vsProgramada).toEqual({ dias: -3, tipo: 'antes' });
    expect(g.requiereAtencion).toBe(false);
    expect(g.lugar).toBe('San Juan del Río II DT');
    expect(g.tienda).toBe('38997');
  });

  it('entregada en la fecha programada: 0 d en fecha', () => {
    const g = clasificarGuia(crece({ fechaEntrega: d('2026-11-24') }), HOY);
    expect(g.vsProgramada).toEqual({ dias: 0, tipo: 'en fecha' });
  });

  it('entregada con atraso: pastilla roja y +N d retraso, sin requerir atención', () => {
    const g = clasificarGuia(
      crece({
        descripcionEstado: 'Entregado con atraso',
        fechaEntrega: d('2026-11-26'),
      }),
      HOY,
    );
    expect(g.pastilla).toEqual({ texto: 'Atrasada', tono: 'rojo' });
    expect(g.vsProgramada).toEqual({ dias: 2, tipo: 'retraso' });
    expect(g.requiereAtencion).toBe(false);
  });

  it('en tránsito atrasada: 19 y contando, +13 d retraso y requiere atención', () => {
    const g = clasificarGuia(transitoAtrasada(), HOY);
    expect(g.grupo).toBe('transito-atrasada');
    expect(g.pastilla.texto).toBe('Atrasada');
    expect(g.subestado).toBe('En tránsito');
    expect(g.dias).toEqual({ valor: 19, contando: true });
    expect(g.vsProgramada).toEqual({ dias: 13, tipo: 'retraso' });
    expect(g.requiereAtencion).toBe(true);
  });

  it('en tránsito sin vencer: faltan N d', () => {
    const g = clasificarGuia(
      crece({
        id_estado: 7,
        descripcionEstado: 'En transito',
        fechaEntrega: null,
        fechaProgramada: d('2026-12-10'),
      }),
      HOY,
    );
    expect(g.pastilla.texto).toBe('A tiempo');
    expect(g.vsProgramada).toEqual({ dias: 3, tipo: 'faltan' });
  });

  it('incidencia: pastilla roja y requiere atención', () => {
    const g = clasificarGuia(
      crece({
        id_estado: 10,
        descripcionEstado: 'Incidencia',
        fechaEntrega: null,
      }),
      HOY,
    );
    expect(g.pastilla).toEqual({ texto: 'Incidencia', tono: 'rojo' });
    expect(g.requiereAtencion).toBe(true);
    expect(g.dias).toBeNull();
    expect(g.vsProgramada).toBeNull();
  });

  it('otros estados: Pendiente gris con la descripción original', () => {
    const g = clasificarGuia(
      crece({
        id_estado: 4,
        descripcionEstado: 'Empacado',
        fechaEntrega: null,
      }),
      HOY,
    );
    expect(g.pastilla).toEqual({ texto: 'Pendiente', tono: 'gris' });
    expect(g.subestado).toBe('Empacado');
  });

  it('sin fechas: días y vs. programada nulos', () => {
    const g = clasificarGuia(
      crece({
        fechaRecoleccion: null,
        fechaProgramada: null,
        fechaEntrega: null,
      }),
      HOY,
    );
    expect(g.dias).toBeNull();
    expect(g.vsProgramada).toBeNull();
  });

  it('acepta "En tránsito" con acento', () => {
    expect(
      clasificarGuia(crece({ descripcionEstado: 'En tránsito atrasado' }), HOY)
        .grupo,
    ).toBe('transito-atrasada');
  });

  it('guía externa: el lugar es el contacto y no hay tienda', () => {
    const externa: GuiaExternaRow = {
      id_estado: 8,
      nombreContacto: 'Laura Pérez',
      numero_guia: 'X1',
      codigo_postal: null,
      nombrePaqueteria: 'DHL',
      nombreServicio: null,
      fecha_registro: null,
      fecha_limite: null,
      fecha_recoleccion: null,
      fecha_entrega: null,
      descripcionEstado: 'Entregado a tiempo',
      recibio: null,
      fechaRecoleccion: d('2026-11-18'),
      fechaProgramada: d('2026-11-24'),
      fechaEntrega: d('2026-11-24'),
    };
    const g = clasificarGuia(externa, HOY);
    expect(g.lugar).toBe('Laura Pérez');
    expect(g.tienda).toBeNull();
  });
});

/** Fixture de la propuesta: 49 guías (45 FedEx, 4 DHL), 43 a tiempo, 5 con atraso, 1 en tránsito atrasada. */
function propuesta() {
  const filas: GuiaCreceRow[] = [transitoAtrasada()];
  for (let i = 0; i < 5; i++)
    filas.push(
      crece({
        descripcionEstado: 'Entregado con atraso',
        fechaEntrega: d('2026-11-26'),
      }),
    );
  for (let i = 0; i < 43; i++)
    filas.push(crece({ nombrePaqueteria: i < 4 ? 'DHL' : 'FEDEX' }));
  return filas.map((f) => clasificarGuia(f, HOY));
}

describe('cifras de la sección', () => {
  it('reproduce las tarjetas de la propuesta', () => {
    const t = tarjetas(propuesta());
    expect(t.total).toBe(49);
    expect(t.paqueterias).toEqual([
      { nombre: 'FedEx', guias: 45 },
      { nombre: 'DHL', guias: 4 },
    ]);
    expect(t.entregadas).toBe(48);
    expect(t.enTransito).toBe(1);
    expect(t.otrosEstados).toBe(0);
    expect(t.aTiempo).toBe(43);
    expect(t.conAtraso).toBe(6);
    expect(t.atrasoEntregadas).toBe(5);
    expect(t.atrasoTransito).toBe(1);
  });

  it('agrupa más de 3 paqueterías en "Otras"', () => {
    const guias = ['FEDEX', 'FEDEX', 'DHL', 'ESTAFETA', 'REDPACK', 'UPS'].map(
      (p) => clasificarGuia(crece({ nombrePaqueteria: p }), HOY),
    );
    expect(tarjetas(guias).paqueterias.at(-1)).toEqual({
      nombre: 'Otras',
      guias: 2,
    });
  });

  it('la barra de la propuesta tiene 3 segmentos: 43, 5 y 1', () => {
    expect(
      segmentosPuntualidad(propuesta()).map((s) => [s.clave, s.valor]),
    ).toEqual([
      ['entregada-a-tiempo', 43],
      ['entregada-atrasada', 5],
      ['transito-atrasada', 1],
    ]);
  });

  it('la barra siempre suma el total, con incidencias y otros estados en gris', () => {
    const guias = [
      crece(),
      crece({ descripcionEstado: 'En transito', fechaEntrega: null }),
      crece({ descripcionEstado: 'Incidencia' }),
      crece({ descripcionEstado: 'Empacado' }),
    ].map((g) => clasificarGuia(g, HOY));
    const segmentos = segmentosPuntualidad(guias);
    expect(segmentos.reduce((s, x) => s + x.valor, 0)).toBe(4);
    expect(segmentos.at(-1)).toMatchObject({ clave: 'otros', valor: 2 });
  });

  it('el panel ordena por días de retraso', () => {
    const guias = [
      transitoAtrasada({ numero_guia: 'A', fechaProgramada: d('2026-12-01') }),
      crece({ descripcionEstado: 'Incidencia', numero_guia: 'B' }),
      transitoAtrasada({ numero_guia: 'C', fechaProgramada: d('2026-11-20') }),
      crece({ numero_guia: 'D' }),
    ].map((g) => clasificarGuia(g, HOY));
    expect(guiasAtencion(guias).map((g) => g.numeroGuia)).toEqual([
      'C',
      'A',
      'B',
    ]);
  });

  it('la tabla pone primero lo que requiere atención, luego las entregadas con atraso y el resto por fecha programada', () => {
    const guias = [
      crece({ numero_guia: 'sin-fecha', fechaProgramada: null }),
      crece({ numero_guia: 'tarde', fechaProgramada: d('2026-11-26') }),
      crece({
        numero_guia: 'atraso',
        descripcionEstado: 'Entregado con atraso',
      }),
      crece({ numero_guia: 'temprano', fechaProgramada: d('2026-11-20') }),
      transitoAtrasada({ numero_guia: 'atencion' }),
    ].map((g) => clasificarGuia(g, HOY));
    expect(ordenarParaTabla(guias).map((g) => g.numeroGuia)).toEqual([
      'atencion',
      'atraso',
      'temprano',
      'tarde',
      'sin-fecha',
    ]);
  });

  it('nombres de paquetería para mostrar', () => {
    expect(nombrePaqueteria('FEDEX')).toBe('FedEx');
    expect(nombrePaqueteria('ESTAFETA')).toBe('Estafeta');
    expect(nombrePaqueteria(null)).toBe('Sin dato');
  });
});

// ---------------------------------------------------------------------------
// SPEC 07: portada y detalle de references/nuevo/.
// ---------------------------------------------------------------------------

/** Fixture de las maquetas nuevas: 19 guías (11 Flete, 8 FedEx), 16 a tiempo, 1 entregada con atraso y 2 en tránsito atrasadas. */
function maqueta() {
  const filas: GuiaCreceRow[] = [
    transitoAtrasada({
      nombreEmpresa: 'El Palacio de Hierro Queretaro',
      tienda: 'QUERETARO',
      numero_guia: '385337446040',
      fechaRecoleccion: d('2026-11-23'),
      fechaProgramada: d('2026-11-27'),
    }),
    transitoAtrasada({
      nombreEmpresa: 'El Palacio de Hierro Leon',
      tienda: 'LEON',
      numero_guia: '385401736299',
      fechaRecoleccion: d('2026-11-24'),
      fechaProgramada: d('2026-11-30'),
    }),
    crece({
      nombreEmpresa: 'El Palacio de Hierro Guadalajara',
      descripcionEstado: 'Entregado con atraso',
      numero_guia: '385401725990',
      fechaRecoleccion: d('2026-11-24'),
      fechaProgramada: d('2026-11-30'),
      fechaEntrega: d('2026-12-01'),
    }),
  ];
  for (let i = 0; i < 16; i++)
    filas.push(crece({ nombrePaqueteria: i < 11 ? 'FLETE' : 'FEDEX' }));
  return filas.map((f) => clasificarGuia(f, HOY));
}

const textoNota = (partes: ParteNota[] | null) =>
  partes?.map((p) => (p.negritas ? `**${p.texto}**` : p.texto)).join('');

const segmento = (
  clave: SegmentoPuntualidad['clave'],
  valor: number,
): SegmentoPuntualidad => ({ clave, etiqueta: clave, valor });

describe('repartirCuadros', () => {
  it('escala 1: un cuadro por guía cuando caben en 5 filas', () => {
    const c = repartirCuadros(segmentosPuntualidad(maqueta()), 20);
    expect(c.guiasPorCuadro).toBe(1);
    expect(c.segmentos.map((s) => s.cuadros)).toEqual([16, 1, 2]);
  });

  it('escala N: reparte por residuo mayor y el total es ceil(total / N)', () => {
    // 300 guías en 20 columnas × 5 filas → 3 guías por cuadro, 100 cuadros.
    // Cuotas 83.33, 10.67 y 6: el cuadro sobrante va al residuo mayor (10.67).
    const c = repartirCuadros(
      [
        segmento('entregada-a-tiempo', 250),
        segmento('entregada-atrasada', 32),
        segmento('transito-atrasada', 18),
      ],
      20,
    );
    expect(c.guiasPorCuadro).toBe(3);
    expect(c.segmentos.map((s) => s.cuadros)).toEqual([83, 11, 6]);
    expect(c.segmentos.reduce((s, x) => s + x.cuadros, 0)).toBe(100);
  });

  it('un segmento de una sola guía conserva su cuadro al escalar', () => {
    const c = repartirCuadros(
      [segmento('entregada-a-tiempo', 299), segmento('transito-atrasada', 1)],
      20,
    );
    expect(c.guiasPorCuadro).toBe(3);
    expect(c.segmentos.map((s) => s.cuadros)).toEqual([99, 1]);
  });

  it('acepta una escala forzada (para "Por transportista")', () => {
    const c = repartirCuadros([segmento('entregada-a-tiempo', 10)], 20, 3);
    expect(c).toEqual({
      guiasPorCuadro: 3,
      segmentos: [{ clave: 'entregada-a-tiempo', cuadros: 4 }],
    });
  });
});

describe('porTransportista', () => {
  it('reproduce el desglose de la maqueta', () => {
    const t = porTransportista(maqueta());
    expect(
      t.map((x) => [x.nombre, x.guias, x.conAtraso, x.pctATiempo]),
    ).toEqual([
      ['Flete', 11, 0, 100],
      ['FedEx', 8, 3, 62.5],
    ]);
    expect(t[1].segmentos.map((s) => [s.clave, s.valor])).toEqual([
      ['entregada-a-tiempo', 5],
      ['entregada-atrasada', 1],
      ['transito-atrasada', 2],
    ]);
  });

  it('muestra 3 paqueterías y "Otras"', () => {
    const guias = [
      'FEDEX',
      'FEDEX',
      'FEDEX',
      'DHL',
      'DHL',
      'UPS',
      'ESTAFETA',
      'REDPACK',
      'FLETE',
    ].map((p) => clasificarGuia(crece({ nombrePaqueteria: p }), HOY));
    expect(porTransportista(guias).map((t) => [t.nombre, t.guias])).toEqual([
      ['FedEx', 3],
      ['DHL', 2],
      ['Estafeta', 1],
      ['Otras', 3],
    ]);
  });
});

describe('notaRetrasos', () => {
  const guia = (paqueteria: string, descripcionEstado = 'Entregado a tiempo') =>
    clasificarGuia(
      crece({ nombrePaqueteria: paqueteria, descripcionEstado }),
      HOY,
    );

  it('frase de la maqueta: todos los retrasos de una paquetería y otra puntual', () => {
    expect(textoNota(notaRetrasos(maqueta()))).toBe(
      'Los **3 retrasos** son guías de FedEx. Las 11 guías de Flete llegaron antes o en la fecha programada.',
    );
  });

  it('sin retrasos no hay nota', () => {
    expect(notaRetrasos([guia('FEDEX'), guia('DHL')])).toBeNull();
  });

  it('un solo retraso', () => {
    expect(
      textoNota(
        notaRetrasos([guia('FEDEX', 'Entregado con atraso'), guia('FEDEX')]),
      ),
    ).toBe('El **retraso** es una guía de FedEx.');
  });

  it('retrasos de varias paqueterías, de más a menos; una guía puntual en singular', () => {
    expect(
      textoNota(
        notaRetrasos([
          guia('DHL', 'Entregado con atraso'),
          guia('FEDEX', 'En transito atrasado'),
          guia('FEDEX', 'Entregado con atraso'),
          guia('UPS'),
        ]),
      ),
    ).toBe(
      'Los **3 retrasos**: FedEx 2 · DHL 1. La guía de UPS llegó antes o en la fecha programada.',
    );
  });

  it('varias paqueterías puntuales; las que tienen guías en tránsito no cuentan', () => {
    expect(
      textoNota(
        notaRetrasos([
          guia('FEDEX', 'Entregado con atraso'),
          ...Array.from({ length: 11 }, () => guia('FLETE')),
          ...Array.from({ length: 4 }, () => guia('DHL')),
          guia('UPS', 'En transito'),
        ]),
      ),
    ).toBe(
      'El **retraso** es una guía de FedEx. Las guías de Flete (11) y DHL (4) llegaron antes o en la fecha programada.',
    );
  });
});

describe('lineasTiempo', () => {
  it('escala común y tramo gris: Querétaro llena la barra y León deja 1 día', () => {
    const atencion = guiasAtencion(maqueta());
    expect(lineasTiempo(atencion, HOY)).toEqual([
      { escala: 14, diasTransito: 14, inicio: 0, dentroPlazo: 4, retraso: 10 },
      { escala: 14, diasTransito: 13, inicio: 1, dentroPlazo: 6, retraso: 7 },
    ]);
  });

  it('sin recolección no hay línea; sin programada todo es plazo', () => {
    const guias = [
      transitoAtrasada({ fechaRecoleccion: null }),
      crece({
        descripcionEstado: 'Incidencia',
        fechaProgramada: null,
        fechaRecoleccion: d('2026-12-02'),
      }),
    ].map((g) => clasificarGuia(g, HOY));
    expect(lineasTiempo(guias, HOY)).toEqual([
      null,
      { escala: 5, diasTransito: 5, inicio: 0, dentroPlazo: 5, retraso: 0 },
    ]);
  });

  it('recolección posterior a hoy (dato erróneo): 0 días sin romper la escala', () => {
    const [l] = lineasTiempo(
      [
        clasificarGuia(
          transitoAtrasada({ fechaRecoleccion: d('2026-12-09') }),
          HOY,
        ),
      ],
      HOY,
    );
    expect(l).toEqual({
      escala: 1,
      diasTransito: 0,
      inicio: 1,
      dentroPlazo: 0,
      retraso: 0,
    });
  });
});

describe('gruposTabla', () => {
  it('la maqueta tiene dos grupos y omite los vacíos', () => {
    const grupos = gruposTabla(maqueta());
    expect(grupos.map((g) => g.titulo)).toEqual([
      'Con atraso · 3 guías',
      'A tiempo · 16 guías',
    ]);
    expect(grupos[0].guias.map((g) => g.tienda)).toEqual([
      'QUERETARO',
      'LEON',
      '38997',
    ]);
  });

  it('orden fijo: Incidencia, Con atraso, A tiempo y Otros estados', () => {
    const guias = [
      crece({ descripcionEstado: 'Empacado' }),
      crece(),
      crece({ descripcionEstado: 'Entregado con atraso' }),
      crece({ descripcionEstado: 'Incidencia' }),
    ].map((g) => clasificarGuia(g, HOY));
    expect(gruposTabla(guias).map((g) => [g.grupo, g.titulo])).toEqual([
      ['incidencia', 'Incidencia · 1 guía'],
      ['con-atraso', 'Con atraso · 1 guía'],
      ['a-tiempo', 'A tiempo · 1 guía'],
      ['otros', 'Otros estados · 1 guía'],
    ]);
  });
});

describe('titularBanner', () => {
  const guia = (descripcionEstado: string) =>
    clasificarGuia(crece({ descripcionEstado }), HOY);

  it('titular de la maqueta: todas las guías a tiempo ya llegaron', () => {
    expect(titularBanner(maqueta())).toBe('16 de 19 guías llegaron a tiempo');
  });

  it('con una guía a tiempo en tránsito dice "van a tiempo"', () => {
    expect(
      titularBanner([
        guia('Entregado a tiempo'),
        guia('En transito'),
        guia('Entregado con atraso'),
      ]),
    ).toBe('2 de 3 guías van a tiempo');
  });

  it('singular: "llegó" y "va"', () => {
    expect(
      titularBanner([guia('Entregado a tiempo'), guia('Entregado con atraso')]),
    ).toBe('1 de 2 guías llegó a tiempo');
    expect(titularBanner([guia('En transito')])).toBe(
      '1 de 1 guía va a tiempo',
    );
  });
});

describe('subtituloBanner', () => {
  const guia = (paqueteria: string, descripcionEstado = 'Entregado a tiempo') =>
    clasificarGuia(
      crece({ nombrePaqueteria: paqueteria, descripcionEstado }),
      HOY,
    );

  it('subtítulo de la maqueta: retrasos de una paquetería y otra puntual', () => {
    expect(subtituloBanner(maqueta())).toBe(
      'Los 3 retrasos son de FedEx · Flete entregó el 100% en fecha',
    );
  });

  it('un solo retraso y sin paqueterías puntuales (se omite la parte 2)', () => {
    expect(
      subtituloBanner([guia('FEDEX', 'Entregado con atraso'), guia('FEDEX')]),
    ).toBe('El retraso es de FedEx');
  });

  it('retrasos de varias paqueterías y varias puntuales', () => {
    expect(
      subtituloBanner([
        guia('DHL', 'Entregado con atraso'),
        guia('FEDEX', 'En transito atrasado'),
        guia('FEDEX', 'Entregado con atraso'),
        guia('UPS'),
        guia('FLETE'),
        guia('ESTAFETA'),
        guia('REDPACK', 'En transito'),
      ]),
    ).toBe(
      'Retrasos: FedEx 2 · DHL 1 · Estafeta, Flete y UPS entregaron el 100% en fecha',
    );
  });

  it('sin retrasos: porcentaje de entregadas', () => {
    expect(
      subtituloBanner([guia('FEDEX'), guia('DHL'), guia('DHL', 'En transito')]),
    ).toBe('Sin retrasos · 66.7% entregadas');
  });
});

describe('siguientePaso', () => {
  it('en tránsito atrasada: contactar a la paquetería', () => {
    expect(siguientePaso(clasificarGuia(transitoAtrasada(), HOY))).toBe(
      'Contactar a FedEx',
    );
  });

  it('sin paquetería', () => {
    expect(
      siguientePaso(
        clasificarGuia(transitoAtrasada({ nombrePaqueteria: null }), HOY),
      ),
    ).toBe('Contactar a la paquetería');
  });

  it('incidencia: revisar', () => {
    expect(
      siguientePaso(
        clasificarGuia(crece({ descripcionEstado: 'Incidencia' }), HOY),
      ),
    ).toBe('Revisar incidencia');
  });
});

describe('escalaComun', () => {
  it('la maqueta: de la recolección de Querétaro a hoy, 14 días al 7 dic', () => {
    expect(escalaComun(guiasAtencion(maqueta()), HOY)).toEqual({
      desde: d('2026-11-23'),
      hasta: HOY,
      dias: 14,
    });
  });

  it('ignora las recolecciones nulas; sin ninguna es null', () => {
    const conNula = [
      transitoAtrasada({ fechaRecoleccion: null }),
      transitoAtrasada({ fechaRecoleccion: d('2026-12-02') }),
    ].map((g) => clasificarGuia(g, HOY));
    expect(escalaComun(conNula, HOY)).toEqual({
      desde: d('2026-12-02'),
      hasta: HOY,
      dias: 5,
    });
    expect(escalaComun([conNula[0]], HOY)).toBeNull();
  });
});
