package gg.cursedfloors.client.options;

import gg.cursedfloors.client.ui.DaKit;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

import java.util.function.Consumer;

/** Segmented control: N plates side by side, one active. */
public class SegmentedWidget extends AbstractWidget {

    /** One option: value key and shown label. */
    public record Option(String value, String label) {}

    private final Option[] options;
    private String current;
    private final Consumer<String> onChange;

    public SegmentedWidget(int x, int y, int width, int height, Option[] options, String initial,
                           Consumer<String> onChange) {
        super(x, y, width, height, Component.empty());
        this.options = options;
        this.current = initial;
        this.onChange = onChange;
    }

    @Override
    protected void extractWidgetRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float a) {
        if (options.length == 0) return;
        var font = Minecraft.getInstance().font;
        int segW = getWidth() / options.length;
        int py = getY() + (getHeight() - 16) / 2;
        for (int i = 0; i < options.length; i++) {
            Option o = options[i];
            int sx = getX() + i * segW;
            boolean active = o.value().equals(current);
            boolean hovered = isHovered() && mouseX >= sx && mouseX < sx + segW;
            OptionsArt.segment(g, sx + 1, py, segW - 3, active ? 2 : hovered ? 1 : 0);
            int col = active ? DaKit.FG : hovered ? 0xFFE0DFE4 : 0xFF9A99A3;
            DaKit.text1Mid(g, font, DaKit.ellipsis1(font, o.label(), segW - 8), sx + segW / 2f - 1, py + 8, col, 1);
        }
    }

    @Override
    public void onClick(MouseButtonEvent event, boolean doubleClick) {
        if (options.length == 0) return;
        int segW = getWidth() / options.length;
        int idx = (int) ((event.x() - getX()) / Math.max(1, segW));
        if (idx >= 0 && idx < options.length) {
            String v = options[idx].value();
            if (!v.equals(current)) {
                current = v;
                if (onChange != null) onChange.accept(v);
            }
        }
    }

    @Override
    protected void updateWidgetNarration(NarrationElementOutput output) {
    }
}
