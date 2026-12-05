import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { HomeHeader } from "../components/home/HomeHeader";
import { HeroLaunchCard } from "../components/home/HeroLaunchCard";
import { NewsCard } from "../components/home/NewsCard";
import { FooterMega } from "../components/home/FooterMega";
import { DiscordCard } from "../components/home/DiscordCard";
import { fetchPatchnotes, type PatchNoteSummary } from "../lib/content";
import { formatIpcError } from "../lib/errors";
import {
  FRONTLINE_CARD,
  PATCH_CARD,
  PATCH_CARD_ERROR,
  PATCH_CARD_FALLBACK,
  PERMADEATH_CARD,
} from "../lib/mock-data";

/** Loading failure: real message, shown in the card. */
type Failed = { error: string };
type PatchState = PatchNoteSummary | null | Failed | "loading";

// While loading: not "nothing published", which would be wrong.
const PATCH_CARD_LOADING = {
  ...PATCH_CARD_FALLBACK,
  title: "Loading…",
  excerpt: "Fetching the latest published patch.",
};

const isFailed = (s: unknown): s is Failed =>
  typeof s === "object" && s !== null && "error" in s && typeof (s as Failed).error === "string";

export function Home() {
  const navigate = useNavigate();
  const [latestPatch, setLatestPatch] = useState<PatchState>("loading");
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const loadPatch = useCallback(() => {
    setLatestPatch("loading");
    fetchPatchnotes(1, 1)
      .then((res) => {
        if (mounted.current) setLatestPatch(res?.items?.[0] ?? null);
      })
      .catch((err: unknown) => {
        if (mounted.current) {
          setLatestPatch({ error: formatIpcError(err, "Latest patch unavailable") });
        }
      });
  }, []);

  useEffect(() => {
    loadPatch();
  }, [loadPatch]);

  const patchContent = resolvePatchContent(latestPatch);

  return (
    <div className="cf-home-page">
      <HomeHeader />

      <HeroLaunchCard />

      <section className="cf-home-section">
        <div className="cf-home-section-head">
          <h2 className="cf-home-section-title">News</h2>
        </div>
        <div className="cf-home-news-grid">
          <NewsCard
            size="large"
            kicker={patchContent.kicker}
            title={patchContent.title}
            excerpt={patchContent.excerpt}
            link={patchContent.link}
            gradient={PATCH_CARD.gradient}
            icon={PATCH_CARD.icon}
            delay={0.05}
            // On error the card retries the load ("Retry").
            onClick={isFailed(latestPatch) ? loadPatch : () => navigate(PATCH_CARD.href)}
          />
          {[FRONTLINE_CARD, PERMADEATH_CARD].map((card, i) => (
            <NewsCard
              key={card.kicker}
              kicker={card.kicker}
              title={card.title}
              excerpt={card.excerpt}
              link={card.link}
              gradient={card.gradient}
              icon={card.icon}
              delay={0.12 + i * 0.06}
              onClick={() => navigate(card.href)}
            />
          ))}
        </div>
      </section>

      <section className="cf-home-section">
        <div className="cf-home-section-head">
          <h2 className="cf-home-section-title">Community</h2>
        </div>
        <DiscordCard />
      </section>

      <FooterMega />
    </div>
  );
}

function resolvePatchContent(state: PatchState) {
  if (state === "loading") return PATCH_CARD_LOADING;
  if (state === null) return PATCH_CARD_FALLBACK;
  if (isFailed(state)) return { ...PATCH_CARD_ERROR, excerpt: state.error };
  return {
    kicker: `Patch ${state.version}`,
    title: state.title,
    excerpt: state.excerpt,
    link: PATCH_CARD.link,
  };
}
