package gg.cursedfloors.client.options;

import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

import java.util.function.Consumer;

/** Lacquered switch 40x14 centred in a 44x22 click area. */
public class ToggleWidget extends AbstractWidget {

    public static final int WIDTH = 44, HEIGHT = 22;

    private boolean checked;
    private final Consumer<Boolean> onChange;

    public ToggleWidget(int x, int y, boolean initial, Consumer<Boolean> onChange) {
        super(x, y, WIDTH, HEIGHT, Component.empty());
        this.checked = initial;
        this.onChange = onChange;
    }

    @Override
    protected void extractWidgetRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float a) {
        OptionsArt.toggle(g, getX() + (getWidth() - 40) / 2, getY() + (getHeight() - 14) / 2, checked, isHovered());
    }

    @Override
    public void onClick(MouseButtonEvent event, boolean doubleClick) {
        checked = !checked;
        if (onChange != null) onChange.accept(checked);
    }

    @Override
    protected void updateWidgetNarration(NarrationElementOutput output) {
    }
}
