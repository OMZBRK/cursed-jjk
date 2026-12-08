package gg.cursedfloors.client.options;

import com.mojang.blaze3d.platform.InputConstants;
import gg.cursedfloors.client.ui.DaKit;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.options.OptionsScreen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.network.chat.Component;
import net.minecraft.sounds.SoundEvents;

import java.util.List;

/**
 * Cursed Floors options screen, black and red port of Reborn's "Paramètres" ({@code ConfigShellScreen}, template o2):
 * tabs on top, sub-list on the left, rows (label + help + control) on the right, "Reinitialiser la section", footer
 * "[Echap] RETOUR" and "Options de Minecraft" on the right. Lacquered backdrop and hanging header "PARAMETRES", five
 * hanging tabs with an icon (COMMANDES, INTERFACE, AUDIO, GRAPHISMES, COMPTE), two panels: the sub-list on the left
 * (selected = red plate, hover = dark plate) and the rows on the right ({@link RowsTab}). One hovered thing at a time.
 *
 * <p>Laid out in menu GUI units (about 960x540, {@code ui/MenuScale}). Every row is wired to vanilla
 * {@code Options}; Minecraft's own options screens are redirected here ({@link OptionsRedirect}) except through the
 * footer link and Compte > Avancé. Textures: {@code textures/gui/reglages/*} ({@code tools/gen_options_textures.py},
 * see {@link OptionsArt}).
 */
public class CursedOptionsScreen extends Screen {

    /** The five tabs, in bar order (icon: index in {@code onglets_pictos.png}). */
    public enum Tab {
        CONTROLS("Commandes", 0), INTERFACE("Interface", 1), AUDIO("Audio", 2), GRAPHICS("Graphismes", 3),
        ACCOUNT("Compte", 4);

        final String label;
        final int icon;

        Tab(String label, int icon) {
            this.label = label;
            this.icon = icon;
        }
    }

    private static final Tab[] TABS = Tab.values();

    // ---- template o2 measures (GUI units, 960x540 logical screen in 1080p) ----
    private static final int TAB_HOOK = 36;     // top of the tab cells
    private static final int TAB_SPAN = 520;
    private static final int SUB_W = 180, GAP = 10, MAIN_W_MAX = 600;
    private static final int PY = 88, FOOT_BOTTOM = 18, PANEL_BOTTOM = 36, PANEL_H_MAX = 648;
    private static final int SUB_STEP = 26;
    private static final int SCROLLBAR_MIN_THUMB = 24;
    private static final long CONFIRM_MS = 3000;
    private static final String MC_LABEL = "Options de Minecraft";
    private static final String KEY_LABEL = "Echap";
    private static final String BACK_LABEL = "Retour";

    /** Last tab and sub-category opened (session): the screen reopens where it was left. */
    private static Tab last = Tab.CONTROLS;
    private static final int[] LAST_SUB = new int[TABS.length];

    private final Screen parent;
    private final SettingsTab[] tabs = new SettingsTab[TABS.length];
    private final SubList[] lists = new SubList[TABS.length];
    private int activeIdx;

    private int scrollY = 0;
    private List<AbstractWidget> contentWidgets = List.of();
    private int[] baseWidgetY = new int[0];

    private boolean draggingScrollbar = false;
    private int scrollbarGrabDy = 0;
    /** End of the "Reinitialiser la section" confirmation window (0: none). */
    private long confirmUntil;

    public CursedOptionsScreen(Screen parent) {
        this(parent, null, -1);
    }

    /** Opens on a tab (null: the last one) and a sub-category (-1: the last one). */
    public CursedOptionsScreen(Screen parent, Tab tab, int sub) {
        super(Component.literal("Paramètres"));
        this.parent = parent;
        for (Tab t : TABS) {
            SettingsTab st = switch (t) {
                case CONTROLS -> new ControlsTab();
                case INTERFACE -> InterfaceTab.tab(this);
                case AUDIO -> AudioTab.tab(this);
                case GRAPHICS -> GraphicsTab.tab();
                case ACCOUNT -> AccountTab.tab(this);
            };
            tabs[t.ordinal()] = st;
            lists[t.ordinal()] = (SubList) st;
            SubList l = lists[t.ordinal()];
            if (t != Tab.CONTROLS && l.subCount() > 0) l.choose(Math.min(LAST_SUB[t.ordinal()], l.subCount() - 1));
        }
        Tab o = tab != null ? tab : last;
        this.activeIdx = o.ordinal();
        if (sub >= 0 && sub < lists[activeIdx].subCount()) lists[activeIdx].choose(sub);
        remember();
    }

    /** Screen the options came from (where we go back). */
    public Screen parent() {
        return parent;
    }

    private SettingsTab activeTab() {
        return tabs[activeIdx];
    }

    private SubList activeList() {
        return lists[activeIdx];
    }

    private void remember() {
        last = TABS[activeIdx];
        LAST_SUB[activeIdx] = activeList().chosen();
    }

    private void click(float pitch) {
        Minecraft.getInstance().getSoundManager().play(SimpleSoundInstance.forUI(SoundEvents.UI_BUTTON_CLICK, pitch));
    }

    // ---- geometry ----
    private int mainW() { return Math.max(200, Math.min(MAIN_W_MAX, this.width - 24 - SUB_W - GAP)); }
    private int subX() { return (this.width - (SUB_W + GAP + mainW())) / 2; }
    private int mainX() { return subX() + SUB_W + GAP; }
    private int panelBottom() { return PY + Math.min(PANEL_H_MAX, this.height - PANEL_BOTTOM - PY); }
    private int footY() { return this.height - FOOT_BOTTOM; }
    private int contentX() { return mainX() + 22; }
    /** Right edge of the rows (8 GUI left for the scrollbar). */
    private int rowsRight() { return mainX() + mainW() - 22 - 8; }
    private int contentW() { return rowsRight() - contentX(); }
    private int titleY() { return PY + 14; }
    private int viewportTop() { return PY + 32; }
    private int viewportBottom() { return panelBottom() - 12; }
    private int viewportH() { return Math.max(0, viewportBottom() - viewportTop()); }
    private int contentTopBase() { return PY + 36; }
    private int contentBottom() { return contentTopBase() + activeTab().height() + 8; }
    private int maxScroll() { return Math.max(0, contentBottom() - viewportBottom()); }
    private boolean hasScroll() { return maxScroll() > 0; }

    /** Centre of tab i: five tabs spread under the 520 header. */
    private int tabX(int i) {
        int span = Math.min(TAB_SPAN, this.width - 40);
        float pitch = span / (float) TABS.length;
        return Math.round(this.width / 2f - span / 2f + pitch * (i + 0.5f));
    }

    private int tabAt(double mx, double my) {
        if (my < TAB_HOOK + 4 || my > TAB_HOOK + 50) return -1;
        int span = Math.min(TAB_SPAN, this.width - 40);
        float pitch = span / (float) TABS.length;
        for (int i = 0; i < TABS.length; i++) {
            if (Math.abs(mx - tabX(i)) <= pitch / 2f) return i;
        }
        return -1;
    }

    /** Sub-category under the mouse (index in the full list), -1 otherwise. */
    private int subAt(double mx, double my) {
        int sx = subX() + 10, sw = SUB_W - 20;
        if (mx < sx || mx >= sx + sw) return -1;
        SubList l = activeList();
        int rank = 0;
        for (int i = 0; i < l.subCount(); i++) {
            if (!l.subVisible(i)) continue;
            int y = PY + 14 + SUB_STEP * rank++;
            if (my >= y && my < y + 20) return i;
        }
        return -1;
    }

    private String resetLabel() {
        return System.currentTimeMillis() < confirmUntil ? "Confirmer ?" : "Réinitialiser la section";
    }

    /** Click area of "Reinitialiser la section" (label + icon). */
    private boolean overReset(double mx, double my) {
        if (!activeList().resettable()) return false;
        int xr = rowsRight();
        int wl = DaKit.width1(this.font, resetLabel());
        int y = titleY();
        return mx >= xr - wl - 14 && mx < xr + 2 && my >= y && my < y + 14;
    }

    private int keyCapW() {
        return DaKit.width1(this.font, KEY_LABEL) + 14;
    }

    private boolean overBack(double mx, double my) {
        int x = subX();
        int w = keyCapW() + 7 + DaKit.width1(this.font, BACK_LABEL);
        return mx >= x && mx < x + w && my >= footY() - 9 && my < footY() + 9;
    }

    /** Right edge of "Options de Minecraft" (aligned with the rows panel). */
    private int mcRight() { return mainX() + mainW() - 4; }

    private int mcWidth() { return DaKit.width1(this.font, MC_LABEL) + 9; }

    private boolean overMinecraft(double mx, double my) {
        int xr = mcRight();
        return mx >= xr - mcWidth() - 4 && mx < xr + 2 && my >= footY() - 9 && my < footY() + 9;
    }

    /** Opens Minecraft's options screen as is (no redirection); its "Done" comes back here, on the same tab. */
    public void openMinecraftOptions() {
        Minecraft mc = Minecraft.getInstance();
        SaveQueue.flush();
        OptionsRedirect.openVanilla(new OptionsScreen(this, mc.options));
    }

    // ---- lifecycle ----
    @Override
    protected void init() {
        ControlsTab.invalidateConflicts();
        rebuildContent();
    }

    @Override
    public void tick() {
        super.tick();
        // no page rebuild during a drag: the held slider would be replaced under the mouse (wait for the release)
        if (!SliderWidget.dragging() && RowsTab.consumeRefresh()) {
            int s = scrollY;
            rebuildContent();
            scrollY = s;
            clampScroll();
            applyScroll();
        }
    }

    private void rebuildContent() {
        KeybindButton.cancel();
        for (AbstractWidget w : contentWidgets) this.removeWidget(w);
        activeTab().layout(contentX(), contentTopBase(), contentW());
        contentWidgets = activeTab().widgets();
        baseWidgetY = new int[contentWidgets.size()];
        for (int i = 0; i < contentWidgets.size(); i++) {
            AbstractWidget w = contentWidgets.get(i);
            baseWidgetY[i] = w.getY();
            this.addWidget(w);
        }
        clampScroll();
        applyScroll();
    }

    private void selectTab(int idx) {
        if (idx == activeIdx) return;
        activeIdx = idx;
        scrollY = 0;
        confirmUntil = 0;
        remember();
        click(1.0f);
        rebuildContent();
    }

    private void selectSub(int i) {
        SubList l = activeList();
        if (i == l.chosen()) return;
        l.choose(i);
        scrollY = 0;
        confirmUntil = 0;
        remember();
        click(1.2f);
        rebuildContent();
    }

    private void reset() {
        long now = System.currentTimeMillis();
        if (now >= confirmUntil) {
            confirmUntil = now + CONFIRM_MS;
            click(1.0f);
            return;
        }
        confirmUntil = 0;
        activeList().resetSub();
        click(0.8f);
        rebuildContent();
    }

    private void applyScroll() {
        int top = viewportTop();
        int bottom = viewportBottom();
        for (int i = 0; i < contentWidgets.size(); i++) {
            AbstractWidget w = contentWidgets.get(i);
            int y = baseWidgetY[i] - scrollY;
            w.setY(y);
            boolean outside = (y + w.getHeight() < top) || (y > bottom);
            w.visible = !outside;
            w.active = !outside;
        }
    }

    private void clampScroll() {
        scrollY = Math.max(0, Math.min(scrollY, maxScroll()));
    }

    // ---- rendering ----
    @Override
    public void extractBackground(GuiGraphicsExtractor g, int mouseX, int mouseY, float a) {
        OptionsArt.backdrop(g, this.width, this.height);
        Font f = this.font;
        int cx = this.width / 2;
        int bottom = panelBottom();

        OptionsArt.panel(g, subX(), PY, SUB_W, bottom - PY);
        OptionsArt.panel(g, mainX(), PY, mainW(), bottom - PY);

        // one hovered thing: tab, sub-category, reset, footer (rows have their own, RowsTab)
        int hovTab = tabAt(mouseX, mouseY);
        int hovSub = hovTab < 0 ? subAt(mouseX, mouseY) : -1;
        boolean hovReset = hovTab < 0 && hovSub < 0 && overReset(mouseX, mouseY);
        boolean hovBack = hovTab < 0 && hovSub < 0 && !hovReset && overBack(mouseX, mouseY);
        boolean hovMc = hovTab < 0 && hovSub < 0 && !hovReset && !hovBack && overMinecraft(mouseX, mouseY);

        // hanging tabs (under the header): plate with icon, label below
        for (int i = 0; i < TABS.length; i++) {
            int tx = tabX(i);
            boolean active = i == activeIdx, hot = i == hovTab && !active;
            int state = active ? 2 : hot ? 1 : 0;
            OptionsArt.tab(g, tx, TAB_HOOK, state);
            int ty = TAB_HOOK + 8 + (active ? 2 : 0);
            OptionsArt.tabIcon(g, TABS[i].icon, tx, ty + 3, state);
            OptionsArt.title(g, f, TABS[i].label, tx, ty + 27, active ? DaKit.FG : hot ? DaKit.FG_VAL : DaKit.REST, 1,
                true);
        }
        OptionsArt.header(g, cx);
        OptionsArt.title(g, f, "Paramètres", cx, 19, DaKit.FG, 1, true);

        // sub-list: red plate = selected, dark plate = hover
        SubList l = activeList();
        int sx = subX() + 10, sw = SUB_W - 20, rank = 0;
        for (int i = 0; i < l.subCount(); i++) {
            if (!l.subVisible(i)) continue;
            int y = PY + 14 + SUB_STEP * rank++;
            boolean sel = i == l.chosen(), hot = i == hovSub && !sel;
            if (sel) OptionsArt.button(g, sx, y, sw, 3);
            else if (hot) OptionsArt.button(g, sx, y, sw, 1);
            String name = DaKit.ellipsis1(f, l.subName(i), sw - 16);
            DaKit.text1Mid(g, f, name, sx + 9, y + 10, sel || hot ? DaKit.FG : DaKit.SOFT, 0);
        }

        // sub-category title (red, rule) and "Reinitialiser la section" at the end
        int x0 = contentX(), xr = rowsRight(), ty = titleY();
        String title = l.subTitle();
        int w = OptionsArt.title(g, f, title == null ? "" : title, x0, ty + 4, DaKit.ACCENT, 0, true);
        int ruleEnd = xr;
        if (l.resettable()) {
            boolean conf = System.currentTimeMillis() < confirmUntil;
            int col = conf ? DaKit.ACCENT_HI : hovReset ? DaKit.FG : DaKit.REST;
            int wl = DaKit.text1(g, f, resetLabel(), xr, ty + 4, col, 2, false);
            int xi = xr - wl - 10;
            OptionsArt.resetIcon(g, xi, ty + 7.5f, col);
            ruleEnd = xi - 8;
        }
        OptionsArt.rule(g, x0 + w + 8, ruleEnd, ty + 7);

        // footer "[Echap] RETOUR": lacquered key cap, then RETOUR
        int px = subX(), py = footY(), pw = keyCapW();
        OptionsArt.segment(g, px + 1, py - 8, pw - 3, hovBack ? 1 : 0);
        DaKit.text1Mid(g, f, KEY_LABEL, px + pw / 2f - 1, py, hovBack ? DaKit.FG : DaKit.ACCENT_HI, 1);
        DaKit.text1Mid(g, f, BACK_LABEL, px + pw + 7, py, hovBack ? DaKit.FG : DaKit.REST, 0);

        // "Options de Minecraft >" on the right of the footer: discreet, off-white on hover, chevron steps forward
        int xm = mcRight(), colMc = hovMc ? DaKit.FG : DaKit.REST;
        int xc = xm - 3 + (hovMc ? 1 : 0);
        for (int i = -2; i <= 2; i++) {
            int dx = 2 - Math.abs(i);
            g.fill(xc + dx - 2, py + i, xc + dx - 1, py + i + 1, colMc);
        }
        int wt = DaKit.width1(f, MC_LABEL);
        DaKit.text1Mid(g, f, MC_LABEL, xm - 9 - wt, py, colMc, 0);
        if (hovMc) g.fill(xm - 9 - wt, py + 6, xm - 9, py + 7, DaKit.ACCENT);
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float a) {
        super.extractRenderState(g, mouseX, mouseY, a);

        boolean inRows = mouseX >= mainX() && mouseX < mainX() + mainW() && !draggingScrollbar;
        RowsTab.hover(inRows ? mouseX : Integer.MIN_VALUE, mouseY, viewportTop(), viewportBottom());
        g.enableScissor(mainX() + 4, viewportTop(), mainX() + mainW() - 4, viewportBottom());
        activeTab().renderPassive(g, contentX(), contentTopBase() - scrollY, contentW());
        for (AbstractWidget w : contentWidgets) {
            if (w.visible) w.extractRenderState(g, mouseX, mouseY, a);
        }
        g.disableScissor();
        RowsTab.hover(Integer.MIN_VALUE, Integer.MIN_VALUE, 0, 0);

        if (hasScroll()) {
            OptionsArt.rail(g, scrollbarX(), viewportTop(), viewportH());
            OptionsArt.thumb(g, scrollbarX() - 1, thumbY(), thumbHeight());
        }
    }

    private int scrollbarX() {
        return mainX() + mainW() - 14;
    }

    private int thumbHeight() {
        int vh = viewportH();
        int total = Math.max(1, contentBottom() - viewportTop());
        return Math.max(SCROLLBAR_MIN_THUMB, (int) ((long) vh * vh / total));
    }

    private int thumbY() {
        int max = maxScroll();
        if (max <= 0) return viewportTop();
        int travel = viewportH() - thumbHeight();
        return viewportTop() + (int) ((long) travel * scrollY / max);
    }

    private boolean inViewport(double mx, double my) {
        return mx >= mainX() && mx < mainX() + mainW() && my >= viewportTop() && my <= viewportBottom();
    }

    private boolean overScrollbar(double mx, double my) {
        int x = scrollbarX();
        return mx >= x - 4 && mx <= x + 8 && my >= viewportTop() && my <= viewportBottom();
    }

    private void dragScrollbarTo(double my) {
        int travel = viewportH() - thumbHeight();
        if (travel <= 0) return;
        int top = (int) my - scrollbarGrabDy - viewportTop();
        top = Math.max(0, Math.min(travel, top));
        scrollY = (int) ((long) top * maxScroll() / travel);
        applyScroll();
    }

    // ---- input ----
    @Override
    public boolean mouseScrolled(double mx, double my, double scrollX, double scrollY) {
        if (hasScroll() && inViewport(mx, my)) {
            this.scrollY = Math.max(0, Math.min(maxScroll(), this.scrollY - (int) (scrollY * 24)));
            applyScroll();
            return true;
        }
        return super.mouseScrolled(mx, my, scrollX, scrollY);
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
        // a key button waiting for input takes the mouse button (like the vanilla Key Binds screen)
        KeybindButton waiting = KeybindButton.listening();
        if (waiting != null) {
            waiting.assign(InputConstants.Type.MOUSE.getOrCreate(event.button()));
            return true;
        }
        double mx = event.x(), my = event.y();
        if (event.button() == InputConstants.MOUSE_BUTTON_LEFT) {
            if (overBack(mx, my)) {
                click(1.0f);
                onClose();
                return true;
            }
            if (overMinecraft(mx, my)) {
                click(1.0f);
                openMinecraftOptions();
                return true;
            }
            int t = tabAt(mx, my);
            if (t >= 0) {
                selectTab(t);
                return true;
            }
            int s = subAt(mx, my);
            if (s >= 0) {
                selectSub(s);
                return true;
            }
            if (overReset(mx, my)) {
                reset();
                return true;
            }
            if (hasScroll() && overScrollbar(mx, my)) {
                draggingScrollbar = true;
                int ty = thumbY(), th = thumbHeight();
                if (my >= ty && my < ty + th) {
                    scrollbarGrabDy = (int) my - ty;
                } else {
                    scrollbarGrabDy = th / 2;
                    dragScrollbarTo(my);
                }
                return true;
            }
        }
        return super.mouseClicked(event, doubleClick);
    }

    @Override
    public boolean mouseDragged(MouseButtonEvent event, double dx, double dy) {
        if (draggingScrollbar) {
            dragScrollbarTo(event.y());
            return true;
        }
        return super.mouseDragged(event, dx, dy);
    }

    @Override
    public boolean mouseReleased(MouseButtonEvent event) {
        if (event.button() == InputConstants.MOUSE_BUTTON_LEFT && draggingScrollbar) {
            draggingScrollbar = false;
            return true;
        }
        boolean r = super.mouseReleased(event);
        // release that did not reach the slider (page rebuilt during the drag): write anyway
        if (event.button() == InputConstants.MOUSE_BUTTON_LEFT && SliderWidget.dragging()) SliderWidget.endDrag();
        return r;
    }

    /** A key button waiting for input gets the key first: Escape unbinds instead of closing the screen. */
    @Override
    public boolean keyPressed(KeyEvent event) {
        KeybindButton waiting = KeybindButton.listening();
        if (waiting != null) {
            waiting.assign(event.isEscape() ? null : InputConstants.getKey(event));
            return true;
        }
        return super.keyPressed(event);
    }

    @Override
    public void removed() {
        super.removed();
        KeybindButton.cancel();
        SliderWidget.endDrag();
        SaveQueue.flush();
    }

    @Override
    public void onClose() {
        SaveQueue.flush();
        Minecraft.getInstance().gui.setScreen(parent);
    }
}
