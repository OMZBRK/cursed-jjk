import { motion } from "framer-motion";
import { AlertTriangle } from "lucide-react";
import type { ModEntry } from "../../lib/launcher";
import { colorForMod, formatModSize, modInitials } from "../../lib/mods-mock";

type Props = {
  mod: ModEntry;
};

// Card for one installed mod. Read-only: enable/disable toggles have no
// backend (the server enforces the manifest, a mod can't be skipped on the
// fly). Shows: icon (gradient from modId hash) + name + version + size +
// REQUIRED/INCOMPATIBLE badge.
export function ModCard({ mod }: Props) {
  const displayName = mod.modId ?? mod.fileName.replace(/\.jar$/i, "");
  const color = colorForMod(mod.modId ?? mod.fileName);
  const incompatible = mod.incompatibleWithTarget;

  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ type: "spring", stiffness: 360, damping: 26 }}
      data-incompatible={incompatible || undefined}
      className="cf-mod-card"
    >
      <div
        className="cf-mod-icon"
        style={{
          background: `linear-gradient(135deg, ${color}, ${color}55)`,
        }}
      >
        <span>{modInitials(displayName)}</span>
      </div>
      <div className="cf-mod-body">
        <div className="cf-mod-name">
          {displayName}
          {mod.modVersion && (
            <span className="cf-mod-version"> · v{mod.modVersion}</span>
          )}
        </div>
        <div className="cf-mod-desc">
          {mod.fileName} · {formatModSize(mod.sizeBytes)}
          {mod.minecraftConstraint && ` · MC ${mod.minecraftConstraint}`}
        </div>
      </div>
      <div className="cf-mod-right">
        {incompatible ? (
          <span
            data-incompatible
            className="cf-mod-badge"
            title="Incompatible with the target Minecraft version; will be removed on next launch"
          >
            <AlertTriangle className="h-3 w-3" />
            INCOMPATIBLE
          </span>
        ) : (
          <span
            data-required
            className="cf-mod-badge"
            title="Provided by the server via the signed manifest; required to join"
          >
            REQUIRED
          </span>
        )}
      </div>
    </motion.div>
  );
}
