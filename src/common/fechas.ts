/**
 * Fechas calendario para los reportes. mssql entrega los DATE como medianoche UTC, así que todo
 * se compara por año, mes y día en UTC, y "hoy" se toma en CDMX (SPEC 01 y SPEC 03).
 */

const ZONA = 'America/Mexico_City';
const DIA_MS = 86_400_000;

const dos = (n: number) => String(n).padStart(2, '0');

/** Fecha calendario de "hoy" en CDMX, como medianoche UTC (igual que mssql entrega los DATE). */
export function hoyEnCdmx(ahora: Date = new Date()): Date {
  const [anio, mes, dia] = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(ahora)
    .split('-')
    .map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia));
}

/** Días naturales de `desde` a `hasta`, comparando solo año, mes y día (UTC, como los DATE de mssql). */
export function diferenciaDias(desde: Date, hasta: Date): number {
  const dia = (f: Date) =>
    Date.UTC(f.getUTCFullYear(), f.getUTCMonth(), f.getUTCDate());
  return Math.round((dia(hasta) - dia(desde)) / DIA_MS);
}

/** `dd-mm-yy` (p. ej. 18-11-26), o '—' sin fecha. */
export function formatoFechaCorta(fecha: Date | null): string {
  if (!fecha) return '—';
  return `${dos(fecha.getUTCDate())}-${dos(fecha.getUTCMonth() + 1)}-${dos(fecha.getUTCFullYear() % 100)}`;
}

/** `dd-mm-yyyy` (p. ej. 01-12-2026), o '—' sin fecha. */
export function formatoFechaLarga(fecha: Date | null): string {
  if (!fecha) return '—';
  return `${dos(fecha.getUTCDate())}-${dos(fecha.getUTCMonth() + 1)}-${fecha.getUTCFullYear()}`;
}
