import { mkdirSync, writeFileSync } from 'node:fs';
import type { ReporteCampania } from '../campanias/campania.types.js';
import { pdfTrackingCampania } from '../campanias/tracking-campania.pdf.js';
import type {
  GuiaCreceRow,
  GuiaExternaRow,
  ReporteOportunidad,
} from '../oportunidades/oportunidad.types.js';
import { pdfTrackingOportunidad } from '../oportunidades/tracking-oportunidad.pdf.js';
import { colorEstado } from './pdf.js';

const esPdf = (buffer: Buffer) => buffer.subarray(0, 4).toString() === '%PDF';

// Carta horizontal: 792 × 612 pt; vertical: 612 × 792 pt (SPEC 06).
const CARTA_HORIZONTAL = /\/MediaBox \[0 0 792 612\]/;
const CARTA_VERTICAL = /\/MediaBox \[0 0 612 792\]/;

const guia = {
  id_estado: 8,
  tienda: 'T1',
  nombreContacto: 'Ana',
  nombreEmpresa: 'Sucursal Centro',
  numero_guia: 'G1',
  codigo_postal: '01000',
  nombrePaqueteria: null,
  nombreServicio: 'Express',
  fecha_registro: null,
  fecha_recoleccion: null,
  fecha_entrega: null,
  fecha_aprox_entrega: null,
  descripcionEstado: 'Entregado a tiempo',
  recibio: null,
  fechaRecoleccion: null,
  fechaProgramada: null,
  fechaEntrega: null,
};

const oportunidad = (
  cambios: Partial<ReporteOportunidad> = {},
): ReporteOportunidad =>
  ({
    oportunidad: {
      id_Oportunidad: '1',
      nombre: 'Prueba',
      cliente: null,
      orden_metrics: null,
    },
    vendedor: { nombre: 'Juan', email: 'juan@litoprocess.com' },
    personalExterno: [],
    resumenCrece: [],
    porcentajeCrece: [],
    resumenExterno: [],
    porcentajeExterno: [],
    guiasCrece: [],
    guiasExternas: [],
    ...cambios,
  }) as ReporteOportunidad;

describe('reportes PDF', () => {
  // pdfmake no acepta tablas vacías: las gráficas sin datos no deben tumbar el reporte.
  it('genera el PDF de campaña aunque el resumen venga vacío', async () => {
    const pdf = await pdfTrackingCampania({
      id_campania: 1,
      nombre: 'Campaña',
      resumen: [],
      detalle: [
        {
          orden: 1,
          nombreCampania: 'Campaña',
          numero_orden: 'W1',
          numero_guia: null,
          id_cliente: null,
          billTo: null,
          company: null,
          nombrePaqueteria: null,
          fecha_recoleccion: null,
          id_estado: 8,
          descripcionEstado: 'Entregado',
          fecha_entregaPaqueteria: null,
          recibio: null,
          fechaRecoleccion: null,
          fechaEntrega: null,
        },
      ],
    });
    expect(esPdf(pdf)).toBe(true);
  });

  it('genera el PDF de oportunidad con guías pero sin resumen ni porcentajes', async () => {
    expect(
      esPdf(await pdfTrackingOportunidad(oportunidad({ guiasCrece: [guia] }))),
    ).toBe(true);
  });

  it('genera el PDF de oportunidad sin guías', async () => {
    expect(esPdf(await pdfTrackingOportunidad(oportunidad()))).toBe(true);
  });
});

const fecha = (iso: string) => new Date(`${iso}T00:00:00Z`);
// 7 de diciembre de 2026, 12:00 en CDMX: la fecha de corte de la propuesta.
const AHORA = new Date('2026-12-07T18:00:00Z');

const SUCURSALES: Array<[string, string, string]> = [
  ['San Juan del Río II DT', '38997', 'J.AZMIN PINA'],
  ['Marina Los Cabos', '38350', 'A.LFREDO CORONA'],
  ['Miguel Alemán', '38524', 'A.RMANDO DE LEON'],
  ['Ortiz Mena', '38341', 'A.ALEJANDRA ESTRADA'],
  ['Revolución', '38224', 'M.MARIANA LIZBETH'],
  ['Plaza Patria', '38102', 'R.OBERTO SALAZAR'],
  ['Galerías Monterrey', '38415', 'L.UCIA GARZA'],
];

const guiaCrece = (
  i: number,
  cambios: Partial<GuiaCreceRow> = {},
): GuiaCreceRow => {
  const [nombreEmpresa, tienda, recibio] = SUCURSALES[i % SUCURSALES.length];
  return {
    ...guia,
    tienda,
    nombreEmpresa,
    numero_guia: String(385031951697 + i * 7919),
    nombrePaqueteria: 'FEDEX',
    descripcionEstado: 'Entregado a tiempo',
    recibio,
    fechaRecoleccion: fecha('2026-11-18'),
    fechaProgramada: fecha(`2026-11-${24 + (i % 3)}`),
    fechaEntrega: fecha(`2026-11-${21 + (i % 4)}`),
    ...cambios,
  };
};

const transitoAtrasada = (i: number, cambios: Partial<GuiaCreceRow> = {}) =>
  guiaCrece(i, {
    id_estado: 7,
    descripcionEstado: 'En transito atrasado',
    fechaEntrega: null,
    recibio: null,
    ...cambios,
  });

/** Datos de references/propuesta.png: 49 guías (45 FedEx, 4 DHL), 43 a tiempo, 5 con atraso, 1 en tránsito atrasada. */
function oportunidadPropuesta(): ReporteOportunidad {
  const guias: GuiaCreceRow[] = [
    transitoAtrasada(0, {
      nombreEmpresa: 'Celaya Campestre',
      tienda: '38520',
      numero_guia: '385031948142',
      fechaProgramada: fecha('2026-11-24'),
    }),
  ];
  for (let i = 0; i < 5; i++) {
    guias.push(
      guiaCrece(i + 1, {
        descripcionEstado: 'Entregado con atraso',
        fechaProgramada: fecha('2026-11-24'),
        fechaEntrega: fecha(`2026-11-${25 + i}`),
      }),
    );
  }
  for (let i = 0; i < 43; i++) {
    guias.push(
      guiaCrece(i + 6, { nombrePaqueteria: i >= 39 ? 'DHL' : 'FEDEX' }),
    );
  }
  return oportunidad({
    oportunidad: {
      id_Oportunidad: 'L39717',
      nombre: 'Cajas antigüedad envíos foráneos',
      cliente: 'CAFE SIRENA',
      orden_metrics: 'L39717',
    } as ReporteOportunidad['oportunidad'],
    vendedor: { nombre: 'Claudia Patiño', email: 'claudia@litoprocess.com' },
    guiasCrece: guias,
  });
}

describe('PDF de oportunidad (propuesta visual)', () => {
  it('genera el PDF con los datos de la propuesta', async () => {
    const pdf = await pdfTrackingOportunidad(oportunidadPropuesta(), AHORA);
    expect(esPdf(pdf)).toBe(true);
    // Sin orientación: carta horizontal (SPEC 06).
    expect(pdf.toString('latin1')).toMatch(CARTA_HORIZONTAL);
    if (process.env.PDF_MUESTRA === '1') {
      mkdirSync('var/pdf', { recursive: true });
      writeFileSync('var/pdf/oportunidad-muestra.pdf', pdf);
    }
  });

  it("con 'portrait' sale en carta vertical (SPEC 06)", async () => {
    const pdf = await pdfTrackingOportunidad(oportunidadPropuesta(), AHORA, 'portrait');
    expect(esPdf(pdf)).toBe(true);
    expect(pdf.toString('latin1')).toMatch(CARTA_VERTICAL);
    if (process.env.PDF_MUESTRA === '1') {
      mkdirSync('var/pdf', { recursive: true });
      writeFileSync('var/pdf/oportunidad-muestra-vertical.pdf', pdf);
    }
  });

  it('sin guías que requieran atención (el panel no se dibuja)', async () => {
    const r = oportunidad({ guiasCrece: [guiaCrece(1), guiaCrece(2)] });
    expect(esPdf(await pdfTrackingOportunidad(r, AHORA))).toBe(true);
  });

  it('con más de 3 guías que requieren atención', async () => {
    const r = oportunidad({
      guiasCrece: [0, 1, 2, 3, 4].map((i) =>
        transitoAtrasada(i, { fechaProgramada: fecha(`2026-11-2${i}`) }),
      ),
    });
    expect(esPdf(await pdfTrackingOportunidad(r, AHORA))).toBe(true);
  });

  it('con guías CRECE y externas, incidencias y fechas nulas', async () => {
    const externa: GuiaExternaRow = {
      id_estado: 7,
      nombreContacto: 'Laura Pérez Hernández',
      numero_guia: '7788990011',
      codigo_postal: null,
      nombrePaqueteria: 'DHL',
      nombreServicio: null,
      fecha_registro: null,
      fecha_limite: null,
      fecha_recoleccion: null,
      fecha_entrega: null,
      descripcionEstado: 'En transito',
      recibio: null,
      fechaRecoleccion: fecha('2026-12-01'),
      fechaProgramada: fecha('2026-12-10'),
      fechaEntrega: null,
    };
    const r = oportunidad({
      guiasCrece: [
        guiaCrece(1, { descripcionEstado: 'Incidencia', fechaEntrega: null }),
        guiaCrece(2, {
          fechaRecoleccion: null,
          fechaProgramada: null,
          fechaEntrega: null,
        }),
        guiaCrece(3, {
          descripcionEstado: 'Empacado',
          fechaEntrega: null,
          nombreEmpresa: null,
          tienda: null,
        }),
      ],
      guiasExternas: [
        externa,
        {
          ...externa,
          numero_guia: null,
          fechaRecoleccion: null,
          fechaProgramada: null,
        },
      ],
    });
    expect(esPdf(await pdfTrackingOportunidad(r, AHORA))).toBe(true);
  });
});

type OrdenCampania = ReporteCampania['detalle'][number];

/** Campaña de muestra (references/campaña.png): 30 órdenes (22 entregadas, 8 en tránsito) con guías de 12 dígitos. */
function campaniaMuestra(detalleExtra: OrdenCampania[] = []): ReporteCampania {
  const detalle = Array.from({ length: 30 }, (_, i) => ({
    orden: i % 4 ? 8 : 7,
    nombreCampania: 'Michelin Navidad 2026',
    numero_orden: `011_${1594139 + i * 113}`,
    numero_guia: String(385031948142 + i * 7919),
    id_cliente: null,
    billTo: `B${1200 + i}`,
    company: `Llantera ${['del Bajío', 'Monterrey Centro', 'Puebla Sur'][i % 3]}`,
    nombrePaqueteria: i % 3 ? 'FEDEX' : 'DHL',
    fecha_recoleccion: '01-12-2026',
    id_estado: i % 4 ? 8 : 7,
    descripcionEstado: i % 4 ? 'Entregado' : 'En transito',
    fecha_entregaPaqueteria: i % 4 ? '03-12-2026' : null,
    recibio: i % 4 ? 'A.NA LÓPEZ' : null,
    fechaRecoleccion: fecha('2026-12-01'),
    fechaEntrega: i % 4 ? fecha('2026-12-03') : null,
  }));
  return {
    id_campania: 31,
    nombre: 'Michelin Navidad 2026',
    detalle: [...detalle, ...detalleExtra],
    resumen: [
      { descripcionEstado: 'Entregado', Total: 22 },
      { descripcionEstado: 'En transito', Total: 8 },
    ],
  };
}

describe('PDF de campaña (propuesta visual, SPEC 03)', () => {
  it('genera la muestra en carta horizontal por defecto y con Roboto Mono', async () => {
    const pdf = await pdfTrackingCampania(campaniaMuestra(), AHORA);
    const contenido = pdf.toString('latin1');
    expect(esPdf(pdf)).toBe(true);
    expect(contenido).toMatch(CARTA_HORIZONTAL);
    expect(contenido).toMatch(/\/BaseFont \/[A-Z]{6}\+RobotoMono/);
    if (process.env.PDF_MUESTRA === '1') {
      mkdirSync('var/pdf', { recursive: true });
      writeFileSync('var/pdf/campania-muestra.pdf', pdf);
    }
  });

  it("con 'portrait' sale en carta vertical (SPEC 06)", async () => {
    const pdf = await pdfTrackingCampania(campaniaMuestra(), AHORA, 'portrait');
    expect(esPdf(pdf)).toBe(true);
    expect(pdf.toString('latin1')).toMatch(CARTA_VERTICAL);
    if (process.env.PDF_MUESTRA === '1') {
      mkdirSync('var/pdf', { recursive: true });
      writeFileSync('var/pdf/campania-muestra-vertical.pdf', pdf);
    }
  });

  it('sin órdenes, en carta horizontal', async () => {
    const pdf = await pdfTrackingCampania(
      { id_campania: 1, nombre: 'Campaña', resumen: [], detalle: [] },
      AHORA,
    );
    expect(esPdf(pdf)).toBe(true);
    expect(pdf.toString('latin1')).toMatch(CARTA_HORIZONTAL);
  });

  it('sin pendientes (el panel no se dibuja)', async () => {
    const r = campaniaMuestra();
    r.detalle = r.detalle.filter((o) => o.id_estado === 8);
    expect(esPdf(await pdfTrackingCampania(r, AHORA))).toBe(true);
  });

  it('con más de 3 compañías pendientes, incidencias, órdenes sin guía y fechas nulas', async () => {
    const base = campaniaMuestra().detalle[0];
    const extra: OrdenCampania[] = [
      {
        ...base,
        company: 'Llantera Querétaro Norte con un nombre muy largo',
        descripcionEstado: 'Incidencia en entrega',
        fechaRecoleccion: fecha('2026-12-02'),
      },
      {
        ...base,
        company: 'Llantera Oaxaca',
        numero_guia: '',
        nombrePaqueteria: '',
        descripcionEstado: 'Empacado y listo para recolección',
        id_estado: 3,
        fechaRecoleccion: null,
        fechaEntrega: null,
      },
      {
        ...base,
        company: null,
        billTo: null,
        descripcionEstado: 'Entregado',
        id_estado: 8,
        recibio: null,
        fechaRecoleccion: null,
        fechaEntrega: null,
      },
    ];
    const pdf = await pdfTrackingCampania(campaniaMuestra(extra), AHORA);
    expect(esPdf(pdf)).toBe(true);
    expect(pdf.toString('latin1')).toMatch(CARTA_HORIZONTAL);
  });
});

describe('colorEstado', () => {
  it('distingue entregado a tiempo, con atraso y en tránsito atrasado, con o sin acentos', () => {
    expect(colorEstado('Entregado a tiempo')).not.toBe(
      colorEstado('Entregado con atraso'),
    );
    expect(colorEstado('En tránsito')).toBe(colorEstado('En transito'));
    expect(colorEstado('En transito atrasado')).not.toBe(
      colorEstado('En transito'),
    );
  });
});
