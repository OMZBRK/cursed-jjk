// Static content of the Rules section (3 levels: category → sections →
// HTML body). Starting values from the design bible, to be replaced by an
// API endpoint once the Lead validates the final rules. Server is
// English-speaking: keep this content in English.

import type { ReactNode } from "react";

export type Category = {
  id: string;
  num: number;
  name: string;
  color: string;
  glow: string;
  silhouette: ReactNode;
};

export type RulesSection = {
  title: string;
  body: string;
};

export type LoreSection = {
  title: string;
  body: string;
  era?: string;
};

export type RulesCategory = Category & {
  sections: RulesSection[];
};

export type LoreCategory = Category;

export type LoreDetail = {
  intro: string;
  sections: LoreSection[];
};

// ──────────────────────────────────────────────────────────────────────────────
// RULES
// ──────────────────────────────────────────────────────────────────────────────

export const RULES_CATEGORIES: RulesCategory[] = [
  {
    id: "permadeath",
    num: 1,
    name: "Permadeath",
    color: "#e5352c",
    glow: "rgba(229, 53, 44, 0.4)",
    silhouette: (
      <path d="M50 14c-17 0-30 12-30 28 0 9 4 16 10 21v13h40V63c6-5 10-12 10-21 0-16-13-28-30-28zm-11 26a6 6 0 1 1 0 12 6 6 0 0 1 0-12zm22 0a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM40 80h20v6H40z" />
    ),
    sections: [
      {
        title: "One life",
        body: "<p>At <b>0 HP</b> you are knocked out for <b>60 s</b>. An ally can revive you (Reverse Cursed Technique or a medkit, 10 s standing still). If the timer runs out or an enemy executes you, your character <b>dies for good</b>.</p>",
      },
      {
        title: "What you lose, what you keep",
        body: "<p><b>Lost:</b> the character, its Grade, its innate technique, the whole inventory (except one bequeathed item) and any Sukuna's Finger carried.</p><p><b>Kept on the account:</b> cosmetics, titles and the Codex. Your name is struck from the <em>Monument of Life</em> in Kyoto.</p>",
      },
      {
        title: "No silly deaths",
        body: "<p>Falling, drowning, lava and suffocation always end in a <b>knockout</b>, never in death. You only die to a curse or a player.</p>",
      },
      {
        title: "Testament",
        body: "<p>Each character names <b>one item</b> and <b>one heir</b> (a player or a clan chest). On death that item is sent to the heir instead of dropping on the ground.</p>",
      },
    ],
  },
  {
    id: "zones",
    num: 2,
    name: "Zones & PvP",
    color: "#7290ff",
    glow: "rgba(114, 144, 255, 0.4)",
    silhouette: (
      <path d="M20 22h60v8H20zm8 12h44v4H28zm4 4h7v40h-7zm29 0h7v40h-7z" />
    ),
    sections: [
      {
        title: "Towns are safe",
        body: "<p>Towns and the <b>50 blocks</b> around them are fully safe: no damage of any kind. Curse Users may not enter Towns.</p>",
      },
      {
        title: "Fields and Hives",
        body: "<p>PvE, consensual duels only. Curse Users (red name) may attack you here.</p>",
      },
      {
        title: "Red Zones and weekly bosses",
        body: "<p>Red Zones are free PvP with the best ores. During a weekly boss fight, PvP is free within <b>150 blocks</b> of the boss and the last hit takes the loot. Stealing is allowed.</p>",
      },
    ],
  },
  {
    id: "fair-play",
    num: 3,
    name: "Fair play",
    color: "#efedf3",
    glow: "rgba(239, 237, 243, 0.3)",
    silhouette: (
      <path d="M50 12 22 24v22c0 18 12 33 28 40 16-7 28-22 28-40V24zm-6 50L32 50l5-5 7 7 19-19 5 5z" />
    ),
    sections: [
      {
        title: "No cheats, no exploits",
        body: "<p>Only the mods shipped by the launcher are allowed. Using a cheat client or abusing a bug is a permanent ban. Report bugs on the Discord: the first report of a real exploit is rewarded.</p>",
      },
      {
        title: "No combat logging",
        body: "<p>Logging out outside a Town leaves your body in the world for <b>60 s</b>. Disconnecting to dodge a fight does not save your character.</p>",
      },
      {
        title: "Respect",
        body: "<p>No harassment, hate speech or doxxing, in game or on the Discord. Killing someone in a Red Zone is part of the game; insulting them is not.</p>",
      },
    ],
  },
  {
    id: "economy",
    num: 4,
    name: "Economy & shop",
    color: "#9e9baa",
    glow: "rgba(158, 155, 170, 0.3)",
    silhouette: (
      <path d="M50 16a34 34 0 1 0 0 68 34 34 0 0 0 0-68zm4 52v6h-8v-6c-6-1-10-5-10-11h8c0 3 3 5 6 5s6-1 6-4-3-4-7-5c-6-2-12-4-12-11 0-5 4-9 9-10v-6h8v6c5 1 9 5 9 10h-8c0-2-2-4-5-4s-5 1-5 3 2 3 7 5c6 2 12 4 12 11 0 6-4 10-10 11z" />
    ),
    sections: [
      {
        title: "Yen ¥",
        body: "<p>Yen comes from mobs, missions, sales, farm bosses and server votes. It goes into the forge, repairs, the 5% market tax and bounties.</p>",
      },
      {
        title: "No real-money trading",
        body: "<p>Selling items, Yen or accounts for real money is forbidden and leads to a ban of every account involved.</p>",
      },
      {
        title: "The shop sells looks, not power",
        body: "<p>Cosmetics and comfort only (auras, outfits, Domain effects, titles, priority queue). Nothing that helps in combat, and nothing that saves a character from death — per Minecraft's commercial usage guidelines.</p>",
      },
    ],
  },
];

export function findRulesCategory(slug: string): RulesCategory | undefined {
  return RULES_CATEGORIES.find((c) => c.id === slug);
}
