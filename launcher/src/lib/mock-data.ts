import { Map as MapIcon, Skull, Sparkles, type LucideIcon } from "lucide-react";

// Visual config + placeholder content for the home page cards. When a card
// gets wired to an API endpoint, its entry is replaced by real data (see
// routes/Home.tsx for the cards already wired).

export type HomeCardSlotConfig = {
  icon: LucideIcon;
  gradient: string;
  link: string;
  href: string;
};

export const HOME_CARD_GRADIENTS = {
  talisman: "linear-gradient(135deg, #2a0b0d 0%, #b3231c 55%, #ff6a5f 100%)",
  cursed: "linear-gradient(135deg, #0f1430 0%, #3c4fc4 55%, #9fb2ff 100%)",
  night: "linear-gradient(135deg, #120f18 0%, #3a2a4a 55%, #8f7aa8 100%)",
} as const;

// Patch slot — wired to fetchPatchnotes.
export const PATCH_CARD: HomeCardSlotConfig = {
  icon: Sparkles,
  gradient: HOME_CARD_GRADIENTS.cursed,
  link: "Read the patch",
  href: "/patchnotes",
};

export const PATCH_CARD_FALLBACK = {
  kicker: "Patch notes",
  title: "Waiting for the first patch",
  excerpt: "Nothing published yet. Check back soon.",
  link: "See history",
};

export const PATCH_CARD_ERROR = {
  kicker: "Patch notes",
  title: "Unavailable",
  excerpt: "Could not load the latest patch — check your connection.",
  link: "Retry",
};

// Static: where the Frontline stands (bible: Closed Beta = F1–F4 Kansai).
export const FRONTLINE_CARD = {
  kicker: "Frontline",
  title: "Floor 1 · Kyoto",
  excerpt:
    "The Closed Beta opens Floors 1 to 4 of Kansai in one continuous map. The first clear of a Floor boss lifts its Veils for the whole server.",
  link: "Read the rules",
  href: "/rules",
  icon: MapIcon,
  gradient: HOME_CARD_GRADIENTS.night,
};

// Static: the permadeath reminder.
export const PERMADEATH_CARD = {
  kicker: "One life",
  title: "Permadeath",
  excerpt:
    "At 0 HP you are knocked out for 60 s. If no ally revives you, your character is erased and your items drop. Your name is struck from the Monument of Life.",
  link: "Read the rules",
  href: "/rules",
  icon: Skull,
  gradient: HOME_CARD_GRADIENTS.talisman,
};
