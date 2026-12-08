package gg.cursedfloors.client.options;

import gg.cursedfloors.client.ui.DaKit;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

import java.util.function.IntConsumer;
import java.util.function.IntFunction;

/** Horizontal slider: red groove and fill on the left (72 % of the width), value on the right. */
public class SliderWidget extends AbstractWidget {

    private int value;
    private final int min;
    private final int max;
    private final String suffix;
    private final IntConsumer onChange;
    private final IntFunction<String> format;
    private boolean held = false;

    /** Slider held with the mouse (one at a time): page refreshes and disk writes wait for the release. */
    private static SliderWidget heldSlider;

    public static boolean dragging() {
        return heldSlider != null;
    }

    /** Forced end of drag (release outside, screen closed): writes what is pending. */
    public static void endDrag() {
        heldSlider = null;
        SaveQueue.flush();
    }

    public SliderWidget(int x, int y, int width, int height, int initialValue, int min, int max, String suffix,
                        IntConsumer onChange) {
        this(x, y, width, height, initialValue, min, max, suffix, onChange, null);
    }

    /** {@code format}: shown value for a raw value (null: the number and the suffix). */
    public SliderWidget(int x, int y, int width, int height, int initialValue, int min, int max, String suffix,
                        IntConsumer onChange, IntFunction<String> format) {
        super(x, y, width, height, Component.empty());
        this.value = Math.max(min, Math.min(max, initialValue));
        this.min = min;
        this.max = max;
        this.suffix = suffix == null ? "" : suffix;
        this.onChange = onChange;
        this.format = format;
    }

    public void setValue(int v) {
        int clamped = Math.max(min, Math.min(max, v));
        if (clamped != value) {
            value = clamped;
            if (onChange != null) onChange.accept(value);
        }
    }

    private int trackW() {
        return Math.round(getWidth() * 0.72f);
    }

    @Override
    protected void extractWidgetRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float a) {
        int x0 = getX(), y0 = getY(), w = getWidth(), h = getHeight();
        float t = max > min ? (value - min) / (float) (max - min) : 0f;
        OptionsArt.slider(g, x0, y0 + (h - 10) / 2, trackW(), t, isHovered() || held);
        DaKit.text1Mid(g, Minecraft.getInstance().font, format != null ? format.apply(value) : value + suffix, x0 + w - 2, y0 + h / 2f, DaKit.ACCENT_HI, 2);
    }

    @Override
    public void onClick(MouseButtonEvent event, boolean doubleClick) {
        held = true;
        heldSlider = this;
        apply(event.x());
    }

    @Override
    protected void onDrag(MouseButtonEvent event, double dx, double dy) {
        if (held) apply(event.x());
    }

    @Override
    public void onRelease(MouseButtonEvent event) {
        held = false;
        if (heldSlider == this) endDrag();
    }

    private void apply(double mouseX) {
        float t = (float) (mouseX - getX()) / Math.max(1, trackW());
        t = Math.max(0f, Math.min(1f, t));
        setValue(min + Math.round(t * (max - min)));
    }

    @Override
    protected void updateWidgetNarration(NarrationElementOutput output) {
    }
}
