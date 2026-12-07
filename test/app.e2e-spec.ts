import type { INestApplication } from '@nestjs/common';
import { InMemoryMailTransport, MailTransport } from '@nestjs/mail';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configurarApp } from '../src/app.setup.js';
import { CampaniasRepository } from '../src/campanias/repositories/campanias.repository.js';
import { OportunidadesRepository } from '../src/oportunidades/repositories/oportunidades.repository.js';

const LLAVE = 'llave-e2e-de-prueba-con-mas-de-24-caracteres';

describe('API de tracking (e2e)', () => {
  let app: INestApplication<App>;
  const buzon = new InMemoryMailTransport();
  const oportunidades = { obtenerPorId: vi.fn() };
  const campanias = {
    obtener: vi.fn(),
    tracking: vi.fn(),
    resumen: vi.fn().mockResolvedValue([]),
  };

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailTransport)
      .useValue(buzon)
      .overrideProvider(OportunidadesRepository)
      .useValue(oportunidades)
      .overrideProvider(CampaniasRepository)
      .useValue(campanias)
      .compile();
    app = configurarApp(modulo.createNestApplication()) as INestApplication<App>;
    await app.init();
  });

  afterAll(() => app.close());

  it('GET /health no pide API key', () =>
    request(app.getHttpServer()).get('/health').expect(200, { status: 'ok' }));

  it('GET / sirve el visor del PDF de campaña sin API key', async () => {
    const r = await request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Content-Type', 'text/html; charset=utf-8')
      .expect('Referrer-Policy', 'no-referrer')
      .expect('Cache-Control', 'no-cache');
    expect(r.text).toContain('id="api-key"');
    expect(r.text).toContain('id="id-campania"');
    // Sin recursos externos: ningún src/href con http://, https:// o //.
    expect(r.text).not.toMatch(/\b(?:src|href)\s*=\s*["']?(?:https?:)?\/\//i);
  });

  it('rechaza las rutas sin API key con 401', async () => {
    const r = await request(app.getHttpServer())
      .get('/api/v2/reporte/oportunidad/enviarCorreoEstatusTerminado/20733')
      .expect(401);
    expect(r.body.mensaje).toContain('API key');
  });

  it('enviarCorreoEstatusTerminado responde 404 con `mensaje` si la oportunidad no existe', async () => {
    oportunidades.obtenerPorId.mockResolvedValue(undefined);
    const r = await request(app.getHttpServer())
      .get('/api/v2/reporte/oportunidad/enviarCorreoEstatusTerminado/999')
      .set('X-API-Key', LLAVE)
      .expect(404);
    expect(r.body).toEqual({ statusCode: 404, mensaje: 'Oportunidad no existe' });
  });

  it('reporteCampania responde 404 si el id no es numérico', () =>
    request(app.getHttpServer()).get('/api/v2/orden/reporteCampania/abc').set('X-API-Key', LLAVE).expect(404));

  it('reporteCampania regresa el PDF en línea (también con ?api_key=)', async () => {
    campanias.tracking.mockResolvedValue([
      {
        orden: 1,
        nombreCampania: 'Michelin 2026',
        numero_orden: 'W1',
        numero_guia: 'G1',
        id_cliente: 'C1',
        billTo: 'B1',
        company: 'Tienda',
        nombrePaqueteria: 'Redpack',
        fecha_recoleccion: '01-12-2026',
        id_estado: 8,
        descripcionEstado: 'Entregado',
        fecha_entregaPaqueteria: '03-12-2026',
        recibio: 'Ana',
        fechaRecoleccion: new Date('2026-12-01T00:00:00Z'),
        fechaEntrega: new Date('2026-12-03T00:00:00Z'),
      },
    ]);
    const r = await request(app.getHttpServer())
      .get(`/api/v2/orden/reporteCampania/31?api_key=${LLAVE}`)
      .buffer(true)
      .parse((res, cb) => {
        const partes: Buffer[] = [];
        res.on('data', (p: Buffer) => partes.push(p));
        res.on('end', () => cb(null, Buffer.concat(partes)));
      })
      .expect(200)
      .expect('Content-Type', 'application/pdf');
    expect(r.headers['content-disposition']).toContain('inline');
    expect((r.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
  });

  it('enviarReporteCampania/terminado responde 404 si la campaña no existe', async () => {
    campanias.obtener.mockResolvedValue(undefined);
    const r = await request(app.getHttpServer())
      .get('/api/v2/orden/enviarReporteCampania/77/terminado')
      .set('X-API-Key', LLAVE)
      .expect(404);
    expect(r.body.mensaje).toBe('No existe información de esta campaña');
    buzon.assertNotSent();
  });
});
