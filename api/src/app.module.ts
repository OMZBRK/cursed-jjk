import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { DiscordAuthModule } from './discord/discord.module';
import { ManifestModule } from './manifest/manifest.module';
import { MeModule } from './me/me.module';
import { PatchnotesModule } from './patchnotes/patchnotes.module';
import { PlayModule } from './play/play.module';
import { PrismaModule } from './prisma/prisma.module';
import { RulesModule } from './rules/rules.module';
import { ServerStatusModule } from './server-status/server-status.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // api/.env first, then the workspace root .env.
      envFilePath: ['.env', '../.env'],
    }),
    PrismaModule,
    AuthModule,
    DiscordAuthModule,
    ManifestModule,
    MeModule,
    PatchnotesModule,
    PlayModule,
    RulesModule,
    ServerStatusModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
