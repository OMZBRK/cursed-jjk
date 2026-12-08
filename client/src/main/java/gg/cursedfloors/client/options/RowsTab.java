package gg.cursedfloors.client.options;

import gg.cursedfloors.client.ui.DaKit;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.AbstractWidget;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.function.Consumer;
import java.util.function.IntConsumer;
import java.util.function.IntFunction;

/**
 * Immediate-mode base of the options pages (port of Reborn's {@code SectionedTab}).
 *
 * <p>Each subclass describes its content <b>once</b> in {@link #build()} with a small DSL ({@link #section},
 * {@link #row}, {@link #toggle}, {@link #slider}, {@link #choice}, {@link #cycle}, {@link #action},
 * {@link #value}...). {@code build()} is replayed in two passes, one to create and place the widgets
 * ({@code layout}), one to draw the passive labels ({@code renderPassive}); both advance the Y cursor identically,
 * so controls and labels can never drift apart (scrolling included).
 *
 * <p>Look: rows of {@value #ROW_H} GUI, label in ArcadePix x1 off-white capitals on the left (caps middle 11 GUI from
 * the top with a help line, 16 without), help line in half-size ArcadePix below (middle at 23), control right
 * aligned and centred on the row, dark separator at the bottom; the hovered row gets a dark red veil (one hovered
 * thing at a time).
 */
public abstract class RowsTab implements SettingsTab {

    protected static final int ROW_H = 34;
    protected static final int SECTION_GAP = 26;
    protected static final int BUTTON_H = 20;
    protected static final int BUTTON_GAP = 8;
    protected static final int CONTROL_W = 200;
    /** Height of widgets placed by {@link #row} (slider, segments, key), centred on the row. */
    protected static final int WIDGET_H = 24;

    private static final int HOVER_VEIL = DaKit.argb(0x2A0A0E, 0.55f);

    // ---- hover and requests to the screen (static: one options screen at a time) ----
    private static int mouseX = Integer.MIN_VALUE, mouseY = Integer.MIN_VALUE, bandTop, bandBottom;
    private static boolean wantsRefresh;

    /**
     * Set by the screen before each {@link #renderPassive}: mouse position and the visible band of the panel
     * (outside it, no row is hovered). {@code mx = Integer.MIN_VALUE}: nothing hovered.
     */
    public static void hover(int mx, int my, int top, int bottom) {
        mouseX = mx;
        mouseY = my;
        bandTop = top;
        bandBottom = bottom;
    }

    /** A value changed other settings (graphics preset, reset): lay the page out again. */
    public static void requestRefresh() {
        wantsRefresh = true;
    }

    public static boolean consumeRefresh() {
        boolean r = wantsRefresh;
        wantsRefresh = false;
        return r;
    }

    private final List<AbstractWidget> widgets = new ArrayList<>();
    private int contentHeight = 0;
    /** Left edge of each row's control (LAYOUT pass), to cut label and help before it (RENDER pass). */
    private int[] controlLeft = new int[16];
    private int line;

    private enum Pass { LAYOUT, RENDER }

    private Pass pass;
    private GuiGraphicsExtractor g;
    private Font font;
    private int originX;
    private int width;
    private int cursorY;
    private int controlX;
    private int controlW;

    /** Help line of the next row in red (key already taken); reset after the row. */
    protected boolean alertHint;

    /** Describes the content with the DSL. Replayed in 2 passes. */
    protected abstract void build();

    @Override
    public void layout(int x, int y, int width) {
        widgets.clear();
        begin(Pass.LAYOUT, null, x, y, width);
        build();
        this.contentHeight = cursorY - y;
        this.font = null;
    }

    @Override
    public void renderPassive(GuiGraphicsExtractor g, int x, int y, int width) {
        begin(Pass.RENDER, g, x, y, width);
        build();
        this.g = null;
        this.font = null;
    }

    private void begin(Pass p, GuiGraphicsExtractor g, int x, int y, int width) {
        this.pass = p;
        this.g = g;
        this.font = Minecraft.getInstance().font;
        this.originX = x;
        this.width = width;
        this.controlW = Math.max(150, Math.min(CONTROL_W, width - 130));
        this.controlX = x + width - controlW;
        this.cursorY = y;
        this.line = 0;
        this.alertHint = false;
    }

    @Override
    public List<AbstractWidget> widgets() {
        return widgets;
    }

    @Override
    public int height() {
        return contentHeight;
    }

    protected Font font() {
        return font;
    }

    protected int contentWidth() {
        return width;
    }

    // ---- DSL ----

    /** Heading inside a page: ArcadePix x1 red, rule to the right edge. */
    protected void section(String title) {
        if (pass == Pass.RENDER) {
            int w = OptionsArt.title(g, font, title, originX, cursorY + 8, DaKit.ACCENT, 0, true);
            OptionsArt.rule(g, originX + w + 8, originX + width, cursorY + 11);
        }
        cursorY += SECTION_GAP;
    }

    private void noteControl(int x) {
        if (line >= controlLeft.length) controlLeft = Arrays.copyOf(controlLeft, controlLeft.length * 2);
        controlLeft[line] = x;
    }

    private int currentControl() {
        return line < controlLeft.length && controlLeft[line] > originX ? controlLeft[line] : originX + width;
    }

    /** Hover veil, label and help line, then the separator. */
    private void label(String label, String hint) {
        int y = cursorY;
        if (mouseY >= y && mouseY < y + ROW_H - 2 && mouseY >= bandTop && mouseY < bandBottom
            && mouseX >= originX - 8 && mouseX < originX + width + 4) {
            g.fill(originX - 8, y, originX + width + 4, y + ROW_H - 2, HOVER_VEIL);
        }
        int room = Math.max(40, currentControl() - originX - 12);
        float ym = hint != null ? y + 11 : y + 16;
        DaKit.text1Mid(g, font, DaKit.ellipsis1(font, label, room), originX, ym, DaKit.FG, 0);
        if (hint != null) {
            DaKit.small(g, font, DaKit.ellipsisSmall(font, hint, room), originX, y + 23,
                alertHint ? DaKit.ACCENT_HI : DaKit.HINT, 0);
        }
        alertHint = false;
        g.fill(originX, y + ROW_H - 2, originX + width + 4, y + ROW_H - 1, DaKit.SEP);
    }

    /**
     * Label (+ help) on the left, control on the right. The {@code factory} is only called in the LAYOUT pass; it
     * gets (controlX, controlY, controlW) and returns a placed widget ({@code controlY}: top of a
     * {@value #WIDGET_H}-tall widget centred on the row).
     */
    protected void row(String label, String hint, WidgetFactory factory) {
        if (pass == Pass.RENDER) {
            label(label, hint);
        } else {
            AbstractWidget w = factory.create(controlX, cursorY + (ROW_H - WIDGET_H) / 2, controlW);
            widgets.add(w);
            noteControl(w.getX());
        }
        alertHint = false;
        line++;
        cursorY += ROW_H;
    }

    /** Read-only row: label (+ help) on the left, value on the right. */
    protected void valueRow(String label, String hint, String value, int valueColor) {
        if (pass == Pass.RENDER) {
            String v = value != null ? DaKit.ellipsis1(font, value, Math.max(40, width / 2 - 8)) : null;
            if (v != null) noteControl(originX + width - DaKit.width1(font, v));
            label(label, hint);
            if (v != null) DaKit.text1Mid(g, font, v, originX + width, cursorY + 16, valueColor, 2);
        } else {
            noteControl(0);
        }
        line++;
        cursorY += ROW_H;
    }

    /** Free vertical space. */
    protected void spacer(int px) {
        cursorY += px;
    }

    // ---- row kinds ----

    /** Lacquered switch on the right. */
    protected void toggle(String label, String hint, boolean value, Consumer<Boolean> onChange) {
        row(label, hint, (cx, cy, cw) -> new ToggleWidget(cx + cw - ToggleWidget.WIDTH + 1, cy + 1, value, onChange));
    }

    /** Red slider with its value on the right (integers {@code min}..{@code max}, suffix glued: "%"). */
    protected void slider(String label, String hint, int value, int min, int max, String suffix, IntConsumer onChange) {
        row(label, hint, (cx, cy, cw) -> new SliderWidget(cx, cy, cw, WIDGET_H, value, min, max, suffix, onChange));
    }

    /** Slider whose shown value is {@code format(raw)} (steps that are not whole units: 25 %, 0.1 s). */
    protected void slider(String label, String hint, int value, int min, int max, IntFunction<String> format,
                          IntConsumer onChange) {
        row(label, hint, (cx, cy, cw) -> new SliderWidget(cx, cy, cw, WIDGET_H, value, min, max, "", onChange, format));
    }

    /** Segments sized to their labels, right aligned. */
    protected void choice(String label, String hint, SegmentedWidget.Option[] options, String value,
                          Consumer<String> onChange) {
        row(label, hint, (cx, cy, cw) -> {
            int seg = 30;
            for (SegmentedWidget.Option o : options) seg = Math.max(seg, DaKit.width1(font, o.label()) + 16);
            int w = Math.min(Math.max(cw, width / 2), seg * options.length);
            return new SegmentedWidget(cx + cw - w, cy, w, WIDGET_H, options, value, onChange);
        });
    }

    /** Value list (lacquered button + chevron): a click goes to the next value, a right click to the previous. */
    protected void cycle(String label, String hint, String[] labels, int index, IntConsumer onChange) {
        row(label, hint, (cx, cy, cw) -> new CycleWidget(cx + cw - CycleWidget.WIDTH,
            cy + (WIDGET_H - CycleWidget.HEIGHT) / 2, CycleWidget.WIDTH, CycleWidget.HEIGHT, labels, index, onChange));
    }

    /** Action button ("Ouvrir", "Choisir") on the right. */
    protected void action(String label, String hint, String button, Runnable action) {
        row(label, hint, (cx, cy, cw) -> {
            int w = ActionWidget.widthFor(button);
            return new ActionWidget(cx + cw - w, cy + (WIDGET_H - ActionWidget.HEIGHT) / 2, w, button, action);
        });
    }

    /** Read-only value, red, on the right. */
    protected void value(String label, String hint, String value) {
        valueRow(label, hint, value, DaKit.ACCENT_HI);
    }

    @FunctionalInterface
    protected interface WidgetFactory {
        AbstractWidget create(int controlX, int controlY, int controlW);
    }
}
