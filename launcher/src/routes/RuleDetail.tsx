import { Navigate, useNavigate, useParams } from "react-router";
import { ContentDetail } from "../components/content-pages/ContentDetail";
import { findRulesCategory } from "../lib/content-data";

export function RuleDetail() {
  const { slug = "" } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const cat = findRulesCategory(slug);

  if (!cat) {
    return <Navigate to="/rules" replace state={{ level: 2 }} />;
  }

  const intro = `This section covers every rule about <b>${cat.name}</b>. Breaking them can cost you your character — or your account.`;

  return (
    <ContentDetail
      variant="rules"
      category={cat}
      intro={intro}
      sections={cat.sections}
      onBack={() => navigate("/rules", { state: { level: 2 } })}
    />
  );
}
