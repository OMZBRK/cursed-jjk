import { useAuthStore } from "../../stores/auth-store";

// Home header: greeting + account state. No avatar here: the sidebar
// already shows the user card (which opens the user menu).
export function HomeHeader() {
  const user = useAuthStore((s) => s.user);
  const pseudo = user?.displayName ?? user?.minecraftUsername ?? "Sorcerer";

  return (
    <header className="cf-home-header">
      <div className="cf-home-greeting">
        <div className="cf-home-greeting-line">
          <span>Welcome back,&nbsp;</span>
          <span className="cf-home-greeting-name">{pseudo}</span>
        </div>
        <div className="cf-home-greeting-meta">
          <span>Kansai · Floor 1</span>
          <span className="cf-home-greeting-sep">•</span>
          <span>Signed in</span>
        </div>
      </div>
    </header>
  );
}
