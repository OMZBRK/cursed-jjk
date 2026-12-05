import type { SavedAccount } from "../../lib/types";
import { SavedAccountCard } from "./SavedAccountCard";

type Props = {
  accounts: SavedAccount[];
  onPick: (a: SavedAccount) => void;
  onRemove?: (a: SavedAccount) => void;
};

// Saved Microsoft accounts, shown as a quiet row under the welcome card.
// "Add account" = the main "Sign in with Microsoft" button.
export function SavedAccountsCarousel({ accounts, onPick, onRemove }: Props) {
  if (accounts.length === 0) return null;

  return (
    <div className="cf-welcome-accounts no-drag">
      <span className="cf-welcome-accounts-label">Saved accounts</span>
      {accounts.map((a) => (
        <SavedAccountCard
          key={a.pseudo}
          pseudo={a.pseudo}
          lastSeen={a.lastSeen}
          seed={a.seed}
          onClick={() => onPick(a)}
          onRemove={onRemove ? () => onRemove(a) : undefined}
        />
      ))}
    </div>
  );
}
