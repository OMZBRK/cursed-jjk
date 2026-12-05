import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { UpdateProfileDto } from './dto/me.dto';
import { MeService } from './me.service';

@Controller('me')
@UseGuards(JwtAuthGuard)
export class MeController {
  constructor(private readonly service: MeService) {}

  /** Public profile of the signed-in account (same shape as GET /auth/me). */
  @Get('profile')
  profile(@CurrentUser() user: RequestUser) {
    return this.service.getProfile(user.sub);
  }

  /** Updates the player's display name (the Minecraft username itself cannot change). */
  @Patch('profile')
  updateProfile(
    @CurrentUser() user: RequestUser,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.service.updateProfile(user.sub, dto.displayName);
  }
}
