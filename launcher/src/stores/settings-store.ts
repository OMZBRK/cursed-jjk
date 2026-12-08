import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

// UI-only preferences persisted on the frontend (localStorage).
//
// Why not in Rust (lib/prefs.ts → prefs_get/set)?
//   - prefs.ts (ramMb, resolution, autoConnect, discordRPC, language) is
//     CONSUMED by Rust when launching the game, so it must persist there.
//   - The prefs below (audio, perf, notif) have no game-launch consumer yet;
//     they only remember the user's choice between launcher sessions.
//
// TODO(prefs-rust): once the client mod / game launcher consumes audio
// volumes (passed to the JVM via -Dorg.lwjgl.openal.volume=X) or perf
// options (fps cap), move these fields to prefs.ts in Rust and drop this store.

export type PerfPrefs = {
  autoRenderDistance: boolean;
  fpsMax: number; // 30..240, 240 = unlimited
  vsync: boolean;
  lowSpecMode: boolean;
};

export type AudioPrefs = {
  master: number; // 0..100
  music: number;
  sfx: number;
  voice: number;
  muteOnBlur: boolean;
  // ─────────── In-game music (mod broadcast) ───────────
  // Independent from the vanilla Music slider: the soundtrack plays through
  // OpenAL with SOURCE_RELATIVE for fine distance attenuation, so it does not
  // follow Minecraft's "Music" volume.
  ostVolume: number; // 0..100, applied to the mod's global gain
  ostEnabled: boolean; // global toggle: if false, the mod skips every zone
};

export type NotifChannel = "push" | "email" | "both";

export type NotifPrefs = {
  ticketsEnabled: boolean;
  patchEnabled: boolean;
  eventsEnabled: boolean;
};

// Launcher display font — purely cosmetic.
//   - "default": current font (Inter).
//   - "arcade" : ArcadePix (the in-game main menu font). ASCII-only, so it is
//     applied via a CSS STACK (ArcadePix -> Inter) so non-ASCII glyphs fall
//     back cleanly to Inter (see globals.css).
export type FontChoice = "default" | "arcade";

export type UiPrefs = {
  font: FontChoice;
};

type SettingsState = {
  perf: PerfPrefs;
  audio: AudioPrefs;
  notif: NotifPrefs;
  ui: UiPrefs;
  setPerf: <K extends keyof PerfPrefs>(key: K, value: PerfPrefs[K]) => void;
  setAudio: <K extends keyof AudioPrefs>(key: K, value: AudioPrefs[K]) => void;
  setNotif: <K extends keyof NotifPrefs>(key: K, value: NotifPrefs[K]) => void;
  setUi: <K extends keyof UiPrefs>(key: K, value: UiPrefs[K]) => void;
};

const DEFAULTS: Pick<SettingsState, "perf" | "audio" | "notif" | "ui"> = {
  perf: {
    autoRenderDistance: true,
    fpsMax: 144,
    vsync: false,
    lowSpecMode: false,
  },
  audio: {
    master: 80,
    music: 50,
    sfx: 70,
    voice: 85,
    muteOnBlur: true,
    ostVolume: 70,
    ostEnabled: true,
  },
  notif: {
    ticketsEnabled: true,
    patchEnabled: true,
    eventsEnabled: false,
  },
  ui: {
    font: "default",
  },
};

// Overlay persisted values on the defaults, keeping only keys that exist in
// the defaults (unknown/legacy keys are ignored).
function pickKnown<T extends object>(defaults: T, persisted: object | undefined): T {
  const out = { ...defaults };
  if (persisted && typeof persisted === "object") {
    for (const key of Object.keys(defaults) as (keyof T)[]) {
      const v = (persisted as Partial<T>)[key];
      if (v !== undefined && typeof v === typeof defaults[key]) out[key] = v as T[keyof T];
    }
  }
  return out;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      setPerf: (key, value) =>
        set((s) => ({ perf: { ...s.perf, [key]: value } })),
      setAudio: (key, value) =>
        set((s) => ({ audio: { ...s.audio, [key]: value } })),
      setNotif: (key, value) =>
        set((s) => ({ notif: { ...s.notif, [key]: value } })),
      setUi: (key, value) =>
        set((s) => ({ ui: { ...s.ui, [key]: value } })),
    }),
    {
      name: "cursed:settings",
      storage: createJSONStorage(() => localStorage),
      version: 4,
      // Only persist the data slices, never the setters.
      partialize: (s) => ({ perf: s.perf, audio: s.audio, notif: s.notif, ui: s.ui }),
      // Fill fields missing from older persisted states with DEFAULTS (avoids
      // NaN sliders) and drop keys that no longer exist (e.g. notification
      // settings removed in v4).
      migrate: (persisted: unknown, _version: number) => {
        const p = (persisted ?? {}) as Partial<Record<keyof typeof DEFAULTS, object>>;
        return {
          perf: pickKnown(DEFAULTS.perf, p.perf),
          audio: pickKnown(DEFAULTS.audio, p.audio),
          notif: pickKnown(DEFAULTS.notif, p.notif),
          ui: pickKnown(DEFAULTS.ui, p.ui),
        } as SettingsState;
      },
    },
  ),
);
