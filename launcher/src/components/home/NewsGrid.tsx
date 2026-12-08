import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { fetchPatchnotes, type PatchNoteSummary } from "../../lib/content";
import { formatIpcError } from "../../lib/errors";

// News grid: the latest patch as the featured card, then the next patches
// and two fixed cards (permadeath, frontline). Visuals are CSS only.

type Card = {
  key: string;
  tag: string;
  title: string;
  excerpt?: string;
  meta?: string;
  href: string;
};

const FIXED: Card[] = [
  {
    key: "permadeath",
    tag: "Rule",
    title: "One life. Knocked out at 0 HP, dead for good after 60 s.",
    meta: "Permadeath",
    href: "/rules/permadeath",
  },
  {
    key: "frontline",
    tag: "Frontline",
    title: "Floor 1 — Kyoto. Station, Academy, Gion, Fushimi Inari.",
    meta: "Closed beta · F1–F4",
    href: "/rules/zones",
  },
  {
    key: "fairplay",
    tag: "Rule",
    title: "Only launcher mods are allowed. Cheats mean a permanent ban.",
    meta: "Fair play",
    href: "/rules/fair-play",
  },
];

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

const toCard = (p: PatchNoteSummary, i: number): Card => ({
  key: p.id,
  tag: i === 0 ? "Latest" : "Patch",
  title: p.title,
  excerpt: p.excerpt,
  meta: `v${p.version} · ${fmtDate(p.publishedAt)}`,
  href: "/patchnotes",
});

export function NewsGrid() {
  const navigate = useNavigate();
  const [patches, setPatches] = useState<PatchNoteSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  const load = useCallback(() => {
    setError(null);
    fetchPatchnotes(1, 3)
      .then((r) => mounted.current && setPatches(r?.items ?? []))
      .catch((e: unknown) => mounted.current && setError(formatIpcError(e, "News unavailable")));
  }, []);

  useEffect(() => {
    mounted.current = true;
    load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  const patchCards = (patches ?? []).map(toCard);
  const featured: Card = patchCards[0] ?? {
    key: "empty",
    tag: error ? "Offline" : patches === null ? "Loading" : "News",
    title: error ? "News unavailable" : patches === null ? "Loading the latest news…" : "No patch published yet",
    excerpt: error ?? "Patch notes appear here as soon as they are published.",
    href: "/patchnotes",
  };
  const side = [...patchCards.slice(1), ...FIXED].slice(0, 4);

  return (
    <section className="cf-news2">
      <div className="cf-section-head">
        <h2>News</h2>
        <button type="button" className="cf-link-btn" onClick={() => navigate("/patchnotes")}>
          All patch notes
        </button>
      </div>
      <div className="cf-news2-grid">
        <NewsTile card={featured} featured onClick={error ? load : () => navigate(featured.href)} />
        {side.map((c) => (
          <NewsTile key={c.key} card={c} onClick={() => navigate(c.href)} />
        ))}
      </div>
    </section>
  );
}

function NewsTile({ card, featured, onClick }: { card: Card; featured?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`cf-tile${featured ? " cf-tile--featured" : ""}`} onClick={onClick}>
      <span className="cf-tile-body">
        <span className="cf-tag">{card.tag}</span>
        <span className="cf-tile-title">{card.title}</span>
        {featured && card.excerpt && <span className="cf-tile-excerpt">{card.excerpt}</span>}
        {card.meta && <span className="cf-tile-meta">{card.meta}</span>}
      </span>
    </button>
  );
}
