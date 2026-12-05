import { HttpException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';

/**
 * Refresh-token rotation families: a replay only revokes its own family, and a
 * normal refresh stays in the same family.
 */
describe('AuthService.refresh — session families', () => {
  const user = {
    id: 'u1',
    minecraftUuid: 'uuid',
    minecraftUsername: 'Notch',
    displayName: null,
    avatarUrl: null,
    role: 'PLAYER',
    banned: false,
    discordUserId: null,
    discordUsername: null,
    discordLinkedAt: null,
  } as never;
  let prisma: {
    session: {
      findUnique: jest.Mock;
      updateMany: jest.Mock;
      update: jest.Mock;
      create: jest.Mock;
    };
  };
  let service: AuthService;

  function storedSession(over: Record<string, unknown>) {
    prisma.session.findUnique.mockResolvedValue({
      id: 's1',
      userId: 'u1',
      familyId: 'famA',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 3600_000),
      user,
      ...over,
    });
  }

  beforeEach(() => {
    prisma = {
      session: {
        findUnique: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: jest.fn().mockResolvedValue({}),
        create: jest.fn().mockResolvedValue({}),
      },
    };
    const jwt = { signAsync: jest.fn().mockResolvedValue('jwt') };
    const config = { get: jest.fn((_k: string, d: unknown) => d) };
    service = new AuthService(
      prisma as never,
      jwt as never,
      config as never,
      {} as never,
    );
  });

  it('unknown token: 401', async () => {
    prisma.session.findUnique.mockResolvedValue(null);
    await expect(service.refresh('x'.repeat(30), {})).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('replay: only revokes the token family', async () => {
    storedSession({ revokedAt: new Date() });
    await expect(service.refresh('x'.repeat(30), {})).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(prisma.session.updateMany).toHaveBeenCalledWith({
      where: { userId: 'u1', revokedAt: null, familyId: 'famA' },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('normal refresh: revokes the old session and stays in the same family', async () => {
    storedSession({});
    const res = await service.refresh('x'.repeat(30), {});
    expect(prisma.session.update).toHaveBeenCalledWith({
      where: { id: 's1' },
      data: { revokedAt: expect.any(Date) },
    });
    expect(prisma.session.create.mock.calls[0][0].data.familyId).toBe('famA');
    expect(res).toMatchObject({
      accessToken: 'jwt',
      user: { id: 'u1', role: 'PLAYER', discord: null },
    });
    expect(typeof res.refreshToken).toBe('string');
  });

  it('session without a family: the family becomes its id', async () => {
    storedSession({ familyId: null });
    await service.refresh('x'.repeat(30), {});
    expect(prisma.session.create.mock.calls[0][0].data.familyId).toBe('s1');
  });

  it('expired token: 401', async () => {
    storedSession({ expiresAt: new Date(Date.now() - 1000) });
    await expect(service.refresh('x'.repeat(30), {})).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(prisma.session.create).not.toHaveBeenCalled();
  });

  it('banned user: 403', async () => {
    storedSession({ user: { ...(user as object), banned: true } });
    await expect(service.refresh('x'.repeat(30), {})).rejects.toBeInstanceOf(
      HttpException,
    );
    expect(prisma.session.create).not.toHaveBeenCalled();
  });
});
