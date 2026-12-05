import { NotFoundException } from '@nestjs/common';
import { ManifestService } from './manifest.service';

describe('ManifestService.getCurrent', () => {
  it('returns the stored, signed timestamps untouched', async () => {
    const issuedAt = new Date('2026-12-01T10:00:00.000Z');
    const expiresAt = new Date('2026-12-31T10:00:00.000Z');
    const files = [
      { path: 'mods/a.jar', sha256: 'a'.repeat(64), size: 1, url: 'https://x/a.jar', required: true },
    ];
    const prisma = {
      manifest: {
        findFirst: jest.fn().mockResolvedValue({
          version: '0.1.0',
          minecraftVersion: '1.21.1',
          minLauncherVersion: '0.1.0',
          issuedAt,
          expiresAt,
          files,
          signature: 'sig',
        }),
      },
    };
    const res = await new ManifestService(prisma as never).getCurrent();
    expect(res).toEqual({
      version: '0.1.0',
      minecraftVersion: '1.21.1',
      issuedAt: '2026-12-01T10:00:00.000Z',
      expiresAt: '2026-12-31T10:00:00.000Z',
      minLauncherVersion: '0.1.0',
      files,
      signature: 'sig',
    });
  });

  it('404 when nothing is published', async () => {
    const prisma = { manifest: { findFirst: jest.fn().mockResolvedValue(null) } };
    await expect(new ManifestService(prisma as never).getCurrent()).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
