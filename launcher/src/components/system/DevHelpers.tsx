import { useEffect } from "react";
import { pingHealth } from "../../lib/network-status";
import { useNetworkStore } from "../../stores/network-store";
import { useUpdateStore } from "../../stores/update-store";
import { useCrashStore, type GameCrashReport } from "../../stores/crash-store";
import { useLaunchStore } from "../../stores/launch-store";
import { useLogsStore } from "../../stores/logs-store";
import { closeLogsPanel, openLogsPanel } from "../game-log/logs-panel-store";

// DevTools helpers exposed as window.__cursed, dev only.
// Inspect / force system states from the console without restarting the
// launcher or simulating a real network outage.
//
// DevTools console usage (dev):
//   window.__cursed.network.status                 // 'checking' | 'online' | 'offline'
//   window.__cursed.network.set('offline')         // force the store state
//   await window.__cursed.network.pingNow()        // call the Rust ping directly
//   window.__cursed.update.set(true)               // simulate an available update (logo pulse)
//   window.__cursed.crash.trigger({ exitCode: 134 })
//   window.__cursed.crash.close()
//   window.__cursed.download.demo(10)              // fake download (liquid bar)
//   window.__cursed.download.set(0.6)              // pin the bar at 60% (null = off)
//   window.__cursed.logs.open()                    // open the "Game log" panel
//   window.__cursed.logs.demo(3000)                // inject 3000 fake lines
//
// Everything is gated by import.meta.env.DEV, stripped from release builds.

type CrashTriggerInput = Partial<GameCrashReport>;

type CursedDevApi = {
  network: {
    readonly status: string;
    set: (status: "checking" | "online" | "offline") => void;
    pingNow: () => Promise<boolean>;
  };
  update: {
    readonly available: boolean;
    set: (available: boolean) => void;
  };
  crash: {
    trigger: (override?: CrashTriggerInput) => void;
    close: () => void;
  };
  download: {
    /** Replays a fake download (irregular chunks) on the liquid bar. */
    demo: (seconds?: number) => void;
    set: (progress: number | null) => void;
  };
  logs: {
    open: () => void;
    close: () => void;
    /** Appends `count` fake lines (mixed levels) to the frontend buffer. */
    demo: (count?: number) => void;
  };
};

declare global {
  interface Window {
    __cursed?: CursedDevApi;
  }
}

const DEMO_CRASH: GameCrashReport = {
  exitCode: 255,
  summary: "The internal server hit a fatal error.",
  suspectedMod: {
    filename: "lithium-fabric-mc1.21.1-0.12.2.jar",
    reason: "Mod incompatible with the current Fabric Loader",
  },
  logPath: null,
  stderrTail:
    "java.lang.NoSuchMethodError: 'void net.minecraft.class_2680.<init>'\n" +
    "\tat me.jellysquid.mods.lithium.common.LithiumMixin (lithium.jar)\n" +
    "\t... 42 more",
};

export function DevHelpers() {
  useEffect(() => {
    if (!import.meta.env.DEV) return;

    const api: CursedDevApi = {
      network: {
        get status() {
          return useNetworkStore.getState().status;
        },
        set(status) {
          useNetworkStore.getState().setStatus(status);
        },
        async pingNow() {
          const { ok, cause } = await pingHealth();
          // Also updates the store, handy for testing the full flow
          // from the console.
          useNetworkStore.getState().setStatus(ok ? "online" : "offline", { cause });
          return ok;
        },
      },
      update: {
        get available() {
          return useUpdateStore.getState().available;
        },
        set(available) {
          useUpdateStore.getState().setAvailable(available);
        },
      },
      crash: {
        trigger(override) {
          useCrashStore.getState().open({ ...DEMO_CRASH, ...override });
        },
        close() {
          useCrashStore.getState().close();
        },
      },
      download: {
        demo(seconds = 10) {
          const set = useLaunchStore.getState().setDemoProgress;
          let p = 0;
          set(0);
          const id = window.setInterval(() => {
            // Irregular chunks like manifest:progress: sometimes a big jump
            // (sloshing), sometimes nothing.
            p = Math.min(1, p + (Math.random() < 0.15 ? 0.12 : Math.random() * 0.03));
            set(p);
            if (p >= 1) {
              window.clearInterval(id);
              window.setTimeout(() => set(null), 1500);
            }
          }, (seconds * 1000) / 60);
        },
        set(progress) {
          useLaunchStore.getState().setDemoProgress(progress);
        },
      },
      logs: {
        open: openLogsPanel,
        close: closeLogsPanel,
        demo(count = 2000) {
          const now = Date.now();
          const levels = ["info", "info", "info", "warn", "error", "debug"] as const;
          useLogsStore.getState().append(
            Array.from({ length: count }, (_, i) => {
              const level = levels[i % levels.length];
              return {
                t: now - (count - i) * 40,
                stream: level === "error" ? ("err" as const) : ("out" as const),
                level,
                text:
                  i % 12 === 5
                    ? `\tat net.minecraft.client.Main.main(Main.java:${i})`
                    : `[Render thread/${level.toUpperCase()}]: Demo line #${i} — unicode test ✓`,
              };
            }),
          );
        },
      },
    };

    window.__cursed = api;
    return () => {
      delete window.__cursed;
    };
  }, []);

  return null;
}
