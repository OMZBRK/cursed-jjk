import * as net from 'node:net';

// "Modern" Minecraft Server List Ping (1.7+) over raw TCP with Node's `net`
// module — no npm dependency. The protocol:
//   1. Handshake (next state = 1) : protocolVersion, host, port, nextState
//   2. Status Request             : empty packet (id 0x00)
//   3. Status Response            : JSON {version, players, description, ...}
//   4. (optional) Ping/Pong       : to measure latency (RTT)
// Every packet is prefixed with its length as a VarInt.
//
// Reference: https://minecraft.wiki/w/Java_Edition_protocol/Server_List_Ping

// Minecraft 1.21.1 protocol. Only indicative for the handshake — the server
// answers the status request whatever version is announced, so the response is
// parsed defensively without relying on this number.
const PROTOCOL_VERSION = 767;

export interface RawServerStatus {
  version?: { name?: string; protocol?: number };
  players?: { online?: number; max?: number; sample?: unknown };
  description?: unknown;
  favicon?: string;
}

// Public DTO returned by GET /v1/server/status (camelCase).
export interface ServerStatusDto {
  online: boolean;
  players: { online: number; max: number };
  version: string | null;
  motd: string | null;
  latencyMs: number | null;
  fetchedAt: string;
}

// ---------------------------------------------------------------------------
// VarInt (7-bit little-endian variable-length integer) — pure encode/decode.
// ---------------------------------------------------------------------------

export function writeVarInt(value: number): Buffer {
  const bytes: number[] = [];
  let v = value >>> 0; // treat as unsigned 32-bit
  do {
    let temp = v & 0x7f;
    v >>>= 7;
    if (v !== 0) temp |= 0x80;
    bytes.push(temp);
  } while (v !== 0);
  return Buffer.from(bytes);
}

export function readVarInt(
  buffer: Buffer,
  offset = 0,
): { value: number; size: number } {
  let value = 0;
  let size = 0;
  let byte: number;
  do {
    if (offset + size >= buffer.length) {
      throw new Error('Incomplete VarInt: buffer too short');
    }
    byte = buffer[offset + size];
    value |= (byte & 0x7f) << (7 * size);
    size += 1;
    if (size > 5) {
      throw new Error('VarInt too long (max 5 bytes)');
    }
  } while ((byte & 0x80) !== 0);
  return { value, size };
}

function writeString(str: string): Buffer {
  const strBuf = Buffer.from(str, 'utf8');
  return Buffer.concat([writeVarInt(strBuf.length), strBuf]);
}

// Prefixes a packet body with its total length as a VarInt.
function framePacket(body: Buffer): Buffer {
  return Buffer.concat([writeVarInt(body.length), body]);
}

// ---------------------------------------------------------------------------
// Outgoing packets.
// ---------------------------------------------------------------------------

export function buildHandshakePacket(host: string, port: number): Buffer {
  const portBuf = Buffer.alloc(2);
  portBuf.writeUInt16BE(port & 0xffff, 0);
  const body = Buffer.concat([
    writeVarInt(0x00), // Handshake packet id
    writeVarInt(PROTOCOL_VERSION),
    writeString(host),
    portBuf,
    writeVarInt(1), // Next state = 1 (status)
  ]);
  return framePacket(body);
}

export function buildStatusRequestPacket(): Buffer {
  return framePacket(writeVarInt(0x00)); // Packet id 0x00, empty body
}

export function buildPingPacket(payload: bigint): Buffer {
  const body = Buffer.alloc(9);
  body.writeUInt8(0x01, 0); // Ping packet id
  body.writeBigInt64BE(payload, 1);
  return framePacket(body);
}

// ---------------------------------------------------------------------------
// Response decoding — pure functions, testable without a socket.
// ---------------------------------------------------------------------------

/**
 * Tries to decode a complete Status Response packet from the accumulated
 * buffer. Returns `null` when the packet has not been fully received yet (wait
 * for more socket data). Throws if the JSON is invalid.
 */
export function tryDecodeStatusResponse(buffer: Buffer): RawServerStatus | null {
  let outerLen: { value: number; size: number };
  try {
    outerLen = readVarInt(buffer, 0);
  } catch {
    return null; // even the length VarInt is incomplete
  }
  const packetLength = outerLen.value;
  let offset = outerLen.size;
  // The full packet is present once `packetLength` bytes follow the length prefix.
  if (buffer.length - offset < packetLength) {
    return null;
  }
  // Packet id (0x00 for Status Response).
  const idRes = readVarInt(buffer, offset);
  offset += idRes.size;
  // JSON string length.
  const jsonLen = readVarInt(buffer, offset);
  offset += jsonLen.size;
  const jsonBytes = buffer.subarray(offset, offset + jsonLen.value);
  return JSON.parse(jsonBytes.toString('utf8')) as RawServerStatus;
}

// True as soon as a complete packet (whatever its content) is in the buffer —
// used to detect the Pong.
export function isCompletePacket(buffer: Buffer): boolean {
  try {
    const { value, size } = readVarInt(buffer, 0);
    return buffer.length - size >= value;
  } catch {
    return false;
  }
}

function stripColorCodes(s: string): string {
  // Minecraft codes: § followed by a colour or style character.
  return s.replace(/§[0-9a-fk-or]/gi, '');
}

/**
 * Flattens the `description` (MOTD) to plain text. It can be a plain string, a
 * chat component `{ text, extra: [...] }`, or any nesting of both. Colour codes
 * are removed and whitespace is normalised.
 */
export function flattenMotd(description: unknown): string | null {
  if (description == null) return null;

  const parts: string[] = [];
  const visit = (node: unknown): void => {
    if (node == null) return;
    if (typeof node === 'string') {
      parts.push(node);
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (typeof node === 'object') {
      const obj = node as Record<string, unknown>;
      if (typeof obj.text === 'string') parts.push(obj.text);
      if (Array.isArray(obj.extra)) obj.extra.forEach(visit);
    }
  };
  visit(description);

  const text = stripColorCodes(parts.join('')).replace(/\s+/g, ' ').trim();
  return text.length > 0 ? text : null;
}

export function mapStatus(
  raw: RawServerStatus | null,
  latencyMs: number | null,
  fetchedAt: string,
): ServerStatusDto {
  const online = raw?.players?.online;
  const max = raw?.players?.max;
  return {
    online: true,
    players: {
      online: typeof online === 'number' ? online : 0,
      max: typeof max === 'number' ? max : 0,
    },
    version: typeof raw?.version?.name === 'string' ? raw.version.name : null,
    motd: flattenMotd(raw?.description),
    latencyMs,
    fetchedAt,
  };
}

export function offlineStatus(fetchedAt: string): ServerStatusDto {
  return {
    online: false,
    players: { online: 0, max: 0 },
    version: null,
    motd: null,
    latencyMs: null,
    fetchedAt,
  };
}

// ---------------------------------------------------------------------------
// Real ping over a TCP socket. Never throws: returns an offline DTO on any
// error or timeout.
// ---------------------------------------------------------------------------

export function pingServer(
  host: string,
  port: number,
  timeoutMs = 3000,
): Promise<ServerStatusDto> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let buffer = Buffer.alloc(0);
    let statusReceived = false;
    let pendingRaw: RawServerStatus | null = null;
    let pingSentAt = 0;
    let settled = false;

    const now = () => new Date().toISOString();

    const finish = (dto: ServerStatusDto): void => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(dto);
    };

    // If the status arrived but the Pong never does (server ignores pings),
    // still return the status — latency unknown.
    const finishWithWhatWeHave = (): void => {
      if (statusReceived) {
        finish(mapStatus(pendingRaw, null, now()));
      } else {
        finish(offlineStatus(now()));
      }
    };

    socket.setTimeout(timeoutMs);
    socket.on('timeout', finishWithWhatWeHave);
    socket.on('error', finishWithWhatWeHave);
    socket.on('close', finishWithWhatWeHave);

    socket.connect(port, host, () => {
      socket.write(buildHandshakePacket(host, port));
      socket.write(buildStatusRequestPacket());
    });

    socket.on('data', (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);

      if (!statusReceived) {
        let raw: RawServerStatus | null;
        try {
          raw = tryDecodeStatusResponse(buffer);
        } catch {
          // Malformed JSON / unexpected response: treated as offline.
          finish(offlineStatus(now()));
          return;
        }
        if (raw === null) return; // incomplete packet, wait for more
        statusReceived = true;
        pendingRaw = raw;
        buffer = Buffer.alloc(0); // reset to read the Pong
        pingSentAt = Date.now();
        socket.write(buildPingPacket(BigInt(pingSentAt)));
        return;
      }

      // Pong phase: the first complete packet is our Pong.
      if (isCompletePacket(buffer)) {
        const latency = Date.now() - pingSentAt;
        finish(mapStatus(pendingRaw, latency, now()));
      }
    });
  });
}
