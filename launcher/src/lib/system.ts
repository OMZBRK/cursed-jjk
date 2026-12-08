import { invoke } from "./tauri";

export type SystemSpecs = {
  totalRamMb: number;
  freeRamMb: number;
  cpuBrand: string;
  cpuCores: number;
  osName: string;
  /** Recommended JVM RAM: 4 GB, lowered to (system RAM − 2 GB) on small
   *  machines, never below 2 GB (hardware/mod.rs). */
  recommendedRamMb: number;
  /** Max JVM RAM: system RAM − 2 GB (2 GB floor). At launch, a higher
   *  choice is clamped to this value. */
  maxRamMb: number;
};

export async function getSystemSpecs(): Promise<SystemSpecs> {
  return invoke<SystemSpecs>("system_specs_get");
}
