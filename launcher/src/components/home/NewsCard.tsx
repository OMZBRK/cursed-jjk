import { motion } from "framer-motion";
import { ArrowRight, type LucideIcon } from "lucide-react";

type Props = {
  kicker: string;
  title: string;
  excerpt: string;
  link: string;
  gradient: string;
  icon: LucideIcon;
  /** Variante visuelle. "large" = card heroique 2 colonnes, "small" = standard 1 colonne. */
  size?: "large" | "small";
  delay?: number;
  onClick?: () => void;
};

// Editorial card for the Home grid (kicker/title/excerpt/link/gradient/icon).
// Art band on top with gradient + icon, text body below. "large" variant for
// the hero card on the left of the news grid.
export function NewsCard({
  kicker,
  title,
  excerpt,
  link,
  gradient,
  icon: Icon,
  size = "small",
  delay = 0,
  onClick,
}: Props) {
  const isInteractive = !!onClick;

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -3 }}
      onClick={onClick}
      className={`cf-news-card cf-news-card--${size} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]`}
      role={isInteractive ? "button" : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      onKeyDown={(e) => {
        if (!isInteractive) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
    >
      <div
        className="cf-news-card-art"
        style={{ background: gradient }}
      >
        <Icon className="cf-news-card-icon" />
      </div>
      <div className="cf-news-card-body">
        <span className="cf-news-card-kicker">{kicker}</span>
        <h3 className="cf-news-card-title">{title}</h3>
        <p className="cf-news-card-excerpt">{excerpt}</p>
        <span className="cf-news-card-link">
          {link}
          <ArrowRight className="h-3 w-3" />
        </span>
      </div>
    </motion.article>
  );
}
