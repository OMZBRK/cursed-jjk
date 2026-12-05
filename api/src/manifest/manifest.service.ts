import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface ManifestFile {
  path: string;
  sha256: string;
  size: number;
  url: string;
  required: boolean;
}

/** Mirrors the launcher's `SignedManifest` (launcher/src-tauri/src/manifest/mod.rs). */
export interface SignedManifestResponse {
  version: string;
  minecraftVersion: string;
  issuedAt: string;
  expiresAt: string;
  minLauncherVersion: string;
  files: ManifestFile[];
  signature: string;
}

@Injectable()
export class ManifestService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Returns the current manifest (the most recent `isCurrent=true`). `files`
   * is stored as JSONB and returned as-is, never re-signed by the API: the
   * signature is computed once, offline, when the manifest is signed.
   */
  async getCurrent(): Promise<SignedManifestResponse> {
    const manifest = await this.prisma.manifest.findFirst({
      where: { isCurrent: true },
      orderBy: { publishedAt: 'desc' },
    });

    if (!manifest) {
      throw new NotFoundException('No manifest has been published yet.');
    }

    const files = manifest.files as unknown as ManifestFile[];

    // Must be identical to what was signed: issuedAt / expiresAt are the
    // stored, signed values (never rebuilt from "now"), otherwise the
    // launcher's signature check fails.
    return {
      version: manifest.version,
      minecraftVersion: manifest.minecraftVersion,
      issuedAt: manifest.issuedAt.toISOString(),
      expiresAt: manifest.expiresAt.toISOString(),
      minLauncherVersion: manifest.minLauncherVersion,
      files,
      signature: manifest.signature,
    };
  }
}
