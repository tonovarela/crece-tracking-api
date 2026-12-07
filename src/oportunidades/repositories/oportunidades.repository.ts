import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service.js';
import type {
  GuiaCreceRow,
  GuiaExternaRow,
  OportunidadEnTransitoRow,
  OportunidadRow,
  ResumenEstadoRow,
  ResumenPorcentajeRow,
  Vendedor,
} from '../oportunidad.types.js';

/** Consultas tomadas de App\Http\DAO\Oportunidad (CRECE). */
@Injectable()
export class OportunidadesRepository {
  constructor(private readonly db: DatabaseService) {}

  listarPorEstado(estado: string): Promise<OportunidadEnTransitoRow[]> {
    return this.db.query(
      `select id_Oportunidad, nombre, cliente, orden_metrics
         from Oportunidad
        where id_estado = @estado
          and eliminado = 0`,
      { estado },
    );
  }

  /**
   * En CRECE el select repetía `a.id_Oportunidad` después de `a.*`. PDO se queda con el último
   * valor, pero mssql devuelve las columnas repetidas como arreglo (['21066', '21066']), así que
   * aquí no se repite ninguna columna.
   */
  async obtenerPorId(id: string): Promise<OportunidadRow | undefined> {
    const filas = await this.db.query<OportunidadRow>(
      `SELECT a.*,
              f.idCliente clienteCRM,
              b.descripcion estado,
              iif(f.muestra is null or f.muestra = 0, 0, 1) esMuestra,
              y.Id_Usuario id_usuario
         from Oportunidad a
         join EstadoOportunidad b on (b.id_estado = a.id_estado)
         left join [Sugar_CRM].[dbo].[Usuario] z on (z.nombre = a.vendedor)
         left join v_catUsuarios y on (y.Correo = z.email)
         left join LitoCRM.dbo.OportunidadesEnv f on (cast(f.idOportunidad as varchar) = a.id_Oportunidad)
        where a.id_Oportunidad = @id`,
      { id },
    );
    return filas[0];
  }

  async obtenerVendedor(id: string): Promise<Vendedor | undefined> {
    const filas = await this.db.query<Vendedor>(
      `select a.vendedor nombre, b.Correo email
         from Oportunidad a
         join [LitoCRM].[dbo].[v_catAgentesCLogin] b on (a.vendedor = b.nombre)
        where a.id_Oportunidad = @id`,
      { id },
    );
    return filas[0];
  }

  /** Auxiliares del vendedor registrados en Candy (LitoCRM.rel_Agente_Aux). */
  async obtenerAuxiliaresVendedor(emailVendedor: string): Promise<string[]> {
    const filas = await this.db.query<Record<'auxiliar1' | 'auxiliar2' | 'auxiliar3' | 'auxiliar4', string | null>>(
      `select (select Correo from v_catUsuarios where Id_Usuario = a.idAuxiliar)  auxiliar1,
              (select Correo from v_catUsuarios where Id_Usuario = a.idAuxiliar1) auxiliar2,
              (select Correo from v_catUsuarios where Id_Usuario = a.idAuxiliar2) auxiliar3,
              (select Correo from v_catUsuarios where Id_Usuario = a.idAuxiliar3) auxiliar4
         from LitoCRM.dbo.rel_Agente_Aux a
         join v_catUsuarios b on (a.idAgente = b.Id_Usuario)
        where b.Correo = @email`,
      { email: emailVendedor },
    );
    return filas
      .flatMap((f) => [f.auxiliar1, f.auxiliar2, f.auxiliar3, f.auxiliar4])
      .filter((c): c is string => !!c);
  }

  async obtenerCorreosOportunidadManual(id: string): Promise<string[]> {
    const filas = await this.db.query<{ correo: string | null }>(
      `select correo from CorreoOportunidadManual where id_OportunidadManual = @id`,
      { id },
    );
    return filas.map((f) => f.correo).filter((c): c is string => !!c);
  }

  resumenCrece(id: string): Promise<ResumenEstadoRow[]> {
    return this.db.query(
      `SELECT e.descripcion descripcionEstado, COUNT(1) Total
         from PaqueteEnvioOportunidad a
         join Oportunidad b on (a.id_Oportunidad = b.id_Oportunidad)
         join TipoServicio c on (c.id_tipoServicio = a.id_tipoServicio)
         join Paqueteria d on (d.id_paqueteria = c.id_paqueteria)
         join Estado e on (e.id_estado = a.id_estado)
        where a.cancelado = 0
          and a.id_Oportunidad = @id
        group by e.descripcion`,
      { id },
    );
  }

  porcentajeCrece(id: string): Promise<ResumenPorcentajeRow[]> {
    return this.db.query(`exec sp_resumenTrackingOportunidad @id`, { id });
  }

  porcentajeExterno(id: string): Promise<ResumenPorcentajeRow[]> {
    return this.db.query(`exec sp_resumenTrackingExternoOportunidad @id`, { id });
  }

  resumenExterno(id: string): Promise<ResumenEstadoRow[]> {
    return this.db.query(
      `SELECT e.descripcion descripcionEstado, COUNT(1) Total
         FROM GuiaOportunidadManual a
         join Oportunidad b on (a.id_Oportunidad = b.id_Oportunidad)
         join Paqueteria c on (c.id_paqueteria = a.id_paqueteria)
         join TipoServicio d on (d.id_tipoServicio = a.id_tipoServicio)
         join Estado e on (e.id_estado = a.id_estado)
        where a.id_Oportunidad = @id
        group by e.descripcion`,
      { id },
    );
  }

  guiasCrece(id: string): Promise<GuiaCreceRow[]> {
    return this.db.query(
      `SELECT a.id_estado,
              a.identificador tienda,
              a.nombreContacto,
              a.nombreEmpresa,
              a.numero_guia,
              a.codigo_postal,
              upper(d.nombre) nombrePaqueteria,
              c.nombre nombreServicio,
              dbo.fn_FechaFormateada(a.fecha_registro) AS fecha_registro,
              dbo.fn_FechaFormateada(a.fecha_recoleccion) AS fecha_recoleccion,
              dbo.fn_FechaFormateada(a.fecha_entrega) AS fecha_entrega,
              dbo.fn_FechaFormateada(a.fecha_aprox_entrega) AS fecha_aprox_entrega,
              CAST(a.fecha_recoleccion AS date) fechaRecoleccion,
              CAST(a.fecha_aprox_entrega AS date) fechaProgramada,
              CAST(a.fecha_entrega AS date) fechaEntrega,
              CASE
                WHEN a.id_estado = 8 THEN IIF(DATEDIFF(day, a.fecha_entrega, a.fecha_aprox_entrega) >= 0, 'Entregado a tiempo', 'Entregado con atraso')
                WHEN a.id_estado = 7 THEN IIF(DATEDIFF(day, getdate(), a.fecha_aprox_entrega) >= 0, 'En transito', 'En transito atrasado')
                ELSE e.descripcion
              END descripcionEstado,
              a.recibio
         from PaqueteEnvioOportunidad a
         join Oportunidad b on (a.id_Oportunidad = b.id_Oportunidad)
         join TipoServicio c on (c.id_tipoServicio = a.id_tipoServicio)
         join Paqueteria d on (d.id_paqueteria = c.id_paqueteria)
         join Estado e on (e.id_estado = a.id_estado)
        where a.cancelado = 0
          and a.id_Oportunidad = @id
        order by e.orden, descripcionEstado`,
      { id },
    );
  }

  guiasExternas(id: string): Promise<GuiaExternaRow[]> {
    return this.db.query(
      `SELECT a.id_estado,
              a.contacto nombreContacto,
              a.numero_guia,
              a.codigo_postal,
              upper(c.nombre) nombrePaqueteria,
              d.nombre nombreServicio,
              dbo.fn_FechaFormateada(a.fecha_registro) AS fecha_registro,
              dbo.fn_FechaFormateada(a.fecha_limite) AS fecha_limite,
              dbo.fn_FechaFormateada(a.fecha_recoleccion) AS fecha_recoleccion,
              dbo.fn_FechaFormateada(a.fecha_entregaPaqueteria) AS fecha_entrega,
              CAST(a.fecha_recoleccion AS date) fechaRecoleccion,
              CAST(a.fecha_limite AS date) fechaProgramada,
              CAST(a.fecha_entregaPaqueteria AS date) fechaEntrega,
              CASE
                WHEN a.id_estado = 8 THEN IIF(DATEDIFF(day, a.fecha_entregaPaqueteria, a.fecha_limite) >= 0, 'Entregado a tiempo', 'Entregado con atraso')
                WHEN a.id_estado = 7 THEN IIF(DATEDIFF(day, getdate(), a.fecha_limite) >= 0, 'En transito', 'En transito atrasado')
                ELSE e.descripcion
              END descripcionEstado,
              a.recibio
         FROM GuiaOportunidadManual a
         join Oportunidad b on (a.id_Oportunidad = b.id_Oportunidad)
         join Paqueteria c on (c.id_paqueteria = a.id_paqueteria)
         join TipoServicio d on (d.id_tipoServicio = a.id_tipoServicio)
         join Estado e on (e.id_estado = a.id_estado)
        where a.id_Oportunidad = @id
        order by e.orden, descripcionEstado`,
      { id },
    );
  }

  /**
   * Marca el correo de "terminado" como enviado solo si no lo estaba. Regresa false si otra
   * llamada ya lo había marcado: evita dos envíos en llamadas simultáneas.
   */
  async reservarEnvioTerminado(id: string): Promise<boolean> {
    const filas = await this.db.ejecutar(
      `update Oportunidad
          set correo_enviado_vendedor = 1
        where id_Oportunidad = @id
          and isnull(correo_enviado_vendedor, 0) <> 1`,
      { id },
    );
    return filas > 0;
  }

  async confirmarEnvioTerminado(id: string): Promise<void> {
    await this.db.ejecutar(
      `update Oportunidad set fechaEnvioTerminado = getdate() where id_Oportunidad = @id`,
      { id },
    );
  }

  /** Revierte la reserva si el envío falló, para poder reintentar. */
  async liberarEnvioTerminado(id: string): Promise<void> {
    await this.db.ejecutar(
      `update Oportunidad set correo_enviado_vendedor = 0 where id_Oportunidad = @id`,
      { id },
    );
  }
}
