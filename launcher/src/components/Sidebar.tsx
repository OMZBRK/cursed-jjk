import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { useLocation, useNavigate } from "react-router";
import { AnimatePresence } from "framer-motion";
import { Book, ChevronRight, FileQuestion, Home, Package, ShoppingBag, Sparkles } from "lucide-react";
import { useAuthStore } from "../stores/auth-store";
import { useUpdateStore } from "../stores/update-store";
import { UserMenuPopover } from "./shell/UserMenuPopover";
import { mapRole, ROLE_META } from "./sidebar/role";

// Labelled 232px navigation rail, grouped by section, with the brand
// lockup on top and the user card at the bottom (opens the user menu).

type SidebarItem = {
  id: string;
  label: string;
  route: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  badge?: string;
  /** Screen-reader text for the badge ("3 unread"). */
  badgeLabel?: string;
  dotBadge?: boolean;
  /** Screen-reader text for the dot ("new"). */
  dotLabel?: string;
};

type SidebarGroup = {
  id: string;
  label: string;
  items: SidebarItem[];
};

export function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const updateAvailable = useUpdateStore((s) => s.available);
  const requestUpdateOpen = useUpdateStore((s) => s.requestOpen);
  const [menuOpen, setMenuOpen] = useState(false);
  const userBtnRef = useRef<HTMLButtonElement>(null);

  // Escape closes the user menu and returns focus to the card.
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

  const groups = useMemo<SidebarGroup[]>(() => {
    return [
      {
        id: "main",
        label: "Main",
        items: [
          { id: "home", label: "Home", route: "/home", icon: Home },
          { id: "shop", label: "Shop", route: "/shop", icon: ShoppingBag },
        ],
      },
      {
        id: "game",
        label: "Game",
        items: [
          { id: "mods", label: "Mods", route: "/mods", icon: Package },
          { id: "patchnotes", label: "Patch Notes", route: "/patchnotes", icon: Sparkles },
          { id: "rules", label: "Rules", route: "/rules", icon: Book },
          { id: "docs", label: "Guide", route: "/docs", icon: FileQuestion },
        ],
      },
    ];
  }, []);

  // Active item from the pathname. Prefix match so /rules/<slug> keeps the
  // Rules item active.
  const activeId = useMemo(() => {
    const path = location.pathname;
    const all = groups.flatMap((g) => g.items);
    const match = all.find(
      (it) => path === it.route || path.startsWith(`${it.route}/`),
    );
    return match?.id ?? null;
  }, [groups, location.pathname]);

  const pseudo = user?.displayName ?? user?.minecraftUsername ?? "Sorcerer";
  const initial = pseudo.charAt(0).toUpperCase();
  const roleMeta = ROLE_META[mapRole(user?.role)];

  return (
    <aside className="cf-rail">
      <button
        type="button"
        onClick={() => {
          navigate("/home");
          if (updateAvailable) requestUpdateOpen();
        }}
        title={
          updateAvailable
            ? "Update available — click to install"
            : "Home"
        }
        aria-label={updateAvailable ? "Home — launcher update available" : "Home"}
        className="cf-rail-brand"
      >
        <span
          className={[
            "cf-rail-mark",
            updateAvailable && "cf-rail-mark--pulse",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          呪
        </span>
        <span className="cf-rail-brand-text">
          <span className="cf-rail-wordmark">CURSED</span>
          <span className="cf-rail-tagline">FLOORS</span>
        </span>
      </button>

      <nav className="cf-rail-nav" aria-label="Main navigation">
        {groups.map((group) => (
          <div key={group.id} className="cf-rail-group">
            <span className="cf-rail-group-label">{group.label}</span>
            {group.items.map((it) => {
              const Icon = it.icon;
              const active = activeId === it.id;
              return (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => navigate(it.route)}
                  data-active={active ? "true" : undefined}
                  aria-current={active ? "page" : undefined}
                  className="cf-rail-item"
                >
                  <span className="cf-rail-item-icon" aria-hidden>
                    <Icon size={18} />
                  </span>
                  <span className="cf-rail-item-label">{it.label}</span>
                  {it.badge ? (
                    <span className="cf-rail-item-badge">
                      <span aria-hidden>{it.badge}</span>
                      {it.badgeLabel && <span className="cf-sr-only">, {it.badgeLabel}</span>}
                    </span>
                  ) : it.dotBadge ? (
                    <span className="cf-rail-item-dot">
                      {it.dotLabel && <span className="cf-sr-only">, {it.dotLabel}</span>}
                    </span>
                  ) : (
                    active && (
                      <ChevronRight size={14} className="cf-rail-item-chev" aria-hidden />
                    )
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="cf-rail-foot">
        <button
          ref={userBtnRef}
          type="button"
          // Menu open: clicking the card must CLOSE it. Otherwise the
          // "outside popover" mousedown closed it and the click reopened it.
          onMouseDown={(e) => {
            if (menuOpen) e.stopPropagation();
          }}
          onClick={() => setMenuOpen((v) => !v)}
          aria-label={`User menu for ${pseudo}`}
          aria-haspopup="true"
          aria-expanded={menuOpen}
          data-open={menuOpen ? "true" : undefined}
          className="cf-rail-user"
        >
          <span className="cf-rail-user-avatar" aria-hidden>
            {initial}
            <span className="cf-rail-user-status" />
          </span>
          <span className="cf-rail-user-meta">
            <span className="cf-rail-user-name">{pseudo}</span>
            <span className="cf-rail-user-role" style={{ color: roleMeta.color }}>
              {roleMeta.label}
            </span>
          </span>
        </button>
        <AnimatePresence>
          {menuOpen && <UserMenuPopover onClose={() => setMenuOpen(false)} />}
        </AnimatePresence>
      </div>
    </aside>
  );
}
