package gg.cursedfloors.client;

import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.network.chat.Component;

/** Small drawing helpers: scaled text, letter-spaced text, chamfered boxes. */
public final class Draw {
    private Draw() {}

    public static int width(Font font, Component text, float scale) {
        return Math.round(font.width(text) * scale);
    }

    public static void text(GuiGraphicsExtractor g, Font font, Component text, float x, float y, float scale, int color) {
        g.pose().pushMatrix();
        g.pose().translate(x, y);
        g.pose().scale(scale, scale);
        g.text(font, text, 0, 0, color, false);
        g.pose().popMatrix();
    }

    /** Width of {@code s} drawn with {@link #tracked}. */
    public static float trackedWidth(Font font, String s, java.util.function.Function<String, Component> style, float scale, float tracking) {
        float w = 0f;
        for (int i = 0; i < s.length(); i++) {
            w += font.width(style.apply(String.valueOf(s.charAt(i))));
            if (i < s.length() - 1) w += tracking;
        }
        return w * scale;
    }

    /** Text with extra letter spacing (Minecraft has none built in). */
    public static void tracked(GuiGraphicsExtractor g, Font font, String s, java.util.function.Function<String, Component> style,
                               float x, float y, float scale, float tracking, int color) {
        g.pose().pushMatrix();
        g.pose().translate(x, y);
        g.pose().scale(scale, scale);
        float cx = 0f;
        for (int i = 0; i < s.length(); i++) {
            Component ch = style.apply(String.valueOf(s.charAt(i)));
            g.text(font, ch, Math.round(cx), 0, color, false);
            cx += font.width(ch) + tracking;
        }
        g.pose().popMatrix();
    }

    /** Filled box with the top-right and bottom-left corners cut (launcher Play button shape). */
    public static void chamfer(GuiGraphicsExtractor g, int x0, int y0, int x1, int y1, int cut, int color) {
        for (int i = 0; i < cut; i++) {
            // top rows lose pixels on the right, bottom rows on the left
            g.fill(x0, y0 + i, x1 - (cut - i), y0 + i + 1, color);
            g.fill(x0 + (cut - i), y1 - i - 1, x1, y1 - i, color);
        }
        g.fill(x0, y0 + cut, x1, y1 - cut, color);
    }

    public static void outline(GuiGraphicsExtractor g, int x0, int y0, int x1, int y1, int color) {
        g.fill(x0, y0, x1, y0 + 1, color);
        g.fill(x0, y1 - 1, x1, y1, color);
        g.fill(x0, y0, x0 + 1, y1, color);
        g.fill(x1 - 1, y0, x1, y1, color);
    }
}
