package gg.cursedfloors.client.options;

import com.mojang.blaze3d.platform.InputConstants;
import gg.cursedfloors.client.ui.DaKit;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

/**
 * Rebind button of a {@link KeyMapping}, like the vanilla "Key Binds" screen: a click starts listening, the next key
 * or mouse button is assigned ({@link KeyMapping#setKey}, {@link KeyMapping#resetMapping()}, options saved), Escape
 * unbinds. One button listens at a time; the screen routes the next key and click to it ({@link #listening()}).
 * A key shared with another action gets a red outline and red text.
 */
public final class KeybindButton extends AbstractWidget {

    private static KeybindButton listening;

    private final KeyMapping mapping;

    public KeybindButton(int x, int y, int w, int h, KeyMapping mapping) {
        super(x, y, w, h, Component.empty());
        this.mapping = mapping;
    }

    /** Button waiting for a key, or null. */
    public static KeybindButton listening() {
        return listening;
    }

    /** Stops listening without changing anything (screen closed, page rebuilt). */
    public static void cancel() {
        listening = null;
    }

    /** Assigns the key (null = unbind), saves, stops listening. */
    public void assign(InputConstants.Key key) {
        mapping.setKey(key == null ? InputConstants.UNKNOWN : key);
        KeyMapping.resetMapping();
        Minecraft mc = Minecraft.getInstance();
        if (mc.options != null) mc.options.save();
        if (listening == this) listening = null;
        ControlsTab.invalidateConflicts();
    }

    @Override
    public void onClick(MouseButtonEvent event, boolean doubleClick) {
        listening = listening == this ? null : this;
    }

    @Override
    protected void extractWidgetRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float a) {
        Font font = Minecraft.getInstance().font;
        int x0 = getX(), y0 = getY(), w = getWidth(), h = getHeight();
        boolean live = listening == this;
        boolean hovered = isHovered();
        boolean conflict = !live && ControlsTab.conflictOf(mapping) != null;

        String key = mapping.isUnbound() ? "-" : mapping.getTranslatedKeyMessage().getString();
        String label = live ? "> " + key + " <" : key;
        // ArcadePix x1 when it fits, half size for long key names ("Bouton de la souris 4")
        boolean big = DaKit.width1(font, label) <= w - 12;
        String shown = big ? DaKit.caps(label) : DaKit.ellipsisSmall(font, label, w - 10);
        int tw = big ? DaKit.width1(font, shown) : Math.round(DaKit.widthSmall(font, shown));
        int pw = Math.min(w, Math.max(24, tw + 14));
        int xp = x0 + w - pw, py = y0 + (h - 16) / 2;
        OptionsArt.segment(g, xp + 1, py, pw - 3, live ? 2 : hovered ? 1 : 0);
        if (conflict) {
            int r = DaKit.ACCENT_HI, xa = xp + 1, xb = xp + pw - 2;
            g.fill(xa, py, xb, py + 1, r);
            g.fill(xa, py + 15, xb, py + 16, r);
            g.fill(xa, py + 1, xa + 1, py + 15, r);
            g.fill(xb - 1, py + 1, xb, py + 15, r);
        }
        int col = conflict ? DaKit.ACCENT_HI : live || hovered ? DaKit.FG : DaKit.FG_VAL;
        float cx = xp + pw / 2f - 1, cy = y0 + h / 2f;
        if (big) DaKit.text1Mid(g, font, shown, cx, cy, col, 1);
        else DaKit.small(g, font, shown, cx, cy, col, 1);
    }

    @Override
    protected void updateWidgetNarration(NarrationElementOutput output) {
    }
}
