// Visual helpers for the Mods page. Real data comes from listMods()
// (lib/launcher.ts), which returns the actual contents of the `mods/`
// folder (parsed fabric.mod.json). This file only provides:
//   - a deterministic colour palette for icons (modId hash)
//   - display-name helpers
//
// No mock data: what the page shows is what's actually in mods/.

const ICON_PALETTE = [
  "#c42a22", // accent
  "#8b5cf6", // violet
  "#16a34a", // green
  "#f59e0b", // gold
  "#ef4444", // red
  "#d97757", // orange-brown
  "#06b6d4", // cyan
  "#ec4899", // pink
];

/**
 * Deterministic djb2 hash → index into ICON_PALETTE.
 * Gives each mod a stable colour based on its modId/fileName without
 * storing it.
 */
export function colorForMod(seed: string): string {
  let h = 5381;
  for (let i = 0; i < seed.length; i++) {
    h = ((h << 5) + h + seed.charCodeAt(i)) | 0;
  }
  const idx = (h >>> 0) % ICON_PALETTE.length;
  return ICON_PALETTE[idx] as string;
}

/** Formats a byte count as human-readable KB / MB. */
export function formatModSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** 2-letter initials from the display name. */
export function modInitials(name: string): string {
  return name.slice(0, 2).toUpperCase();
}
