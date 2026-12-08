package gg.cursedfloors.client.options;

import net.minecraft.client.CloudStatus;
import net.minecraft.client.GraphicsPreset;
import net.minecraft.client.Minecraft;
import net.minecraft.client.OptionInstance;
import net.minecraft.client.Options;
import net.minecraft.server.level.ParticleStatus;

/**
 * GRAPHISMES tab (port of Reborn's {@code GraphismesTab}): Affichage, Rendu, Effets. Only settings really wired to
 * {@code mc.options}. Reborn's "Taille des menus" is dropped (menus follow {@code ui/MenuScale}); the in-game GUI
 * scale lives in Interface.
 */
public final class GraphicsTab {

    private GraphicsTab() {}

    /** Frame rate limits offered; 260 = unlimited (vanilla's cutoff). */
    private static final int[] FPS = {30, 60, 120, 144, 240, 260};
    private static final String[] FPS_LABELS = {"30 i/s", "60 i/s", "120 i/s", "144 i/s", "240 i/s", "Sans limite"};

    public static PagedTab tab() {
        return new PagedTab(
            new PagedTab.Page("Affichage", new SettingsPage(GraphicsTab::display), GraphicsTab::resetDisplay),
            new PagedTab.Page("Rendu", new SettingsPage(GraphicsTab::rendering), GraphicsTab::resetRendering),
            new PagedTab.Page("Effets", new SettingsPage(GraphicsTab::effects), GraphicsTab::resetEffects));
    }

    private static Options options() {
        return Minecraft.getInstance().options;
    }

    // ---- Affichage ----
    private static void display(SettingsPage p) {
        Options o = options();
        if (o == null) return;
        p.slider("Distance de rendu", "En tronçons ; plus haut : plus lourd à charger.", o.renderDistance().get(),
            min(o.renderDistance(), 2), max(o.renderDistance(), 16), "", v -> set(o.renderDistance(), v));
        p.slider("Champ de vision", "70 par défaut ; plus large, la vue se déforme sur les bords.", o.fov().get(), 30,
            110, "", v -> set(o.fov(), v));
        p.slider("Luminosité", null, (int) Math.round(o.gamma().get() * 100), 0, 100, "%",
            v -> set(o.gamma(), v / 100.0));
        p.cycle("Images par seconde", "Limite du jeu ; 60 suffit en RP.", FPS_LABELS, indexFps(o.framerateLimit().get()),
            i -> set(o.framerateLimit(), FPS[i]));
        p.toggle("Synchronisation verticale", "Limite les déchirures, plafonne aux Hz de l'écran.", o.enableVsync().get(),
            v -> set(o.enableVsync(), v));
        p.toggle("Plein écran", "Aussi avec F11.", o.fullscreen().get(), v -> set(o.fullscreen(), v));
    }

    private static void resetDisplay() {
        Options o = options();
        if (o == null) return;
        o.renderDistance().set(12);
        o.fov().set(70);
        o.gamma().set(0.5);
        o.framerateLimit().set(120);
        o.enableVsync().set(true);
        o.save();
    }

    // ---- Rendu ----
    /**
     * Fast and Fancy only: Fabulous needs a graphics card check (vanilla warning screen); it stays in the advanced
     * Minecraft options. A preset outside the list shows as a third value that cannot be picked.
     */
    private static final GraphicsPreset[] PRESETS = {GraphicsPreset.FAST, GraphicsPreset.FANCY};
    private static final String[] PRESET_LABELS = {"Rapide", "Détaillée"};
    private static final String[] PRESET_LABELS_FAB = {"Rapide", "Détaillée", "Fabuleuse"};
    private static final String[] PRESET_LABELS_CUSTOM = {"Rapide", "Détaillée", "Personnalisée"};
    private static final CloudStatus[] CLOUDS = {CloudStatus.OFF, CloudStatus.FAST, CloudStatus.FANCY};
    private static final String[] CLOUD_LABELS = {"Aucun", "Rapides", "Détaillés"};
    private static final ParticleStatus[] PARTICLES = {ParticleStatus.ALL, ParticleStatus.DECREASED,
        ParticleStatus.MINIMAL};
    private static final String[] PARTICLE_LABELS = {"Toutes", "Réduites", "Minimales"};

    private static void rendering(SettingsPage p) {
        Options o = options();
        if (o == null) return;
        GraphicsPreset gp = o.graphicsPreset().get();
        int iPreset = indexOf(PRESETS, gp);
        // "Personnalisée" shows once a setting left the preset; a click goes back to Fast
        p.cycle("Qualité graphique", "Change d'un coup les réglages ci-dessous.",
            iPreset >= 0 ? PRESET_LABELS : gp == GraphicsPreset.FABULOUS ? PRESET_LABELS_FAB : PRESET_LABELS_CUSTOM,
            iPreset < 0 ? 2 : iPreset,
            i -> {
                if (i < PRESETS.length) {
                    o.graphicsPreset().set(PRESETS[i]);
                    o.save();
                }
                RowsTab.requestRefresh();
            });
        p.cycle("Nuages", null, CLOUD_LABELS, Math.max(0, indexOf(CLOUDS, o.cloudStatus().get())),
            i -> setCustom(o, o.cloudStatus(), CLOUDS[i]));
        p.cycle("Particules", "Fumées, étincelles, effets des techniques.", PARTICLE_LABELS,
            Math.max(0, indexOf(PARTICLES, o.particles().get())), i -> setCustom(o, o.particles(), PARTICLES[i]));
        p.slider("Distance de simulation", "Distance où le monde bouge encore autour de toi.",
            o.simulationDistance().get(), min(o.simulationDistance(), 5), max(o.simulationDistance(), 16), "",
            v -> setCustom(o, o.simulationDistance(), v));
        // 0.5 .. 5.0 by quarters in vanilla: slider in quarters, shown in %
        p.slider("Distance des entités", "Joueurs, objets et créatures visibles de plus loin.",
            (int) Math.round(o.entityDistanceScaling().get() * 4), 2, 20, v -> v * 25 + "%",
            v -> setCustom(o, o.entityDistanceScaling(), v / 4.0));
        p.toggle("Ombres des entités", null, o.entityShadows().get(), v -> setCustom(o, o.entityShadows(), v));
        p.toggle("Occlusion ambiante", "Ombres douces dans les coins et sous les blocs.", o.ambientOcclusion().get(),
            v -> setCustom(o, o.ambientOcclusion(), v));
        p.slider("Mélange des biomes", "Transition des couleurs d'herbe et d'eau entre biomes.",
            o.biomeBlendRadius().get(), 0, 7, "", v -> setCustom(o, o.biomeBlendRadius(), v));
    }

    private static void resetRendering() {
        Options o = options();
        if (o == null) return;
        o.graphicsPreset().set(GraphicsPreset.FANCY);
        o.save();
    }

    // ---- Effets ----
    private static void effects(SettingsPage p) {
        Options o = options();
        if (o == null) return;
        p.toggle("Balancement de la vue", "La caméra suit le pas.", o.bobView().get(), v -> set(o.bobView(), v));
        p.slider("Distorsion de l'écran", "Nausée, portails.", pct(o.screenEffectScale()), 0, 100, "%",
            v -> set(o.screenEffectScale(), v / 100.0));
        p.slider("Effet de champ de vision", "La vue s'élargit en courant.", pct(o.fovEffectScale()), 0, 100, "%",
            v -> set(o.fovEffectScale(), v / 100.0));
        p.slider("Secousse aux dégâts", "La caméra penche quand tu es touché.", pct(o.damageTiltStrength()), 0, 100,
            "%", v -> set(o.damageTiltStrength(), v / 100.0));
        p.slider("Effet d'obscurité", null, pct(o.darknessEffectScale()), 0, 100, "%",
            v -> set(o.darknessEffectScale(), v / 100.0));
        p.toggle("Vignette", "Bords de l'écran assombris.", o.vignette().get(), v -> set(o.vignette(), v));
        p.toggle("Éclairs", "Le ciel s'illumine pendant l'orage.", !o.hideLightningFlash().get(),
            v -> set(o.hideLightningFlash(), !v));
    }

    private static void resetEffects() {
        Options o = options();
        if (o == null) return;
        o.bobView().set(true);
        o.screenEffectScale().set(1.0);
        o.fovEffectScale().set(1.0);
        o.damageTiltStrength().set(1.0);
        o.darknessEffectScale().set(1.0);
        o.vignette().set(true);
        o.hideLightningFlash().set(false);
        o.save();
    }

    // ---- tools ----
    /** Applied at once; {@code options.txt} written on slider release ({@link SaveQueue}). */
    static <T> void set(OptionInstance<T> opt, T v) {
        opt.set(v);
        SaveQueue.options();
    }

    /**
     * Rendering setting: Minecraft may switch the preset to Custom; the page is only rebuilt when the shown preset
     * changed (and the screen waits for the end of a drag to rebuild it).
     */
    private static <T> void setCustom(Options o, OptionInstance<T> opt, T v) {
        GraphicsPreset before = o.graphicsPreset().get();
        set(opt, v);
        if (o.graphicsPreset().get() != before) RowsTab.requestRefresh();
    }

    static int pct(OptionInstance<Double> opt) {
        return (int) Math.round(opt.get() * 100);
    }

    /** Bounds of an integer option (render distance: 16 or 32 depending on the machine). */
    static int max(OptionInstance<Integer> opt, int def) {
        return opt.values() instanceof OptionInstance.IntRange r ? r.maxInclusive() : def;
    }

    static int min(OptionInstance<Integer> opt, int def) {
        return opt.values() instanceof OptionInstance.IntRange r ? r.minInclusive() : def;
    }

    static <T> int indexOf(T[] tab, T v) {
        for (int i = 0; i < tab.length; i++) if (tab[i] == v) return i;
        return -1;
    }

    private static int indexFps(int fps) {
        int best = 0;
        for (int i = 1; i < FPS.length; i++) if (Math.abs(FPS[i] - fps) < Math.abs(FPS[best] - fps)) best = i;
        return best;
    }
}
