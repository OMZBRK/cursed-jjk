import { useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import volutes from "./medias/discord_volutes.webp";
import { DISCORD_INVITE_URL } from "../../lib/content";
import { isTauri } from "../../lib/tauri";
import "./discord-card.css";

// "Official Discord" card on the home page. The invite comes from
// VITE_DISCORD_INVITE_URL; until the server exists the button is disabled
// and the card says it opens soon.

/** Opens a Discord invite in the system browser. */
export async function openDiscordInvite(url: string = DISCORD_INVITE_URL): Promise<void> {
  if (!isTauri) {
    // vite dev in a plain browser: no opener plugin.
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  await openUrl(url);
}

/** Discord logo (official mark), single colour: currentColor. */
export function DiscordLogo({ className = "cf-discord-logo" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M20.317 4.3698a19.7913 19.7913 0 0 0-4.8851-1.5152.0741.0741 0 0 0-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 0 0-.0785-.037 19.7363 19.7363 0 0 0-4.8852 1.515.0699.0699 0 0 0-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 0 0 .0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 0 0 .0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 0 0-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 0 1-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 0 1 .0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 0 1 .0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 0 1-.0066.1276 12.2986 12.2986 0 0 1-1.873.8914.0766.0766 0 0 0-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 0 0 .0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 0 0 .0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 0 0-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189z" />
    </svg>
  );
}

export function DiscordCard() {
  const [openError, setOpenError] = useState<string | null>(null);
  const link = DISCORD_INVITE_URL;
  const shortLink = link.replace(/^https?:\/\//, "");

  const join = () => {
    setOpenError(null);
    openDiscordInvite(link).catch(() => {
      setOpenError(`No browser found: open ${shortLink} manually.`);
    });
  };

  return (
    <div className="cf-discord-cadre">
      <article className="cf-discord" aria-label="Cursed Floors Discord">
        <div className="cf-discord-art" style={{ backgroundImage: `url(${volutes})` }} aria-hidden>
          <span className="cf-discord-icone cf-discord-glyph">呪</span>
        </div>

        <div className="cf-discord-corps">
          <span className="cf-discord-surtitre">
            <DiscordLogo className="cf-discord-logo cf-discord-logo--sm" />
            Official Discord
          </span>
          <h3 className="cf-discord-titre">Cursed Floors</h3>
          <p className="cf-discord-desc">
            Announcements, Frontline clears, beta tester recruitment and support: it all happens here.
          </p>
        </div>

        <div className="cf-discord-action">
          {link ? (
            <a
              className="cf-discord-bouton"
              href={link}
              title={`Open ${shortLink}`}
              onClick={(e) => {
                e.preventDefault();
                join();
              }}
            >
              <DiscordLogo />
              Join
            </a>
          ) : (
            <span className="cf-discord-bouton" aria-disabled="true" style={{ opacity: 0.55, cursor: "default" }}>
              <DiscordLogo />
              Soon
            </span>
          )}
          {openError ? (
            <span className="cf-discord-lien cf-discord-lien--erreur" role="alert">
              {openError}
            </span>
          ) : (
            <span className="cf-discord-lien">{link ? shortLink : "Opening before the closed beta"}</span>
          )}
        </div>
      </article>
    </div>
  );
}
