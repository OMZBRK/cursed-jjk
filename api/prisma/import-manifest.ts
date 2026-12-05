import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';

/**
 * Imports a signed mods manifest (made with tools/manifest-signer) and makes
 * it the current one. The API only serves manifests: publishing is this
 * script, run by whoever holds the signing key.
 *
 *   pnpm --filter @cursed/api manifest:import <signed.json>
 *
 * issuedAt/expiresAt are stored exactly as signed: the launcher re-checks the
 * Ed25519 signature over them.
 */
type SignedManifest = {
  version: string;
  minecraftVersion: string;
  issuedAt: string;
  expiresAt: string;
  minLauncherVersion: string;
  files: unknown[];
  signature: string;
};

async function main(): Promise<void> {
  const path = process.argv[2];
  if (!path) throw new Error('usage: manifest:import <signed-manifest.json>');
  const m = JSON.parse(readFileSync(path, 'utf8')) as SignedManifest;
  for (const k of ['version', 'minecraftVersion', 'issuedAt', 'expiresAt', 'minLauncherVersion', 'signature'] as const) {
    if (typeof m[k] !== 'string' || !m[k]) throw new Error(`manifest field "${k}" missing`);
  }
  if (!Array.isArray(m.files)) throw new Error('manifest field "files" must be an array');
  if (!m.signature.startsWith('ed25519:')) throw new Error('manifest is not signed (expected "ed25519:<hex>")');

  const prisma = new PrismaClient();
  try {
    const data = {
      minecraftVersion: m.minecraftVersion,
      files: m.files as object[],
      signature: m.signature,
      minLauncherVersion: m.minLauncherVersion,
      issuedAt: new Date(m.issuedAt),
      expiresAt: new Date(m.expiresAt),
      isCurrent: true,
    };
    await prisma.$transaction([
      prisma.manifest.updateMany({ where: { isCurrent: true }, data: { isCurrent: false } }),
      prisma.manifest.upsert({ where: { version: m.version }, create: { version: m.version, ...data }, update: data }),
    ]);
    console.log(`manifest ${m.version} (MC ${m.minecraftVersion}, ${m.files.length} files) is now current`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
