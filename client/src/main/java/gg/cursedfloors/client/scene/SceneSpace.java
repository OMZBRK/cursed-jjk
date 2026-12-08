package gg.cursedfloors.client.scene;

import com.mojang.blaze3d.platform.Window;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.resources.Identifier;

/**
 * Drawing space of the pixel-art scenes ({@code tools/scenes}): {@value #VW}x{@value #VH} units, 1 texel = 1 unit, whole
 * screen pixels per unit whenever the window allows it (3 in 1080p, 2 in 720p and 768p, 4 in 1440p, 6 in 4K), whatever
 * the GUI scale. Full layers overflow the scene by {@value #EX}x{@value #EY} units for parallax and other ratios.
 */
final class SceneSpace {

    static final int VW = 640, VH = 360, EX = 110, EY = 40, TW = VW + 2 * EX, TH = VH + 2 * EY;
    /** Part of the margins kept for the parallax. */
    private static final int SLACK = 12;

    /** Screen pixels per unit, and the visible part of the scene in units. */
    static float k = 3;
    static int left, top, right, bottom;

    private static final long T0 = System.nanoTime();

    private SceneSpace() {}

    /** Seconds since start: one clock for all scenes, so nothing jumps when the screen changes. */
    static double time() {
        return (System.nanoTime() - T0) / 1e9;
    }

    static long ms() {
        return System.nanoTime() / 1_000_000L;
    }

    static Identifier tex(String folder, String name) {
        return Identifier.fromNamespaceAndPath("cursed", "textures/gui/" + folder + "/" + name + ".png");
    }

    static void begin(GuiGraphicsExtractor g) {
        Window w = Minecraft.getInstance().getWindow();
        float pw = w.getWidth(), ph = w.getHeight();
        float need = Math.max(pw / (TW - 2 * SLACK), ph / (TH - 2 * SLACK));
        float cover = Math.max(pw / VW, ph / VH), contain = Math.min(pw / VW, ph / VH);
        float whole = (float) Math.ceil(need);
        k = whole <= cover * 1.1f ? whole : Math.max(need, contain);
        float ox = Math.round((pw - VW * k) / 2f) / k, oy = Math.round((ph - VH * k) / 2f) / k;
        left = (int) Math.floor(-ox);
        top = (int) Math.floor(-oy);
        right = (int) Math.ceil(pw / k - ox);
        bottom = (int) Math.ceil(ph / k - oy);
        float s = k / w.getGuiScale();
        g.pose().pushMatrix();
        g.pose().scale(s, s);
        g.pose().translate(ox, oy);
    }

    static void end(GuiGraphicsExtractor g) {
        g.pose().popMatrix();
    }

    /** Value snapped to the screen pixel. */
    static float snap(double v) {
        return Math.round(v * k) / k;
    }

    static void push(GuiGraphicsExtractor g, double dx, double dy) {
        g.pose().pushMatrix();
        g.pose().translate(snap(dx), snap(dy));
    }

    static void pop(GuiGraphicsExtractor g) {
        g.pose().popMatrix();
    }

    static void layer(GuiGraphicsExtractor g, Identifier id, double dx, double dy, float alpha) {
        push(g, dx, dy);
        sprite(g, id, -EX, -EY, 0, TW, TH, TW, TH, alpha);
        pop(g);
    }

    static void sprite(GuiGraphicsExtractor g, Identifier id, int x, int y, int u, int w, int h, int tw, int th, float alpha) {
        if (alpha <= 0.004f) return;
        int a = Math.min(255, Math.round(alpha * 255f));
        g.blit(RenderPipelines.GUI_TEXTURED, id, x, y, (float) u, 0f, w, h, tw, th, a << 24 | 0xFFFFFF);
    }

    /** Layer that tiles in x and drifts at {@code speed} units per second. */
    static void drift(GuiGraphicsExtractor g, Identifier id, int tw, int th, double y, double speed, double phase,
                      double dx, float alpha) {
        double o = (speed * time() + phase + dx) % tw;
        if (o < 0) o += tw;
        int x = (int) Math.floor(o);
        push(g, o - x, y);
        x -= tw;
        while (x + tw <= left - 1) x += tw;
        while (x > left - 1) x -= tw;
        for (; x < right; x += tw) sprite(g, id, x, 0, 0, tw, th, tw, th, alpha);
        pop(g);
    }

    /** Deterministic 0..1 hash: no Random, no state. */
    static double hash(long a, int b) {
        long z = a * 0x9E3779B97F4A7C15L + b * 0xBF58476D1CE4E5B9L;
        z = (z ^ (z >>> 30)) * 0xBF58476D1CE4E5B9L;
        z = (z ^ (z >>> 27)) * 0x94D049BB133111EBL;
        z ^= z >>> 31;
        return (z >>> 11) * 0x1.0p-53;
    }

    static float smooth(double e0, double e1, double x) {
        double t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
        return (float) (t * t * (3 - 2 * t));
    }

    /* ---- sprites shared by the scenes (textures/gui/scene_menu) ---- */

    private static final Identifier CROW = tex("scene_menu", "crow"), EYES = tex("scene_menu", "eyes");
    private static final int[] FLAP = {0, 1, 2, 3, 2, 1};

    /** A flight of crows crossing the picture to the right every {@code period} seconds. */
    static void crows(GuiGraphicsExtractor g, double period, double yMin, double yMax) {
        double t = time() + period * 0.6;
        long n = (long) Math.floor(t / period);
        for (long v = n - 1; v <= n; v++) {
            double lt = t - v * period, speed = 44 + hash(v, 1) * 14, yb = yMin + hash(v, 2) * (yMax - yMin);
            int count = 3 + (int) (hash(v, 0) * 4);
            for (int i = 0; i < count; i++) {
                double x = left - 20 + speed * lt - i * (12 + hash(v, 10 + i) * 12);
                double y = yb + (i % 2 == 0 ? 1 : -1) * (i * 4.5 + hash(v, 20 + i) * 4) + 3 * Math.sin(lt * 1.6 + i * 1.3) - lt * 1.5;
                if (x < left - 14 || x > right) continue;
                int f = Math.sin(lt * 0.8 + i) > 0.55 ? 2 : FLAP[(int) Math.floor(lt * 9 + i * 1.7) % FLAP.length];
                sprite(g, CROW, (int) Math.round(x), (int) Math.round(y), f * 14, 14, 9, 56, 9, 1f);
            }
        }
    }

    /** Pair of eyes, {@code open} from 0 (closed) to 1. */
    static void eyes(GuiGraphicsExtractor g, int x, int y, double open, float alpha) {
        int f = open < 0.12 ? 0 : open < 0.42 ? 1 : open < 0.8 ? 2 : 3;
        if (f > 0) sprite(g, EYES, x, y, f * 26, 26, 9, 104, 9, alpha);
    }
}
