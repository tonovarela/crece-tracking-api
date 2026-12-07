/** Fila de Oportunidad::obtenerPorID (solo las columnas que se usan aquí). */
export interface OportunidadRow {
  id_Oportunidad: string;
  nombre: string;
  cliente: string | null;
  orden_metrics: string | null;
  /** En CRECE, Oportunidad.id_estado guarda la descripción: 'Envio transito', 'Envio terminado', ... */
  id_estado: string;
  estado: string;
  vendedor: string | null;
  correo_enviado_vendedor: string | number | boolean | null;
  clienteCRM: string | number | null;
  esMuestra: number;
  id_usuario: number | null;
}

export interface OportunidadEnTransitoRow {
  id_Oportunidad: string;
  nombre: string;
  cliente: string | null;
  orden_metrics: string | null;
}

export interface Vendedor {
  nombre: string;
  email: string;
}

export interface ResumenEstadoRow {
  descripcionEstado: string;
  Total: number;
}

/** Resultado de sp_resumenTrackingOportunidad / sp_resumenTrackingExternoOportunidad. */
export interface ResumenPorcentajeRow {
  Estado: string;
  aTiempo: number;
  atrasados: number;
  porcentajeAtiempo: number;
  porcentajeAtrasados: number;
}

export interface GuiaCreceRow {
  id_estado: number;
  tienda: string | null;
  nombreContacto: string | null;
  nombreEmpresa: string | null;
  numero_guia: string | null;
  codigo_postal: string | null;
  nombrePaqueteria: string | null;
  nombreServicio: string | null;
  fecha_registro: string | null;
  fecha_recoleccion: string | null;
  fecha_entrega: string | null;
  fecha_aprox_entrega: string | null;
  descripcionEstado: string;
  recibio: string | null;
  /** Fechas sin formato (CAST AS date) para calcular días en el PDF. */
  fechaRecoleccion: Date | null;
  /** CRECE: fecha_aprox_entrega · externas: fecha_limite. */
  fechaProgramada: Date | null;
  fechaEntrega: Date | null;
}

export interface GuiaExternaRow {
  id_estado: number;
  nombreContacto: string | null;
  numero_guia: string | null;
  codigo_postal: string | null;
  nombrePaqueteria: string | null;
  nombreServicio: string | null;
  fecha_registro: string | null;
  fecha_limite: string | null;
  fecha_recoleccion: string | null;
  fecha_entrega: string | null;
  descripcionEstado: string;
  recibio: string | null;
  /** Fechas sin formato (CAST AS date) para calcular días en el PDF. */
  fechaRecoleccion: Date | null;
  /** CRECE: fecha_aprox_entrega · externas: fecha_limite. */
  fechaProgramada: Date | null;
  fechaEntrega: Date | null;
}

/** Todo lo necesario para el correo y los adjuntos (equivale al OportunidadDTO de CRECE). */
export interface ReporteOportunidad {
  oportunidad: OportunidadRow;
  vendedor: Vendedor;
  /** Auxiliares del vendedor, correos de la oportunidad manual y extras por cliente CRM. */
  personalExterno: string[];
  resumenCrece: ResumenEstadoRow[];
  porcentajeCrece: ResumenPorcentajeRow[];
  resumenExterno: ResumenEstadoRow[];
  porcentajeExterno: ResumenPorcentajeRow[];
  guiasCrece: GuiaCreceRow[];
  guiasExternas: GuiaExternaRow[];
}
