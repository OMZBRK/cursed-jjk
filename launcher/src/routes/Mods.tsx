import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Boxes,
  Check,
  Cpu,
  Film,
  Eye,
  Hammer,
  Layers,
  Lock,
  Mic,
  Mountain,
  Package,
  Shirt,
  RefreshCw,
  Search,
  ShieldOff,
  Smile,
  Sparkles,
  X,
  ZoomIn,
} from "lucide-react";
import {
  listMods,
  listOptionalMods,
  purgeIncompatibleMods,
  setModPref,
  type ModEntry,
  type OptionalMod,
} from "../lib/launcher";
import { formatIpcError } from "../lib/errors";
import { useTauriEvent } from "../hooks/use-tauri-event";
import { ModCard } from "../components/mods/ModCard";
import { ModsTabs, type ModsTab } from "../components/mods/ModsTabs";
import { useAuthStore } from "../stores/auth-store";
import { useGameRunning } from "../stores/game-store";

const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]";

function formatMb(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return `${mb.toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MB`;
}

// Staff roles — in sync with is_staff_role() on the Rust side
// (launcher/game.rs). Used to hide staff-only optional mods (e.g. Axiom,
// a build tool) from regular players.
const STAFF_ROLES = ["STAFF", "ADMIN"];

// File prefixes of staff-only optional mods. DISPLAY filter only: Axiom
// can't break anything without server permissions, but we don't offer it
// to regular players.
const STAFF_ONLY_OPTIONAL_PREFIXES = ["Axiom"];

function isStaffOnlyOptional(filename: string): boolean {
  return STAFF_ONLY_OPTIONAL_PREFIXES.some((p) => filename.startsWith(p));
}

// Mods page wired to the launcher's real data (Rust listMods scans mods/
// and parses fabric.mod.json). Optional manifest mods (required:false, e.g.
// Distant Horizons) are listed separately via listOptionalMods() with an
// enable/disable toggle each (setModPref -> download or purge of the .jar on
// next launch). The user also sees the real state of installed mods and can
// purge incompatible ones.
//
// Lifecycle:
//   - mount → listMods() + listOptionalMods()
//   - mods:purged event (incompatible mods purged at launch, or orphans
//     removed by the file check) → re-fetch
//   - "Remove incompatible mods" click → purgeIncompatibleMods() then
//     re-fetch; refused by the backend during a game (button disabled).
export function Mods() {
  const [tab, setTab] = useState<ModsTab>("mods");
  const [query, setQuery] = useState("");
  const [mods, setMods] = useState<ModEntry[]>([]);
  const [optionals, setOptionals] = useState<OptionalMod[]>([]);
  const [loading, setLoading] = useState(true);
  // mods/ read error (blocks the list) and action errors (purge, optional
  // toggle) are shown separately: the former's "Retry" re-reads the folder.
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [purging, setPurging] = useState(false);
  const [togglingFile, setTogglingFile] = useState<string | null>(null);
  const [optionalsError, setOptionalsError] = useState<string | null>(null);
  const user = useAuthStore((s) => s.user);
  const isStaff = !!user && STAFF_ROLES.includes(user.role);
  const gameRunning = useGameRunning();

  const refreshSeq = useRef(0);
  const refresh = useCallback(async () => {
    const seq = ++refreshSeq.current;
    setLoading(true);
    setError(null);
    try {
      // listOptionalMods can fail (session, network: it reads the server
      // manifest). Tolerated: installed mods stay listed, the optional
      // section shows the real cause.
      let optError: unknown = null;
      const [list, opt] = await Promise.all([
        listMods(),
        listOptionalMods().catch((e: unknown) => {
          optError = e ?? "unknown error";
          return null;
        }),
      ]);
      if (seq !== refreshSeq.current) return;
      setMods(Array.isArray(list) ? list : []);
      // Transient failure (slow API, token refreshing): keep the last known
      // list instead of hiding the section.
      if (opt) {
        setOptionals(opt);
        setOptionalsError(null);
      } else if (optError) {
        setOptionalsError(
          formatIpcError(optError, "Couldn't fetch optional mods from the server"),
        );
      }
    } catch (err) {
      if (seq !== refreshSeq.current) return;
      setError(formatIpcError(err, "Couldn't read the mods folder"));
    } finally {
      if (seq === refreshSeq.current) setLoading(false);
    }
  }, []);

  async function handleToggleOptional(filename: string, nextEnabled: boolean) {
    setTogglingFile(filename);
    setActionError(null);
    // Optimistic update: flip the value right away.
    setOptionals((prev) =>
      prev.map((m) => (m.filename === filename ? { ...m, enabled: nextEnabled } : m)),
    );
    try {
      await setModPref(filename, nextEnabled);
      // No immediate re-fetch: the effect (download/purge) only applies on
      // the next "Play". Local state matches the persisted pref.
    } catch (err) {
      // Roll back the optimistic update and surface the error.
      setOptionals((prev) =>
        prev.map((m) => (m.filename === filename ? { ...m, enabled: !nextEnabled } : m)),
      );
      const label = lookupModMeta(filename).label;
      setActionError(
        formatIpcError(err, `Couldn't ${nextEnabled ? "enable" : "disable"} ${label}`),
      );
    } finally {
      setTogglingFile(null);
    }
  }

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Rust purged mods (at launch or during the check) → refresh the list.
  // The global toast (DiagnosticToast) already notifies.
  useTauriEvent("mods:purged", () => void refresh());

  async function handlePurge() {
    setPurging(true);
    setActionError(null);
    setNotice(null);
    try {
      const removed = await purgeIncompatibleMods();
      // The backend returns file names; legacy paths are tolerated.
      const names = (Array.isArray(removed) ? removed : []).map(
        (p) => p.split(/[\\/]/).pop() ?? p,
      );
      const s = names.length === 1 ? "" : "s";
      setNotice(
        names.length === 0
          ? "No incompatible mods to remove."
          : `${names.length} mod${s} removed: ${names.join(", ")}.`,
      );
      await refresh();
    } catch (err) {
      setActionError(formatIpcError(err, "Couldn't remove incompatible mods"));
    } finally {
      setPurging(false);
    }
  }

  const filteredMods = useMemo(() => {
    if (!query) return mods;
    const q = query.toLowerCase();
    return mods.filter((m) => {
      const name = (m.modId ?? m.fileName).toLowerCase();
      return name.includes(q) || m.fileName.toLowerCase().includes(q);
    });
  }, [mods, query]);

  // Staff-only optional mods (Axiom) are only offered to staff.
  const visibleOptionals = useMemo(
    () => (isStaff ? optionals : optionals.filter((m) => !isStaffOnlyOptional(m.filename))),
    [optionals, isStaff],
  );

  const incompatibleCount = mods.filter((m) => m.incompatibleWithTarget).length;
  const totalSizeBytes = mods.reduce((acc, m) => acc + m.sizeBytes, 0);

  return (
    <div className="cf-mods-page cf-radial-bg-strong cf-pattern-overlay">
      <div className="cf-mods-scroll">
        <header className="cf-page-header">
          <div>
            <div className="cf-page-kicker">CURSED FLOORS — CLIENT</div>
            <h1 className="cf-page-title">Mods</h1>
            <p className="cf-page-sub">
              Fabric mods installed in the launcher's <code>mods/</code> folder.
              The list comes from the server's signed manifest — on next launch,
              missing mods are downloaded and incompatible ones removed
              automatically.
            </p>
          </div>
          <div className="cf-page-header-side">
            <div className="cf-mods-search">
              <Search className="h-3.5 w-3.5" />
              <input
                type="text"
                placeholder="Search mods…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search mods"
              />
            </div>
          </div>
        </header>

        <div className="cf-mods-body">
          <ModsTabs
            active={tab}
            modsCount={mods.length}
            shadersCount={0}
            packsCount={1}
            onChange={setTab}
          />

          <div className="cf-mods-main">
            <AnimatePresence mode="wait">
              {tab === "mods" && (
                <motion.div
                  key="mods"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="cf-mods-main-inner"
                >
                  {error && (
                    <div className="cf-mods-error" role="alert">
                      <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                      <span className="min-w-0 flex-1 leading-relaxed">{error}</span>
                      <button
                        type="button"
                        onClick={() => void refresh()}
                        disabled={loading}
                        className={`cf-mods-reset-btn flex-shrink-0 ${FOCUS_RING}`}
                      >
                        <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
                        Retry
                      </button>
                    </div>
                  )}
                  {actionError && (
                    <div className={`cf-mods-error ${error ? "mt-2" : ""}`} role="alert">
                      <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                      <span className="min-w-0 flex-1 leading-relaxed">{actionError}</span>
                      <button
                        type="button"
                        onClick={() => setActionError(null)}
                        aria-label="Dismiss error"
                        className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded opacity-70 hover:opacity-100 ${FOCUS_RING}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                  {notice && (
                    <div
                      role="status"
                      className={`flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-success)]/40 bg-[var(--color-success-soft)]/50 px-3 py-2.5 text-xs text-[var(--color-foreground)] ${error || actionError ? "mt-2" : ""}`}
                    >
                      <Check className="h-4 w-4 flex-shrink-0 text-[var(--color-success)]" />
                      <span className="min-w-0 flex-1 break-words leading-relaxed">{notice}</span>
                      <button
                        type="button"
                        onClick={() => setNotice(null)}
                        aria-label="Dismiss"
                        className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded text-[var(--color-foreground-muted)] hover:text-[var(--color-foreground)] ${FOCUS_RING}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                  {loading && mods.length === 0 && !error ? (
                    <div className="cf-mods-loading">
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>Loading installed mods…</span>
                    </div>
                  ) : filteredMods.length === 0 && mods.length === 0 ? (
                    error ? null : <ModsEmpty />
                  ) : filteredMods.length === 0 ? (
                    <div className="cf-mods-empty-filter">
                      No mods match “{query}”.{" "}
                      <button
                        type="button"
                        onClick={() => setQuery("")}
                        className={`underline underline-offset-2 hover:text-[var(--color-foreground)] ${FOCUS_RING}`}
                      >
                        Clear search
                      </button>
                    </div>
                  ) : (
                    <div className="cf-mods-grid">
                      {filteredMods.map((m) => (
                        <ModCard key={m.absolutePath} mod={m} />
                      ))}
                    </div>
                  )}

                  {optionalsError && visibleOptionals.length === 0 && (
                    <div className="cf-mods-error mt-6" role="alert">
                      <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                      <span className="min-w-0 flex-1 leading-relaxed">{optionalsError}</span>
                      <button
                        type="button"
                        onClick={() => void refresh()}
                        disabled={loading}
                        className={`cf-mods-reset-btn flex-shrink-0 ${FOCUS_RING}`}
                      >
                        <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
                        Retry
                      </button>
                    </div>
                  )}

                  {visibleOptionals.length > 0 && (
                    <section className="mt-6">
                      <div className="mb-3 flex items-baseline justify-between">
                        <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--color-foreground-muted)]">
                          Available optional mods
                        </h2>
                        <span className="text-[10.5px] text-[var(--color-foreground-muted)]">
                          {visibleOptionals.filter((m) => m.enabled).length} /{" "}
                          {visibleOptionals.length} enabled
                        </span>
                      </div>
                      <p className="mb-3 text-[11.5px] leading-relaxed text-[var(--color-foreground-subtle)]">
                        Recommended mods for the Cursed Floors experience. Turn one on
                        to install it on next launch, or off to remove it cleanly (the
                        launcher deletes the .jar from mods/).
                      </p>
                      <div className="cf-mods-optional-grid">
                        {visibleOptionals.map((m) => (
                          <OptionalModCard
                            key={m.filename}
                            mod={m}
                            disabled={togglingFile === m.filename}
                            onToggle={(next) => void handleToggleOptional(m.filename, next)}
                          />
                        ))}
                      </div>
                    </section>
                  )}
                </motion.div>
              )}

              {tab === "shaders" && (
                <motion.div
                  key="shaders"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="cf-mods-locked"
                >
                  <div className="cf-mods-locked-icon">
                    <Sparkles className="h-7 w-7" />
                  </div>
                  <div className="cf-mods-locked-title">
                    SHADERS — COMING SOON
                  </div>
                  <div className="cf-mods-locked-desc">
                    Automatic detection of shaderpacks installed via Iris is
                    coming in a future launcher update. For now, drop your
                    shaderpacks into the Cursed Floors
                    <code> shaderpacks/</code> folder.
                  </div>
                </motion.div>
              )}

              {tab === "packs" && (
                <motion.div
                  key="packs"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="cf-mods-locked"
                >
                  <div className="cf-mods-locked-icon">
                    <Lock className="h-7 w-7" />
                  </div>
                  <div className="cf-mods-locked-title">
                    RESOURCE PACK LOCKED
                  </div>
                  <div className="cf-mods-locked-desc">
                    The server enforces the Cursed Floors resource pack so every
                    Floor looks the way it should. Other packs can't be
                    loaded.
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <footer className="cf-mods-footer">
          <div className="cf-mods-footer-stats">
            <span className="cf-mods-stat">
              <span className="cf-mods-stat-dot cf-mods-stat-dot--required" />
              {mods.length} mod{mods.length === 1 ? "" : "s"} installed
            </span>
            {incompatibleCount > 0 && (
              <span className="cf-mods-stat cf-mods-stat--warn">
                <span className="cf-mods-stat-dot cf-mods-stat-dot--warn" />
                {incompatibleCount} incompatible
              </span>
            )}
            <span className="cf-mods-stat cf-mods-stat--muted">
              {formatMb(totalSizeBytes)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void handlePurge()}
            disabled={purging || incompatibleCount === 0 || gameRunning}
            className={`cf-mods-reset-btn ${FOCUS_RING}`}
            title={
              gameRunning
                ? "Close the game before removing mods (Minecraft is using these files)"
                : incompatibleCount === 0
                  ? "No incompatible mods to remove"
                  : "Deletes .jar files in mods/ that don't match the target Minecraft version"
            }
          >
            {purging ? (
              <>
                <RefreshCw className="h-3 w-3 animate-spin" />
                Removing…
              </>
            ) : (
              <>
                <RefreshCw className="h-3 w-3" />
                Remove incompatible mods
              </>
            )}
          </button>
        </footer>
      </div>
    </div>
  );
}

// Mod prefix -> {icon, gradient, label} mapping so optional cards are easier
// to recognise (Feather Client style). Unmapped mods fall back to a generic
// "Package" icon.
const MOD_META: Record<
  string,
  { icon: typeof Sparkles; gradient: string; label: string; tag: string }
> = {
  "iris-": {
    icon: Sparkles,
    gradient: "from-cyan-500/40 to-blue-600/40",
    label: "Iris Shaders",
    tag: "Shaders",
  },
  "modmenu-": {
    icon: Layers,
    gradient: "from-violet-500/40 to-purple-700/40",
    label: "Mod Menu",
    tag: "UI",
  },
  "plasmovoice-": {
    icon: Mic,
    gradient: "from-emerald-500/40 to-teal-700/40",
    label: "Plasmo Voice",
    tag: "Audio",
  },
  "emotecraft-": {
    icon: Smile,
    gradient: "from-amber-400/40 to-orange-600/40",
    label: "Emotecraft",
    tag: "Social",
  },
  "continuity-": {
    icon: Boxes,
    gradient: "from-stone-400/40 to-stone-700/40",
    label: "Continuity",
    tag: "Textures",
  },
  "NoChatReports-": {
    icon: ShieldOff,
    gradient: "from-rose-500/40 to-pink-700/40",
    label: "No Chat Reports",
    tag: "Privacy",
  },
  "zoomify-": {
    icon: ZoomIn,
    gradient: "from-sky-500/40 to-indigo-700/40",
    label: "Zoomify",
    tag: "QoL",
  },
  "replaymod-": {
    icon: Film,
    gradient: "from-red-500/40 to-rose-700/40",
    label: "Replay Mod",
    tag: "Capture",
  },
  "entity_model_features-": {
    icon: Sparkles,
    gradient: "from-fuchsia-500/40 to-pink-700/40",
    label: "Entity Model Features",
    tag: "Mobs",
  },
  "DistantHorizons-": {
    icon: Mountain,
    gradient: "from-teal-500/40 to-emerald-700/40",
    label: "Distant Horizons",
    tag: "View",
  },
  "firstperson-": {
    icon: Eye,
    gradient: "from-indigo-500/40 to-blue-700/40",
    label: "First-person Model",
    tag: "Camera",
  },
  "skinlayers3d-": {
    icon: Shirt,
    gradient: "from-orange-400/40 to-amber-600/40",
    label: "3D Skin Layers",
    tag: "Skin",
  },
  Axiom: {
    icon: Hammer,
    gradient: "from-orange-500/40 to-amber-700/40",
    label: "Axiom",
    tag: "Staff · Build",
  },
  "ferritecore-": {
    icon: Cpu,
    gradient: "from-slate-400/40 to-slate-600/40",
    label: "FerriteCore",
    tag: "Perf",
  },
};

function lookupModMeta(filename: string) {
  for (const [prefix, meta] of Object.entries(MOD_META)) {
    if (filename.startsWith(prefix)) return meta;
  }
  return {
    icon: Package,
    gradient: "from-slate-500/40 to-slate-700/40",
    label: filename.replace(/\.jar$/, ""),
    tag: "Mod",
  };
}

function OptionalModCard({
  mod,
  disabled,
  onToggle,
}: {
  mod: OptionalMod;
  disabled: boolean;
  onToggle: (next: boolean) => void;
}) {
  const meta = lookupModMeta(mod.filename);
  const Icon = meta.icon;

  return (
    <div
      className={[
        "group relative flex overflow-hidden rounded-lg border transition-colors",
        mod.enabled
          ? "border-[var(--color-accent)]"
          : "border-[var(--color-border)] hover:border-[var(--color-border-strong)]",
        disabled && "opacity-60",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{
        background: "var(--color-surface-overlay)",
      }}
    >
      {/* Left icon tile with themed gradient */}
      <div
        className={[
          "flex h-[84px] w-[84px] flex-shrink-0 items-center justify-center bg-gradient-to-br",
          meta.gradient,
        ].join(" ")}
      >
        <Icon className="h-8 w-8 text-white drop-shadow" strokeWidth={1.8} />
      </div>

      {/* Right content: name + tag + meta + switch */}
      <div className="flex min-w-0 flex-1 flex-col justify-between p-3">
        <div className="min-w-0">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <h3
              title={meta.label}
              className="min-w-0 flex-1 truncate text-[13px] font-semibold tracking-tight text-[var(--color-foreground)]"
            >
              {meta.label}
            </h3>
            <span className="flex-shrink-0 rounded-sm bg-[var(--color-surface-elevated)] px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wider text-[var(--color-foreground-muted)]">
              {meta.tag}
            </span>
          </div>
          <div className="mt-0.5 truncate text-[10.5px] text-[var(--color-foreground-muted)]">
            {formatMb(mod.sizeBytes)}
            {mod.installed && mod.enabled && (
              <span className="ml-2 text-[var(--color-success)]">● Installed</span>
            )}
            {!mod.installed && mod.enabled && (
              <span className="ml-2 text-[var(--color-accent)]">● On next launch</span>
            )}
            {mod.installed && !mod.enabled && (
              <span className="ml-2 text-[var(--color-warning)]">● Will be removed</span>
            )}
          </div>
        </div>

        {/* Feather-style toggle switch (pill with circle) */}
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            role="switch"
            aria-checked={mod.enabled}
            aria-label={meta.label}
            title={mod.enabled ? `Disable ${meta.label}` : `Enable ${meta.label}`}
            disabled={disabled}
            onClick={() => onToggle(!mod.enabled)}
            className={[
              `relative inline-flex h-5 w-9 cursor-pointer items-center rounded-full transition-colors ${FOCUS_RING}`,
              mod.enabled
                ? "bg-[var(--color-accent)]"
                : "bg-[var(--color-surface-elevated)] hover:bg-[var(--color-border-strong)]",
              disabled && "cursor-not-allowed",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <span
              className={[
                "inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-md transition-transform",
                mod.enabled ? "translate-x-[18px]" : "translate-x-[3px]",
              ].join(" ")}
            />
          </button>
        </div>
      </div>
    </div>
  );
}

function ModsEmpty() {
  return (
    <div className="cf-mods-locked">
      <div className="cf-mods-locked-icon">
        <Package className="h-7 w-7" />
      </div>
      <div className="cf-mods-locked-title">NO MODS INSTALLED</div>
      <div className="cf-mods-locked-desc">
        Launch the game once from Home: the launcher will download the mods
        the server requires. They'll show up here after the first launch.
      </div>
    </div>
  );
}
