import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { CurrentUser, type RequestUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PlaySessionDto } from './dto/play-session.dto';
import { PlayService } from './play.service';

@Controller('play')
@UseGuards(JwtAuthGuard)
export class PlayController {
  constructor(private readonly play: PlayService) {}

  /**
   * Issues a short-lived (~5 min) play token that the launcher passes to the
   * JVM. The client mod forwards it to the server on JOIN, where the server
   * plugin verifies the HMAC signature with the same secret, then the scope
   * and target server (`aud`).
   *
   * Optional body `{ serveur }` (see PlaySessionDto).
   */
  @Post('session')
  async issueSession(
    @CurrentUser() user: RequestUser,
    @Body() dto: PlaySessionDto,
  ) {
    return this.play.issuePlayToken(user.sub, dto?.serveur);
  }
}
