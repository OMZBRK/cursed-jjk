import { Check, Type } from "lucide-react";
import { useSettingsStore, type FontChoice } from "../../stores/settings-store";
import { cn } from "../../lib/cn";
import { Card } from "./ui";

const FONT_OPTIONS: {
  value: FontChoice;
  label: string;
  hint: string;
  // Preview: the retro stack reuses --font-sans-arcade (ArcadePix -> Inter)
  // so the preview shows the real font.
  preview: string;
}[] = [
  {
    value: "default",
    label: "Default",
    hint: "Current font (Inter) — maximum readability.",
    preview: "var(--font-sans)",
  },
  {
    value: "arcade",
    label: "Retro (game menu)",
    hint: "ArcadePix, the in-game main menu font.",
    preview: "var(--font-sans-arcade)",
  },
];

export function AppearanceTab() {
  const font = useSettingsStore((s) => s.ui.font);
  const setUi = useSettingsStore((s) => s.setUi);

  return (
    <Card
      title="Display font"
      description="Changes the launcher's interface font. Purely cosmetic."
      icon={<Type className="h-4 w-4" />}
    >
      <div
        role="radiogroup"
        aria-label="Display font"
        className="grid grid-cols-1 gap-3 p-6 sm:grid-cols-2"
      >
        {FONT_OPTIONS.map((o) => {
          const active = font === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setUi("font", o.value)}
              data-active={active || undefined}
              className={cn(
                "group relative flex flex-col items-start gap-2 rounded-[12px] border p-4 text-left transition-colors",
                active
                  ? "border-accent bg-accent/10"
                  : "border-border bg-surface/70 hover:border-border-strong",
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-foreground">{o.label}</span>
                {active && (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-white">
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                )}
              </div>
              <span
                className="text-[22px] leading-none text-foreground"
                style={{ fontFamily: o.preview }}
              >
                Cursed Floors
              </span>
              <span className="text-[11.5px] leading-snug text-foreground-subtle">{o.hint}</span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
