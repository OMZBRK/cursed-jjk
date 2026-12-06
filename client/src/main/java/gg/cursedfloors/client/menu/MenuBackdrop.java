package gg.cursedfloors.client.menu;

import net.minecraft.client.gui.GuiGraphicsExtractor;

/**
 * Out-of-game backdrop: near-black to deep red gradient, side vignette and slow rising red embers.
 * Drawn by the title screen and, instead of the panorama, behind vanilla screens (server list, ...).
 */
public final class MenuBackdrop {

    private static final int BG_TOP = 0xFF070708;
    private static final int BG_BOTTOM = 0xFF2A0709;

    private MenuBackdrop() {}

    public static void draw(GuiGraphicsExtractor g, int w, int h) {
        // dark -> deep red, eased so the red sits low
        int steps = 48;
        for (int i = 0; i < steps; i++) {
            float t0 = (float) i / steps, t1 = (float) (i + 1) / steps;
            int y0 = Math.round(h * t0), y1 = Math.round(h * t1);
            g.fillGradient(0, y0, w, y1, Colors.lerp(BG_TOP, BG_BOTTOM, t0 * t0), Colors.lerp(BG_TOP, BG_BOTTOM, t1 * t1));
        }
        int band = Math.max(48, w / 6);
        MenuDraw.horizontalFade(g, 0, 0, band, h, 0x66000000, 0x00000000);
        MenuDraw.horizontalFade(g, w - band, 0, band, h, 0x00000000, 0x66000000);
        drawEmbers(g, w, h);
        int scrim = Math.max(64, h / 5);
        MenuDraw.verticalFade(g, 0, 0, w, scrim, 0x66000000, 0x00000000);
        MenuDraw.verticalFade(g, 0, h - scrim, w, scrim, 0x00000000, 0x88000000);
    }

    /** Slow rising red embers (cursed energy), deterministic from time, no state. */
    private static void drawEmbers(GuiGraphicsExtractor g, int w, int h) {
        // double: epoch seconds do not fit in a float (steps of 128 s)
        double now = System.currentTimeMillis() / 1000.0;
        for (int i = 0; i < 46; i++) {
            long seed = (i + 1) * 2654435761L;
            double speed = 9 + (seed >>> 7 & 15);          // px per second
            double period = (h + 40) / speed;
            double phase = (seed >>> 3 & 1023) / 1023.0;
            float t = (float) ((now / period + phase) % 1.0);
            int y = Math.round(h + 20 - t * (h + 40));
            float sway = (float) Math.sin(now / 1.4 + i) * 6f;
            int x = Math.round(((seed >>> 11 & 4095) / 4095f) * w + sway);
            int size = 1 + (int) (seed >>> 17 & 1) + (h > 400 ? 1 : 0);
            float life = (float) Math.sin(t * Math.PI);
            int col = Colors.withAlpha((seed >>> 19 & 1) == 0 ? Colors.ACCENT : 0xFFFF6B5A, 0.25f + 0.65f * life);
            g.fill(x, y, x + size, y + size, col);
        }
    }
}
