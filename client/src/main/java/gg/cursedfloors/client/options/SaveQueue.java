package gg.cursedfloors.client.options;

import net.minecraft.client.Minecraft;

/**
 * Deferred writes of {@code options.txt}: while a slider is held ({@link SliderWidget#dragging()}), values apply at
 * each step but nothing is written; the write happens once, on release or when the screen closes. Outside a drag
 * (switch, segments, list) it is written right away.
 */
public final class SaveQueue {

    private static boolean options;

    private SaveQueue() {}

    /** Minecraft options to write. */
    public static void options() {
        options = true;
        if (!SliderWidget.dragging()) flush();
    }

    /** Writes what is pending (slider release, screen closed). */
    public static void flush() {
        if (!options) return;
        options = false;
        Minecraft mc = Minecraft.getInstance();
        if (mc != null && mc.options != null) mc.options.save();
    }
}
