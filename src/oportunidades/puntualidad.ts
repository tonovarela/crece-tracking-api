import { diferenciaDias } from '../common/fechas.js';
import { nombrePaqueteria } from '../common/pdf.js';
import type { GuiaCreceRow, GuiaExternaRow } from './oportunidad.types.js';

/**
 * Clasificación y cifras de puntualidad de las guías de una oportunidad, para el PDF.
 * Módulo puro (sin pdfmake): todo se calcula desde las filas de detalle (SPEC 01).
 */

export type GrupoPuntualidad =
  | 'entregada-a-tiempo'
  | 'entregada-atrasada'
  | 'transito-a-tiempo'
  | 'transito-atrasada'
  | 'incidencia'
  | 'otro';

export type TonoPastilla = 'verde' | 'rojo' | 'gris';

export interface GuiaClasificada {
  grupo: GrupoPuntualidad;
  pastilla: {
    texto: 'A tiempo' | 'Atrasada' | 'Incidencia' | 'Pendiente';
    tono: TonoPastilla;
  };
  /** 'Entregada' | 'En tránsito' | descripcionEstado original. */
  subestado: string;
  /** CRECE: nombreEmpresa · externas: nombreContacto. */
  lugar: string;
  /** CRECE: tienda · externas: null. */
  tienda: string | null;
  numeroGuia: string;
  paqueteria: string;
  recibio: string;
  fechaRecoleccion: Date | null;
  fechaProgramada: Date | null;
  fechaEntrega: Date | null;
  dias: { valor: number; contando: boolean } | null;
  vsProgramada: {
    dias: number;
    tipo: 'antes' | 'en fecha' | 'retraso' | 'faltan';
  } | null;
  requiereAtencion: boolean;
}

export type GuiaOportunidad = GuiaCreceRow | GuiaExternaRow;

const normalizar = (valor: string) =>
  valor.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Grupo según `descripcionEstado`, que ya trae el CASE de la consulta (a tiempo / atrasado). */
export function grupoDe(descripcionEstado: string): GrupoPuntualidad {
  const d = normalizar(descripcionEstado);
  if (d.includes('incidencia')) return 'incidencia';
  if (d === 'entregado a tiempo') return 'entregada-a-tiempo';
  if (d === 'entregado con atraso') return 'entregada-atrasada';
  if (d === 'en transito') return 'transito-a-tiempo';
  if (d === 'en transito atrasado') return 'transito-atrasada';
  return 'otro';
}

const esEntregada = (g: GrupoPuntualidad) =>
  g === 'entregada-a-tiempo' || g === 'entregada-atrasada';
const esTransito = (g: GrupoPuntualidad) =>
  g === 'transito-a-tiempo' || g === 'transito-atrasada';

function pastillaDe(grupo: GrupoPuntualidad): GuiaClasificada['pastilla'] {
  switch (grupo) {
    case 'entregada-a-tiempo':
    case 'transito-a-tiempo':
      return { texto: 'A tiempo', tono: 'verde' };
    case 'entregada-atrasada':
    case 'transito-atrasada':
      return { texto: 'Atrasada', tono: 'rojo' };
    case 'incidencia':
      return { texto: 'Incidencia', tono: 'rojo' };
    default:
      return { texto: 'Pendiente', tono: 'gris' };
  }
}

function vsProgramadaDe(
  dias: number,
  transito: boolean,
): GuiaClasificada['vsProgramada'] {
  if (transito) {
    return dias > 0
      ? { dias, tipo: 'retraso' }
      : { dias: -dias, tipo: 'faltan' };
  }
  if (dias < 0) return { dias, tipo: 'antes' };
  if (dias === 0) return { dias, tipo: 'en fecha' };
  return { dias, tipo: 'retraso' };
}

const texto = (v: string | null | undefined) => (v ?? '').trim();

export function clasificarGuia(
  guia: GuiaOportunidad,
  hoy: Date,
): GuiaClasificada {
  const grupo = grupoDe(texto(guia.descripcionEstado));
  const { fechaRecoleccion, fechaProgramada, fechaEntrega } = guia;
  const entregada = esEntregada(grupo);
  const transito = esTransito(grupo);
  const esCrece = 'tienda' in guia;

  let dias: GuiaClasificada['dias'] = null;
  if (entregada && fechaRecoleccion && fechaEntrega) {
    dias = {
      valor: diferenciaDias(fechaRecoleccion, fechaEntrega),
      contando: false,
    };
  } else if (transito && fechaRecoleccion) {
    dias = { valor: diferenciaDias(fechaRecoleccion, hoy), contando: true };
  }

  let vsProgramada: GuiaClasificada['vsProgramada'] = null;
  if (entregada && fechaEntrega && fechaProgramada) {
    vsProgramada = vsProgramadaDe(
      diferenciaDias(fechaProgramada, fechaEntrega),
      false,
    );
  } else if (transito && fechaProgramada) {
    vsProgramada = vsProgramadaDe(diferenciaDias(fechaProgramada, hoy), true);
  }

  return {
    grupo,
    pastilla: pastillaDe(grupo),
    subestado: entregada
      ? 'Entregada'
      : transito
        ? 'En tránsito'
        : texto(guia.descripcionEstado),
    lugar: texto(
      esCrece ? (guia as GuiaCreceRow).nombreEmpresa : guia.nombreContacto,
    ),
    tienda: esCrece ? texto((guia as GuiaCreceRow).tienda) || null : null,
    numeroGuia: texto(guia.numero_guia),
    paqueteria: texto(guia.nombrePaqueteria),
    recibio: texto(guia.recibio),
    fechaRecoleccion,
    fechaProgramada,
    fechaEntrega,
    dias,
    vsProgramada,
    requiereAtencion: grupo === 'transito-atrasada' || grupo === 'incidencia',
  };
}

/** Días de retraso para ordenar (0 si no aplica). */
export const diasRetraso = (g: GuiaClasificada) =>
  g.vsProgramada?.tipo === 'retraso' ? g.vsProgramada.dias : 0;

export interface Tarjetas {
  total: number;
  /** Top 3 paqueterías y "Otras N". */
  paqueterias: Array<{ nombre: string; guias: number }>;
  entregadas: number;
  enTransito: number;
  otrosEstados: number;
  aTiempo: number;
  conAtraso: number;
  atrasoEntregadas: number;
  atrasoTransito: number;
}

export function tarjetas(guias: readonly GuiaClasificada[]): Tarjetas {
  const cuenta = (filtro: (g: GuiaClasificada) => boolean) =>
    guias.filter(filtro).length;
  const porPaqueteria = new Map<string, number>();
  for (const g of guias) {
    const nombre = nombrePaqueteria(g.paqueteria);
    porPaqueteria.set(nombre, (porPaqueteria.get(nombre) ?? 0) + 1);
  }
  const orden = [...porPaqueteria.entries()]
    .map(([nombre, n]) => ({ nombre, guias: n }))
    .sort((a, b) => b.guias - a.guias || a.nombre.localeCompare(b.nombre));
  const paqueterias = orden.slice(0, 3);
  const otras = orden.slice(3).reduce((s, p) => s + p.guias, 0);
  if (otras > 0) paqueterias.push({ nombre: 'Otras', guias: otras });

  const entregadas = cuenta((g) => esEntregada(g.grupo));
  const enTransito = cuenta((g) => esTransito(g.grupo));
  const atrasoEntregadas = cuenta((g) => g.grupo === 'entregada-atrasada');
  const atrasoTransito = cuenta((g) => g.grupo === 'transito-atrasada');
  return {
    total: guias.length,
    paqueterias,
    entregadas,
    enTransito,
    otrosEstados: guias.length - entregadas - enTransito,
    aTiempo: cuenta(
      (g) =>
        g.grupo === 'entregada-a-tiempo' || g.grupo === 'transito-a-tiempo',
    ),
    conAtraso: atrasoEntregadas + atrasoTransito,
    atrasoEntregadas,
    atrasoTransito,
  };
}

export type ClaveSegmento =
  | 'entregada-a-tiempo'
  | 'entregada-atrasada'
  | 'transito-a-tiempo'
  | 'transito-atrasada'
  | 'otros';

export interface SegmentoPuntualidad {
  clave: ClaveSegmento;
  etiqueta: string;
  valor: number;
}

const SEGMENTOS: Array<{
  clave: ClaveSegmento;
  etiqueta: string;
  grupos: GrupoPuntualidad[];
}> = [
  {
    clave: 'entregada-a-tiempo',
    etiqueta: 'Entregadas a tiempo',
    grupos: ['entregada-a-tiempo'],
  },
  {
    clave: 'entregada-atrasada',
    etiqueta: 'Entregadas con atraso',
    grupos: ['entregada-atrasada'],
  },
  {
    clave: 'transito-a-tiempo',
    etiqueta: 'En tránsito a tiempo',
    grupos: ['transito-a-tiempo'],
  },
  {
    clave: 'transito-atrasada',
    etiqueta: 'En tránsito atrasada',
    grupos: ['transito-atrasada'],
  },
  {
    clave: 'otros',
    etiqueta: 'Incidencia y otros estados',
    grupos: ['incidencia', 'otro'],
  },
];

/** Segmentos de la barra de puntualidad, en orden fijo y sin los vacíos. Suman el total. */
export function segmentosPuntualidad(
  guias: readonly GuiaClasificada[],
): SegmentoPuntualidad[] {
  return SEGMENTOS.map(({ clave, etiqueta, grupos }) => ({
    clave,
    etiqueta,
    valor: guias.filter((g) => grupos.includes(g.grupo)).length,
  })).filter((s) => s.valor > 0);
}

/** Guías del panel "Requiere atención": de más a menos días de retraso. */
export function guiasAtencion(
  guias: readonly GuiaClasificada[],
): GuiaClasificada[] {
  return guias
    .filter((g) => g.requiereAtencion)
    .sort((a, b) => diasRetraso(b) - diasRetraso(a));
}

/**
 * Orden de la tabla: primero las que requieren atención (más retraso primero), luego las
 * entregadas con atraso y al final el resto por fecha programada (sin fecha al final).
 */
export function ordenarParaTabla(
  guias: readonly GuiaClasificada[],
): GuiaClasificada[] {
  const rango = (g: GuiaClasificada) =>
    g.requiereAtencion ? 0 : g.grupo === 'entregada-atrasada' ? 1 : 2;
  const programada = (g: GuiaClasificada) =>
    g.fechaProgramada?.getTime() ?? Number.POSITIVE_INFINITY;
  return guias
    .map((g, i) => ({ g, i }))
    .sort((a, b) => {
      const r = rango(a.g) - rango(b.g);
      if (r !== 0) return r;
      if (rango(a.g) === 0)
        return diasRetraso(b.g) - diasRetraso(a.g) || a.i - b.i;
      const p = programada(a.g) - programada(b.g);
      return (Number.isNaN(p) ? 0 : p) || a.i - b.i;
    })
    .map(({ g }) => g);
}
