import { HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InMemoryMailTransport, MailModule, MailSmtpError } from '@nestjs/mail';
import { Test } from '@nestjs/testing';
import { DESTINATARIOS, type Destinatarios } from '../../config/destinatarios.js';
import { TrackingOportunidadMail } from '../mails/tracking-oportunidad.mail.js';
import type { OportunidadRow } from '../oportunidad.types.js';
import { OportunidadesRepository } from '../repositories/oportunidades.repository.js';
import { OportunidadesService } from './oportunidades.service.js';

const destinatarios: Destinatarios = {
  oportunidades: {
    cc: ['envios@litoprocess.com', 'vendedor@litoprocess.com'],
    porClienteCRM: { '6073': ['lperez@litoprocess.com'] },
    vendedorPorPrefijo: [{ prefijo: 'E', nombre: 'Literatura', email: 'literaturavw@litoprocess.com' }],
  },
  campanias: { to: ['x@litoprocess.com'], cc: [], ccPorTienda: {} },
};

const oportunidad = (cambios: Partial<OportunidadRow> = {}): OportunidadRow => ({
  id_Oportunidad: '20733',
  nombre: 'Campaña Primavera',
  cliente: 'Cliente SA',
  orden_metrics: '123456',
  id_estado: 'Envio terminado',
  estado: 'Envio terminado',
  vendedor: 'Juan Pérez',
  correo_enviado_vendedor: 0,
  clienteCRM: '6073',
  esMuestra: 0,
  id_usuario: 15,
  ...cambios,
});

function repoFalso() {
  return {
    listarPorEstado: vi.fn().mockResolvedValue([]),
    obtenerPorId: vi.fn().mockResolvedValue(oportunidad()),
    obtenerVendedor: vi.fn().mockResolvedValue({ nombre: 'Juan Pérez', email: 'vendedor@litoprocess.com' }),
    obtenerAuxiliaresVendedor: vi.fn().mockResolvedValue(['aux1@litoprocess.com', 'no-es-correo']),
    obtenerCorreosOportunidadManual: vi.fn().mockResolvedValue(['manual@cliente.com']),
    resumenCrece: vi.fn().mockResolvedValue([{ descripcionEstado: 'Entregado', Total: 2 }]),
    porcentajeCrece: vi.fn().mockResolvedValue([
      { Estado: 'Entregado', aTiempo: 1, atrasados: 1, porcentajeAtiempo: 50, porcentajeAtrasados: 50 },
    ]),
    resumenExterno: vi.fn().mockResolvedValue([]),
    porcentajeExterno: vi.fn().mockResolvedValue([]),
    guiasCrece: vi.fn().mockResolvedValue([
      {
        id_estado: 8,
        tienda: 'T1',
        nombreContacto: 'Ana',
        nombreEmpresa: 'Sucursal Centro',
        numero_guia: 'G1',
        codigo_postal: '01000',
        nombrePaqueteria: 'REDPACK',
        nombreServicio: 'Express',
        fecha_registro: '01/12/2026',
        fecha_recoleccion: '01/12/2026',
        fecha_entrega: '03/12/2026',
        fecha_aprox_entrega: '04/12/2026',
        descripcionEstado: 'Entregado a tiempo',
        recibio: 'Ana López',
        fechaRecoleccion: new Date('2026-12-01T00:00:00Z'),
        fechaProgramada: new Date('2026-12-04T00:00:00Z'),
        fechaEntrega: new Date('2026-12-03T00:00:00Z'),
      },
    ]),
    guiasExternas: vi.fn().mockResolvedValue([]),
    reservarEnvioTerminado: vi.fn().mockResolvedValue(true),
    confirmarEnvioTerminado: vi.fn().mockResolvedValue(undefined),
    liberarEnvioTerminado: vi.fn().mockResolvedValue(undefined),
  };
}

async function crear(config: Record<string, unknown> = {}) {
  const repo = repoFalso();
  const buzon = new InMemoryMailTransport();
  const valores: Record<string, unknown> = {
    OPORTUNIDADES_VALIDAR_ESTADO_TERMINADO: true,
    PDF_ORIENTACION: 'horizontal',
    CRECE_URL_BASE: 'https://servicios.litoprocess.com/crece',
    ...config,
  };
  const modulo = await Test.createTestingModule({
    imports: [MailModule.forRoot({ transport: buzon, from: 'Litoprocess <noreply@litoprocess.com>', retry: false })],
    providers: [
      OportunidadesService,
      TrackingOportunidadMail,
      { provide: OportunidadesRepository, useValue: repo },
      { provide: ConfigService, useValue: { get: (k: string) => valores[k] } },
      { provide: DESTINATARIOS, useValue: destinatarios },
    ],
  }).compile();
  return { servicio: modulo.get(OportunidadesService), repo, buzon };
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

describe('OportunidadesService.enviarTerminado', () => {
  it('responde 404 si la oportunidad no existe', async () => {
    const { servicio, repo, buzon } = await crear();
    repo.obtenerPorId.mockResolvedValue(undefined);
    const r = await estadoHttp(servicio.enviarTerminado('999'));
    expect(r.status).toBe(404);
    expect(r.body.mensaje).toBe('Oportunidad no existe');
    buzon.assertNotSent();
  });

  it('responde 409 si el correo ya se había enviado', async () => {
    const { servicio, repo, buzon } = await crear();
    repo.obtenerPorId.mockResolvedValue(oportunidad({ correo_enviado_vendedor: '1' }));
    const r = await estadoHttp(servicio.enviarTerminado('20733'));
    expect(r.status).toBe(409);
    expect(r.body.mensaje).toBe('Correo enviado anteriormente');
    buzon.assertNotSent();
  });

  it('responde 409 si otra llamada ganó la reserva', async () => {
    const { servicio, repo, buzon } = await crear();
    repo.reservarEnvioTerminado.mockResolvedValue(false);
    expect((await estadoHttp(servicio.enviarTerminado('20733'))).status).toBe(409);
    buzon.assertNotSent();
  });

  it('responde 409 si la oportunidad no está en "Envio terminado"', async () => {
    const { servicio, repo, buzon } = await crear();
    repo.obtenerPorId.mockResolvedValue(oportunidad({ id_estado: 'Envio transito' }));
    const r = await estadoHttp(servicio.enviarTerminado('20733'));
    expect(r.status).toBe(409);
    expect(r.body.estado).toBe('Envio transito');
    expect(repo.reservarEnvioTerminado).not.toHaveBeenCalled();
    buzon.assertNotSent();
  });

  it('no valida el estado si OPORTUNIDADES_VALIDAR_ESTADO_TERMINADO=false', async () => {
    const { servicio, repo, buzon } = await crear({ OPORTUNIDADES_VALIDAR_ESTADO_TERMINADO: false });
    repo.obtenerPorId.mockResolvedValue(oportunidad({ id_estado: 'Envio transito' }));
    await servicio.enviarTerminado('20733');
    buzon.assertSent({ to: 'vendedor@litoprocess.com' });
  });

  it('responde 422 si el vendedor no tiene correo, sin tocar la bandera', async () => {
    const { servicio, repo, buzon } = await crear();
    repo.obtenerVendedor.mockResolvedValue(undefined);
    expect((await estadoHttp(servicio.enviarTerminado('20733'))).status).toBe(422);
    expect(repo.reservarEnvioTerminado).not.toHaveBeenCalled();
    buzon.assertNotSent();
  });

  it('envía el correo con destinatarios, adjuntos y link, y marca la bandera', async () => {
    const { servicio, repo, buzon } = await crear();
    const r = await servicio.enviarTerminado('20733');

    expect(r.mensaje).toBe('mensaje enviado');
    expect(r.destinatarios.to).toEqual([
      'vendedor@litoprocess.com',
      'aux1@litoprocess.com',
      'lperez@litoprocess.com',
      'manual@cliente.com',
    ]);
    // El vendedor ya va en To, así que sale de CC.
    expect(r.destinatarios.cc).toEqual(['envios@litoprocess.com']);
    expect(r.destinatarios.descartados).toEqual(['no-es-correo']);

    const correo = buzon.assertSent({ to: 'vendedor@litoprocess.com' });
    expect(correo.subject).toBe('Entrega completa de la orden [123456] [Campaña Primavera]');
    expect(correo.attachment('Tracking[123456].pdf').content.subarray(0, 4).toString()).toBe('%PDF');
    expect(correo.attachment('Tracking[123456].xlsx').content.subarray(0, 2).toString()).toBe('PK');
    expect(correo.link('/vendedor/').href).toBe('https://servicios.litoprocess.com/crece/vendedor/15?id=20733');
    expect(repo.reservarEnvioTerminado).toHaveBeenCalledWith('20733');
    expect(repo.confirmarEnvioTerminado).toHaveBeenCalledWith('20733');
    expect(repo.liberarEnvioTerminado).not.toHaveBeenCalled();
  });

  it('adjunta el PDF en la orientación de PDF_ORIENTACION (SPEC 06)', async () => {
    const pdfAdjunto = async (config: Record<string, unknown>) => {
      const { servicio, buzon } = await crear(config);
      await servicio.enviarTerminado('20733');
      return buzon.assertSent({ to: 'vendedor@litoprocess.com' }).attachment('Tracking[123456].pdf').content.toString('latin1');
    };
    expect(await pdfAdjunto({})).toMatch(/\/MediaBox \[0 0 792 612\]/);
    expect(await pdfAdjunto({ PDF_ORIENTACION: 'vertical' })).toMatch(/\/MediaBox \[0 0 612 792\]/);
  });

  it('en desarrollo con MAIL_REDIRIGIR_A envía solo a esa dirección', async () => {
    const { servicio, buzon } = await crear({ NODE_ENV: 'development', MAIL_REDIRIGIR_A: ['dev@litoprocess.com'] });
    const r = await servicio.enviarTerminado('20733');

    const correo = buzon.assertSent();
    expect(correo.to.map((d) => d.address)).toEqual(['dev@litoprocess.com']);
    expect(correo.cc).toEqual([]);
    expect(correo.headers['X-Redirigido-To']).toBe(r.destinatarios.to.join(', '));
    expect(correo.headers['X-Redirigido-Cc']).toBe('envios@litoprocess.com');
  });

  it('fuera de desarrollo ignora MAIL_REDIRIGIR_A', async () => {
    const { servicio, buzon } = await crear({ NODE_ENV: 'production', MAIL_REDIRIGIR_A: ['dev@litoprocess.com'] });
    await servicio.enviarTerminado('20733');
    buzon.assertSent({ to: 'vendedor@litoprocess.com' });
  });

  it('usa la plantilla de muestras cuando esMuestra = 1', async () => {
    const { servicio, repo, buzon } = await crear();
    repo.obtenerPorId.mockResolvedValue(oportunidad({ esMuestra: 1 }));
    await servicio.enviarTerminado('20733');
    expect(buzon.assertSent().html).toContain('bandera en muestra');
  });

  it('usa el vendedor por prefijo para ids que empiezan con E', async () => {
    const { servicio, repo } = await crear();
    repo.obtenerPorId.mockResolvedValue(oportunidad({ id_Oportunidad: 'E100', clienteCRM: null }));
    const r = await servicio.enviarTerminado('E100');
    expect(r.destinatarios.to[0]).toBe('literaturavw@litoprocess.com');
    expect(repo.obtenerVendedor).not.toHaveBeenCalled();
  });

  it('si el envío falla, libera la bandera y responde 502', async () => {
    const { servicio, repo, buzon } = await crear();
    buzon.failNext(new MailSmtpError('RCPT TO', { code: 550, text: 'User unknown' }));
    expect((await estadoHttp(servicio.enviarTerminado('20733'))).status).toBe(502);
    expect(repo.liberarEnvioTerminado).toHaveBeenCalledWith('20733');
    expect(repo.confirmarEnvioTerminado).not.toHaveBeenCalled();
  });
});

describe('OportunidadesService.enviarEnTransito', () => {
  it('sigue con el lote aunque una oportunidad falle y reporta cada resultado', async () => {
    const { servicio, repo, buzon } = await crear();
    repo.listarPorEstado.mockResolvedValue([
      { id_Oportunidad: '1', nombre: 'Sin vendedor', cliente: null, orden_metrics: '111111' },
      { id_Oportunidad: '2', nombre: 'Correcta', cliente: null, orden_metrics: '222222' },
    ]);
    repo.obtenerPorId.mockImplementation(async (id: string) =>
      oportunidad({ id_Oportunidad: id, id_estado: 'Envio transito', orden_metrics: id === '1' ? '111111' : '222222' }),
    );
    repo.obtenerVendedor.mockImplementation(async (id: string) =>
      id === '1' ? undefined : { nombre: 'Juan', email: 'vendedor@litoprocess.com' },
    );

    const r = await servicio.enviarEnTransito();

    expect(repo.listarPorEstado).toHaveBeenCalledWith('Envio transito');
    expect(r.total).toBe(2);
    expect(r.enviados.map((e) => e.id_oportunidad)).toEqual(['2']);
    expect(r.fallidos).toEqual([
      { id_oportunidad: '1', nombre: 'Sin vendedor', motivo: expect.stringContaining('no tiene correo') },
    ]);
    expect(buzon.mails).toHaveLength(1);
    expect(buzon.assertSent().subject).toBe('Estatus de envios de la orden [222222] [Campaña Primavera]');
    expect(repo.reservarEnvioTerminado).not.toHaveBeenCalled();
  });
});
