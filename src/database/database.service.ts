import { Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import sql from 'mssql';
import type { Env } from '../config/env.js';

export type ParametroSql = string | number | null;

/**
 * Pool de conexiones a SQL Server (la misma base que usa CRECE). Se conecta en la primera
 * consulta, así la app arranca aunque la base no esté disponible en ese momento.
 *
 * Las consultas usan parámetros con nombre `@nombre`; nunca concatenes valores en el SQL.
 */
@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  private readonly logger = new Logger(DatabaseService.name);
  private pool?: Promise<sql.ConnectionPool>;

  constructor(private readonly config: ConfigService<Env, true>) {}

  async query<T>(texto: string, parametros: Record<string, ParametroSql> = {}): Promise<T[]> {
    const request = (await this.conexion()).request();
    for (const [nombre, valor] of Object.entries(parametros)) {
      // VarChar (no NVarChar) para que SQL Server use los índices de columnas varchar.
      request.input(nombre, typeof valor === 'number' ? sql.Int : sql.VarChar(4000), valor);
    }
    const resultado = await request.query<T>(texto);
    return resultado.recordset ?? [];
  }

  /** Ejecuta un UPDATE/INSERT y regresa las filas afectadas. */
  async ejecutar(texto: string, parametros: Record<string, ParametroSql> = {}): Promise<number> {
    const request = (await this.conexion()).request();
    for (const [nombre, valor] of Object.entries(parametros)) {
      request.input(nombre, typeof valor === 'number' ? sql.Int : sql.VarChar(4000), valor);
    }
    const resultado = await request.query(texto);
    return resultado.rowsAffected.reduce((a, b) => a + b, 0);
  }

  private conexion(): Promise<sql.ConnectionPool> {
    if (!this.pool) {
      const c = (k: keyof Env) => this.config.get(k, { infer: true });
      const pool = new sql.ConnectionPool({
        server: c('DB_HOST') as string,
        port: c('DB_PORT') as number,
        database: c('DB_DATABASE') as string,
        user: c('DB_USERNAME') as string,
        password: c('DB_PASSWORD') as string,
        requestTimeout: c('DB_REQUEST_TIMEOUT_MS') as number,
        options: {
          encrypt: c('DB_ENCRYPT') as boolean,
          trustServerCertificate: c('DB_TRUST_SERVER_CERTIFICATE') as boolean,
        },
        pool: { max: 10, min: 0, idleTimeoutMillis: 30_000 },
      });
      pool.on('error', (error) => this.logger.error('Error en el pool de SQL Server', error));
      this.pool = pool.connect().catch((error) => {
        // Permite reintentar en la siguiente consulta.
        this.pool = undefined;
        throw error;
      });
    }
    return this.pool;
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.pool) {
      await (await this.pool.catch(() => undefined))?.close();
    }
  }
}
