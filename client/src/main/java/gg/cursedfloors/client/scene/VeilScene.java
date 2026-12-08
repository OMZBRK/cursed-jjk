package gg.cursedfloors.client.scene;

import gg.cursedfloors.client.Theme;
import gg.cursedfloors.client.menu.Colors;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.ConnectScreen;
import net.minecraft.client.gui.screens.LevelLoadingScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.contents.TranslatableContents;
import net.minecraft.resources.Identifier;

import static gg.cursedfloors.client.scene.SceneSpace.*;

/**
 * Connection scene, from the click on JOUER to the arrival in game: a city under a red moon, a figure on a rooftop and a
 * black veil that comes down on the city as the game loads (textures: {@code tools/scenes/gen_veil_scene.py}; after
 * Reborn's full-moon loading scene).
 *
 * <p>One continuous animation over three vanilla screens: {@code ConnectScreenMixin}, {@code LoadingOverlayMixin}
 * (server resource pack) and {@code LevelLoadingScreenMixin}. When the world is ready the veil falls over everything,
 * then the black fades on the game ({@code HudFadeMixin}).
 */
public final class VeilScene {

    private static final Identifier SKY = tex("scene_veil", "sky"), CITY = tex("scene_veil", "city"),
        HAZE = tex("scene_veil", "haze"), ROOF = tex("scene_veil", "roof"), VEIL = tex("scene_veil", "veil"),
        FIGURE = tex("scene_veil", "figure");

    private static final int BLACK = 0xFF040206;
    private static final int VEIL_W = 1280, VEIL_H = 96, STRIP = 4;
    private static final int FIGURE_X = 157, FIGURE_Y = 161;
    private static final long ENTER_MS = 600, FALL_MS = 750, REVEAL_MS = 800, SESSION_GAP_MS = 2500, NEVER = -100_000_000L;
    /** Veil height at the start, at the end of the connection, and with the world loaded. */
    private static final double LEVEL_START = -95, LEVEL_CONNECT = 70, LEVEL_LOADED = 150;

    private static long start, lastFrame = NEVER, fall = -1, reveal = -1;
    private static double level = LEVEL_START;
    private static float shown = -1;

    private static volatile boolean downloading;
    private static volatile long total = -1, received;

    private VeilScene() {}

    /* ---- session ---- */

    /** Is the scene on screen (or was it an instant ago)? */
    public static boolean active() {
        return ms() - lastFrame < 1000;
    }

    /** World loading screens of a remote server use the scene; single player keeps the vanilla one. */
    public static boolean forWorld() {
        Minecraft mc = Minecraft.getInstance();
        return mc.getCurrentServer() != null && !mc.isLocalServer();
    }

    /** Does the screen under the resource reload already show the scene? */
    public static boolean under(Screen s) {
        return s instanceof ConnectScreen || s instanceof LevelLoadingScreen && forWorld();
    }

    /** The world is ready: the veil falls first, then the screen may close. */
    public static boolean mayClose() {
        if (!forWorld() || !active()) return true;
        long now = ms();
        if (fall < 0) fall = now;
        if (now - fall < FALL_MS) return false;
        reveal = now;
        fall = -1;
        lastFrame = NEVER;
        return true;
    }

    /** Black fading on the game after the arrival. */
    public static void drawReveal(GuiGraphicsExtractor g) {
        if (reveal < 0) return;
        float p = (ms() - reveal) / (float) REVEAL_MS;
        if (p >= 1f) {
            reveal = -1;
            return;
        }
        g.fill(0, 0, g.guiWidth(), g.guiHeight(), Colors.withAlpha(BLACK, 1f - smooth(0, 1, p)));
    }

    /* ---- server pack download (network thread) ---- */

    public static void downloadStart() {
        received = 0;
        total = -1;
        downloading = true;
    }

    public static void downloadSize(long bytes) { total = bytes; }

    public static void downloaded(long bytes) { received = bytes; }

    public static void downloadEnd() { downloading = false; }

    /* ---- entry points ---- */

    public static void drawConnect(GuiGraphicsExtractor g, Component status) {
        String label = "CONNEXION AU SERVEUR";
        if (status != null && status.getContents() instanceof TranslatableContents c) {
            if (c.getKey().contains("joining")) label = "CHARGEMENT DU MONDE";
            else if (c.getKey().contains("transferring")) label = "CHANGEMENT DE SERVEUR";
        }
        draw(g, label, -1);
    }

    public static void drawPack(GuiGraphicsExtractor g, float progress) {
        draw(g, "APPLICATION DES RESSOURCES", progress);
    }

    public static void drawWorld(GuiGraphicsExtractor g, float progress) {
        draw(g, "CHARGEMENT DU MONDE", progress);
    }

    /* ---- scene ---- */

    private static void draw(GuiGraphicsExtractor g, String label, float progress) {
        long now = ms();
        if (now - lastFrame > SESSION_GAP_MS) {
            start = now;
            fall = -1;
            reveal = -1;
            level = LEVEL_START;
            shown = -1;
            lastFrame = now;
        }
        double dt = Math.min(0.1, (now - lastFrame) / 1000.0);
        lastFrame = now;
        if (downloading) {
            label = "TELECHARGEMENT DES RESSOURCES";
            progress = total > 0 ? Math.min(1f, received / (float) total) : -1;
        }

        // the veil only comes down: slowly while the progress is unknown, further as the world loads
        double age = (now - start) / 1000.0;
        double target = LEVEL_START + (LEVEL_CONNECT - LEVEL_START) * (1 - Math.exp(-age / 5.0));
        if (progress >= 0) target = Math.max(target, LEVEL_CONNECT - 60 + (LEVEL_LOADED - LEVEL_CONNECT + 60) * progress);
        if (target > level) level += (target - level) * (1 - Math.exp(-dt * 2.2));

        double t = time(), cx = 4 * Math.sin(t * 0.13);
        begin(g);
        layer(g, SKY, cx * 0.1, 0, 1f);
        layer(g, CITY, cx * 0.3, 0, 1f);
        drift(g, HAZE, 1280, 90, 214, 6, 300, 0, 0.9f);
        crows(g, 9, 120, 190);
        veil(g, level, t, 0);
        watchers(g, t);
        layer(g, ROOF, cx * 0.7, 0, 1f);
        push(g, cx * 0.7, 0);
        sprite(g, FIGURE, FIGURE_X, FIGURE_Y, 34 * ((int) Math.floor(t * 6) & 3), 34, 58, 136, 58, 1f);
        pop(g);
        bar(g, label, progress, t);
        if (fall >= 0) {
            double p = Math.min(1, (now - fall) / (double) (FALL_MS - 100));
            veil(g, top - 170 + (bottom - top + 200) * p * p, t, 517);
        }
        end(g);
        if (now - start < ENTER_MS) {
            g.fill(0, 0, g.guiWidth(), g.guiHeight(), Colors.withAlpha(BLACK, 1f - smooth(0, ENTER_MS, now - start)));
        }
    }

    /** Edge of the veil above column x: a dome, lower on the sides (same curve in the generator). */
    private static double edge(double x, double lv) {
        double u = (x - 320) / 320.0;
        return lv + 62 * u * u;
    }

    private static void veil(GuiGraphicsExtractor g, double lv, double t, int phase) {
        for (int x = Math.floorDiv(left, STRIP) * STRIP; x < right; x += STRIP) {
            int y = (int) Math.round(edge(x, lv) - 20 + 2.5 * Math.sin(t * 0.9 + x * 0.021) + 1.5 * Math.sin(t * 1.7 + x * 0.06));
            if (y > top) g.fill(x, top, x + STRIP, y, BLACK);
            if (y + VEIL_H > top && y < bottom) {
                int u = Math.floorMod(x + 400 + phase * STRIP, VEIL_W);
                sprite(g, VEIL, x, y, u, STRIP, VEIL_H, VEIL_W, VEIL_H, 1f);
            }
        }
    }

    /** Eyes opening here and there inside the veil. */
    private static void watchers(GuiGraphicsExtractor g, double t) {
        for (int i = 0; i < 4; i++) {
            double period = 5.5 + i * 1.3, c = (t + i * 2.3) / period;
            long n = (long) Math.floor(c);
            double p = (c - n) * period;
            int x = left + 30 + (int) (hash(n, 40 + i) * (right - left - 86));
            int y = (int) (edge(x + 13, level) - 34 - hash(n, 50 + i) * 70);
            if (y < top + 4) continue;
            eyes(g, x, y, smooth(0.6, 1.1, p) * (1 - smooth(3.2, 3.5, p)), 0.85f);
        }
    }

    /* ---- label, bar, percentage ---- */

    private static final int[] REDS = {0xFFFF9A86, 0xFFF0473F, 0xFFD62A30, 0xFFB01A24, 0xFF86121C};
    private static final int BORDER = 0xFF4A1420, RAIL = 0xFF12060C, RAIL_TOP = 0xFF090308, TEXT = 0xFFF0DCD6;

    private static void bar(GuiGraphicsExtractor g, String label, float progress, double t) {
        Font f = Minecraft.getInstance().font;
        float s = Math.max(2, Math.round(k * 0.7f)) / k;          // units per font pixel: whole screen pixels
        int w = Math.round((right - left) * 0.40f) & ~1, x = (left + right) / 2 - w / 2, y = bottom - 24;
        int dots = progress < 0 ? (int) Math.floor(t * 2.5) % 4 : 0;
        text(g, f, label + ".".repeat(dots), x, y - 5 - 7 * s, s);

        g.fill(x - 1, y, x + w + 1, y + 7, BORDER);
        g.fill(x, y - 1, x + w, y + 8, BORDER);
        g.fill(x, y, x + w, y + 7, RAIL);
        g.fill(x, y, x + w, y + 1, RAIL_TOP);
        if (progress >= 0) {
            shown = shown < 0 || progress < shown - 0.2f ? progress : shown + (progress - shown) * 0.25f;
            int fw = Math.round(w * Math.min(1f, shown));
            fill(g, x, y + 1, 0, fw, w, 1f);
            if (fw > 1 && fw < w) g.fill(x + fw - 1, y + 1, x + fw, y + 6, 0xFFFFE0D2);
            text(g, f, Math.round(Math.min(1f, progress) * 100) + "%", x + w + 6, y + (7 - 7 * s) / 2f, s);
        } else {
            shown = -1;
            int seg = w / 5, x0 = (int) Math.round(-seg + (t * 0.45 % 1.0) * (w + seg));
            fill(g, x, y + 1, x0 - seg / 2, x0, w, 0.35f);
            fill(g, x, y + 1, x0, x0 + seg, w, 1f);
        }
    }

    private static void fill(GuiGraphicsExtractor g, int x, int y, int a, int b, int w, float alpha) {
        a = Math.max(0, a);
        b = Math.min(w, b);
        if (b <= a) return;
        for (int i = 0; i < REDS.length; i++) g.fill(x + a, y + i, x + b, y + i + 1, Colors.withAlpha(REDS[i], alpha));
    }

    private static void text(GuiGraphicsExtractor g, Font f, String str, float x, float y, float s) {
        Component c = Theme.text(str);
        g.pose().pushMatrix();
        g.pose().translate(snap(x), snap(y));
        g.pose().scale(s, s);
        g.text(f, c, 1, 1, BLACK, false);
        g.text(f, c, 0, 0, TEXT, false);
        g.pose().popMatrix();
    }
}
