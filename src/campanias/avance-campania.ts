import { diferenciaDias, formatoFechaLarga } from '../common/fechas.js';
import { esEntregado, esIncidencia, nombrePaqueteria } from '../common/pdf.js';
import type { OrdenCampaniaRow } from './campania.types.js';

/**
 * Clasificación y cifras de avance de las órdenes de una campaña, para el PDF (SPEC 03).
 * Módulo puro: no arma contenido de pdfmake. Todo se calcula desde las filas de `detalle`.
 */

export type GrupoCampania = 'entregada' | 'incidencia' | 'transito' | 'otro';

export type TonoCampania = 'verde' | 'ambar' | 'rojo' | 'gris';

export interface OrdenClasificada {
  orden: OrdenCampaniaRow;
  grupo: GrupoCampania;
  pastilla: { texto: string; tono: TonoCampania };
  subestado: string;
  /** nombrePaqueteria(); '' si no tiene guía. */
  paqueteria: string;
  dias: { valor: number; contando: boolean } | null;
  /** Todo lo no entregado. */
  pendiente: boolean;
}

const texto = (v: string | null | undefined) => (v ?? '').trim();

const normalizar = (valor: string) =>
  valor.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const plural = (n: number, uno: string, varios: string) =>
  n === 1 ? uno : varios;

const comparar = (a: string, b: string) => a.localeCompare(b, 'es');

const tieneGuia = (o: OrdenCampaniaRow) => texto(o.numero_guia) !== '';

/** Grupo según `descripcionEstado`. La incidencia se revisa primero: es lo más urgente. */
export function grupoDe(descripcionEstado: string): GrupoCampania {
  if (esIncidencia(descripcionEstado)) return 'incidencia';
  if (esEntregado(descripcionEstado)) return 'entregada';
  if (normalizar(descripcionEstado) === 'en transito') return 'transito';
  return 'otro';
}

function pastillaDe(
  grupo: GrupoCampania,
  descripcion: string,
): OrdenClasificada['pastilla'] {
  switch (grupo) {
    case 'entregada':
      return { texto: 'Entregada', tono: 'verde' };
    case 'transito':
      return { texto: 'En tránsito', tono: 'ambar' };
    case 'incidencia':
      return { texto: 'Incidencia', tono: 'rojo' };
    default:
      return { texto: descripcion || 'Sin estado', tono: 'gris' };
  }
}

function subestadoDe(
  grupo: GrupoCampania,
  o: OrdenCampaniaRow,
  descripcion: string,
): string {
  if (grupo === 'incidencia') return descripcion;
  if (grupo === 'otro' && !tieneGuia(o)) return 'Sin guía';
  return 'Sin incidencia';
}

export function clasificarOrden(
  o: OrdenCampaniaRow,
  hoy: Date,
): OrdenClasificada {
  const descripcion = texto(o.descripcionEstado);
  const grupo = grupoDe(descripcion);
  const entregada = grupo === 'entregada';

  let dias: OrdenClasificada['dias'] = null;
  if (entregada) {
    if (o.fechaRecoleccion && o.fechaEntrega) {
      dias = {
        valor: diferenciaDias(o.fechaRecoleccion, o.fechaEntrega),
        contando: false,
      };
    }
  } else if (o.fechaRecoleccion) {
    dias = { valor: diferenciaDias(o.fechaRecoleccion, hoy), contando: true };
  }

  return {
    orden: o,
    grupo,
    pastilla: pastillaDe(grupo, descripcion),
    subestado: subestadoDe(grupo, o, descripcion),
    paqueteria: tieneGuia(o) ? nombrePaqueteria(o.nombrePaqueteria) : '',
    dias,
    pendiente: !entregada,
  };
}

/** "2 días" (o "1 día") si todos los valores coinciden, "1–3 días" si varían, `null` sin valores. */
export function rangoDias(valores: readonly number[]): string | null {
  if (valores.length === 0) return null;
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  if (min === max) return `${min} ${plural(min, 'día', 'días')}`;
  return `${min}–${max} días`;
}

const diasDe = (ordenes: readonly OrdenClasificada[]) =>
  ordenes.flatMap((o) => (o.dias ? [o.dias.valor] : []));

/** Fecha de recolección para la cabecera: una fecha, un rango mínima–máxima o `null` sin fechas. */
export function recoleccionCabecera(
  ordenes: readonly OrdenCampaniaRow[],
): string | null {
  const fechas = ordenes
    .flatMap((o) => (o.fechaRecoleccion ? [o.fechaRecoleccion] : []))
    .sort((a, b) => a.getTime() - b.getTime());
  if (fechas.length === 0) return null;
  const primera = formatoFechaLarga(fechas[0]);
  const ultima = formatoFechaLarga(fechas[fechas.length - 1]);
  return primera === ultima ? primera : `${primera} – ${ultima}`;
}

export interface TarjetasCampania {
  total: number;
  /** "FedEx 20 · DHL 10", con "Otras N" y "Sin guía N" al final. */
  notaOrdenes: string;
  entregadas: number;
  notaEntregadas: string;
  enTransito: number;
  notaTransito: string;
  incidencias: number;
  notaIncidencias: string;
  otros: number;
}

export function tarjetasCampania(
  ordenes: readonly OrdenClasificada[],
): TarjetasCampania {
  const delGrupo = (g: GrupoCampania) => ordenes.filter((o) => o.grupo === g);
  const entregadas = delGrupo('entregada');
  const transito = delGrupo('transito');
  const incidencias = delGrupo('incidencia').length;

  const porPaqueteria = new Map<string, number>();
  let sinGuia = 0;
  for (const o of ordenes) {
    if (!o.paqueteria) {
      sinGuia++;
      continue;
    }
    porPaqueteria.set(o.paqueteria, (porPaqueteria.get(o.paqueteria) ?? 0) + 1);
  }
  const orden = [...porPaqueteria.entries()].sort(
    (a, b) => b[1] - a[1] || comparar(a[0], b[0]),
  );
  const partes = orden.slice(0, 3).map(([nombre, n]) => `${nombre} ${n}`);
  const otras = orden.slice(3).reduce((s, [, n]) => s + n, 0);
  if (otras > 0) partes.push(`Otras ${otras}`);
  if (sinGuia > 0) partes.push(`Sin guía ${sinGuia}`);

  const rangoEntregadas = rangoDias(diasDe(entregadas));
  const rangoTransito = rangoDias(diasDe(transito));

  return {
    total: ordenes.length,
    notaOrdenes: partes.join(' · '),
    entregadas: entregadas.length,
    notaEntregadas: rangoEntregadas
      ? `Tardaron ${rangoEntregadas} en llegar`
      : entregadas.length === 0
        ? 'Ninguna entregada aún'
        : 'Sin fechas de entrega',
    enTransito: transito.length,
    notaTransito:
      transito.length === 0
        ? 'Ninguna en tránsito'
        : rangoTransito
          ? `${rangoTransito} desde recolección`
          : 'Sin fecha de recolección',
    incidencias,
    notaIncidencias:
      incidencias === 0 ? 'Ninguna reportada' : 'Ver detalle de órdenes',
    otros: delGrupo('otro').length,
  };
}

export type ClaveSegmentoCampania =
  'entregadas' | 'transito' | 'incidencia' | 'otros';

export interface SegmentoCampania {
  clave: ClaveSegmentoCampania;
  etiqueta: string;
  valor: number;
  /** La leyenda lo muestra aunque sea 0 (todos menos "Otros"). */
  siempreEnLeyenda: boolean;
}

/** Segmentos de la barra de avance, en orden fijo. Incluye los vacíos: la barra los omite. */
export function segmentosAvance(
  ordenes: readonly OrdenClasificada[],
): SegmentoCampania[] {
  const cuenta = (g: GrupoCampania) =>
    ordenes.filter((o) => o.grupo === g).length;
  return [
    {
      clave: 'entregadas',
      etiqueta: 'Entregadas',
      valor: cuenta('entregada'),
      siempreEnLeyenda: true,
    },
    {
      clave: 'transito',
      etiqueta: 'En tránsito',
      valor: cuenta('transito'),
      siempreEnLeyenda: true,
    },
    {
      clave: 'incidencia',
      etiqueta: 'Con incidencia',
      valor: cuenta('incidencia'),
      siempreEnLeyenda: true,
    },
    {
      clave: 'otros',
      etiqueta: 'Otros',
      valor: cuenta('otro'),
      siempreEnLeyenda: false,
    },
  ];
}

const primeraPalabra = (nombre: string) => nombre.split(/\s+/)[0];

/**
 * Nombres de las pastillas: si todas las compañías empiezan con la misma palabra (sin contar
 * mayúsculas ni acentos) y les queda texto después, se quita esa palabra y la siguiente letra
 * pasa a mayúscula ("Llantera del Bajío" → "Del Bajío"). Si no, el nombre completo.
 */
export function nombresCortos(
  companias: readonly string[],
): Map<string, string> {
  const nombres = companias.filter((c) => c !== '');
  const palabras = nombres.map((c) => c.split(/\s+/));
  const comun =
    palabras.length > 0 &&
    palabras.every(
      (p) =>
        p.length > 1 &&
        normalizar(p[0]) === normalizar(primeraPalabra(nombres[0])),
    );
  const resultado = new Map<string, string>();
  for (const c of companias) {
    if (c === '') {
      resultado.set(c, 'Sin compañía');
    } else if (comun) {
      const resto = c.slice(primeraPalabra(c).length).trim();
      resultado.set(c, resto.charAt(0).toUpperCase() + resto.slice(1));
    } else {
      resultado.set(c, c);
    }
  }
  return resultado;
}

export interface PanelPendientes {
  conteo: number;
  /** "6 días desde la recolección" o "Sin fecha de recolección". */
  titular: string;
  /** "Las 22 entregadas tardaron 2 días · DHL 3 · FedEx 5". */
  secundaria: string;
  /** Hasta `maximo` compañías y, si hay más, "+N más". */
  pastillas: string[];
}

/** Panel "Pendientes de entrega": todas las órdenes no entregadas. `null` si no hay. */
export function panelPendientes(
  ordenes: readonly OrdenClasificada[],
  maximo = 3,
): PanelPendientes | null {
  const pendientes = ordenes.filter((o) => o.pendiente);
  if (pendientes.length === 0) return null;
  const entregadas = ordenes.filter((o) => o.grupo === 'entregada');

  const rangoPendientes = rangoDias(diasDe(pendientes));
  const rangoEntregadas = rangoDias(diasDe(entregadas));

  const porPaqueteria = new Map<string, number>();
  let sinGuia = 0;
  for (const o of pendientes) {
    if (!o.paqueteria) {
      sinGuia++;
      continue;
    }
    porPaqueteria.set(o.paqueteria, (porPaqueteria.get(o.paqueteria) ?? 0) + 1);
  }
  const partes: string[] = [];
  if (rangoEntregadas) {
    partes.push(
      entregadas.length === 1
        ? `La entregada tardó ${rangoEntregadas}`
        : `Las ${entregadas.length} entregadas tardaron ${rangoEntregadas}`,
    );
  }
  partes.push(
    ...[...porPaqueteria.entries()]
      .sort((a, b) => comparar(a[0], b[0]))
      .map(([nombre, n]) => `${nombre} ${n}`),
  );
  if (sinGuia > 0) partes.push(`Sin guía ${sinGuia}`);

  const porCompania = new Map<string, number>();
  for (const o of pendientes) {
    const c = texto(o.orden.company);
    porCompania.set(c, (porCompania.get(c) ?? 0) + 1);
  }
  const companias = [...porCompania.entries()].sort(
    (a, b) => b[1] - a[1] || comparar(a[0], b[0]),
  );
  const cortos = nombresCortos(companias.map(([c]) => c));
  const pastillas = companias
    .slice(0, maximo)
    .map(([c, n]) => `${cortos.get(c) ?? c} ${n}`);
  const restantes = companias.length - maximo;
  if (restantes > 0) pastillas.push(`+${restantes} más`);

  return {
    conteo: pendientes.length,
    titular: rangoPendientes
      ? `${rangoPendientes} desde la recolección`
      : 'Sin fecha de recolección',
    secundaria: partes.join(' · '),
    pastillas,
  };
}

const RANGO_TABLA: Record<GrupoCampania, number> = {
  incidencia: 0,
  transito: 1,
  otro: 2,
  entregada: 3,
};

/**
 * Orden de la tabla: incidencias, en tránsito (más días primero, sin días al final), otros y
 * entregadas. Los empates van por compañía y número de orden.
 */
export function ordenarParaTabla(
  ordenes: readonly OrdenClasificada[],
): OrdenClasificada[] {
  const diasTransito = (o: OrdenClasificada) =>
    o.grupo === 'transito' ? (o.dias?.valor ?? Number.NEGATIVE_INFINITY) : 0;
  return [...ordenes].sort((a, b) => {
    const r = RANGO_TABLA[a.grupo] - RANGO_TABLA[b.grupo];
    if (r !== 0) return r;
    const da = diasTransito(a);
    const db = diasTransito(b);
    if (da !== db) return db > da ? 1 : -1;
    return (
      comparar(texto(a.orden.company), texto(b.orden.company)) ||
      comparar(texto(a.orden.numero_orden), texto(b.orden.numero_orden))
    );
  });
}
