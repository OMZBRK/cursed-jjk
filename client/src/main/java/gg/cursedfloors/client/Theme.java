package gg.cursedfloors.client;

import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.FontDescription;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.network.chat.Style;
import net.minecraft.resources.Identifier;

/** Launcher palette and fonts (Bebas Neue for display, Inter for text). */
public final class Theme {
    private Theme() {}

    public static final int BG = 0xFF060607;
    public static final int SURFACE = 0xFF0C0C0E;
    public static final int LINE = 0xFF1D1D22;
    public static final int LINE_STRONG = 0xFF2C2C33;
    public static final int RED = 0xFFE3232C;
    public static final int RED_HI = 0xFFFF3A42;
    public static final int RED_DIM = 0xFF5A1014;
    public static final int FG = 0xFFF0EFF2;
    public static final int SUBTLE = 0xFFB9B8C0;
    public static final int MUTED = 0xFF7F7E88;
    public static final int DIM = 0xFF5F5E66;
    public static final int SUCCESS = 0xFF3DDC84;

    private static Style style(String id) {
        return Style.EMPTY.withFont(new FontDescription.Resource(Identifier.fromNamespaceAndPath("cursed", id)));
    }

    private static final Style DISPLAY = style("bebas");
    private static final Style BODY = style("inter");
    private static final Style BOLD = style("inter_bold");

    public static MutableComponent display(String s) { return Component.literal(s).setStyle(DISPLAY); }
    public static MutableComponent body(String s) { return Component.literal(s).setStyle(BODY); }
    public static MutableComponent bold(String s) { return Component.literal(s).setStyle(BOLD); }

    /** Same colour, new alpha (0..1). */
    public static int alpha(int argb, float a) {
        int al = Math.max(0, Math.min(255, Math.round(a * 255f)));
        return (al << 24) | (argb & 0x00FFFFFF);
    }
}
