/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Official Discord invite shown on the home page and the footer. */
  readonly VITE_DISCORD_INVITE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
