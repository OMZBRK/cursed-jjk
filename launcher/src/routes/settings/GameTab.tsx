import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  FolderOpen,
  Gamepad2,
  HardDrive,
  MemoryStick,
  Minimize2,
  Monitor,
  Wand2,
  X,
} from "lucide-react";
import { useAuthStore } from "../../stores/auth-store";
import { getSystemSpecs, type SystemSpecs } from "../../lib/system";
import { getGameInfo, openInstallDir, type GameInfo } from "../../lib/launcher";
import { formatIpcError } from "../../lib/errors";
import type { OnGameStart, Preferences } from "../../lib/prefs";
import { usePreferences, type PreferencesEditor } from "./use-preferences";
import { CleanCard, IntegrityCard, ReinstallCard } from "./GameMaintenance";
import { GameLogsCard } from "./GameLogsCard";
import {
  Card,
  COMPACT_BUTTON,
  ErrorPanel,
  formatGo,
  LoadingLine,
  PrettySelect,
  RetryAction,
  Row,
  SaveToast,
  Segmented,
  SpecCard,
  StatusLine,
  Toggle,
} from "./ui";

// "Game" tab: install, file maintenance, Java memory, launch behaviour, log.
// Install and maintenance cards don't depend on preferences: they stay usable
// even if prefs.json is unreadable (exactly when "Repair" is needed).

export function GameTab() {
  const editor = usePreferences();

  return (
    <>
      <InstallationCard />
      <IntegrityCard />
      <CleanCard />
      <ReinstallCard />

      {editor.prefs ? (
        <>
          <JavaCard prefs={editor.prefs} update={editor.update} />
          <BehaviorCard prefs={editor.prefs} update={editor.update} />
        </>
      ) : editor.loadError ? (
        <ErrorPanel message={editor.loadError} onRetry={editor.reload} retrying={editor.loading} />
      ) : (
        <div className="mb-5">
          <LoadingLine label="Loading preferences…" />
        </div>
      )}

      <GameLogsCard />

      <SaveFeedback editor={editor} />
    </>
  );
}

// ──────────────────────────────────────────────────────
//  Installation
// ──────────────────────────────────────────────────────

function InstallationCard() {
  const user = useAuthStore((s) => s.user);
  const [info, setInfo] = useState<GameInfo | null>(null);
  const [infoError, setInfoError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadInfo = useCallback(async () => {
    setInfoError(null);
    try {
      setInfo((await getGameInfo()) ?? null);
    } catch (err) {
      setInfoError(formatIpcError(err, "Install details unavailable"));
    }
  }, []);

  useEffect(() => {
    void loadInfo();
  }, [loadInfo]);

  async function openDir() {
    setActionError(null);
    try {
      await openInstallDir();
    } catch (err) {
      setActionError(formatIpcError(err, "Couldn't open the install folder"));
    }
  }

  async function copyUuid() {
    if (!user?.minecraftUuid) return;
    setActionError(null);
    try {
      await navigator.clipboard.writeText(user.minecraftUuid);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setActionError(
        "Couldn't copy to the clipboard: select the UUID and press Ctrl+C.",
      );
    }
  }

  const placeholder = infoError ? "Unavailable" : "…";
  const diskPercent =
    info && info.diskTotalGb > 0
      ? Math.min(100, ((info.diskTotalGb - info.diskFreeGb) / info.diskTotalGb) * 100)
      : 0;

  return (
    <Card
      title="Installation"
      description="Game file location, version and account ID."
      icon={<FolderOpen className="h-4 w-4" />}
    >
      <div className="px-6 py-5">
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-foreground-muted">
          Install folder
        </p>
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-border bg-surface-elevated px-3 py-2.5">
            <FolderOpen className="h-3.5 w-3.5 flex-shrink-0 text-foreground-muted" />
            <span
              className="truncate font-mono text-xs text-foreground-subtle"
              title={info?.installDir}
            >
              {info?.installDir ?? placeholder}
            </span>
          </div>
          <button type="button" onClick={() => void openDir()} className={COMPACT_BUTTON}>
            <FolderOpen className="h-3.5 w-3.5" />
            Open
          </button>
        </div>
        {infoError && (
          <StatusLine tone="error" action={<RetryAction onClick={() => void loadInfo()} />}>
            {infoError}
          </StatusLine>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 px-6 pb-5 sm:grid-cols-2">
        <SpecCard
          icon={Gamepad2}
          label="Game version"
          value={info ? `Minecraft ${info.mcVersion}` : placeholder}
          sub="Cursed Floors modpack"
        />
        <div className="rounded-[12px] border border-border bg-surface-elevated/60 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <HardDrive className="h-3.5 w-3.5 text-foreground-muted" />
            <p className="text-[11px] font-semibold uppercase tracking-widest text-foreground-muted">
              Disk storage
            </p>
          </div>
          <div
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-border"
            role="progressbar"
            aria-label="Disk space used"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(diskPercent)}
          >
            <div
              className="h-full rounded-full"
              style={{
                width: `${diskPercent}%`,
                background:
                  "linear-gradient(90deg, var(--color-accent) 0%, var(--color-accent-hover) 100%)",
              }}
            />
          </div>
          <p className="mt-1.5 text-[11.5px] text-foreground-subtle">
            {info
              ? `${info.diskFreeGb.toLocaleString("en-GB", { maximumFractionDigits: 0 })} GB free of ${info.diskTotalGb.toLocaleString("en-GB", { maximumFractionDigits: 0 })} GB`
              : placeholder}
          </p>
        </div>
      </div>

      <div className="px-6 pb-5">
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-foreground-muted">
          Account UUID
        </p>
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center rounded-md border border-border bg-surface-elevated px-3 py-2.5">
            <span className="select-all truncate font-mono text-xs text-success">
              {user?.minecraftUuid ?? "—"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void copyUuid()}
            disabled={!user?.minecraftUuid}
            className={COMPACT_BUTTON}
          >
            {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        {actionError && <StatusLine tone="error">{actionError}</StatusLine>}
      </div>
    </Card>
  );
}

// ──────────────────────────────────────────────────────
//  Java & window
// ──────────────────────────────────────────────────────

const RAM_MIN_MB = 2048;
const RAM_STEP_MB = 512;
/** Slider ceiling when the PC's RAM is unknown (older backend). */
const RAM_FALLBACK_MAX_MB = 16384;
/** Delay before writing prefs.json while dragging the slider. */
const RAM_SAVE_DEBOUNCE_MS = 400;

const RESOLUTIONS = [
  { value: "1280x720", label: "HD 720p" },
  { value: "1920x1080", label: "FullHD 1080p" },
  { value: "2560x1440", label: "2K (1440p)" },
  { value: "3840x2160", label: "4K (2160p)" },
];

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function JavaCard({ prefs, update }: { prefs: Preferences; update: PreferencesEditor["update"] }) {
  const [specs, setSpecs] = useState<SystemSpecs | null>(null);

  useEffect(() => {
    let cancelled = false;
    getSystemSpecs()
      .then((s) => {
        if (!cancelled) setSpecs(s ?? null);
      })
      // Without specs the slider keeps its default bounds: nothing blocking.
      .catch((err: unknown) => console.warn("[settings] RAM detection failed:", err));
    return () => {
      cancelled = true;
    };
  }, []);

  // Bounds: floor 2 GB, ceiling = PC RAM − 2 GB (backend rule, applied to
  // -Xmx at launch anyway), rounded to the step.
  // (Defensive read: an older backend doesn't send maxRamMb.)
  const rawMax: number | undefined = specs?.maxRamMb;
  const max = Math.max(
    RAM_MIN_MB,
    Math.floor((typeof rawMax === "number" && rawMax > 0 ? rawMax : RAM_FALLBACK_MAX_MB) / RAM_STEP_MB) *
      RAM_STEP_MB,
  );
  const recommended = clamp(specs?.recommendedRamMb ?? 4096, RAM_MIN_MB, max);
  const value = clamp(prefs.ramMb, RAM_MIN_MB, max);
  const capped = specs !== null && typeof rawMax === "number" && prefs.ramMb > max;
  const ramPercent = max > RAM_MIN_MB ? ((value - RAM_MIN_MB) / (max - RAM_MIN_MB)) * 100 : 100;

  const resolution = `${prefs.width}x${prefs.height}`;
  const resolutionOptions = RESOLUTIONS.some((r) => r.value === resolution)
    ? RESOLUTIONS
    : [...RESOLUTIONS, { value: resolution, label: `${prefs.width} × ${prefs.height}` }];

  return (
    <Card
      title="Java & window"
      description="Allocated memory and resolution — applied on next launch."
      icon={<MemoryStick className="h-4 w-4" />}
    >
      <div className="px-6 py-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p id="ram-label" className="text-[13px] font-medium text-foreground">
                Memory allocated to Java
              </p>
              {specs && (
                <span className="rounded-full bg-accent/10 px-2 py-0.5 text-2xs font-semibold tracking-wide text-accent">
                  Recommended: {formatGo(recommended)}
                </span>
              )}
            </div>
            <p className="mt-1 text-[11.5px] text-foreground-subtle">
              4 GB is enough for Cursed Floors; more brings little gain. Windows needs to keep at
              least 2 GB for itself
              {specs && specs.totalRamMb > 0
                ? `: your PC has ${formatGo(specs.totalRamMb)} of RAM, so ${formatGo(max)} max for the game.`
                : "."}
            </p>
          </div>
          <div className="flex items-baseline gap-1">
            <span
              className="font-display text-2xl tabular-nums text-foreground"
              style={{ letterSpacing: "0.02em" }}
            >
              {(value / 1024).toLocaleString("en-GB", {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}
            </span>
            <span className="text-xs uppercase tracking-widest text-foreground-muted">GB</span>
          </div>
        </div>

        <div className="relative mt-4">
          <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-border">
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{
                width: `${ramPercent}%`,
                background:
                  "linear-gradient(90deg, var(--color-accent) 0%, var(--color-accent-hover) 100%)",
                boxShadow: "0 0 12px var(--color-accent-glow)",
              }}
            />
          </div>
          <input
            type="range"
            min={RAM_MIN_MB}
            max={max}
            step={RAM_STEP_MB}
            value={value}
            disabled={max <= RAM_MIN_MB}
            aria-labelledby="ram-label"
            aria-valuetext={formatGo(value)}
            onChange={(e) =>
              update({ ramMb: Number(e.target.value) }, { debounceMs: RAM_SAVE_DEBOUNCE_MS })
            }
            className="cf-ram-slider relative z-10 w-full rounded-full disabled:cursor-not-allowed"
          />
          <div className="mt-2 flex justify-between text-2xs font-medium uppercase tracking-widest text-foreground-muted">
            <span>{formatGo(RAM_MIN_MB)}</span>
            <span>{formatGo(max)}</span>
          </div>
        </div>

        {capped && (
          <StatusLine tone="warning">
            Saved setting: {formatGo(prefs.ramMb)}, more than this PC can give the game. It will
            start with {formatGo(max)}; move the slider to fix it.
          </StatusLine>
        )}

        {specs && prefs.ramMb !== recommended && (
          <button
            type="button"
            onClick={() => update({ ramMb: recommended })}
            className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-accent/30 bg-accent/8 px-3 py-1.5 text-[11px] font-medium text-accent transition hover:bg-accent/15"
          >
            <Wand2 className="h-3 w-3" />
            Use recommended value ({formatGo(recommended)})
          </button>
        )}
      </div>

      <Row label="Resolution" hint="Minecraft window size on launch.">
        <PrettySelect
          ariaLabel="Minecraft window resolution"
          value={resolution}
          onChange={(v) => {
            const [w, h] = v.split("x").map(Number);
            if (w > 0 && h > 0) update({ width: w, height: h });
          }}
          options={resolutionOptions}
        />
      </Row>
    </Card>
  );
}

// ──────────────────────────────────────────────────────
//  Behaviour
// ──────────────────────────────────────────────────────

const ON_GAME_START_OPTIONS: {
  value: OnGameStart;
  label: string;
  icon: typeof Minimize2;
}[] = [
  { value: "minimize", label: "Minimise launcher", icon: Minimize2 },
  { value: "stay", label: "Keep it open", icon: Monitor },
];

function BehaviorCard({
  prefs,
  update,
}: {
  prefs: Preferences;
  update: PreferencesEditor["update"];
}) {
  return (
    <Card
      title="Behaviour"
      description="Launcher window and options applied every time the game starts."
      icon={<Gamepad2 className="h-4 w-4" />}
    >
      <Row
        label="When the game starts"
        hint={
          prefs.onGameStart === "stay"
            ? "The launcher stays visible while you play — handy for following the game log."
            : "The launcher minimises as soon as Minecraft opens, and comes back when you quit."
        }
      >
        <Segmented
          ariaLabel="When the game starts"
          value={prefs.onGameStart}
          onChange={(v) => update({ onGameStart: v })}
          options={ON_GAME_START_OPTIONS}
        />
      </Row>
      <Row
        label="Closing keeps the launcher in the system tray"
        hint={
          prefs.closeToTray
            ? "The close button and Alt+F4 keep it running in the background: its icon is in the hidden icons (^ arrow near the clock). Click it to reopen; right-click › \"Quit\" really closes it, \"Restart launcher\" restarts it."
            : "The close button and Alt+F4 fully quit the launcher."
        }
      >
        <Toggle
          label="Closing keeps the launcher in the system tray"
          checked={prefs.closeToTray}
          onChange={(v) => update({ closeToTray: v })}
        />
      </Row>
      <Row
        label="Auto-connect to server"
        hint="Skips the main menu and joins the Cursed Floors server directly."
      >
        <Toggle
          label="Auto-connect to server"
          checked={prefs.autoConnect}
          onChange={(v) => update({ autoConnect: v })}
        />
      </Row>
      <Row
        label="Discord Rich Presence"
        hint="Shows your in-game status on Discord while you play."
      >
        <Toggle
          label="Discord Rich Presence"
          checked={prefs.discordRichPresence}
          onChange={(v) => update({ discordRichPresence: v })}
        />
      </Row>
    </Card>
  );
}

// ──────────────────────────────────────────────────────
//  Save feedback
// ──────────────────────────────────────────────────────

/** "Saved" pill; on failure, a fixed box with the real cause and "Retry"
 *  (visible regardless of scroll). */
function SaveFeedback({ editor }: { editor: PreferencesEditor }) {
  const [dismissed, setDismissed] = useState<string | null>(null);
  // A retry resets the error to null, so a new failure (even identical)
  // shows again.
  useEffect(() => {
    if (!editor.saveError) setDismissed(null);
  }, [editor.saveError]);
  const error = editor.saveError && editor.saveError !== dismissed ? editor.saveError : null;

  if (!error) return <SaveToast state={editor.saveState} />;
  return (
    <div
      role="alert"
      className="fixed bottom-6 right-6 z-30 flex max-w-[480px] items-start gap-2.5 rounded-[12px] border border-danger/40 bg-surface-elevated px-4 py-3 text-xs leading-snug text-danger shadow-lg"
    >
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
      <span className="min-w-0 flex-1 break-words">{error}</span>
      <RetryAction onClick={editor.retrySave} />
      <button
        type="button"
        aria-label="Close"
        onClick={() => setDismissed(error)}
        className="flex-shrink-0 rounded-md p-1 text-foreground-muted transition hover:text-foreground"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
