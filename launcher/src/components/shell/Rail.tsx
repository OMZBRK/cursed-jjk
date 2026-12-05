import { useEffect, useRef, useState, type ComponentType } from "react";
import { useLocation, useNavigate } from "react-router";
import { AnimatePresence } from "framer-motion";
import { BookOpen, Compass, House, Puzzle, ScrollText, Settings } from "lucide-react";
import { useAuthStore } from "../../stores/auth-store";
import { useUpdateStore } from "../../stores/update-store";
import { UserMenuPopover } from "./UserMenuPopover";
import { MinecraftHead } from "../login/MinecraftHead";
import { DiscordGlyph, openDiscordInvite } from "../../lib/discord";
import { DISCORD_INVITE_URL } from "../../lib/content";

// Narrow icon rail (MMO client style): brand seal, main sections, then
// Discord, settings and the account at the bottom. Labels show as tooltips.

type Item = { id: string; label: string; route: string; icon: ComponentType<{ size?: number; strokeWidth?: number }> };

const ITEMS: Item[] = [
  { id: "home", label: "Home", route: "/home", icon: House },
  { id: "patchnotes", label: "Patch notes", route: "/patchnotes", icon: ScrollText },
  { id: "rules", label: "Rules", route: "/rules", icon: BookOpen },
  { id: "mods", label: "Mods", route: "/mods", icon: Puzzle },
  { id: "docs", label: "Guide", route: "/docs", icon: Compass },
];

export function Rail() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const user = useAuthStore((s) => s.user);
  const updateAvailable = useUpdateStore((s) => s.available);
  const requestUpdateOpen = useUpdateStore((s) => s.requestOpen);
  const [menuOpen, setMenuOpen] = useState(false);
  const userBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      userBtnRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const isActive = (route: string) => pathname === route || pathname.startsWith(`${route}/`);
  const pseudo = user?.displayName ?? user?.minecraftUsername ?? "Sorcerer";

  return (
    <aside className="cf-rail2" aria-label="Main navigation">
      <button
        type="button"
        className="cf-rail2-seal"
        onClick={() => {
          navigate("/home");
          if (updateAvailable) requestUpdateOpen();
        }}
        data-tip={updateAvailable ? "Launcher update available" : "Cursed Floors"}
        aria-label={updateAvailable ? "Home — launcher update available" : "Home"}
        data-pulse={updateAvailable || undefined}
      >
        <span aria-hidden>CF</span>
      </button>

      <nav className="cf-rail2-nav">
        {ITEMS.map(({ id, label, route, icon: Icon }) => {
          const active = isActive(route);
          return (
            <button
              key={id}
              type="button"
              className="cf-rail2-item"
              data-active={active || undefined}
              aria-current={active ? "page" : undefined}
              aria-label={label}
              data-tip={label}
              onClick={() => navigate(route)}
            >
              <Icon size={19} strokeWidth={1.75} />
            </button>
          );
        })}
      </nav>

      <div className="cf-rail2-bottom">
        <button
          type="button"
          className="cf-rail2-item"
          aria-label="Discord"
          data-tip={DISCORD_INVITE_URL ? "Discord" : "Discord — opening soon"}
          disabled={!DISCORD_INVITE_URL}
          onClick={() => void openDiscordInvite()}
        >
          <DiscordGlyph className="h-[18px] w-[18px]" />
        </button>
        <button
          type="button"
          className="cf-rail2-item"
          data-active={isActive("/settings") || undefined}
          aria-label="Settings"
          data-tip="Settings"
          onClick={() => navigate("/settings")}
        >
          <Settings size={19} strokeWidth={1.75} />
        </button>
        <div className="relative">
          <button
            ref={userBtnRef}
            type="button"
            className="cf-rail2-avatar"
            aria-label={`Account: ${pseudo}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            data-tip={pseudo}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <MinecraftHead seed={user?.minecraftUuid ?? pseudo} size={30} />
          </button>
          <AnimatePresence>{menuOpen && <UserMenuPopover onClose={() => setMenuOpen(false)} />}</AnimatePresence>
        </div>
      </div>
    </aside>
  );
}
