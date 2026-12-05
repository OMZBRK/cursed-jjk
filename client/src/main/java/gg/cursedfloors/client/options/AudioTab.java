package gg.cursedfloors.client.options;

import net.minecraft.client.Minecraft;
import net.minecraft.client.Options;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.options.SoundOptionsScreen;
import net.minecraft.client.sounds.MusicManager;
import net.minecraft.sounds.SoundSource;

/**
 * AUDIO tab (port of Reborn's {@code AudioTab}): Général, Musique, Voix. Volumes wired to Minecraft's
 * {@link SoundSource}s. Reborn's Plasmo Voice page and OST player option are dropped (Reborn systems); the voice
 * page keeps the vanilla VOICE volume used by voice-chat mods. The audio device stays on the vanilla screen (door).
 */
public final class AudioTab {

    private AudioTab() {}

    /** Sound effects = every gameplay sound category. */
    private static final SoundSource[] SFX = {SoundSource.BLOCKS, SoundSource.HOSTILE, SoundSource.NEUTRAL,
        SoundSource.PLAYERS};
    private static final SoundSource[] AMBIENCE = {SoundSource.AMBIENT, SoundSource.WEATHER};

    private static final MusicManager.MusicFrequency[] FREQ = MusicManager.MusicFrequency.values();
    private static final String[] FREQ_LABELS = {"Normale", "Fréquente", "Continue"};

    public static PagedTab tab(Screen screen) {
        return new PagedTab(
            new PagedTab.Page("Général", new SettingsPage(p -> general(p, screen)), AudioTab::resetGeneral),
            new PagedTab.Page("Musique", new SettingsPage(AudioTab::music), AudioTab::resetMusic),
            new PagedTab.Page("Voix", new SettingsPage(AudioTab::voice), AudioTab::resetVoice));
    }

    private static Options options() {
        return Minecraft.getInstance().options;
    }

    // ---- Général ----
    private static void general(SettingsPage p, Screen screen) {
        Options o = options();
        if (o == null) return;
        p.slider("Volume principal", null, pct(o, SoundSource.MASTER), 0, 100, "%",
            v -> volume(SoundSource.MASTER, v));
        p.slider("Effets sonores", "Pas, blocs, créatures, joueurs.", pct(o, SoundSource.BLOCKS), 0, 100, "%",
            v -> volume(SFX, v));
        p.slider("Ambiance et météo", "Grottes, pluie, orage.", pct(o, SoundSource.AMBIENT), 0, 100, "%",
            v -> volume(AMBIENCE, v));
        p.slider("Interface", "Clics des menus.", pct(o, SoundSource.UI), 0, 100, "%", v -> volume(SoundSource.UI, v));
        p.toggle("Sous-titres", "Les bruitages écrits à l'écran.", o.showSubtitles().get(),
            v -> GraphicsTab.set(o.showSubtitles(), v));
        p.toggle("Son directionnel", "Son 3D pour un casque (HRTF).", o.directionalAudio().get(),
            v -> GraphicsTab.set(o.directionalAudio(), v));
        p.action("Périphérique audio", "Sortie son et tous les réglages audio de Minecraft.", "Ouvrir",
            () -> OptionsRedirect.openVanilla(new SoundOptionsScreen(screen, o)));
    }

    private static void resetGeneral() {
        Options o = options();
        if (o == null) return;
        set(o, SoundSource.MASTER, 100);
        for (SoundSource s : SFX) set(o, s, 100);
        for (SoundSource s : AMBIENCE) set(o, s, 100);
        set(o, SoundSource.UI, 100);
        o.showSubtitles().set(false);
        o.directionalAudio().set(false);
        o.save();
    }

    // ---- Musique ----
    private static void music(SettingsPage p) {
        Options o = options();
        if (o == null) return;
        p.slider("Musique", "Musiques du jeu et du serveur.", pct(o, SoundSource.MUSIC), 0, 100, "%",
            v -> volume(SoundSource.MUSIC, v));
        p.slider("Juke-box et blocs musicaux", null, pct(o, SoundSource.RECORDS), 0, 100, "%",
            v -> volume(SoundSource.RECORDS, v));
        p.cycle("Fréquence des musiques", "Silence entre deux morceaux.", FREQ_LABELS,
            Math.max(0, GraphicsTab.indexOf(FREQ, o.musicFrequency().get())),
            i -> GraphicsTab.set(o.musicFrequency(), FREQ[i]));
    }

    private static void resetMusic() {
        Options o = options();
        if (o == null) return;
        set(o, SoundSource.MUSIC, 100);
        set(o, SoundSource.RECORDS, 100);
        o.musicFrequency().set(MusicManager.MusicFrequency.DEFAULT);
        o.save();
    }

    // ---- Voix ----
    private static void voice(SettingsPage p) {
        Options o = options();
        if (o == null) return;
        p.slider("Voix", "Chat vocal de proximité (mods de voix).", pct(o, SoundSource.VOICE), 0, 100, "%",
            v -> volume(SoundSource.VOICE, v));
    }

    private static void resetVoice() {
        Options o = options();
        if (o == null) return;
        set(o, SoundSource.VOICE, 100);
        o.save();
    }

    // ---- tools ----
    private static int pct(Options o, SoundSource s) {
        return (int) Math.round(o.getSoundSourceOptionInstance(s).get() * 100);
    }

    private static void set(Options o, SoundSource s, int percent) {
        o.getSoundSourceOptionInstance(s).set(percent / 100.0);
    }

    /** Volume applied at once, {@code options.txt} written on slider release ({@link SaveQueue}). */
    private static void volume(SoundSource s, int percent) {
        Options o = options();
        if (o == null) return;
        set(o, s, percent);
        SaveQueue.options();
    }

    private static void volume(SoundSource[] all, int percent) {
        Options o = options();
        if (o == null) return;
        for (SoundSource s : all) set(o, s, percent);
        SaveQueue.options();
    }
}
