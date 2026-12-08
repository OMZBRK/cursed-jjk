import { X } from "lucide-react";
import { MinecraftHead } from "./MinecraftHead";

type Props = {
  pseudo: string;
  lastSeen: string;
  seed: string;
  onClick: () => void;
  onRemove?: () => void;
};

const REL = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function formatLastSeen(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diffSec = Math.round((then - Date.now()) / 1000);
  const absSec = Math.abs(diffSec);
  if (absSec < 60) return REL.format(diffSec, "second");
  if (absSec < 3600) return REL.format(Math.round(diffSec / 60), "minute");
  if (absSec < 86_400) return REL.format(Math.round(diffSec / 3600), "hour");
  if (absSec < 604_800) return REL.format(Math.round(diffSec / 86_400), "day");
  if (absSec < 2_592_000) return REL.format(Math.round(diffSec / 604_800), "week");
  if (absSec < 31_536_000) return REL.format(Math.round(diffSec / 2_592_000), "month");
  return REL.format(Math.round(diffSec / 31_536_000), "year");
}

// Subtle chip under the welcome card: head + username, X on hover.
// Last sign-in date shows in the tooltip.
export function SavedAccountCard({ pseudo, lastSeen, seed, onClick, onRemove }: Props) {
  const seen = formatLastSeen(lastSeen);
  return (
    <span className="cf-welcome-chip no-drag">
      <button
        type="button"
        onClick={onClick}
        className="cf-welcome-chip-main"
        title={seen ? `Sign in as ${pseudo} · seen ${seen}` : `Sign in as ${pseudo}`}
      >
        <MinecraftHead seed={seed} size={18} />
        <span>{pseudo}</span>
      </button>
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          aria-label={`Forget ${pseudo}`}
          title="Forget this account"
          className="cf-welcome-chip-x"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}
