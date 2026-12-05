package gg.cursedfloors.client.menu;

import gg.cursedfloors.client.Theme;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.network.chat.Component;

/** Drawing helpers shared by the Cursed menus (ports of the Reborn DrawHelpers used by the title screen). */
public final class MenuDraw {
    private MenuDraw() {}

    /** Text scaled by {@code scale}, top-left at (x, y), optional 1px drop shadow. */
    public static void text(GuiGraphicsExtractor g, Font f, Component c, float x, float y, float scale, int color, boolean shadow) {
        g.pose().pushMatrix();
        g.pose().translate(x, y);
        g.pose().scale(scale, scale);
        if (shadow) g.text(f, c, 1, 1, 0x88000000, false);
        g.text(f, c, 0, 0, color, false);
        g.pose().popMatrix();
    }

    public static void rightAligned(GuiGraphicsExtractor g, Font f, Component c, float scale, int rightX, int y, int color) {
        int w = Math.round(f.width(c) * scale);
        text(g, f, c, rightX - w, y, scale, color, true);
    }

    public static void centered(GuiGraphicsExtractor g, Font f, Component c, float scale, int cx, int y, int color, boolean shadow) {
        int w = Math.round(f.width(c) * scale);
        text(g, f, c, cx - w / 2f, y, scale, color, shadow);
    }

    /** Centered text with tighter letter spacing ({@code tracking} unscaled px removed per letter). */
    public static void trackedCentered(GuiGraphicsExtractor g, Font f, String s, float scale, float tracking, int cx, int y, int color) {
        float total = 0f;
        for (int i = 0; i < s.length(); i++) {
            total += f.width(Theme.text(String.valueOf(s.charAt(i))));
            if (i < s.length() - 1) total -= tracking;
        }
        g.pose().pushMatrix();
        g.pose().translate(cx - total * scale / 2f, y);
        g.pose().scale(scale, scale);
        float x = 0f;
        for (int i = 0; i < s.length(); i++) {
            Component ch = Theme.text(String.valueOf(s.charAt(i)));
            int ix = Math.round(x);
            g.text(f, ch, ix + 1, 1, 0x99000000, false);
            g.text(f, ch, ix, 0, color, false);
            x += f.width(ch) - tracking;
        }
        g.pose().popMatrix();
    }

    public static void verticalFade(GuiGraphicsExtractor g, int x, int y, int w, int h, int top, int bottom) {
        if (w > 0 && h > 0) g.fillGradient(x, y, x + w, y + h, top, bottom);
    }

    public static void horizontalFade(GuiGraphicsExtractor g, int x, int y, int w, int h, int left, int right) {
        for (int i = 0; i < w; i++) g.fill(x + i, y, x + i + 1, y + h, Colors.lerp(left, right, (float) i / w));
    }

    /** Box with corners cut by {@code r} px steps (sharp, JJK-style "rounded" rect). */
    public static void roundedRect(GuiGraphicsExtractor g, int x, int y, int w, int h, int r, int color) {
        r = Math.max(0, Math.min(r, Math.min(w / 2, h / 2)));
        g.fill(x, y + r, x + w, y + h - r, color);
        for (int i = 0; i < r; i++) {
            int inset = r - i;
            g.fill(x + inset, y + i, x + w - inset, y + i + 1, color);
            g.fill(x + inset, y + h - i - 1, x + w - inset, y + h - i, color);
        }
    }

    public static void roundedOutlinedRect(GuiGraphicsExtractor g, int x, int y, int w, int h, int r, int fill, int border) {
        roundedRect(g, x, y, w, h, r, border);
        if (fill != 0) roundedRect(g, x + 1, y + 1, w - 2, h - 2, Math.max(0, r - 1), fill);
    }

    public static void dropShadow(GuiGraphicsExtractor g, int x, int y, int w, int h, int radius) {
        for (int i = radius; i >= 1; i--) {
            int c = Math.round(80f * (1f - (float) i / radius)) << 24;
            g.fill(x + i, y + h, x + w + i, y + h + i, c);
            g.fill(x + w, y + i, x + w + i, y + h, c);
        }
    }

    /** Small solid right-pointing chevron. */
    public static void rightArrow(GuiGraphicsExtractor g, int x, int y, int size, int color) {
        for (int i = 0; i < size; i++) {
            int half = Math.min(i, size - 1 - i);
            g.fill(x, y + i, x + half + 1, y + i + 1, color);
        }
    }
}
