import { aplicarRedireccion, armarDestinatarios } from './correos.js';

describe('armarDestinatarios', () => {
  it('normaliza, quita duplicados y saca de CC lo que ya está en To', () => {
    const r = armarDestinatarios(
      [' Vendedor@Litoprocess.com ', 'vendedor@litoprocess.com', 'aux@litoprocess.com'],
      ['envios@litoprocess.com', 'AUX@litoprocess.com'],
    );
    expect(r.to).toEqual(['vendedor@litoprocess.com', 'aux@litoprocess.com']);
    expect(r.cc).toEqual(['envios@litoprocess.com']);
    expect(r.descartados).toEqual([]);
  });

  it('descarta valores vacíos, nulos e inválidos sin fallar', () => {
    const r = armarDestinatarios(['ok@litoprocess.com', null, '', 'no-es-correo', 'a@b.com, c@d.com']);
    expect(r.to).toEqual(['ok@litoprocess.com']);
    expect(r.descartados).toEqual(['no-es-correo', 'a@b.com, c@d.com']);
  });
});

describe('aplicarRedireccion', () => {
  const destinatarios = { to: ['vendedor@litoprocess.com'], cc: ['envios@litoprocess.com', 'jmorales@litoprocess.com'] };

  it('sin redirección deja los destinatarios como están', () => {
    expect(aplicarRedireccion(destinatarios, [])).toEqual(destinatarios);
  });

  it('con redirección envía solo a esas direcciones y guarda los reales en headers', () => {
    expect(aplicarRedireccion(destinatarios, ['dev@litoprocess.com'])).toEqual({
      to: ['dev@litoprocess.com'],
      cc: [],
      headers: {
        'X-Redirigido-To': 'vendedor@litoprocess.com',
        'X-Redirigido-Cc': 'envios@litoprocess.com, jmorales@litoprocess.com',
      },
    });
  });
});
