import { create } from "zustand";
import { Store } from "@tauri-apps/plugin-store";
import type { SavedAccount } from "../lib/types";

export type DiscordLinkage = {
  userId: string;
  username: string;
  linkedAt: string;
};

export type LauncherUser = {
  id: string;
  minecraftUuid: string;
  minecraftUsername: string;
  displayName: string | null;
  avatarUrl: string | null;
  role: "PLAYER" | "STAFF" | "ADMIN";
  discord: DiscordLinkage | null;
};

// JSON persistence of the account list (login screen carousel).
// No secrets here — only pseudo + uuid + lastSeen + seed.
// Refresh tokens live in the OS keyring, keyed by UUID via the
// {get,set,delete}_*_for() functions in storage/secrets.rs (Rust).
const SAVED_ACCOUNTS_FILE = "saved-accounts.json";
const STORE_KEY = "accounts";

async function getStore(): Promise<Store> {
  return await Store.load(SAVED_ACCOUNTS_FILE);
}

type AuthState = {
  user: LauncherUser | null;
  isAuthenticated: boolean;
  isResuming: boolean;
  isLoading: boolean;
  error: string | null;
  savedAccounts: SavedAccount[];
  /** DEV only: lets you in without a linked Discord account (dev login
   *  without Discord OAuth configured). Never true in release builds. */
  discordGateSkipped: boolean;
  setDiscordGateSkipped: (v: boolean) => void;
  setSession: (session: { user: LauncherUser } | null) => void;
  setUser: (user: LauncherUser) => void;
  setResuming: (v: boolean) => void;
  setLoading: (v: boolean) => void;
  setError: (message: string | null) => void;
  loadSavedAccounts: () => Promise<void>;
  addSavedAccount: (account: SavedAccount) => Promise<void>;
  removeSavedAccount: (pseudo: string) => Promise<void>;
};

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isResuming: true,
  isLoading: false,
  error: null,
  savedAccounts: [],
  discordGateSkipped: false,
  setDiscordGateSkipped: (discordGateSkipped) =>
    set({ discordGateSkipped: import.meta.env.DEV && discordGateSkipped }),
  setSession: (session) =>
    set({
      user: session?.user ?? null,
      isAuthenticated: !!session,
    }),
  setUser: (user) => set({ user }),
  setResuming: (isResuming) => set({ isResuming }),
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
  loadSavedAccounts: async () => {
    const store = await getStore();
    const raw = await store.get<SavedAccount[]>(STORE_KEY);
    set({ savedAccounts: raw ?? [] });
  },
  addSavedAccount: async (account) => {
    // Dedupe by username. The account just used moves to the top
    // (most-recent-first).
    const next = [
      account,
      ...get().savedAccounts.filter((a) => a.pseudo !== account.pseudo),
    ];
    const store = await getStore();
    await store.set(STORE_KEY, next);
    await store.save();
    set({ savedAccounts: next });
  },
  removeSavedAccount: async (pseudo) => {
    const next = get().savedAccounts.filter((a) => a.pseudo !== pseudo);
    const store = await getStore();
    await store.set(STORE_KEY, next);
    await store.save();
    set({ savedAccounts: next });
  },
}));
