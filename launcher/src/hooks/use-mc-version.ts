import { useEffect, useState } from "react";
import { getGameInfo } from "../lib/launcher";

// Minecraft version targeted by the launcher (CURSED_MC_VERSION in Rust),
// read once per session via launcher_game_info.
// Fallback = game.rs default until the IPC answers.
const FALLBACK = "26.3";
let cached: Promise<string> | null = null;

export function useMcVersion(): string {
  const [version, setVersion] = useState(FALLBACK);
  useEffect(() => {
    cached ??= getGameInfo()
      .then((g) => g?.mcVersion || FALLBACK)
      .catch(() => {
        cached = null;
        return FALLBACK;
      });
    let alive = true;
    void cached.then((v) => alive && setVersion(v));
    return () => {
      alive = false;
    };
  }, []);
  return version;
}
