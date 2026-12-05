package gg.cursedfloors.client;

import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.network.chat.Component;

/** Drawing helpers: whole-scale pixel text and the chamfered Play box. */
public final class Draw {
    private Draw() {}

    public static int width(Font font, String s, int scale) {
        return font.width(Theme.text(s)) * scale;
    }

    public static void text(GuiGraphicsExtractor g, Font font, String s, int x, int y, int scale, int color) {
        Component c = Theme.text(s);
        if (scale == 1) {
            g.text(font, c, x, y, color, false);
            return;
        }
        g.pose().pushMatrix();
        g.pose().translate(x, y);
        g.pose().scale(scale, scale);
        g.text(font, c, 0, 0, color, false);
        g.pose().popMatrix();
    }

    public static void centered(GuiGraphicsExtractor g, Font font, String s, int cx, int y, int scale, int color) {
        text(g, font, s, cx - width(font, s, scale) / 2, y, scale, color);
    }

    /** Filled box with the top-right and bottom-left corners cut (launcher Play button shape). */
    public static void chamfer(GuiGraphicsExtractor g, int x0, int y0, int x1, int y1, int cut, int color) {
        for (int i = 0; i < cut; i++) {
            g.fill(x0, y0 + i, x1 - (cut - i), y0 + i + 1, color);
            g.fill(x0 + (cut - i), y1 - i - 1, x1, y1 - i, color);
        }
        g.fill(x0, y0 + cut, x1, y1 - cut, color);
    }
}
