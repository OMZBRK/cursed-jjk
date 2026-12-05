import { applyUpdate, requestFullVerify, type UpdateStatus } from "../../lib/launcher";

// "Repair game files" (Settings › Game › Integrity).
//
// Two parts:
//  1. Base Minecraft (Java, libraries, assets, Fabric): `launcher_repair`
//     clears the verification markers (<game_dir>/.cf-verify/, see
//     mojang::force_full_verify); the next "Play" then re-verifies every
//     hash and re-downloads anything damaged.
//  2. Cursed Floors modpack: `launcher_apply_update` recomputes the plan
//     (SHA-256 of every mod, always full) and immediately re-downloads
//     missing or corrupt files, purging orphans and leftovers.

export type RepairResult = {
  /** Modpack resync result (undefined outside Tauri). */
  status: UpdateStatus | undefined;
  /** True: Minecraft will be fully re-verified on the next "Play". */
  fullVerify: boolean;
};

export async function repairGameFiles(): Promise<RepairResult> {
  await requestFullVerify();
  const status = await applyUpdate();
  return { status, fullVerify: true };
}
