import {
  diferenciaDias,
  formatoFechaCorta,
  hoyEnCdmx,
} from '../common/fechas.js';
import { nombrePaqueteria } from '../common/pdf.js';
import type { GuiaCreceRow, GuiaExternaRow } from './oportunidad.types.js';
import {
  clasificarGuia,
  guiasAtencion,
  ordenarParaTabla,
  segmentosPuntualidad,
  tarjetas,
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
