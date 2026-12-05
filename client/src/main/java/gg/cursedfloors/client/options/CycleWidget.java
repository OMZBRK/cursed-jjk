package gg.cursedfloors.client.options;

import com.mojang.blaze3d.platform.InputConstants;
import gg.cursedfloors.client.ui.DaKit;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.input.MouseButtonInfo;
import net.minecraft.network.chat.Component;

import java.util.function.IntConsumer;

/**
 * "List" row: lacquered button plate, value on the left, red chevron on the right. A click goes to the next value,
 * a right click to the previous one (no drop-down: the lists are short and nothing opens over the other rows).
 */
public final class CycleWidget extends AbstractWidget {

    public static final int WIDTH = 140, HEIGHT = 20;

    private final String[] labels;
    private final IntConsumer onChange;
    private int index;

    public CycleWidget(int x, int y, int w, int h, String[] labels, int index, IntConsumer onChange) {
        super(x, y, w, h, Component.empty());
        this.labels = labels;
        this.index = Math.max(0, Math.min(labels.length - 1, index));
        this.onChange = onChange;
    }

    @Override
    protected void extractWidgetRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float a) {
        if (labels.length == 0) return;
        boolean hot = isHovered();
        int x = getX(), y = getY(), w = getWidth(), h = getHeight();
        OptionsArt.button(g, x, y, w, hot ? 1 : 0);
        var font = Minecraft.getInstance().font;
        DaKit.text1Mid(g, font, DaKit.ellipsis1(font, labels[index], w - 26), x + 8, y + h / 2f,
            hot ? DaKit.FG : DaKit.FG_VAL, 0);
        OptionsArt.chevron(g, x + w - 12, y + h / 2 - 1, DaKit.ACCENT);
    }

    @Override
    protected boolean isValidClickButton(MouseButtonInfo info) {
        return info.button() == InputConstants.MOUSE_BUTTON_LEFT || info.button() == InputConstants.MOUSE_BUTTON_RIGHT;
    }

    @Override
    public void onClick(MouseButtonEvent event, boolean doubleClick) {
        if (labels.length < 2) return;
        int n = labels.length;
        index = event.button() == InputConstants.MOUSE_BUTTON_RIGHT ? (index + n - 1) % n : (index + 1) % n;
        if (onChange != null) onChange.accept(index);
    }

    @Override
    protected void updateWidgetNarration(NarrationElementOutput output) {
    }
}
