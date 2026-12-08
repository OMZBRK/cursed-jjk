package gg.cursedfloors.client.scene;

import gg.cursedfloors.client.menu.Colors;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.resources.Identifier;

import static gg.cursedfloors.client.scene.SceneSpace.*;

/**
 * Backdrop of the pre-menu, the main menu and the vanilla screens out of game: dark cedars framing a torii in a lake and
 * a temple under a red moon (textures: {@code tools/scenes/gen_menu_scene.py}).
 *
 * <p>Alive but calm: the layers slide with a slow camera and with the mouse, mist drifts, light rays breathe, the water
 * glints, the lantern flickers, crows pass, and something opens its eyes in the dark on the right
 * (it closes them when the mouse comes close).
 */
public final class MenuScene {

    private static final Identifier SKY = tex("scene_menu", "sky"), TEMPLE = tex("scene_menu", "temple"),
        LAKE = tex("scene_menu", "lake"), GROVE = tex("scene_menu", "grove"), FRAME = tex("scene_menu", "frame"),
        MIST = tex("scene_menu", "mist"), RAYS = tex("scene_menu", "rays"), GLOW = tex("scene_menu", "glow");

    /* from the generator: lantern flame, hidden eyes */
    private static final int LANTERN_X = 206, LANTERN_Y = 276, EYES_X = 566, EYES_Y = 214;

    private static double camX, camY;
    private static long last;

    private MenuScene() {}

    public static void draw(GuiGraphicsExtractor g) {
        Minecraft mc = Minecraft.getInstance();
        double t = time();
        begin(g);

        // camera: slow sway, plus the mouse, eased
        double mx = Math.max(-1, Math.min(1, mc.mouseHandler.xpos() / Math.max(1, mc.getWindow().getScreenWidth()) * 2 - 1));
        double my = Math.max(-1, Math.min(1, mc.mouseHandler.ypos() / Math.max(1, mc.getWindow().getScreenHeight()) * 2 - 1));
        long now = ms();
        double ease = last == 0 || now - last > 1000 ? 1 : 1 - Math.exp(-(now - last) / 450.0);
        last = now;
        camX += (-mx * 5 - camX) * ease;
        camY += (-my * 2.5 - camY) * ease;
        double cx = camX + 4 * Math.sin(t * 0.11), cy = camY + 1.5 * Math.sin(t * 0.17 + 1);

        layer(g, SKY, cx * 0.15, cy * 0.15, 1f);
        push(g, cx * 0.2, cy * 0.2);
        crows(g, 17, 70, 130);
        pop(g);
        layer(g, TEMPLE, cx * 0.35, cy * 0.35, 1f);
        layer(g, LAKE, cx * 0.35, cy * 0.35, 1f);
        push(g, cx * 0.35, cy * 0.35);
        glints(g, t);
        pop(g);
        drift(g, MIST, 1280, 110, 182 + cy * 0.4, 5, 440, cx * 0.4, 0.85f);
        layer(g, GROVE, cx * 0.6, cy * 0.6, 1f);
        drift(g, MIST, 1280, 110, 216 + cy * 0.7, -8, 90, cx * 0.7, 0.8f);
        layer(g, RAYS, cx * 0.5, cy * 0.5, (float) (0.75 + 0.25 * Math.sin(t * 0.5)));
        embers(g, t);
        layer(g, FRAME, cx, cy, 1f);
        push(g, cx, cy);
        float flame = (float) (0.50 + 0.10 * Math.sin(t * 7.3) + 0.08 * Math.sin(t * 12.7 + 1) + 0.06 * Math.sin(t * 2.1));
        sprite(g, GLOW, LANTERN_X - 32, LANTERN_Y - 32, 0, 64, 64, 64, 64, flame);
        double ux = left + (mx + 1) / 2 * (right - left), uy = top + (my + 1) / 2 * (bottom - top);
        watcher(g, t, Math.hypot(ux - EYES_X - 13, uy - EYES_Y - 4));
        pop(g);
        end(g);
    }

    /** Short lines of light on the water under the moon. */
    private static void glints(GuiGraphicsExtractor g, double t) {
        for (int i = 0; i < 26; i++) {
            double life = t * (0.35 + hash(i, 1) * 0.4) + hash(i, 2);
            long n = (long) Math.floor(life);
            long seed = n * 31 + i;
            double d = 4 + hash(seed, 3) * 84;
            int w = 3 + (int) (hash(seed, 5) * 11);
            int x = (int) (322 + (hash(seed, 4) - 0.5) * (50 + d * 1.3)), y = (int) (238 + d);
            int off = Math.abs(x + w / 2 - 322);
            if (off > 18 && off < 44 && y < 298) continue;         // pillars of the gate
            g.fill(x, y, x + w, y + 1, Colors.withAlpha(0xFFFFA184, (float) (Math.sin((life - n) * Math.PI) * 0.55)));
        }
    }

    private static void watcher(GuiGraphicsExtractor g, double t, double mouse) {
        double c = t % 19;
        double open = smooth(5, 6.2, c) * (1 - smooth(13, 13.5, c));
        if (Math.abs(c - 8.2) < 0.12 || Math.abs(c - 10.9) < 0.12) open = 0;       // blinks
        eyes(g, EYES_X, EYES_Y, open * smooth(38, 70, mouse), 0.9f);
    }

    private static void embers(GuiGraphicsExtractor g, double t) {
        int w = right - left, h = bottom - top;
        for (int i = 0; i < 34; i++) {
            double period = (h + 20) / (7 + hash(i, 1) * 12);
            double p = (t / period + hash(i, 2)) % 1.0;
            int x = left + (int) Math.round(hash(i, 3) * w + 7 * Math.sin(t * 0.7 + i));
            int y = bottom + 10 - (int) Math.round(p * (h + 20));
            int s = hash(i, 4) > 0.8 ? 2 : 1;
            float a = (float) (Math.sin(p * Math.PI) * (0.45 + 0.35 * Math.sin(t * 3 + i * 2)));
            g.fill(x, y, x + s, y + s, Colors.withAlpha(hash(i, 5) > 0.4 ? 0xFFFF5A44 : 0xFFFFB080, Math.max(0, a)));
        }
    }
}
