import { generarExcel } from '../common/excel.js';
import type { ReporteOportunidad } from './oportunidad.types.js';

/** Excel de tracking de una oportunidad (antes exports/trackingOportunidad.blade.php, ahora .xlsx real). */
export function excelTrackingOportunidad(r: ReporteOportunidad): Promise<Buffer> {
  return generarExcel({
    nombre: 'Tracking',
    titulos: [`[${r.oportunidad.orden_metrics ?? ''}] ${r.oportunidad.nombre}`, 'Detalle'],
    columnas: ['Tienda', 'Contacto', 'C.P', 'Guía', 'Paquetería', 'Recolección', 'Fecha programada', 'Cierre o entrega', 'Estado', 'Recibió'],
    filas: [
      ...r.guiasCrece.map((g) => [
        g.tienda,
        g.nombreEmpresa,
        g.codigo_postal,
        g.numero_guia,
        g.nombrePaqueteria,
        g.fecha_recoleccion,
        g.fecha_aprox_entrega,
        g.fecha_entrega,
        g.descripcionEstado,
        g.recibio,
      ]),
      ...r.guiasExternas.map((g, i) => [
        i + 1,
        g.nombreContacto,
        '',
        g.numero_guia,
        g.nombrePaqueteria,
        g.fecha_recoleccion,
        g.fecha_limite,
        g.fecha_entrega,
        g.descripcionEstado,
        g.recibio,
      ]),
    ],
  });
}
