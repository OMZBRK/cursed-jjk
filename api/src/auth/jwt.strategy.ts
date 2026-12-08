import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';
import type { JwtPayload } from './auth.service';
import type { RequestUser } from './current-user.decorator';
import { JWT_DEFAULT_AUDIENCE, JWT_DEFAULT_ISSUER } from './jwt.constants';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const secret = config.get<string>('JWT_SECRET');
    if (!secret) {
      throw new Error('JWT_SECRET is missing from .env');
    }
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: secret,
      issuer: config.get('JWT_ISSUER', JWT_DEFAULT_ISSUER),
      audience: config.get('JWT_AUDIENCE', JWT_DEFAULT_AUDIENCE),
      ignoreExpiration: false,
    });
  }

  async validate(payload: JwtPayload): Promise<RequestUser> {
    // The user must still exist and must not be banned.
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, banned: true, role: true, minecraftUuid: true },
    });
    if (!user || user.banned) throw new UnauthorizedException();
    return { sub: user.id, uuid: user.minecraftUuid, role: user.role };
  }
}
