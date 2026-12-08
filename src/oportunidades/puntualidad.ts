import { diferenciaDias } from '../common/fechas.js';
import { formatoPct, nombrePaqueteria, porcentaje } from '../common/pdf.js';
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

// ---------------------------------------------------------------------------
// Portada y detalle de references/nuevo/ (SPEC 07).
// ---------------------------------------------------------------------------

/** Filas máximas de la gráfica de cuadros; si no caben, cada cuadro vale N guías. */
export const MAX_FILAS_CUADROS = 5;

export interface Cuadros {
  /** 1, o N si las guías no caben en MAX_FILAS_CUADROS filas. */
  guiasPorCuadro: number;
  segmentos: Array<{ clave: ClaveSegmento; cuadros: number }>;
}

/**
 * Cuadros por segmento para la gráfica "1 cuadro = N guías". Con escala mayor que 1 los cuadros
 * se reparten por residuo mayor y todo segmento con guías conserva al menos un cuadro.
 */
export function repartirCuadros(
  segmentos: readonly SegmentoPuntualidad[],
  columnas: number,
  guiasPorCuadro?: number,
): Cuadros {
  const total = segmentos.reduce((s, x) => s + x.valor, 0);
  const capacidad = Math.max(1, columnas) * MAX_FILAS_CUADROS;
  const k =
    guiasPorCuadro ?? (total <= capacidad ? 1 : Math.ceil(total / capacidad));
  if (k <= 1 || total === 0) {
    return {
      guiasPorCuadro: Math.max(1, k),
      segmentos: segmentos.map((s) => ({ clave: s.clave, cuadros: s.valor })),
    };
  }
  const totalCuadros = Math.ceil(total / k);
  const cuotas = segmentos.map((s) => (s.valor * totalCuadros) / total);
  const cuadros = cuotas.map((c, i) =>
    segmentos[i].valor > 0 ? Math.max(1, Math.floor(c)) : 0,
  );
  let diferencia = totalCuadros - cuadros.reduce((s, c) => s + c, 0);
  const porResiduo = cuotas
    .map((c, i) => ({ i, residuo: c - Math.floor(c) }))
    .filter(({ i }) => segmentos[i].valor > 0)
    .sort((a, b) => b.residuo - a.residuo || a.i - b.i);
  for (let j = 0; diferencia > 0 && porResiduo.length > 0; j++) {
    cuadros[porResiduo[j % porResiduo.length].i]++;
    diferencia--;
  }
  // El mínimo de 1 puede pasarse del total: se descuenta de los segmentos más grandes.
  while (diferencia < 0) {
    const mayor = cuadros.indexOf(Math.max(...cuadros));
    if (cuadros[mayor] <= 1) break;
    cuadros[mayor]--;
    diferencia++;
  }
  return {
    guiasPorCuadro: k,
    segmentos: segmentos.map((s, i) => ({
      clave: s.clave,
      cuadros: cuadros[i],
    })),
  };
}

const esAtraso = (g: GuiaClasificada) =>
  g.grupo === 'entregada-atrasada' || g.grupo === 'transito-atrasada';
const esATiempo = (g: GuiaClasificada) =>
  g.grupo === 'entregada-a-tiempo' || g.grupo === 'transito-a-tiempo';

export interface Transportista {
  /** nombrePaqueteria(); 'Otras' agrupa de la 4.ª en adelante. */
  nombre: string;
  guias: number;
  aTiempo: number;
  conAtraso: number;
  /** aTiempo / guias, en porcentaje con un decimal. */
  pctATiempo: number;
  segmentos: SegmentoPuntualidad[];
}

/** Paqueterías ordenadas por guías y nombre, en grupos de guías clasificadas. */
function guiasPorPaqueteria(
  guias: readonly GuiaClasificada[],
): Array<{ nombre: string; guias: GuiaClasificada[] }> {
  const mapa = new Map<string, GuiaClasificada[]>();
  for (const g of guias) {
    const nombre = nombrePaqueteria(g.paqueteria);
    mapa.set(nombre, [...(mapa.get(nombre) ?? []), g]);
  }
  return [...mapa.entries()]
    .map(([nombre, lista]) => ({ nombre, guias: lista }))
    .sort(
      (a, b) =>
        b.guias.length - a.guias.length || a.nombre.localeCompare(b.nombre),
    );
}

/** Desglose "Por transportista": las 3 paqueterías con más guías y "Otras". */
export function porTransportista(
  guias: readonly GuiaClasificada[],
): Transportista[] {
  const orden = guiasPorPaqueteria(guias);
  const grupos = orden.slice(0, 3);
  const otras = orden.slice(3).flatMap((p) => p.guias);
  if (otras.length > 0) grupos.push({ nombre: 'Otras', guias: otras });
  return grupos.map(({ nombre, guias: lista }) => {
    const aTiempo = lista.filter(esATiempo).length;
    return {
      nombre,
      guias: lista.length,
      aTiempo,
      conAtraso: lista.filter(esAtraso).length,
      pctATiempo:
        lista.length > 0 ? Math.round((aTiempo / lista.length) * 1000) / 10 : 0,
      segmentos: segmentosPuntualidad(lista),
    };
  });
}

export interface ParteNota {
  texto: string;
  negritas?: boolean;
}

const enumerar = (partes: string[]) =>
  partes.length <= 1
    ? partes.join('')
    : `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`;

/**
 * Retrasos por paquetería (de más a menos) y paqueterías con todas sus guías entregadas a tiempo.
 * Base de la nota de retrasos (SPEC 07) y del subtítulo del banner (SPEC 08).
 */
function cuentasRetrasos(guias: readonly GuiaClasificada[]) {
  const paqueterias = guiasPorPaqueteria(guias);
  const retrasos = paqueterias
    .map((p) => ({ nombre: p.nombre, n: p.guias.filter(esAtraso).length }))
    .filter((p) => p.n > 0)
    .sort((a, b) => b.n - a.n || a.nombre.localeCompare(b.nombre));
  const puntuales = paqueterias.filter((p) =>
    p.guias.every((g) => g.grupo === 'entregada-a-tiempo'),
  );
  return {
    retrasos,
    total: retrasos.reduce((s, p) => s + p.n, 0),
    puntuales,
  };
}

/**
 * Nota de la portada: de qué paqueterías son los retrasos y cuáles entregaron todo a tiempo.
 * `null` si no hay retrasos (la caja no se dibuja).
 */
export function notaRetrasos(
  guias: readonly GuiaClasificada[],
): ParteNota[] | null {
  const { retrasos, total, puntuales } = cuentasRetrasos(guias);
  if (total === 0) return null;

  const partes: ParteNota[] =
    retrasos.length === 1
      ? total === 1
        ? [
            { texto: 'El ' },
            { texto: 'retraso', negritas: true },
            { texto: ` es una guía de ${retrasos[0].nombre}.` },
          ]
        : [
            { texto: 'Los ' },
            { texto: `${total} retrasos`, negritas: true },
            { texto: ` son guías de ${retrasos[0].nombre}.` },
          ]
      : [
          { texto: 'Los ' },
          { texto: `${total} retrasos`, negritas: true },
          {
            texto: `: ${retrasos.map((p) => `${p.nombre} ${p.n}`).join(' · ')}.`,
          },
        ];

  if (puntuales.length === 1) {
    const { nombre, guias: lista } = puntuales[0];
    partes.push({
      texto:
        lista.length === 1
          ? ` La guía de ${nombre} llegó antes o en la fecha programada.`
          : ` Las ${lista.length} guías de ${nombre} llegaron antes o en la fecha programada.`,
    });
  } else if (puntuales.length > 1) {
    partes.push({
      texto: ` Las guías de ${enumerar(
        puntuales.map((p) => `${p.nombre} (${p.guias.length})`),
      )} llegaron antes o en la fecha programada.`,
    });
  }
  return partes;
}

export interface LineaTiempo {
  /** Días de la escala, común a todas las tarjetas mostradas (mínimo 1). */
  escala: number;
  /** hoy − recolección. */
  diasTransito: number;
  /** escala − diasTransito: tramo gris a la izquierda. */
  inicio: number;
  /** De la recolección a la programada (o a hoy, si aún no vence): azul marino. */
  dentroPlazo: number;
  /** De la programada a hoy: rojo. */
  retraso: number;
}

/**
 * Líneas de tiempo de las tarjetas de atención, alineadas a la derecha en "hoy" y con una escala
 * común. `null` para las guías sin fecha de recolección.
 */
export function lineasTiempo(
  guias: readonly GuiaClasificada[],
  hoy: Date,
): Array<LineaTiempo | null> {
  const transito = guias.map((g) =>
    g.fechaRecoleccion
      ? Math.max(0, diferenciaDias(g.fechaRecoleccion, hoy))
      : null,
  );
  const escala = Math.max(1, ...transito.map((t) => t ?? 0));
  return guias.map((g, i) => {
    const diasTransito = transito[i];
    if (diasTransito === null || !g.fechaRecoleccion) return null;
    const dentroPlazo = g.fechaProgramada
      ? Math.min(
          diasTransito,
          Math.max(0, diferenciaDias(g.fechaRecoleccion, g.fechaProgramada)),
        )
      : diasTransito;
    return {
      escala,
      diasTransito,
      inicio: escala - diasTransito,
      dentroPlazo,
      retraso: diasTransito - dentroPlazo,
    };
  });
}

export type GrupoTabla = 'incidencia' | 'con-atraso' | 'a-tiempo' | 'otros';

const GRUPOS_TABLA: Array<{
  grupo: GrupoTabla;
  nombre: string;
  de: GrupoPuntualidad[];
}> = [
  { grupo: 'incidencia', nombre: 'Incidencia', de: ['incidencia'] },
  {
    grupo: 'con-atraso',
    nombre: 'Con atraso',
    de: ['transito-atrasada', 'entregada-atrasada'],
  },
  {
    grupo: 'a-tiempo',
    nombre: 'A tiempo',
    de: ['entregada-a-tiempo', 'transito-a-tiempo'],
  },
  { grupo: 'otros', nombre: 'Otros estados', de: ['otro'] },
];

/** Grupos de la tabla de detalle, en orden fijo y sin los vacíos; dentro, el orden de ordenarParaTabla. */
export function gruposTabla(
  guias: readonly GuiaClasificada[],
): Array<{ grupo: GrupoTabla; titulo: string; guias: GuiaClasificada[] }> {
  const ordenadas = ordenarParaTabla(guias);
  return GRUPOS_TABLA.map(({ grupo, nombre, de }) => {
    const lista = ordenadas.filter((g) => de.includes(g.grupo));
    return {
      grupo,
      titulo: `${nombre} · ${lista.length} ${lista.length === 1 ? 'guía' : 'guías'}`,
      guias: lista,
    };
  }).filter((g) => g.guias.length > 0);
}

// ---------------------------------------------------------------------------
// Portada de references/nuevo/propuesta_dark.png (SPEC 08).
// ---------------------------------------------------------------------------

/**
 * Titular del banner: "16 de 19 guías llegaron a tiempo". Si alguna guía a tiempo sigue en
 * tránsito, "van a tiempo" (no se afirma que llegó una guía que no ha llegado).
 */
export function titularBanner(guias: readonly GuiaClasificada[]): string {
  const t = tarjetas(guias);
  const enCamino = guias.some((g) => g.grupo === 'transito-a-tiempo');
  const verbo = enCamino
    ? t.aTiempo === 1
      ? 'va'
      : 'van'
    : t.aTiempo === 1
      ? 'llegó'
      : 'llegaron';
  return `${t.aTiempo} de ${t.total} ${t.total === 1 ? 'guía' : 'guías'} ${verbo} a tiempo`;
}

/**
 * Subtítulo del banner: versión corta de la nota de retrasos, p. ej.
 * "Los 3 retrasos son de FedEx · Flete entregó el 100% en fecha".
 */
export function subtituloBanner(guias: readonly GuiaClasificada[]): string {
  const { retrasos, total, puntuales } = cuentasRetrasos(guias);
  if (total === 0) {
    const entregadas = tarjetas(guias).entregadas;
    return `Sin retrasos · ${formatoPct(porcentaje(entregadas, guias.length))} entregadas`;
  }
  const partes = [
    retrasos.length === 1
      ? total === 1
        ? `El retraso es de ${retrasos[0].nombre}`
        : `Los ${total} retrasos son de ${retrasos[0].nombre}`
      : `Retrasos: ${retrasos.map((p) => `${p.nombre} ${p.n}`).join(' · ')}`,
  ];
  if (puntuales.length > 0) {
    partes.push(
      `${enumerar(puntuales.map((p) => p.nombre))} ${
        puntuales.length === 1 ? 'entregó' : 'entregaron'
      } el 100% en fecha`,
    );
  }
  return partes.join(' · ');
}

/** Texto del botón "Siguiente paso" de una tarjeta de atención (en tránsito atrasada o incidencia). */
export function siguientePaso(g: GuiaClasificada): string {
  if (g.grupo === 'incidencia') return 'Revisar incidencia';
  return g.paqueteria
    ? `Contactar a ${nombrePaqueteria(g.paqueteria)}`
    : 'Contactar a la paquetería';
}

export interface EscalaComun {
  /** Recolección más antigua de las tarjetas con línea de tiempo. */
  desde: Date;
  hasta: Date;
  /** Igual a LineaTiempo.escala. */
  dias: number;
}

/**
 * Escala común de las líneas de tiempo para la leyenda ("23 nov → 8 dic (15 días)").
 * `null` si ninguna guía tiene fecha de recolección.
 */
export function escalaComun(
  guias: readonly GuiaClasificada[],
  hoy: Date,
): EscalaComun | null {
  const recolecciones = guias
    .map((g) => g.fechaRecoleccion)
    .filter((f): f is Date => f !== null);
  if (recolecciones.length === 0) return null;
  const desde = recolecciones.reduce((a, b) => (b < a ? b : a));
  const linea = lineasTiempo(guias, hoy).find((l) => l !== null);
  return { desde, hasta: hoy, dias: linea?.escala ?? 1 };
}
