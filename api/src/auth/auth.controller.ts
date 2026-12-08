import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Ip,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import type { RequestUser } from './current-user.decorator';
import { DevLoginDto, LoginDto, RefreshDto } from './dto/login.dto';
import { JwtAuthGuard } from './jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Microsoft/Minecraft login: the launcher sends its Minecraft access token. */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Headers('user-agent') userAgent: string | undefined,
    @Ip() ip: string,
  ) {
    return this.auth.loginWithMinecraft(dto.mcAccessToken, { userAgent, ip });
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Body() dto: RefreshDto,
    @Headers('user-agent') userAgent: string | undefined,
    @Ip() ip: string,
  ) {
    return this.auth.refresh(dto.refreshToken, { userAgent, ip });
  }

  /**
   * Dev-only fake login (offline-mode UUID), for local work before the
   * Microsoft app registration is approved. Refused when NODE_ENV=production.
   */
  @Post('dev-login')
  @HttpCode(HttpStatus.OK)
  async devLogin(
    @Body() dto: DevLoginDto,
    @Headers('user-agent') userAgent: string | undefined,
    @Ip() ip: string,
  ) {
    return this.auth.devLogin(dto.username, { userAgent, ip });
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  async logout(@CurrentUser() user: RequestUser) {
    await this.auth.logout(user.sub);
  }

  /**
   * Profile of the signed-in account. The role is re-read from the database on
   * every request (JwtStrategy), so a role change is visible on the next call.
   */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() user: RequestUser) {
    return this.auth.getCurrentUser(user.sub);
  }
}
