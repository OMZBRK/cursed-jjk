package gg.cursedfloors.client.ui;

import com.mojang.blaze3d.platform.Window;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.gui.screens.options.OptionsScreen;

/**
 * GUI scale of the Cursed menus (port of Reborn's {@code ui/MenuScale}). Reference size: GUI scale 2 in 1080p, a
 * logical screen of about 960x540. While a Cursed menu is open we pick the scale whose logical height is closest to
 * {@value #TARGET_H} without going under {@value #MIN_W}x{@value #MIN_H}, so the menus have the same size on screen
 * whatever the player's GUI scale (2, 3, 4 or Auto), which then only applies to the in-game HUD and vanilla screens.
 * The player's setting is never changed: their scale comes back when the menu closes.
 *
 * <p>Applied by {@code mixin/MenuScaleScreenMixin} (before a screen's init) and {@code mixin/MenuScaleResizeMixin}
 * (window resize, GUI scale change).
 */
public final class MenuScale {

    public static final int MIN_W = 600, MIN_H = 330, TARGET_H = 540;

    private MenuScale() {}

    /**
     * Cursed screen that needs a minimum logical size (fixed layout, no compact mode): the largest scale that keeps
     * it is used instead (1366x768 -> scale 1 rather than 683x384).
     */
    public interface Floor {
        int floorW();

        int floorH();
    }

    /** Screens laid out in menu GUI units: ours (by package), plus the title, options and pause screens. */
    public static boolean isCursed(Screen s) {
        return s != null && (s.getClass().getName().startsWith("gg.cursedfloors.client.")
            || s instanceof TitleScreen || s instanceof OptionsScreen || s instanceof PauseScreen);
    }

    /** Scale to use for screen {@code s}; {@code scale} is the player's own (vanilla) scale. */
    public static int fit(Window w, int scale, Screen s) {
        if (!isCursed(s)) return scale;
        int minW = MIN_W, minH = MIN_H;
        if (s instanceof Floor f) {
            minW = Math.max(minW, f.floorW());
            minH = Math.max(minH, f.floorH());
        }
        return scale(w, minW, minH);
    }

    /** Menu scale for a minimum logical screen of {@code minW}x{@code minH}. */
    public static int scale(Window w, int minW, int minH) {
        int best = 1;
        double gap = Double.MAX_VALUE;
        for (int k = 1; k <= 8; k++) {
            int lw = w.getWidth() / k, lh = w.getHeight() / k;
            if (k > 1 && (lw < minW || lh < minH)) break;
            double d = Math.abs(lh - TARGET_H);
            if (d < gap) {
                gap = d;
                best = k;
            }
        }
        return best;
    }

    /** Menu scale of the current window (for anything drawn in menu units over the HUD). */
    public static int menuScale() {
        return scale(Minecraft.getInstance().getWindow(), MIN_W, MIN_H);
    }

    /** Recomputes the GUI scale for screen {@code s} (called just before its init, or when the last screen closes). */
    public static void apply(Minecraft mc, Screen s) {
        Window w = mc.getWindow();
        int base = w.calculateScale(mc.options.guiScale().get(), mc.isEnforceUnicode());
        int target = fit(w, base, s);
        if (w.getGuiScale() != target) w.setGuiScale(target);
    }
}
