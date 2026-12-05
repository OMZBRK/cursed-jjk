package gg.cursedfloors.client.options;

import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.AbstractWidget;

import java.util.List;

/** Tab made of pages, one per sub-category: the chosen page lays out and renders, the others wait. */
public final class PagedTab implements SettingsTab, SubList {

    /** A sub-category: name in the list, content, reset to defaults (null: no "Reinitialiser"). */
    public record Page(String name, SettingsTab content, Runnable reset) {}

    private final Page[] pages;
    private int chosen;

    public PagedTab(Page... pages) {
        this.pages = pages;
    }

    private SettingsTab page() {
        return pages[chosen].content();
    }

    @Override
    public void layout(int x, int y, int width) {
        page().layout(x, y, width);
    }

    @Override
    public List<AbstractWidget> widgets() {
        return page().widgets();
    }

    @Override
    public int height() {
        return page().height();
    }

    @Override
    public void renderPassive(GuiGraphicsExtractor g, int x, int y, int width) {
        page().renderPassive(g, x, y, width);
    }

    @Override
    public int subCount() {
        return pages.length;
    }

    @Override
    public String subName(int i) {
        return pages[i].name();
    }

    @Override
    public int chosen() {
        return chosen;
    }

    @Override
    public void choose(int i) {
        chosen = Math.max(0, Math.min(pages.length - 1, i));
    }

    @Override
    public boolean resettable() {
        return pages[chosen].reset() != null;
    }

    @Override
    public void resetSub() {
        Runnable r = pages[chosen].reset();
        if (r != null) r.run();
    }
}
