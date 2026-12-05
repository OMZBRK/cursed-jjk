package gg.cursedfloors.client.menu;

import gg.cursedfloors.client.Theme;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.network.chat.Component;

/** Modal button (port of Reborn's RebornButton): ghost / danger / accent, animated hover glow. */
public class CursedButton extends Button {

    public enum Style { GHOST, DANGER, ACCENT }

    private final Style style;
    private float hover;
    private long lastFrameMs = System.currentTimeMillis();

    private CursedButton(int x, int y, int w, int h, String label, Style style, Button.OnPress onPress) {
        super(x, y, w, h, Theme.text(label), onPress, Button.DEFAULT_NARRATION);
        this.style = style;
    }

    public static CursedButton ghost(int x, int y, int w, int h, String label, Button.OnPress p) {
        return new CursedButton(x, y, w, h, label, Style.GHOST, p);
    }

    public static CursedButton danger(int x, int y, int w, int h, String label, Button.OnPress p) {
        return new CursedButton(x, y, w, h, label, Style.DANGER, p);
    }

    public static CursedButton accent(int x, int y, int w, int h, String label, Button.OnPress p) {
        return new CursedButton(x, y, w, h, label, Style.ACCENT, p);
    }

    @Override
    protected void extractContents(GuiGraphicsExtractor g, int mouseX, int mouseY, float delta) {
        Font f = Minecraft.getInstance().font;
        long now = System.currentTimeMillis();
        hover += ((isHovered() ? 1f : 0f) - hover) * Math.min(1f, (now - lastFrameMs) / 140f);
        hover = Math.max(0f, Math.min(1f, hover));
        lastFrameMs = now;

        int x0 = getX(), y0 = getY(), w = getWidth(), h = getHeight();
        int idleBg, hoverBg, idleBorder, hoverBorder, glow;
        switch (style) {
            case DANGER, ACCENT -> {
                idleBg = Colors.ACCENT_PRESSED; hoverBg = Colors.ACCENT;
                idleBorder = Colors.ACCENT; hoverBorder = Colors.ACCENT_HOVER; glow = Colors.ACCENT;
            }
            default -> {
                idleBg = 0; hoverBg = Colors.SURFACE_ELEVATED;
                idleBorder = Colors.BORDER_STRONG; hoverBorder = Colors.ACCENT; glow = Colors.ACCENT;
            }
        }

        float halo = hover * (0.6f + 0.4f * (float) Math.sin(now / 380.0));
        if (halo > 0.01f) {
            for (int i = 4; i >= 1; i--) {
                int a = Math.round(halo * (1f - i / 5f) * 110);
                MenuDraw.roundedRect(g, x0 - i, y0 - i, w + 2 * i, h + 2 * i, 2 + i, (a << 24) | (glow & 0xFFFFFF));
            }
        }
        MenuDraw.roundedOutlinedRect(g, x0, y0, w, h, 2, Colors.lerp(idleBg, hoverBg, hover), Colors.lerp(idleBorder, hoverBorder, hover));

        float s = 1f + 0.06f * hover;
        int tw = Math.round(f.width(getMessage()) * s), th = Math.round(f.lineHeight * s);
        int col = style == Style.GHOST ? Colors.lerp(Colors.FOREGROUND, Colors.WHITE_PURE, hover) : Colors.WHITE_PURE;
        MenuDraw.text(g, f, getMessage(), x0 + (w - tw) / 2f, y0 + (h - th) / 2f + 1, s, col, false);
    }

    @Override
    public void updateWidgetNarration(NarrationElementOutput out) {
    }
}
