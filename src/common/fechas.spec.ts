import { formatoFechaCorte, formatoFechaDiaMes } from './fechas.js';

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe('formatoFechaDiaMes', () => {
  it('devuelve "—" sin fecha', () => {
    expect(formatoFechaDiaMes(null)).toBe('—');
  });

  it('abrevia los 12 meses en español', () => {
    const meses = Array.from({ length: 12 }, (_, i) =>
      formatoFechaDiaMes(d(`2026-${String(i + 1).padStart(2, '0')}-15`)),
    );
    expect(meses).toEqual([
      '15 ene',
      '15 feb',
      '15 mar',
      '15 abr',
      '15 may',
      '15 jun',
      '15 jul',
      '15 ago',
      '15 sep',
      '15 oct',
      '15 nov',
      '15 dic',
    ]);
  });

  it('día de un dígito sin cero a la izquierda', () => {
    expect(formatoFechaDiaMes(d('2026-12-01'))).toBe('1 dic');
  });

  it('una fecha a medianoche UTC (como los DATE de mssql) no cambia de día', () => {
    expect(formatoFechaDiaMes(new Date('2026-11-23T00:00:00Z'))).toBe('23 nov');
  });
});

describe('formatoFechaCorte', () => {
  it('agrega el año: 7 dic 2026', () => {
    expect(formatoFechaCorte(d('2026-12-07'))).toBe('7 dic 2026');
  });
});
