import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Role, User } from '@prisma/client';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { MojangService } from './mojang.service';

export interface JwtPayload {
  sub: string; // user.id
  uuid: string; // minecraftUuid (stable identifier)
  role: Role;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: PublicUser;
}

/** Mirrors the launcher's `ApiUser` (launcher/src-tauri/src/api/mod.rs). */
export interface PublicUser {
  id: string;
  minecraftUuid: string;
  minecraftUsername: string;
  displayName: string | null;
  avatarUrl: string | null;
  role: Role;
  discord: {
    userId: string;
    username: string;
    linkedAt: string;
  } | null;
}

interface RequestMeta {
  userAgent?: string;
  ip?: string;
}

const REFRESH_TOKEN_TTL_DAYS = 30;

/**
 * Offline-mode UUID exactly as Paper computes it on an `online-mode=false`
 * server: MD5("OfflinePlayer:<username>") with the version bits forced to 3
 * (name-based MD5) and the variant set to IETF (RFC 4122).
 *
 * The result is a valid dashed UUIDv3, parsable by `UndashedUuid.fromStringLenient`
 * on Minecraft 1.21+.
 */
export function offlineModeUuid(username: string): string {
  const md5 = createHash('md5').update(`OfflinePlayer:${username}`).digest();
  // RFC 4122 §4.3 — UUIDv3: version 0011 in byte 6, variant 10x in byte 8.
  md5[6] = (md5[6] & 0x0f) | 0x30;
  md5[8] = (md5[8] & 0x3f) | 0x80;
  const hex = md5.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Converts a Mojang UUID (32 hex chars, no dashes) to the dashed 8-4-4-4-12 form stored in the DB. */
function dashUuid(id: string): string {
  if (id.length === 32) {
    return `${id.slice(0, 8)}-${id.slice(8, 12)}-${id.slice(12, 16)}-${id.slice(16, 20)}-${id.slice(20)}`;
  }
  return id;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly mojang: MojangService,
  ) {}

  /**
   * Main login: validates the Minecraft token against Mojang, creates/updates
   * the User, and issues a Cursed Floors JWT + a refresh token stored as a Session.
   */
  async loginWithMinecraft(
    mcAccessToken: string,
    meta: RequestMeta,
  ): Promise<AuthResult> {
    const profile = await this.mojang.fetchProfile(mcAccessToken);
    const uuid = dashUuid(profile.id);

    let user = await this.prisma.user.findUnique({
      where: { minecraftUuid: uuid },
    });

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          msAccountId: uuid, // placeholder: the MS subject could be stored later
          minecraftUuid: uuid,
          minecraftUsername: profile.name,
          lastLoginAt: new Date(),
          lastKnownIp: meta.ip ?? null,
        },
      });
      this.logger.log(`New user created: ${profile.name} (${uuid})`);
    } else {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          minecraftUsername: profile.name,
          lastLoginAt: new Date(),
          lastKnownIp: meta.ip ?? user.lastKnownIp,
        },
      });
    }

    this.assertNotBanned(user);
    return this.issueTokens(user, meta);
  }

  /**
   * Rotates the refresh token: revokes the old one and issues a new pair in the
   * same family. A replayed (already revoked) token revokes its whole family
   * (that login's rotation chain) and forces a new login on that device; other
   * devices (other families) stay signed in.
   */
  async refresh(rawRefreshToken: string, meta: RequestMeta): Promise<AuthResult> {
    const session = await this.prisma.session.findUnique({
      where: { refreshToken: rawRefreshToken },
      include: { user: true },
    });

    if (!session) throw new UnauthorizedException('Unknown refresh token.');

    if (session.revokedAt) {
      // Replay detected: revoke the token's family.
      await this.prisma.session.updateMany({
        where: {
          userId: session.userId,
          revokedAt: null,
          familyId: session.familyId,
        },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException(
        'Refresh token reuse detected: sessions revoked. Please sign in again.',
      );
    }

    if (session.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('Refresh token expired.');
    }

    if (session.user.banned) {
      throw new HttpException('Account banned.', HttpStatus.FORBIDDEN);
    }

    await this.prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    return this.issueTokens(
      session.user,
      meta,
      session.familyId ?? session.id,
    );
  }

  /** Revokes the user's active sessions (or only the given refresh token). */
  async logout(userId: string, refreshToken?: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: refreshToken
        ? { userId, refreshToken, revokedAt: null }
        : { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async getCurrentUser(userId: string): Promise<PublicUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException();
    return toPublicUser(user);
  }

  /**
   * Dev-only: creates (or reuses) a fake User and issues a JWT without going
   * through Microsoft. Must stay disabled in production.
   */
  async devLogin(username: string, meta: RequestMeta): Promise<AuthResult> {
    if (process.env.NODE_ENV === 'production') {
      throw new HttpException(
        'dev-login is disabled in production.',
        HttpStatus.FORBIDDEN,
      );
    }

    // Mojang offline-mode UUID: what a Paper server in offline mode computes
    // for this username, so a local dev server recognises the player. It is
    // strict hex, which Minecraft 1.21+ `UndashedUuid` requires.
    const fakeUuid = offlineModeUuid(username);
    const msAccountId = `dev:${username}`;

    // Looked up by msAccountId (stable per username) rather than by UUID.
    let user = await this.prisma.user.findUnique({ where: { msAccountId } });
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          msAccountId,
          minecraftUuid: fakeUuid,
          minecraftUsername: username,
          lastLoginAt: new Date(),
          lastKnownIp: meta.ip ?? null,
        },
      });
    } else {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          minecraftUuid: fakeUuid,
          minecraftUsername: username,
          lastLoginAt: new Date(),
          lastKnownIp: meta.ip ?? user.lastKnownIp,
        },
      });
    }

    this.assertNotBanned(user);
    return this.issueTokens(user, meta);
  }

  // ──────────────────────────────────────────────────────

  private assertNotBanned(user: User): void {
    if (user.banned) {
      throw new HttpException(
        `Account banned: ${user.banReason ?? 'no reason given'}`,
        HttpStatus.FORBIDDEN,
      );
    }
  }

  private async issueTokens(
    user: User,
    meta: RequestMeta,
    familyId: string = randomUUID(),
  ): Promise<AuthResult> {
    const payload: JwtPayload = {
      sub: user.id,
      uuid: user.minecraftUuid,
      role: user.role,
    };

    const accessToken = await this.jwt.signAsync(payload, {
      expiresIn: this.config.get('JWT_ACCESS_TTL', '15m'),
    });

    const refreshToken = randomBytes(48).toString('base64url');
    const expiresAt = new Date(
      Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 3600 * 1000,
    );

    await this.prisma.session.create({
      data: {
        id: randomUUID(),
        userId: user.id,
        refreshToken,
        userAgent: meta.userAgent,
        ipAddress: meta.ip,
        expiresAt,
        familyId,
      },
    });

    return { accessToken, refreshToken, user: toPublicUser(user) };
  }
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    minecraftUuid: user.minecraftUuid,
    minecraftUsername: user.minecraftUsername,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    role: user.role,
    discord:
      user.discordUserId && user.discordUsername && user.discordLinkedAt
        ? {
            userId: user.discordUserId,
            username: user.discordUsername,
            linkedAt: user.discordLinkedAt.toISOString(),
          }
        : null,
  };
}
