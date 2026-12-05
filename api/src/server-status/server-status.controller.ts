import { Controller, Get } from '@nestjs/common';
import { ServerStatusDto, ServerStatusService } from './server-status.service';

// PUBLIC endpoint: there is no global guard in this codebase — protected routes
// opt in with `@UseGuards(JwtAuthGuard)`. This one has none, so the launcher
// home screen (or a public status page) can show the live server state
// without a JWT.
@Controller('server')
export class ServerStatusController {
  constructor(private readonly service: ServerStatusService) {}

  @Get('status')
  async getStatus(): Promise<ServerStatusDto> {
    return this.service.getStatus();
  }
}
