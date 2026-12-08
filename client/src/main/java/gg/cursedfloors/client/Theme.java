package gg.cursedfloors.client;

import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.FontDescription;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.network.chat.Style;
import net.minecraft.resources.Identifier;

/** Palette and fonts: ArcadePix (pixel) everywhere, like the Reborn menus, except the pre-menu prompt (Belleza). */
public final class Theme {
    private Theme() {}

    public static final int BG = 0xFF060607;
    public static final int LINE = 0xFF1D1D22;
    public static final int LINE_STRONG = 0xFF2C2C33;
    public static final int RED = 0xFFE3232C;
    public static final int RED_HI = 0xFFFF3A42;
    public static final int FG = 0xFFF0EFF2;
    public static final int SUBTLE = 0xFFB9B8C0;
    public static final int MUTED = 0xFF7F7E88;
    public static final int DIM = 0xFF5F5E66;
    public static final int SUCCESS = 0xFF3DDC84;

    private static final Style ARCADE = Style.EMPTY.withFont(
        new FontDescription.Resource(Identifier.fromNamespaceAndPath("cursed", "arcadepix")));

    /** Pixel font: draw at whole scales (1, 2, 3...) so pixels stay square. */
    public static MutableComponent text(String s) { return Component.literal(s).setStyle(ARCADE); }

    /**
     * Thin smooth font of the pre-menu prompt, at scale 1. One font file per GUI scale: its oversampling matches the
     * screen pixels, which keeps the thin strokes sharp.
     */
    public static MutableComponent prompt(String s, int guiScale) {
        return Component.literal(s).setStyle(Style.EMPTY.withFont(new FontDescription.Resource(
            Identifier.fromNamespaceAndPath("cursed", "prompt_" + Math.max(1, Math.min(4, guiScale))))));
    }

    /** Same colour, new alpha (0..1). */
    public static int alpha(int argb, float a) {
        int al = Math.max(0, Math.min(255, Math.round(a * 255f)));
        return (al << 24) | (argb & 0x00FFFFFF);
    }
}
