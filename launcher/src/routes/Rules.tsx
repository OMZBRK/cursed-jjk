import { useNavigate } from "react-router";
import { CategoryGrid } from "../components/content-pages/CategoryGrid";
import { RULES_CATEGORIES } from "../lib/content-data";

// Rules: the category grid straight away; each card opens /rules/:id.
export function Rules() {
  const navigate = useNavigate();
  return (
    <div className="relative flex h-full flex-col">
      <CategoryGrid
        variant="rules"
        title="All the rules"
        accentWord="rules"
        categories={RULES_CATEGORIES}
        onPickCategory={(cat) => navigate(`/rules/${cat.id}`)}
      />
    </div>
  );
}
