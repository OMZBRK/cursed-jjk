import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';

const STATE_TTL_MS = 5 * 60_000;
const DISCORD_API_BASE = 'https://discord.com/api/v10';

interface PendingState {
  userId: string;
  expiresAt: number;
}

interface DiscordTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token: string;
  scope: string;
}

interface DiscordUserResponse {
  id: string;
  username: string;
  global_name: string | null;
  discriminator: string;
  avatar: string | null;
}

/**
 * Discord OAuth2 linking flow:
 *
 *   1. The launcher (JWT-authenticated) calls GET /v1/auth/discord/start and
 *      receives a Discord authorization URL carrying a random `state` kept in
 *      RAM (5 min TTL).
 *   2. The launcher opens that URL in the system browser.
 *   3. The user authorizes -> Discord redirects to
 *      /v1/auth/discord/callback?code=...&state=...
 *   4. The server checks the state, exchanges the code for an access token,
 *      fetches the Discord identity and updates the User.
 *   5. The launcher polls GET /v1/auth/me and sees `discord` populated.
 *
 * The state lives in memory (Map), which is fine while a single API instance
 * runs. Move it to Redis before scaling horizontally.
 */
@Injectable()
export class DiscordService {
  private readonly logger = new Logger(DiscordService.name);
  private readonly states = new Map<string, PendingState>();

  constructor(private readonly prisma: PrismaService) {}

  /** Creates a state bound to `userId` and returns the Discord authorization URL. */
  startLinkFlow(userId: string): { url: string; state: string } {
    this.gcStates();

    const clientId = this.requireEnv('DISCORD_CLIENT_ID');
    const redirectUri = this.requireEnv('DISCORD_REDIRECT_URI');

    const state = randomBytes(24).toString('hex');
    this.states.set(state, { userId, expiresAt: Date.now() + STATE_TTL_MS });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'identify',
      state,
      prompt: 'consent',
    });

    return {
      url: `https://discord.com/oauth2/authorize?${params.toString()}`,
      state,
    };
  }

  /** Exchanges the OAuth code for the Discord identity and stores the link. */
  async completeLinkFlow(code: string, state: string): Promise<void> {
    this.gcStates();
    const pending = this.states.get(state);
    if (!pending) {
      throw new BadRequestException(
        'Invalid or expired state. Start the linking again from the launcher.',
      );
    }
    this.states.delete(state);

    const token = await this.exchangeCode(code);
    const profile = await this.fetchProfile(token.access_token);

    const existing = await this.prisma.user.findUnique({
      where: { discordUserId: profile.id },
    });
    if (existing && existing.id !== pending.userId) {
      throw new ConflictException(
        'This Discord account is already linked to another Cursed Floors account.',
      );
    }

    await this.prisma.user.update({
      where: { id: pending.userId },
      data: {
        discordUserId: profile.id,
        // `username` is the unique global handle (e.g. "omz_42"); `global_name`
        // is the display name. We store the handle since it is unique.
        discordUsername: profile.username,
        discordLinkedAt: new Date(),
      },
    });
  }

  async unlink(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found.');
    if (!user.discordUserId) {
      throw new BadRequestException('No Discord account is linked.');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        discordUserId: null,
        discordUsername: null,
        discordLinkedAt: null,
      },
    });
  }

  private async exchangeCode(code: string): Promise<DiscordTokenResponse> {
    const body = new URLSearchParams({
      client_id: this.requireEnv('DISCORD_CLIENT_ID'),
      client_secret: this.requireEnv('DISCORD_CLIENT_SECRET'),
      grant_type: 'authorization_code',
      code,
      redirect_uri: this.requireEnv('DISCORD_REDIRECT_URI'),
    });

    const res = await fetch(`${DISCORD_API_BASE}/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      this.logger.warn(`Discord oauth2/token ${res.status}: ${text}`);
      throw new InternalServerErrorException('Discord OAuth2 exchange failed.');
    }
    return (await res.json()) as DiscordTokenResponse;
  }

  private async fetchProfile(accessToken: string): Promise<DiscordUserResponse> {
    const res = await fetch(`${DISCORD_API_BASE}/users/@me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      this.logger.warn(`Discord users/@me ${res.status}: ${text}`);
      throw new InternalServerErrorException(
        'Unable to fetch the Discord profile.',
      );
    }
    return (await res.json()) as DiscordUserResponse;
  }

  private requireEnv(key: string): string {
    const value = process.env[key];
    if (!value) {
      this.logger.error(`Missing environment variable: ${key}`);
      throw new InternalServerErrorException(
        `Discord configuration is incomplete (${key}).`,
      );
    }
    return value;
  }

  private gcStates() {
    const now = Date.now();
    for (const [state, payload] of this.states) {
      if (payload.expiresAt < now) this.states.delete(state);
    }
  }
}
