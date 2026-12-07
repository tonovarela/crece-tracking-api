export interface CampaniaRow {
  id_campania: number;
  nombre: string;
  id_estado: number;
  id_tienda: number | null;
}

/** Fila de Orden::trackingPorCampania. */
export interface OrdenCampaniaRow {
  orden: number | null;
  nombreCampania: string;
  numero_orden: string;
  numero_guia: string | null;
  id_cliente: string | null;
  billTo: string | null;
  company: string | null;
  nombrePaqueteria: string | null;
  fecha_recoleccion: string | null;
  id_estado: number;
  descripcionEstado: string;
  fecha_entregaPaqueteria: string | null;
  recibio: string | null;
  /** Sin formato (CAST AS date), para calcular días en el PDF (SPEC 03). Null en órdenes sin guía. */
  fechaRecoleccion: Date | null;
  fechaEntrega: Date | null;
}

export interface ResumenCampaniaRow {
  descripcionEstado: string;
  Total: number;
}

/** Equivale al DTO de OrdenController::obtenerReporteCampania. */
export interface ReporteCampania {
  id_campania: number;
  nombre: string;
  detalle: OrdenCampaniaRow[];
  resumen: ResumenCampaniaRow[];
}
