import { BadRequestException, ForbiddenException, Logger } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import {
  parseServerAddresses,
  PlayService,
  type PlayTokenPayload,
} from './play.service';

const SECRET = 'test-secret-with-32-or-more-chars-ok!';

function sign(payload: object, key: string = SECRET): string {
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', key).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

describe('PlayService.issuePlayToken', () => {
  let prisma: { user: { findUnique: jest.Mock } };

  function service(env: Record<string, string | undefined> = {}): PlayService {
    const all: Record<string, string | undefined> = {
      CURSED_PLAY_TOKEN_SECRET: SECRET,
      ...env,
    };
    const config = { get: jest.fn((k: string) => all[k]) };
    return new PlayService(config as never, prisma as never);
  }

  /** Decodes the token after checking its HMAC signature. */
  function decode(token: string): PlayTokenPayload {
    const [payloadB64, sigB64] = token.split('.');
    const expected = createHmac('sha256', SECRET)
      .update(payloadB64)
      .digest('base64url');
    expect(sigB64).toBe(expected);
    return JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8'),
    ) as PlayTokenPayload;
  }

  function account(over: Record<string, unknown> = {}) {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      minecraftUuid: '069a79f4-44e9-4726-a5be-fca90e38aaf5',
      minecraftUsername: 'Notch',
      banned: false,
      ...over,
    });
  }

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    prisma = { user: { findUnique: jest.fn() } };
  });

  afterEach(() => jest.restoreAllMocks());

  it('refuses to start without a long enough secret', () => {
    expect(() => service({ CURSED_PLAY_TOKEN_SECRET: 'short' })).toThrow(
      'CURSED_PLAY_TOKEN_SECRET',
    );
  });

  it('any authenticated account: play scope, default server aud, 5 min TTL', async () => {
    account();
    const res = await service({ CURSED_SERVER_ID: 'prod' }).issuePlayToken('u1');
    const payload = decode(res.playToken);
    expect(payload).toMatchObject({
      sub: 'u1',
      mcUuid: '069a79f4-44e9-4726-a5be-fca90e38aaf5',
      mcUsername: 'Notch',
      scope: 'play',
      aud: 'prod',
    });
    expect(payload.exp - payload.iat).toBe(300);
    expect(res).toMatchObject({ scope: 'play', aud: 'prod', adresse: null });
    expect(new Date(res.expiresAt).getTime()).toBe(payload.exp * 1000);
  });

  it('CURSED_SERVER_ADDRESSES: address of the target server is returned', async () => {
    account();
    const env = {
      CURSED_SERVER_ID: 'dev',
      CURSED_SERVER_IDS: 'prod,dev',
      CURSED_SERVER_ADDRESSES: 'dev=dev.example.test:25606, prod=play.example.test:27106',
    };
    expect(await service(env).issuePlayToken('u1')).toMatchObject({
      aud: 'dev',
      adresse: { host: 'dev.example.test', port: 25606 },
    });
    expect(await service(env).issuePlayToken('u1', 'prod')).toMatchObject({
      aud: 'prod',
      adresse: { host: 'play.example.test', port: 27106 },
    });
  });

  it('without CURSED_SERVER_ID: no aud', async () => {
    account();
    const res = await service().issuePlayToken('u1');
    expect('aud' in decode(res.playToken)).toBe(false);
    expect(res.aud).toBeNull();
  });

  it('known requested server: aud = that server', async () => {
    account();
    const res = await service({
      CURSED_SERVER_ID: 'prod',
      CURSED_SERVER_IDS: 'prod, dev',
    }).issuePlayToken('u1', 'dev');
    expect(decode(res.playToken).aud).toBe('dev');
  });

  it('unknown requested server: 400', async () => {
    account();
    await expect(
      service({
        CURSED_SERVER_ID: 'prod',
        CURSED_SERVER_IDS: 'dev',
      }).issuePlayToken('u1', 'build'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('requested server but the API knows none: no aud', async () => {
    account();
    const res = await service().issuePlayToken('u1', 'dev');
    expect(res.aud).toBeNull();
  });

  it('invalid server id in the environment: ignored', async () => {
    account();
    const res = await service({ CURSED_SERVER_ID: 'Prod Server' }).issuePlayToken(
      'u1',
    );
    expect(res.aud).toBeNull();
  });

  it('banned account: 403', async () => {
    account({ banned: true });
    await expect(service().issuePlayToken('u1')).rejects.toThrow('banned');
  });

  it('unknown account: 403', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service().issuePlayToken('u1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('verifyPlayToken: accepts its own tokens, rejects tampering and expiry', async () => {
    account();
    const svc = service({ CURSED_SERVER_ID: 'prod' });
    const { playToken } = await svc.issuePlayToken('u1');
    expect(svc.verifyPlayToken(playToken)).toMatchObject({ sub: 'u1' });

    const now = Math.floor(Date.now() / 1000);
    const base = { sub: 'u1', mcUuid: 'x', mcUsername: 'Notch', iat: now };
    expect(svc.verifyPlayToken(sign({ ...base, exp: now + 60 }))).toMatchObject({
      sub: 'u1',
    });
    expect(svc.verifyPlayToken(sign({ ...base, exp: now - 1 }))).toBeNull();
    expect(
      svc.verifyPlayToken(sign({ ...base, exp: now + 60 }, 'another-secret-of-32-chars-minimum!!')),
    ).toBeNull();
    expect(svc.verifyPlayToken('not-a-token')).toBeNull();
  });

  it('signed payload that is not an object: rejected without throwing', () => {
    const payloadB64 = Buffer.from('null').toString('base64url');
    const sig = createHmac('sha256', SECRET).update(payloadB64).digest('base64url');
    expect(service().verifyPlayToken(`${payloadB64}.${sig}`)).toBeNull();
  });
});

describe('parseServerAddresses', () => {
  it('reads id=host:port, ignores and reports the rest', () => {
    const r = parseServerAddresses('dev=a.b:25606,bad,prod=c:99999,Build=x:1');
    expect([...r.addresses.entries()]).toEqual([
      ['dev', { host: 'a.b', port: 25606 }],
    ]);
    expect(r.warnings).toHaveLength(3);
  });

  it('empty: no address', () => {
    expect(parseServerAddresses(undefined).addresses.size).toBe(0);
  });
});
