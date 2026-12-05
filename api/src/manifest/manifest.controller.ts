import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ManifestService } from './manifest.service';

/**
 * Read-only access to the signed launch manifest. Publishing happens out of
 * band (rows inserted into the Manifest table from a signed file); there is
 * no publish endpoint in this API.
 */
@Controller('manifest')
@UseGuards(JwtAuthGuard)
export class ManifestController {
  constructor(private readonly manifest: ManifestService) {}

  @Get('current')
  current() {
    return this.manifest.getCurrent();
  }
}
