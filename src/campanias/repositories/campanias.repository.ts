import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service.js';
import type { CampaniaRow, OrdenCampaniaRow, ResumenCampaniaRow } from '../campania.types.js';

/** Consultas tomadas de App\Http\DAO\Orden (CRECE). */
@Injectable()
export class CampaniasRepository {
  constructor(private readonly db: DatabaseService) {}

  /** Campañas con id_estado 3 o 7 (las que recibe el reporte de avance). */
  listarPendientes(): Promise<CampaniaRow[]> {
    return this.db.query(
      `select id_campania, nombre, id_estado, id_tienda from Campania where id_estado in (3, 7)`,
    );
  }

  async obtener(id: number): Promise<CampaniaRow | undefined> {
    const filas = await this.db.query<CampaniaRow>(
      `select id_campania, nombre, id_estado, id_tienda from Campania where id_campania = @id`,
      { id },
    );
    return filas[0];
  }

  /**
   * Órdenes de la campaña: con guía (no cancelada) y sin guía generada. Excluye id_estado 9 y 2.
   * Ojo (R16): la campaña se une con sus órdenes por nombre, no por id.
   */
  tracking(id: number): Promise<OrdenCampaniaRow[]> {
    return this.db.query(
      `select * from (
         SELECT g.orden,
                h.nombre nombreCampania,
                a.numero_orden,
                b.numero_guia,
                a.id_cliente,
                x.billTo,
                x.company,
                f.nombre nombrePaqueteria,
                FORMAT(a.fecha_recoleccion, 'dd-MM-yyyy') fecha_recoleccion,
                g.id_estado,
                CASE
                  WHEN g.id_estado = 8 THEN 'Entregado'
                  WHEN g.id_estado = 7 THEN 'En transito'
                  ELSE g.descripcion
                END descripcionEstado,
                FORMAT(a.fecha_entregaPaqueteria, 'dd-MM-yyyy') fecha_entregaPaqueteria,
                a.recibio,
                -- Fechas sin formato para calcular días en el PDF (SPEC 03); no están en el DAO de CRECE.
                CAST(a.fecha_recoleccion AS date) fechaRecoleccion,
                CAST(a.fecha_entregaPaqueteria AS date) fechaEntrega
           FROM Orden a
           join PaqueteEnvio b on (a.numero_orden = b.numero_orden)
           left join (select distinct a.id_cliente, company, billTo
                        from Compania_Cliente a
                        left join Cliente b on (a.id_cliente = right(b.id_cliente, LEN(b.id_cliente) - 4))) x
                  on (x.id_cliente = right(a.id_cliente, LEN(a.id_cliente) - 4))
           join GuiaPaqueteria d on (d.numero_guia = b.numero_guia)
           join TipoServicio e on (e.id_tipoServicio = d.id_tipoServicio)
           join Paqueteria f on (f.id_paqueteria = e.id_paqueteria)
           join Estado g on (g.id_estado = a.id_estado)
           join Campania h on (h.nombre = a.nombreCampania)
          where b.cancelado = 0
            and a.id_estado not in (9, 2)
            and h.id_campania = @id
         union
         select g.orden,
                h.nombre nombreCampania,
                a.numero_orden,
                '' numero_guia,
                a.id_cliente,
                x.billTo,
                x.company,
                '' nombrePaqueteria,
                '' fecha_recoleccion,
                a.id_estado,
                g.descripcion descripcionEstado,
                '' fecha_entregaPaqueteria,
                '' recibio,
                CAST(NULL AS date) fechaRecoleccion,
                CAST(NULL AS date) fechaEntrega
           from Orden a
           left join (select distinct a.id_cliente, company, billTo
                        from Compania_Cliente a
                        left join Cliente b on (a.id_cliente = right(b.id_cliente, LEN(b.id_cliente) - 4))) x
                  on (x.id_cliente = right(a.id_cliente, LEN(a.id_cliente) - 4))
           join Campania h on (h.nombre = a.nombreCampania)
           join Estado g on (g.id_estado = a.id_estado)
          where h.id_campania = @id
            and a.id_estado not in (9, 2)
            and a.guia_generada = 0
       ) t
       order by id_estado`,
      { id },
    );
  }

  resumen(id: number): Promise<ResumenCampaniaRow[]> {
    return this.db.query(
      `SELECT count(1) Total, g.descripcion descripcionEstado
         FROM Orden a
         join Estado g on (g.id_estado = a.id_estado)
         join Campania h on (h.nombre = a.nombreCampania)
        where h.id_campania = @id
          and a.id_estado <> 9
        group by g.descripcion`,
      { id },
    );
  }
}
