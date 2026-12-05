package gg.cursedfloors.client.options;

import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.AbstractWidget;

import java.util.List;

/**
 * Content of one options page. Creates its clickable widgets in {@link #layout} (the screen adds them, scrolls and
 * clips them), draws its passive parts (labels, help lines) in {@link #renderPassive}, and reports its height for
 * scrolling.
 */
public interface SettingsTab {

    /** Creates the clickable widgets, positioned relative to (x, y). */
    void layout(int x, int y, int width);

    /** Widgets for the screen to add. */
    List<AbstractWidget> widgets();

    /** Total content height (scrolling). */
    int height();

    /** Draws the passive parts (labels, help lines). */
    void renderPassive(GuiGraphicsExtractor g, int x, int y, int width);
}
