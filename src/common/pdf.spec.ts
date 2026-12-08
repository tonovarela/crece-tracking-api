import { mkdirSync, writeFileSync } from 'node:fs';
import type { ReporteCampania } from '../campanias/campania.types.js';
import { pdfTrackingCampania } from '../campanias/tracking-campania.pdf.js';
import type {
  GuiaCreceRow,
  GuiaExternaRow,
  ReporteOportunidad,
} from '../oportunidades/oportunidad.types.js';
import { clasificarGuia } from '../oportunidades/puntualidad.js';
import {
  ladoCuadros,
  pdfTrackingOportunidad,
} from '../oportunidades/tracking-oportunidad.pdf.js';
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

/**
 * Datos de references/nuevo/ (SPEC 07): 19 guías (11 Flete, 8 FedEx), 16 entregadas a tiempo,
 * 1 de FedEx entregada con atraso y 2 de FedEx en tránsito atrasadas.
 */
function oportunidadMaqueta(): ReporteOportunidad {
  const palacio = (
    i: number,
    sucursal: string,
    tienda: string,
    cambios: Partial<GuiaCreceRow> = {},
  ) =>
    guiaCrece(i, {
      nombreEmpresa: sucursal,
      tienda,
      fechaRecoleccion: fecha('2026-11-24'),
      fechaProgramada: fecha('2026-11-26'),
      fechaEntrega: fecha('2026-11-24'),
      ...cambios,
    });
  const guias: GuiaCreceRow[] = [
    transitoAtrasada(0, {
      nombreEmpresa: 'El Palacio de Hierro Queretaro',
      tienda: 'QUERETARO',
      numero_guia: '385337446040',
      fechaRecoleccion: fecha('2026-11-23'),
      fechaProgramada: fecha('2026-11-27'),
    }),
    transitoAtrasada(1, {
      nombreEmpresa: 'El Palacio de Hierro Leon',
      tienda: 'LEON',
      numero_guia: '385401736299',
      fechaRecoleccion: fecha('2026-11-24'),
      fechaProgramada: fecha('2026-11-30'),
    }),
    palacio(2, 'El Palacio de Hierro Guadalajara', 'GUADALAJARA', {
      descripcionEstado: 'Entregado con atraso',
      numero_guia: '385401725990',
      fechaProgramada: fecha('2026-11-30'),
      fechaEntrega: fecha('2026-12-01'),
      recibio: '..DIEGO LEAL LEON',
    }),
  ];
  const flete: Array<[string, string, string]> = [
    ['Palacio de Hierro COYOACAN', 'Palacio Coyoacan', 'VALERIA ESTRADA'],
    ['Palacio de Hierro DURANGO', 'Palacio Durango', 'LUIS ARTURO RODRIGUEZ'],
    ['EPH Perisur', 'Palacio Perisur', 'SELLO/FIRMA'],
    ['EPH Satélite', 'Palacio Satélite', 'MARTHA RUIZ'],
    ['EPH Polanco', 'Palacio Polanco', 'SELLO/FIRMA'],
    ['EPH Santa Fe', 'Palacio Santa Fe', 'JORGE CRUZ'],
    ['EPH Centro', 'Palacio Centro', 'ANA LÓPEZ'],
    ['EPH Interlomas', 'Palacio Interlomas', 'SELLO/FIRMA'],
    ['EPH Acoyac', 'Palacio Acoyac', 'PEDRO SOTO'],
    ['EPH Mundo E', 'Palacio Mundo E', 'SELLO/FIRMA'],
    ['EPH Coapa', 'Palacio Coapa', 'LAURA DÍAZ'],
  ];
  flete.forEach(([sucursal, tienda, recibio], i) =>
    guias.push(
      palacio(10 + i, sucursal, tienda, {
        numero_guia: `LIT0170${70 + i}`,
        nombrePaqueteria: 'FLETE',
        recibio,
      }),
    ),
  );
  const fedex: Array<[string, string]> = [
    ['El Palacio de Hierro Monterrey', 'MONTERREY'],
    ['El Palacio de Hierro Puebla', 'PUEBLA'],
    ['El Palacio de Hierro Villahermosa', 'VILLAHERMOSA'],
    ['El Palacio de Hierro Mérida', 'MERIDA'],
    ['El Palacio de Hierro Veracruz', 'VERACRUZ'],
  ];
  fedex.forEach(([sucursal, tienda], i) =>
    guias.push(
      palacio(30 + i, sucursal, tienda, {
        numero_guia: String(385401725991 + i * 7919),
        fechaProgramada: fecha('2026-11-28'),
        fechaEntrega: fecha('2026-11-27'),
      }),
    ),
  );
  return oportunidad({
    oportunidad: {
      id_Oportunidad: 'L39634',
      nombre: 'Envío la gaceta diciembre',
      cliente: 'El Palacio de Hierro',
      orden_metrics: 'L39634',
    } as ReporteOportunidad['oportunidad'],
    vendedor: { nombre: 'Denisse Solano', email: 'denisse@litoprocess.com' },
    guiasCrece: guias,
  });
}

/** Páginas del PDF (cuenta los objetos /Type /Page). */
const paginas = (pdf: Buffer) =>
  (pdf.toString('latin1').match(/\/Type \/Page[^s]/g) ?? []).length;

describe('PDF de oportunidad (references/nuevo/, SPEC 07)', () => {
  it('genera el PDF con los datos de las maquetas: portada en la página 1 y detalle en la 2', async () => {
    const pdf = await pdfTrackingOportunidad(oportunidadMaqueta(), AHORA);
    expect(esPdf(pdf)).toBe(true);
    // Sin orientación: carta horizontal (SPEC 06).
    expect(pdf.toString('latin1')).toMatch(CARTA_HORIZONTAL);
    // La portada cabe en una página y el detalle (19 filas) empieza en la siguiente.
    expect(paginas(pdf)).toBeGreaterThanOrEqual(2);
    if (process.env.PDF_MUESTRA === '1') {
      mkdirSync('var/pdf', { recursive: true });
      writeFileSync('var/pdf/oportunidad-muestra.pdf', pdf);
    }
  });

  it("con 'portrait' sale en carta vertical (SPEC 06)", async () => {
    const pdf = await pdfTrackingOportunidad(oportunidadMaqueta(), AHORA, 'portrait');
    expect(esPdf(pdf)).toBe(true);
    expect(pdf.toString('latin1')).toMatch(CARTA_VERTICAL);
    expect(paginas(pdf)).toBeGreaterThanOrEqual(2);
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

  it('con 300 guías (cuadros escalados) y 6 paqueterías ("Otras")', async () => {
    const paqueterias = ['FEDEX', 'DHL', 'FLETE', 'UPS', 'ESTAFETA', 'REDPACK'];
    const guias = Array.from({ length: 300 }, (_, i) =>
      i < 12
        ? transitoAtrasada(i, { fechaProgramada: fecha(`2026-11-${10 + i}`) })
        : guiaCrece(i, {
            nombrePaqueteria: paqueterias[i % paqueterias.length],
            ...(i % 9 === 0 && {
              descripcionEstado: 'Entregado con atraso',
              fechaEntrega: fecha('2026-11-27'),
            }),
          }),
    );
    for (const orientacion of ['landscape', 'portrait'] as const) {
      const pdf = await pdfTrackingOportunidad(
        oportunidad({ guiasCrece: guias }),
        AHORA,
        orientacion,
      );
      expect(esPdf(pdf)).toBe(true);
      if (process.env.PDF_MUESTRA === '1') {
        mkdirSync('var/pdf', { recursive: true });
        writeFileSync(`var/pdf/oportunidad-300-${orientacion}.pdf`, pdf);
      }
    }
  });

  it('con 1000 guías la portada reduce el lado de los cuadros para caber en una página', async () => {
    // Columna de resumen en horizontal: (720 − 24) / 2 = 348 pt de ancho y
    // 540 − 84 (tarjetas) − 100 (cabecera) = 356 pt de alto.
    const ANCHO_COLUMNA = 348;
    const ALTO_RESUMEN = 356;
    const hoy = fecha('2026-12-07');
    // Mucho FedEx, incidencias y otros estados: 5 segmentos con etiquetas en dos renglones.
    const paqueterias = ['FEDEX', 'FEDEX', 'FEDEX', 'FEDEX', 'DHL', 'DHL', 'FLETE', 'FLETE', 'ESTAFETA', 'UPS'];
    const mil = Array.from({ length: 1000 }, (_, i) =>
      i < 35
        ? transitoAtrasada(i, { fechaProgramada: fecha('2026-11-25') })
        : guiaCrece(i, {
            nombrePaqueteria: paqueterias[i % paqueterias.length],
            ...(i % 13 === 0 && {
              descripcionEstado: 'Entregado con atraso',
              fechaEntrega: fecha('2026-11-27'),
            }),
            ...(i % 37 === 0 && { descripcionEstado: 'En transito', fechaEntrega: null }),
            ...(i % 40 === 0 && { descripcionEstado: 'Incidencia', fechaEntrega: null }),
            ...(i % 41 === 0 && { descripcionEstado: 'Empacado', fechaEntrega: null }),
          }),
    );
    const clasificadas = mil.map((g) => clasificarGuia(g, hoy));
    expect(ladoCuadros(clasificadas, ANCHO_COLUMNA, ALTO_RESUMEN)).toBeLessThan(11);

    // Con los datos de las maquetas (19 guías) se queda el lado de la maqueta.
    const maqueta = oportunidadMaqueta().guiasCrece.map((g) => clasificarGuia(g, hoy));
    expect(ladoCuadros(maqueta, ANCHO_COLUMNA, ALTO_RESUMEN)).toBe(11);

    const pdf = await pdfTrackingOportunidad(oportunidad({ guiasCrece: mil }), AHORA);
    expect(esPdf(pdf)).toBe(true);
    if (process.env.PDF_MUESTRA === '1') {
      mkdirSync('var/pdf', { recursive: true });
      writeFileSync('var/pdf/oportunidad-1000-muestra.pdf', pdf);
    }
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
        transitoAtrasada(4, { fechaRecoleccion: null }),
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
    const pdf = await pdfTrackingOportunidad(r, AHORA, 'portrait');
    expect(esPdf(pdf)).toBe(true);
    // Portada CRECE, detalle CRECE, portada externas y detalle externas: una página cada una.
    expect(paginas(pdf)).toBe(4);
    if (process.env.PDF_MUESTRA === '1') {
      mkdirSync('var/pdf', { recursive: true });
      writeFileSync('var/pdf/oportunidad-crece-externas.pdf', pdf);
    }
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
