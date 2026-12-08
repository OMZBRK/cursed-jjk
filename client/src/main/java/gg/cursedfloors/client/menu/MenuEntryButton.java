package gg.cursedfloors.client.menu;

import gg.cursedfloors.client.Theme;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.network.chat.Component;

import java.util.function.Supplier;

/**
 * Entry of the left vertical menu (port of Reborn's MenuEntryButton): ArcadePix label, left aligned.
 * On hover the label goes red and a ► cursor slides in from the left; optional info text on hover.
 */
public class MenuEntryButton extends Button {

    private static final int ARROW_SLOT = 16;
    private static final int ARROW_SIZE = 8;

    private final Component label;
    private final float scale;
    private boolean placeholder;
    private Supplier<String> hoverInfo;
    private float hoverAnim;
    private long appearAt;
    private long lastFrameMs;

    public MenuEntryButton(int x, int y, int width, int height, String text, float scale, Button.OnPress onPress) {
        super(x, y, width, height, Component.literal(text), onPress, Button.DEFAULT_NARRATION);
        this.label = Theme.text(text);
        this.scale = scale;
    }

    public MenuEntryButton placeholder() {
        this.placeholder = true;
        return this;
    }

    /** The entry fades and slides in from this time on. */
    public MenuEntryButton appearAt(long ms) {
        this.appearAt = ms;
        return this;
    }

    public MenuEntryButton withHoverInfo(Supplier<String> info) {
        this.hoverInfo = info;
        return this;
    }

    public static int labelWidth(Font f, String text, float scale) {
        return ARROW_SLOT + Math.round(f.width(Theme.text(text)) * scale);
    }

    @Override
    protected void extractContents(GuiGraphicsExtractor g, int mouseX, int mouseY, float delta) {
        Font f = Minecraft.getInstance().font;
        boolean hot = isHovered() || isFocused();

        long now = System.currentTimeMillis();
        float dt = lastFrameMs == 0L ? 0f : (now - lastFrameMs) / 1000f;
        lastFrameMs = now;
        hoverAnim += ((hot ? 1f : 0f) - hoverAnim) * Math.min(1f, dt * 12f);

        float in = Math.max(0f, Math.min(1f, (now - appearAt) / 350f));
        if (in <= 0.02f) return;
        in = 1f - (1f - in) * (1f - in);
        int x0 = getX() - Math.round((1f - in) * 14f), y0 = getY(), h = getHeight();
        int idle = placeholder ? Colors.FOREGROUND_MUTED : Colors.FOREGROUND_SUBTLE;
        int hover = placeholder ? Colors.FOREGROUND_SUBTLE : Colors.ACCENT_HOVER;
        int color = Colors.withAlpha(Colors.lerp(idle, hover, hoverAnim), in);

        if (hoverAnim > 0.02f) {
            int slide = Math.round((1f - hoverAnim) * -6f);
            MenuDraw.rightArrow(g, x0 + 2 + slide, y0 + (h - ARROW_SIZE) / 2, ARROW_SIZE, Colors.withAlpha(hover, hoverAnim));
        }

        int labelX = x0 + ARROW_SLOT;
        int labelY = y0 + (h - Math.round(f.lineHeight * scale)) / 2;
        MenuDraw.text(g, f, label, labelX, labelY, scale, color, true);

        if (hot && hoverInfo != null) {
            String info = hoverInfo.get();
            if (info != null && !info.isEmpty()) {
                int infoX = labelX + Math.round(f.width(label) * scale) + 10;
                g.text(f, Theme.text(info), infoX, y0 + (h - f.lineHeight) / 2, Colors.FOREGROUND_SUBTLE, true);
            }
        }
    }

    @Override
    public void updateWidgetNarration(NarrationElementOutput out) {
    }
}
