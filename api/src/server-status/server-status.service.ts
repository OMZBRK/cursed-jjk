import { Injectable, Logger } from '@nestjs/common';
import { offlineStatus, pingServer, ServerStatusDto } from './slp';

export type { ServerStatusDto };

const DEFAULT_PORT = 25565;
const PING_TIMEOUT_MS = 3000;

// In-memory cache: the launcher polls regularly and N connected players would
// trigger N pings. 10 s is plenty for an "online players" counter.
const CACHE_TTL_MS = 10_000;

interface Cached {
  data: ServerStatusDto;
  expiresAt: number;
}

@Injectable()
export class ServerStatusService {
  private readonly logger = new Logger(ServerStatusService.name);
  private cache: Cached | null = null;
  // Coalesces concurrent pings: when the cache has expired and several requests
  // arrive at once, a single ping is sent and they all await its result.
  private inflight: Promise<ServerStatusDto> | null = null;

  async getStatus(): Promise<ServerStatusDto> {
    const now = Date.now();
    if (this.cache && this.cache.expiresAt > now) {
      return this.cache.data;
    }
    if (this.inflight) {
      return this.inflight;
    }
    this.inflight = this.fetchFresh()
      .then((data) => {
        this.cache = { data, expiresAt: Date.now() + CACHE_TTL_MS };
        return data;
      })
      .finally(() => {
        this.inflight = null;
      });
    return this.inflight;
  }

  private async fetchFresh(): Promise<ServerStatusDto> {
    const host = process.env.CURSED_SERVER_HOST?.trim();
    const portRaw = process.env.CURSED_SERVER_PORT?.trim();

    // Host not configured: return a well-formed offline response rather than
    // blindly pinging localhost.
    if (!host) {
      return offlineStatus(new Date().toISOString());
    }

    const port = portRaw ? Number(portRaw) : DEFAULT_PORT;
    const safePort =
      Number.isInteger(port) && port > 0 && port < 65536 ? port : DEFAULT_PORT;

    const dto = await pingServer(host, safePort, PING_TIMEOUT_MS);
    if (!dto.online) {
      this.logger.warn(`MC ping ${host}:${safePort} offline / unreachable`);
    }
    return dto;
  }
}
