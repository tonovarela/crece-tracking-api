import { HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InMemoryMailTransport, MailModule } from '@nestjs/mail';
import { Test } from '@nestjs/testing';
import { DESTINATARIOS, type Destinatarios } from '../../config/destinatarios.js';
import type { OrdenCampaniaRow } from '../campania.types.js';
import { CampaniasRepository } from '../repositories/campanias.repository.js';
import { CampaniasService } from './campanias.service.js';
import { ReporteCampaniaMail } from '../mails/reporte-campania.mail.js';
import { pdfTrackingCampania } from '../tracking-campania.pdf.js';

// El PDF real se sigue generando; solo se espía con qué reporte se llama.
vi.mock('../tracking-campania.pdf.js', async (original) => {
  const modulo = await original<typeof import('../tracking-campania.pdf.js')>();
  return { pdfTrackingCampania: vi.fn(modulo.pdfTrackingCampania) };
});

const destinatarios: Destinatarios = {
  oportunidades: { cc: [], porClienteCRM: {}, vendedorPorPrefijo: [] },
  campanias: {
    to: ['logistica@litoprocess.com'],
    cc: ['envios@litoprocess.com'],
    ccPorTienda: { '4': ['cpatino@litoprocess.com', 'envios@litoprocess.com'] },
  },
};

const orden = (id_estado: number, descripcionEstado: string, numero_orden = 'W1'): OrdenCampaniaRow => ({
  orden: 1,
  nombreCampania: 'Michelin 2026',
  numero_orden,
  numero_guia: 'G1',
  id_cliente: 'C1',
  billTo: 'B1',
  company: 'Tienda Centro',
  nombrePaqueteria: 'Redpack',
  fecha_recoleccion: '01-12-2026',
  id_estado,
  descripcionEstado,
  fecha_entregaPaqueteria: '03-12-2026',
  recibio: 'Ana',
  fechaRecoleccion: new Date('2026-12-01T00:00:00Z'),
  fechaEntrega: new Date('2026-12-03T00:00:00Z'),
});

async function crear(config: Record<string, unknown> = {}) {
  const repo = {
    listarPendientes: vi.fn().mockResolvedValue([]),
    obtener: vi.fn().mockResolvedValue({ id_campania: 31, nombre: 'Michelin 2026', id_estado: 7, id_tienda: 4 }),
    tracking: vi.fn().mockResolvedValue([orden(8, 'Entregado')]),
    resumen: vi.fn().mockResolvedValue([{ descripcionEstado: 'Entregado', Total: 1 }]),
  };
  const buzon = new InMemoryMailTransport();
  const valores: Record<string, unknown> = { CAMPANIAS_ESTADOS_ENTREGADO: [8], PDF_ORIENTACION: 'horizontal', ...config };
  const modulo = await Test.createTestingModule({
    imports: [MailModule.forRoot({ transport: buzon, from: 'Litoprocess <noreply@litoprocess.com>', retry: false })],
    providers: [
      CampaniasService,
      ReporteCampaniaMail,
      { provide: CampaniasRepository, useValue: repo },
      { provide: ConfigService, useValue: { get: (k: string) => valores[k] } },
      { provide: DESTINATARIOS, useValue: destinatarios },
    ],
  }).compile();
  return { servicio: modulo.get(CampaniasService), repo, buzon };
}

async function estadoHttp(promesa: Promise<unknown>) {
  try {
    await promesa;
  } catch (error) {
    if (error instanceof HttpException) return { status: error.getStatus(), body: error.getResponse() as any };
    throw error;
  }
  throw new Error('Se esperaba un error');
}

describe('CampaniasService.enviarCierre', () => {
  it('responde 404 si la campaña no existe', async () => {
    const { servicio, repo, buzon } = await crear();
    repo.obtener.mockResolvedValue(undefined);
    const r = await estadoHttp(servicio.enviarCierre(99, false));
    expect(r.status).toBe(404);
    expect(r.body.mensaje).toBe('No existe información de esta campaña');
    buzon.assertNotSent();
  });

  it('responde 422 y no envía nada si la campaña no tiene órdenes', async () => {
    const { servicio, repo, buzon } = await crear();
    repo.tracking.mockResolvedValue([]);
    expect((await estadoHttp(servicio.enviarCierre(31, false))).status).toBe(422);
    buzon.assertNotSent();
  });

  it('responde 409 si hay órdenes sin entregar, y envía con ?forzar', async () => {
    const { servicio, repo, buzon } = await crear();
    repo.tracking.mockResolvedValue([orden(8, 'Entregado'), orden(7, 'En transito', 'W2'), orden(7, 'En transito', 'W3')]);

    const r = await estadoHttp(servicio.enviarCierre(31, false));
    expect(r.status).toBe(409);
    expect(r.body).toMatchObject({ ordenes: 3, pendientes: 2, pendientesPorEstado: { 'En transito': 2 } });
    buzon.assertNotSent();

    const forzado = await servicio.enviarCierre(31, true);
    expect(forzado.forzado).toBe(true);
    buzon.assertSent({ to: 'logistica@litoprocess.com' });
  });

  it('envía el cierre con CC por tienda y asunto de cierre', async () => {
    const { servicio, buzon } = await crear();
    const r = await servicio.enviarCierre(31, false);

    expect(r.mensaje).toBe('Correo de cierre enviado');
    expect(r.destinatarios.to).toEqual(['logistica@litoprocess.com']);
    expect(r.destinatarios.cc).toEqual(['envios@litoprocess.com', 'cpatino@litoprocess.com']);
    const correo = buzon.assertSent({ to: 'cpatino@litoprocess.com' });
    expect(correo.subject).toBe('Cierre de envíos de la campaña Michelin 2026: 100% entregada');
    expect(correo.html).toContain('100% de entrega');
    expect(correo.attachment('Tracking[Michelin 2026].pdf').content.subarray(0, 4).toString()).toBe('%PDF');
  });
});

describe('CampaniasService.enviarAvances', () => {
  it('omite campañas sin órdenes y reporta enviadas y fallidas por separado', async () => {
    const { servicio, repo, buzon } = await crear();
    repo.listarPendientes.mockResolvedValue([
      { id_campania: 1, nombre: 'Vacía', id_estado: 3, id_tienda: null },
      { id_campania: 2, nombre: 'Con órdenes', id_estado: 7, id_tienda: 4 },
      { id_campania: 3, nombre: 'Rompe', id_estado: 7, id_tienda: null },
    ]);
    repo.tracking.mockImplementation(async (id: number) => {
      if (id === 1) return [];
      if (id === 3) throw new Error('timeout de SQL Server');
      return [orden(7, 'En transito')];
    });

    const r = await servicio.enviarAvances();

    expect(r.total).toBe(3);
    expect(r.enviadas).toEqual([{ id_campania: 2, nombre: 'Con órdenes', ordenes: 1, destinatarios: 3 }]);
    expect(r.omitidas).toEqual([{ id_campania: 1, nombre: 'Vacía', motivo: 'La campaña no tiene órdenes' }]);
    expect(r.fallidas).toEqual([{ id_campania: 3, nombre: 'Rompe', motivo: 'timeout de SQL Server' }]);
    expect(buzon.mails).toHaveLength(1);
    expect(buzon.assertSent().subject).toBe('Reporte de avance de envíos de la campaña Michelin 2026');
  });
});

describe('CampaniasService.pdf', () => {
  it('genera el PDF o responde 404 si no hay órdenes', async () => {
    const { servicio, repo } = await crear();
    const { pdf } = await servicio.pdf(31);
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF');

    repo.tracking.mockResolvedValue([]);
    expect((await estadoHttp(servicio.pdf(31))).status).toBe(404);
  });

  it('pasa el id de la campaña al reporte (cabecera del PDF)', async () => {
    const { servicio } = await crear();
    await servicio.pdf(31);
    expect(vi.mocked(pdfTrackingCampania)).toHaveBeenLastCalledWith(
      expect.objectContaining({ id_campania: 31, nombre: 'Michelin 2026' }),
      expect.any(Date),
      'landscape',
    );
  });

  it('con PDF_ORIENTACION=vertical pide el PDF en portrait (SPEC 06)', async () => {
    const { servicio } = await crear({ PDF_ORIENTACION: 'vertical' });
    const { pdf } = await servicio.pdf(31);
    expect(vi.mocked(pdfTrackingCampania)).toHaveBeenLastCalledWith(expect.anything(), expect.any(Date), 'portrait');
    expect(pdf.toString('latin1')).toMatch(/\/MediaBox \[0 0 612 792\]/);
  });
});
