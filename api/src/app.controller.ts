import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  /** Liveness endpoint for Docker / orchestrator health checks. No auth. */
  @Get('health')
  health(): { ok: true } {
    return { ok: true };
  }
}
