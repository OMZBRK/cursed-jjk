package gg.cursedfloors.client.options;

import gg.cursedfloors.client.ui.DaKit;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

/**
 * "Action" row button ("Ouvrir", "Choisir"): lacquered plate on the right, label on the left, red arrow at the end.
 * Width: the label + 30 GUI, at least 84 ({@link #widthFor}).
 */
public final class ActionWidget extends AbstractWidget {

    public static final int HEIGHT = 20;

    private final String label;
    private final Runnable action;

    public ActionWidget(int x, int y, int w, String label, Runnable action) {
        super(x, y, w, HEIGHT, Component.literal(label));
        this.label = label;
        this.action = action;
    }

    public static int widthFor(String label) {
        return Math.max(84, DaKit.width1(Minecraft.getInstance().font, label) + 30);
    }

    @Override
    protected void extractWidgetRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float a) {
        boolean hot = isHovered() && active;
        int x = getX(), y = getY(), w = getWidth(), h = getHeight();
        OptionsArt.button(g, x, y, w, !active ? 2 : hot ? 1 : 0);
        DaKit.text1Mid(g, Minecraft.getInstance().font, label, x + 10, y + h / 2f, hot ? DaKit.FG : DaKit.FG_VAL, 0);
        OptionsArt.arrow(g, x + w - 13, y + h / 2 - 4, hot ? 1f : 0.8f);
    }

    @Override
    public void onClick(MouseButtonEvent event, boolean doubleClick) {
        if (action != null) action.run();
    }

    @Override
    protected void updateWidgetNarration(NarrationElementOutput output) {
    }
}
