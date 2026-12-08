import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JWT_DEFAULT_AUDIENCE, JWT_DEFAULT_ISSUER } from './jwt.constants';
import { JwtStrategy } from './jwt.strategy';
import { MojangService } from './mojang.service';
import { RolesGuard } from './roles.guard';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_SECRET');
        if (!secret) {
          throw new Error('JWT_SECRET is missing from .env (see api/.env.example)');
        }
        return {
          secret,
          signOptions: {
            issuer: config.get('JWT_ISSUER', JWT_DEFAULT_ISSUER),
            audience: config.get('JWT_AUDIENCE', JWT_DEFAULT_AUDIENCE),
            expiresIn: config.get('JWT_ACCESS_TTL', '15m'),
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, MojangService, RolesGuard],
  exports: [AuthService, JwtStrategy, RolesGuard],
})
export class AuthModule {}
