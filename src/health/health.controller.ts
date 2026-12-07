import { Controller, Get } from '@nestjs/common';
import { Publico } from '../common/api-key.guard.js';

/** Liveness: el proceso está arriba. No consulta la base de datos. */
@Publico()
@Controller('health')
export class HealthController {
  @Get()
  health() {
    return { status: 'ok' };
  }
}
