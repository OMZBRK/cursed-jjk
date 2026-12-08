import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Compact play-token format (NOT a full JWT, deliberately simple to verify in
 * a Java server plugin without extra dependencies):
 *
 *   <base64url(JSON payload)>.<base64url(HMAC-SHA256(secret, payloadB64))>
 *
 * Payload:
 *   { sub: userId, mcUuid: dashed, mcUsername, iat: unix, exp: unix,
 *     scope: 'play', aud?: serverId }
 *
 * The secret (`CURSED_PLAY_TOKEN_SECRET`) is shared between the API (issuer)
 * and the server plugin (verifier). The launcher never has it: it only
 * receives the token from the authenticated endpoint, so a patched client
 * cannot forge one.
 */

/** Token scope. Cursed Floors has no gated entry: every token is `play`. */
export type PlayScope = 'play';

export interface PlayTokenPayload {
  sub: string;
  mcUuid: string;
  mcUsername: string;
  iat: number;
  exp: number;
  scope?: PlayScope;
  /** Target server (plugin `server-id`). Absent when the API knows no server id. */
  aud?: string;
}

/** Response of `POST /v1/play/session` — mirrors the launcher's `PlaySession`. */
export interface PlaySession {
  playToken: string;
  expiresAt: string;
  scope: PlayScope;
  aud: string | null;
  /**
   * Game address of the target server (`CURSED_SERVER_ADDRESSES`), or null when
   * unknown (the launcher then keeps the address baked in at build time). The
   * field name `adresse` is part of the launcher contract.
   */
  adresse: ServerAddress | null;
}

export interface ServerAddress {
  host: string;
  port: number;
}

/**
 * Parses `CURSED_SERVER_ADDRESSES`: `dev=host:port,prod=host:port`. Invalid
 * entries are ignored and reported. Never commit real addresses.
 */
export function parseServerAddresses(raw?: string): {
  addresses: Map<string, ServerAddress>;
  warnings: string[];
} {
  const addresses = new Map<string, ServerAddress>();
  const warnings: string[] = [];
  for (const part of (raw ?? '').split(',')) {
    const entry = part.trim();
    if (!entry) continue;
    const m = /^([a-z0-9][a-z0-9-]{0,31})=([A-Za-z0-9.-]{1,253}):(\d{1,5})$/.exec(
      entry,
    );
    const port = m ? Number(m[3]) : 0;
    if (!m || port < 1 || port > 65535) {
      warnings.push(
        `CURSED_SERVER_ADDRESSES: entry "${entry.split('=')[0]}=…" ignored (expected id=host:port).`,
      );
      continue;
    }
    addresses.set(m[1], { host: m[2], port });
  }
  return { addresses, warnings };
}

/** Server id: lowercase letters, digits and dashes, like the plugin's `server-id`. */
export const SERVER_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,31}$/;

const TOKEN_TTL_SECONDS = 5 * 60;

@Injectable()
export class PlayService {
  private readonly logger = new Logger(PlayService.name);
  private readonly secret: Buffer;
  /** Default `aud`: the server targeted by launchers that do not specify one. */
  private readonly defaultServerId: string | null;
  /** Servers a launcher may request (`CURSED_SERVER_IDS` + `CURSED_SERVER_ID`). */
  private readonly knownServerIds: ReadonlySet<string>;
  /** Game addresses per server (`CURSED_SERVER_ADDRESSES`). */
  private readonly addresses: ReadonlyMap<string, ServerAddress>;

  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const raw = config.get<string>('CURSED_PLAY_TOKEN_SECRET');
    if (!raw || raw.length < 32) {
      throw new Error(
        'CURSED_PLAY_TOKEN_SECRET is missing or too short (32+ chars required). ' +
          'See .env.example.',
      );
    }
    this.secret = Buffer.from(raw, 'utf8');

    this.defaultServerId = this.readServerId(
      config.get<string>('CURSED_SERVER_ID'),
      'CURSED_SERVER_ID',
    );
    const known = new Set<string>();
    for (const part of (config.get<string>('CURSED_SERVER_IDS') ?? '').split(
      ',',
    )) {
      const id = this.readServerId(part, 'CURSED_SERVER_IDS');
      if (id) known.add(id);
    }
    if (this.defaultServerId) known.add(this.defaultServerId);
    this.knownServerIds = known;

    const parsed = parseServerAddresses(
      config.get<string>('CURSED_SERVER_ADDRESSES'),
    );
    for (const w of parsed.warnings) this.logger.error(w);
    this.addresses = parsed.addresses;

    this.logger.log(
      `Play tokens: default server ${this.defaultServerId ?? 'none (no aud)'}` +
        `; known servers: ${known.size ? [...known].join(', ') : 'none'}` +
        `; known addresses: ${this.addresses.size ? [...this.addresses.keys()].join(', ') : 'none (launcher address)'}`,
    );
  }

  /**
   * Issues a play token for `userId` after checking that the user exists and
   * is not banned. Any authenticated, non-banned account gets a `play` token.
   *
   * `requestedServer`: id sent by the launcher (optional).
   */
  async issuePlayToken(
    userId: string,
    requestedServer?: string,
  ): Promise<PlaySession> {
    const aud = this.resolveAudience(requestedServer);

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        minecraftUuid: true,
        minecraftUsername: true,
        banned: true,
      },
    });

    if (!user) {
      throw new ForbiddenException(
        'Account not found. Please sign in to the launcher again.',
      );
    }
    if (user.banned) {
      throw new ForbiddenException(
        'Your account is banned: you cannot join the server.',
      );
    }

    const scope: PlayScope = 'play';
    const now = Math.floor(Date.now() / 1000);
    const payload: PlayTokenPayload = {
      sub: user.id,
      mcUuid: user.minecraftUuid,
      mcUsername: user.minecraftUsername,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
      scope,
      ...(aud ? { aud } : {}),
    };

    const payloadB64 = base64url(Buffer.from(JSON.stringify(payload), 'utf8'));
    const sigB64 = base64url(
      createHmac('sha256', this.secret).update(payloadB64).digest(),
    );

    this.logger.log(
      `play token issued for ${user.minecraftUsername} (server ${aud ?? 'unspecified'}, expires in ${TOKEN_TTL_SECONDS}s)`,
    );
    return {
      playToken: `${payloadB64}.${sigB64}`,
      expiresAt: new Date(payload.exp * 1000).toISOString(),
      scope,
      aud: aud ?? null,
      adresse: (aud && this.addresses.get(aud)) || null,
    };
  }

  /**
   * Verifies a play token (signature in constant time + expiry). Used by tests
   * and a possible future introspection endpoint; the server plugin performs
   * the same check in Java.
   */
  verifyPlayToken(token: string): PlayTokenPayload | null {
    if (typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payloadB64, sigB64] = parts;

    let providedSig: Buffer;
    try {
      providedSig = base64urlDecode(sigB64);
    } catch {
      return null;
    }
    const expected = createHmac('sha256', this.secret)
      .update(payloadB64)
      .digest();
    if (
      providedSig.length !== expected.length ||
      !timingSafeEqual(providedSig, expected)
    ) {
      return null;
    }

    let payload: PlayTokenPayload;
    try {
      payload = JSON.parse(
        base64urlDecode(payloadB64).toString('utf8'),
      ) as PlayTokenPayload;
    } catch {
      return null;
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return null;
    }
    if (typeof payload.exp !== 'number' || payload.exp * 1000 < Date.now()) {
      return null;
    }
    return payload;
  }

  /**
   * Target server: the one requested by the launcher if known, otherwise the
   * default server. An API that knows no server emits no `aud`.
   */
  private resolveAudience(requestedServer?: string): string | null {
    const requested = requestedServer?.trim();
    if (!requested) return this.defaultServerId;
    if (this.knownServerIds.size === 0) return null;
    if (!this.knownServerIds.has(requested)) {
      throw new BadRequestException(
        `Unknown server: "${requested}". Please update your launcher.`,
      );
    }
    return requested;
  }

  /** Server id read from the environment; invalid = ignored, with an error at startup. */
  private readServerId(raw: string | undefined, variable: string): string | null {
    const id = raw?.trim();
    if (!id) return null;
    if (!SERVER_ID_PATTERN.test(id)) {
      this.logger.error(
        `${variable}: server id "${id}" ignored (lowercase letters, digits and dashes, 32 characters max).`,
      );
      return null;
    }
    return id;
  }
}

function base64url(buf: Buffer): string {
  return buf
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64urlDecode(str: string): Buffer {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  return Buffer.from(str.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64');
}
