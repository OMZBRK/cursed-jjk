// Splash shown while App.tsx waits for resumeSession() at boot. Visually
// matches index.html's HTML preload (title + indeterminate bar) so the
// handover is invisible. The preload goes away when React mounts; this
// component takes over until the session resume finishes.
export function ResumeSplash() {
  return (
    <div
      className="cf-resume-splash flex h-full w-full flex-col items-center justify-center gap-7"
      style={{
        background:
          "radial-gradient(ellipse 60% 50% at 50% 30%, rgba(229, 53, 44, 0.18) 0%, rgba(229, 53, 44, 0.05) 40%, transparent 75%), var(--color-background)",
      }}
    >
      <h1 className="cf-resume-title">CURSED FLOORS</h1>
      <p className="cf-resume-tagline">Resuming session</p>
      <div className="cf-resume-bar" role="progressbar" aria-label="Reprise" />
    </div>
  );
}
