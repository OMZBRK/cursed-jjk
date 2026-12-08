import { invoke } from "./tauri";

// ──────────────────────────────────────────────────────
// Patch notes
// ──────────────────────────────────────────────────────

export type PatchNoteSummary = {
  id: string;
  version: string;
  title: string;
  thumbnail: string | null;
  pinned: boolean;
  publishedAt: string;
  excerpt: string;
};

export type PatchNoteListResponse = {
  items: PatchNoteSummary[];
  total: number;
};

export type PatchNoteDetail = PatchNoteSummary & { content: string };

export async function fetchPatchnotes(
  page = 1,
  size = 10,
): Promise<PatchNoteListResponse> {
  return invoke<PatchNoteListResponse>("patchnotes_list", { page, size });
}

export async function fetchPatchnote(id: string): Promise<PatchNoteDetail> {
  return invoke<PatchNoteDetail>("patchnotes_detail", { id });
}

// ──────────────────────────────────────────────────────
// Rules
// ──────────────────────────────────────────────────────

export type RulesDocument = {
  version: string;
  content: string;
  publishedAt: string;
};

export async function fetchRules(): Promise<RulesDocument> {
  return invoke<RulesDocument>("rules_current");
}


// ──────────────────────────────────────────────────────
// Server status
// ──────────────────────────────────────────────────────

export type ServerStatus = {
  online: boolean;
  players: { online: number; max: number };
  version: string | null;
  motd: string | null;
  latencyMs: number | null;
  fetchedAt: string;
};

export async function fetchServerStatus(): Promise<ServerStatus> {
  return invoke<ServerStatus>("server_status");
}


// ──────────────────────────────────────────────────────
// Community: official Discord
// ──────────────────────────────────────────────────────

/**
 * Official Discord invite, set at build time with VITE_DISCORD_INVITE_URL.
 * Empty until the Content & Community role creates the server: the card then
 * says the Discord opens soon instead of linking nowhere.
 */
export const DISCORD_INVITE_URL: string = import.meta.env.VITE_DISCORD_INVITE_URL ?? "";
