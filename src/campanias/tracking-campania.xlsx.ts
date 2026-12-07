import { generarExcel } from '../common/excel.js';
import type { ReporteCampania } from './campania.types.js';

/** Excel de tracking de una campaña (antes exports/trackingOrdenes.blade.php, ahora .xlsx real). */
export function excelTrackingCampania(r: ReporteCampania): Promise<Buffer> {
  return generarExcel({
    nombre: 'Tracking',
    titulos: [`Campaña ${r.nombre}`, 'Detalle'],
    columnas: ['Orden', 'Guía', 'BillTo', 'Compañía', 'Paquetería', 'Estado', 'Recolección', 'Entrega', 'Recibió'],
    filas: r.detalle.map((o) => [
      o.numero_orden,
      o.numero_guia,
      o.billTo,
      o.company,
      o.nombrePaqueteria,
      o.descripcionEstado,
      o.fecha_recoleccion,
      o.fecha_entregaPaqueteria,
      o.recibio,
    ]),
  });
}
