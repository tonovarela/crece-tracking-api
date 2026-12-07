import {
  clasificarOrden,
  grupoDe,
  nombresCortos,
  ordenarParaTabla,
  panelPendientes,
  rangoDias,
  recoleccionCabecera,
  segmentosAvance,
  tarjetasCampania,
} from './avance-campania.js';
import type { OrdenCampaniaRow } from './campania.types.js';

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const HOY = d('2026-12-07');

const orden = (cambios: Partial<OrdenCampaniaRow> = {}): OrdenCampaniaRow => ({
  orden: 8,
  nombreCampania: 'Michelin Navidad 2026',
  numero_orden: '011_1594139',
  numero_guia: '385031948142',
  id_cliente: null,
  billTo: 'B1200',
  company: 'Llantera del Bajío',
  nombrePaqueteria: 'FEDEX',
  fecha_recoleccion: '01-12-2026',
  id_estado: 8,
  descripcionEstado: 'Entregado',
  fecha_entregaPaqueteria: '03-12-2026',
  recibio: 'A.NA LÓPEZ',
  fechaRecoleccion: d('2026-12-01'),
  fechaEntrega: d('2026-12-03'),
  ...cambios,
});

const transito = (cambios: Partial<OrdenCampaniaRow> = {}) =>
  orden({
    id_estado: 7,
    descripcionEstado: 'En transito',
    fechaEntrega: null,
    fecha_entregaPaqueteria: null,
    recibio: null,
    ...cambios,
  });

const sinGuia = (cambios: Partial<OrdenCampaniaRow> = {}) =>
  orden({
    id_estado: 3,
    descripcionEstado: 'Empacado',
    numero_guia: '',
    nombrePaqueteria: '',
    fecha_recoleccion: '',
    fecha_entregaPaqueteria: '',
    recibio: '',
    fechaRecoleccion: null,
    fechaEntrega: null,
    ...cambios,
  });

const COMPANIAS = ['del Bajío', 'Monterrey Centro', 'Puebla Sur'];

/** Mismos datos que references/campaña.png: 30 órdenes, 22 entregadas y 8 en tránsito. */
function muestra(): OrdenCampaniaRow[] {
  return Array.from({ length: 30 }, (_, i) => {
    const cambios: Partial<OrdenCampaniaRow> = {
      numero_orden: `011_${1594139 + i * 113}`,
      company: `Llantera ${COMPANIAS[i % 3]}`,
      nombrePaqueteria: i % 3 ? 'FEDEX' : 'DHL',
    };
    return i % 4 ? orden(cambios) : transito(cambios);
  });
}

const clasificar = (filas: OrdenCampaniaRow[]) =>
  filas.map((o) => clasificarOrden(o, HOY));

describe('grupoDe', () => {
  it('clasifica por la descripción, con o sin acentos', () => {
    expect(grupoDe('Entregado')).toBe('entregada');
    expect(grupoDe('En transito')).toBe('transito');
    expect(grupoDe('En tránsito')).toBe('transito');
    expect(grupoDe('Empacado')).toBe('otro');
    expect(grupoDe('Incidencia')).toBe('incidencia');
  });

  it('la incidencia gana sobre el tránsito', () => {
    expect(grupoDe('En transito con incidencia')).toBe('incidencia');
  });
});

describe('clasificarOrden', () => {
  it('entregada: pastilla verde, días de recolección a entrega', () => {
    const o = clasificarOrden(orden(), HOY);
    expect(o.pastilla).toEqual({ texto: 'Entregada', tono: 'verde' });
    expect(o.subestado).toBe('Sin incidencia');
    expect(o.paqueteria).toBe('FedEx');
    expect(o.dias).toEqual({ valor: 2, contando: false });
    expect(o.pendiente).toBe(false);
  });

  it('en tránsito: pastilla ámbar y días hasta hoy, contando', () => {
    const o = clasificarOrden(transito(), HOY);
    expect(o.pastilla).toEqual({ texto: 'En tránsito', tono: 'ambar' });
    expect(o.subestado).toBe('Sin incidencia');
    expect(o.dias).toEqual({ valor: 6, contando: true });
    expect(o.pendiente).toBe(true);
  });

  it('incidencia: pastilla roja y la descripción original como subestado', () => {
    const o = clasificarOrden(
      transito({ descripcionEstado: 'Incidencia en entrega' }),
      HOY,
    );
    expect(o.pastilla).toEqual({ texto: 'Incidencia', tono: 'rojo' });
    expect(o.subestado).toBe('Incidencia en entrega');
    expect(o.pendiente).toBe(true);
  });

  it('sin guía: pastilla gris con la descripción, subestado "Sin guía" y sin días', () => {
    const o = clasificarOrden(sinGuia(), HOY);
    expect(o.pastilla).toEqual({ texto: 'Empacado', tono: 'gris' });
    expect(o.subestado).toBe('Sin guía');
    expect(o.paqueteria).toBe('');
    expect(o.dias).toBeNull();
    expect(o.pendiente).toBe(true);
  });

  it('otro estado con guía: subestado "Sin incidencia"', () => {
    const o = clasificarOrden(
      orden({ descripcionEstado: 'Recogió', fechaEntrega: null }),
      HOY,
    );
    expect(o.grupo).toBe('otro');
    expect(o.subestado).toBe('Sin incidencia');
    expect(o.dias).toEqual({ valor: 6, contando: true });
  });

  it('fechas nulas dan días null', () => {
    expect(clasificarOrden(orden({ fechaEntrega: null }), HOY).dias).toBeNull();
    expect(
      clasificarOrden(orden({ fechaRecoleccion: null }), HOY).dias,
    ).toBeNull();
    expect(
      clasificarOrden(transito({ fechaRecoleccion: null }), HOY).dias,
    ).toBeNull();
  });
});

describe('rangoDias', () => {
  it('un valor, singular, rango y vacío', () => {
    expect(rangoDias([2, 2, 2])).toBe('2 días');
    expect(rangoDias([1])).toBe('1 día');
    expect(rangoDias([3, 1, 2])).toBe('1–3 días');
    expect(rangoDias([])).toBeNull();
  });
});

describe('recoleccionCabecera', () => {
  it('una fecha, un rango o nada', () => {
    expect(recoleccionCabecera(muestra())).toBe('01-12-2026');
    expect(
      recoleccionCabecera([
        orden({ fechaRecoleccion: d('2026-12-02') }),
        orden(),
        sinGuia(),
      ]),
    ).toBe('01-12-2026 – 02-12-2026');
    expect(recoleccionCabecera([sinGuia()])).toBeNull();
  });
});

describe('tarjetasCampania', () => {
  it('con los datos de la maqueta', () => {
    const t = tarjetasCampania(clasificar(muestra()));
    expect(t).toEqual({
      total: 30,
      notaOrdenes: 'FedEx 20 · DHL 10',
      entregadas: 22,
      notaEntregadas: 'Tardaron 2 días en llegar',
      enTransito: 8,
      notaTransito: '6 días desde recolección',
      incidencias: 0,
      notaIncidencias: 'Ninguna reportada',
      otros: 0,
    });
  });

  it('rangos, sin guía, otras paqueterías e incidencias', () => {
    const t = tarjetasCampania(
      clasificar([
        orden(),
        orden({ fechaEntrega: d('2026-12-04'), nombrePaqueteria: 'DHL' }),
        transito({
          fechaRecoleccion: d('2026-12-02'),
          nombrePaqueteria: 'UPS',
        }),
        transito({ nombrePaqueteria: 'ESTAFETA' }),
        orden({ descripcionEstado: 'Incidencia', nombrePaqueteria: 'REDPACK' }),
        sinGuia(),
      ]),
    );
    expect(t.notaOrdenes).toBe(
      'DHL 1 · Estafeta 1 · FedEx 1 · Otras 2 · Sin guía 1',
    );
    expect(t.notaEntregadas).toBe('Tardaron 2–3 días en llegar');
    expect(t.notaTransito).toBe('5–6 días desde recolección');
    expect(t.incidencias).toBe(1);
    expect(t.notaIncidencias).toBe('Ver detalle de órdenes');
    expect(t.otros).toBe(1);
  });

  it('sin entregadas ni en tránsito', () => {
    const t = tarjetasCampania(clasificar([sinGuia()]));
    expect(t.notaEntregadas).toBe('Ninguna entregada aún');
    expect(t.notaTransito).toBe('Ninguna en tránsito');
    expect(
      tarjetasCampania(clasificar([orden({ fechaEntrega: null })]))
        .notaEntregadas,
    ).toBe('Sin fechas de entrega');
  });
});

describe('segmentosAvance', () => {
  it('cuatro segmentos en orden fijo; "Otros" solo va a la leyenda si no es 0', () => {
    const s = segmentosAvance(clasificar([...muestra(), sinGuia()]));
    expect(s.map((x) => [x.clave, x.valor, x.siempreEnLeyenda])).toEqual([
      ['entregadas', 22, true],
      ['transito', 8, true],
      ['incidencia', 0, true],
      ['otros', 1, false],
    ]);
  });
});

describe('nombresCortos', () => {
  it('quita la primera palabra común, sin contar mayúsculas ni acentos', () => {
    const n = nombresCortos(['Llantera del Bajío', 'LLANTERA Puebla Sur']);
    expect(n.get('Llantera del Bajío')).toBe('Del Bajío');
    expect(n.get('LLANTERA Puebla Sur')).toBe('Puebla Sur');
  });

  it('nombre completo si no comparten la primera palabra o si alguna no tiene más texto', () => {
    expect(
      nombresCortos(['Llantera del Bajío', 'Michelin Centro']).get(
        'Llantera del Bajío',
      ),
    ).toBe('Llantera del Bajío');
    expect(
      nombresCortos(['Llantera del Bajío', 'Llantera']).get(
        'Llantera del Bajío',
      ),
    ).toBe('Llantera del Bajío');
  });

  it('sin compañía', () => {
    const n = nombresCortos(['Llantera del Bajío', 'Llantera Sur', '']);
    expect(n.get('')).toBe('Sin compañía');
    expect(n.get('Llantera Sur')).toBe('Sur');
  });
});

describe('panelPendientes', () => {
  it('con los datos de la maqueta', () => {
    expect(panelPendientes(clasificar(muestra()))).toEqual({
      conteo: 8,
      titular: '6 días desde la recolección',
      secundaria: 'Las 22 entregadas tardaron 2 días · DHL 3 · FedEx 5',
      pastillas: ['Del Bajío 3', 'Monterrey Centro 3', 'Puebla Sur 2'],
    });
  });

  it('null sin pendientes', () => {
    expect(panelPendientes(clasificar([orden(), orden()]))).toBeNull();
  });

  it('más de 3 compañías: 3 pastillas y "+N más"; incluye incidencias y sin guía', () => {
    const p = panelPendientes(
      clasificar([
        transito({ company: 'Llantera Norte' }),
        transito({ company: 'Llantera Norte' }),
        transito({ company: 'Llantera Sur' }),
        orden({ descripcionEstado: 'Incidencia', company: 'Llantera Este' }),
        sinGuia({ company: 'Llantera Oeste' }),
        sinGuia({ company: 'Llantera Centro' }),
      ]),
    );
    expect(p?.conteo).toBe(6);
    expect(p?.pastillas).toEqual(['Norte 2', 'Centro 1', 'Este 1', '+2 más']);
    expect(p?.secundaria).toBe('FedEx 4 · Sin guía 2');
  });

  it('sin fecha de recolección y sin entregadas', () => {
    const p = panelPendientes(clasificar([sinGuia({ company: 'Ana Pérez' })]));
    expect(p?.titular).toBe('Sin fecha de recolección');
    expect(p?.secundaria).toBe('Sin guía 1');
    expect(p?.pastillas).toEqual(['Pérez 1']);
  });
});

describe('ordenarParaTabla', () => {
  it('incidencias, en tránsito por días, otros y entregadas; empates por compañía y orden', () => {
    const filas = clasificar([
      orden({ company: 'B', numero_orden: 'E2' }),
      sinGuia({ company: 'A', numero_orden: 'O1' }),
      transito({ company: 'Z', numero_orden: 'T1' }),
      transito({
        company: 'A',
        numero_orden: 'T2',
        fechaRecoleccion: d('2026-12-03'),
      }),
      transito({ company: 'A', numero_orden: 'T3', fechaRecoleccion: null }),
      orden({ company: 'A', numero_orden: 'E1' }),
      orden({ descripcionEstado: 'Incidencia', numero_orden: 'I1' }),
      transito({ company: 'A', numero_orden: 'T0' }),
    ]);
    expect(ordenarParaTabla(filas).map((o) => o.orden.numero_orden)).toEqual([
      'I1',
      'T0',
      'T1',
      'T2',
      'T3',
      'O1',
      'E1',
      'E2',
    ]);
  });
});
