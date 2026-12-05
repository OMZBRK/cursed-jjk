package gg.cursedfloors.client.menu;

/**
 * Cursed Floors palette: same tokens as the Reborn menus, recoloured for the JJK art direction
 * (near-black surfaces, blood red accent, cold off-white text, no gold).
 */
public final class Colors {
    private Colors() {}

    public static final int BACKGROUND       = 0xFF060607;
    public static final int SURFACE          = 0xFF0C0C0E;
    public static final int SURFACE_ELEVATED = 0xFF141417;
    public static final int BORDER           = 0xFF1D1D22;
    public static final int BORDER_STRONG    = 0xFF2C2C33;

    public static final int FOREGROUND        = 0xFFF0EFF2;
    public static final int FOREGROUND_SUBTLE = 0xFFB9B8C0;
    public static final int FOREGROUND_MUTED  = 0xFF6E6D76;
    public static final int WHITE_PURE        = 0xFFFFFFFF;

    public static final int ACCENT         = 0xFFE3232C;
    public static final int ACCENT_HOVER   = 0xFFFF3A42;
    public static final int ACCENT_PRESSED = 0xFFA8121A;
    public static final int ACCENT_SOFT    = 0xFF2A0709;

    public static final int SUCCESS = 0xFF3DDC84;
    public static final int DANGER  = 0xFFE3232C;

    public static int withAlpha(int argb, float alpha) {
        int a = Math.round(Math.max(0f, Math.min(1f, alpha)) * 255f);
        return (a << 24) | (argb & 0x00FFFFFF);
    }

    public static int lerp(int a, int b, float t) {
        t = Math.max(0f, Math.min(1f, t));
        int aA = (a >>> 24) & 0xFF, aR = (a >>> 16) & 0xFF, aG = (a >>> 8) & 0xFF, aB = a & 0xFF;
        int bA = (b >>> 24) & 0xFF, bR = (b >>> 16) & 0xFF, bG = (b >>> 8) & 0xFF, bB = b & 0xFF;
        return (Math.round(aA + (bA - aA) * t) << 24) | (Math.round(aR + (bR - aR) * t) << 16)
            | (Math.round(aG + (bG - aG) * t) << 8) | Math.round(aB + (bB - aB) * t);
    }
}
