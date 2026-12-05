import { HomeHero } from "../components/home/HomeHero";
import { NewsGrid } from "../components/home/NewsGrid";

export function Home() {
  return (
    <div className="cf-home2">
      <HomeHero />
      <NewsGrid />
    </div>
  );
}
