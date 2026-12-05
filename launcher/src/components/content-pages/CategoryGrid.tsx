import { motion } from "framer-motion";
import type { Category } from "../../lib/content-data";
import { CategoryCard } from "./CategoryCard";

type Props = {
  variant: "rules" | "lore";
  title: string;
  accentWord: string;
  categories: Category[];
  onPickCategory: (cat: Category) => void;
};

export function CategoryGrid({
  variant,
  title,
  accentWord,
  categories,
  onPickCategory,
}: Props) {
  const isLore = variant === "lore";
  return (
    <div className="cf-grid-page">
      <div className="mb-6 flex items-center justify-between">
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className={`cf-grid-title${isLore ? " is-lore" : ""}`}
        >
          {renderTitleWithAccent(title, accentWord)}
        </motion.h1>
      </div>
      <div className={`cf-cards-grid${isLore ? " is-lore" : ""}`}>
        {categories.map((c, i) => (
          <CategoryCard
            key={c.id}
            index={i}
            num={c.num}
            name={c.name}
            color={c.color}
            glow={c.glow}
            silhouette={c.silhouette}
            onClick={() => onPickCategory(c)}
          />
        ))}
      </div>
    </div>
  );
}

function renderTitleWithAccent(title: string, accentWord: string) {
  if (!accentWord || !title.includes(accentWord)) return title;
  const parts = title.split(accentWord);
  return parts.flatMap((p, i) =>
    i === 0
      ? [<span key={`p${i}`}>{p}</span>]
      : [<em key={`em${i}`}>{accentWord}</em>, <span key={`p${i}`}>{p}</span>],
  );
}
