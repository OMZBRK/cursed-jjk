package gg.cursedfloors.client.ui;

import gg.cursedfloors.client.Theme;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;

import java.text.Normalizer;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Drawing kit of the Cursed menus (port of Reborn's {@code ui/DaKit}, black and red): whole-scale blits of the
 * generated textures (1 texel = 1 GUI unit), cuts (a panel smaller than its texture: top-left part, then the right
 * and bottom bands glued back), and pixel text. One font everywhere, ArcadePix:
 * <ul>
 *   <li>{@link #text1}: ArcadePix x1 in capitals (caps 7 GUI tall), labels, titles, values;</li>
 *   <li>{@link #small}: ArcadePix at half size ({@link #smallFactor}, crisp at every scale), mixed case, help lines.</li>
 * </ul>
 * ArcadePix has no accents: every string goes through {@link #caps} or {@link #plain} (accents stripped, typographic
 * signs folded to ASCII).
 */
public final class DaKit {

    private DaKit() {}

    /* ================================================================ palette (Reborn names -> JJK colours) */

    /** Off-white (Reborn's cream). */
    public static final int FG = Theme.FG;
    /** Values, not hovered (Reborn's cream value). */
    public static final int FG_VAL = 0xFFD8D7DC;
    /** Secondary text (Reborn's soft). */
    public static final int SOFT = Theme.SUBTLE;
    /** Help lines. */
    public static final int HINT = 0xFF8F8E98;
    /** Tab labels at rest (Reborn's muted gold). */
    public static final int REST = Theme.MUTED;
    /** Accent: titles, values, chevrons (Reborn's gold). */
    public static final int ACCENT = Theme.RED;
    public static final int ACCENT_HI = Theme.RED_HI;
    /** Row separators. */
    public static final int SEP = Theme.LINE;
    /** Hairline of the section rules. */
    public static final int RULE = 0xFF6A1016;
    /** Drop shadow of ArcadePix x1. */
    public static final int SHADOW = 0xFF000000;

    public static Identifier tex(String folder, String name) {
        return Identifier.fromNamespaceAndPath("cursed", "textures/gui/" + folder + "/" + name + ".png");
    }

    /* ================================================================ blits */

    public static void blit(GuiGraphicsExtractor g, Identifier id, int x, int y, float u, float v, int w, int h,
                            int tw, int th) {
        if (w <= 0 || h <= 0) return;
        g.blit(RenderPipelines.GUI_TEXTURED, id, x, y, u, v, w, h, tw, th);
    }

    public static void blit(GuiGraphicsExtractor g, Identifier id, int x, int y, float u, float v, int w, int h,
                            int tw, int th, int argb) {
        if (w <= 0 || h <= 0 || (argb >>> 24) == 0) return;
        g.blit(RenderPipelines.GUI_TEXTURED, id, x, y, u, v, w, h, tw, th, argb);
    }

    /**
     * Region (u0, v0, W, H) of an atlas drawn at (x, y) with size (w, h) <= (W, H), by cutting: the top-left
     * (w - capR) x (h - capB) part, then the right band (capR), the bottom band (capB) and the bottom-right corner
     * taken from the region's edges. The generator keeps those bands free of ornaments so the joins do not show.
     */
    public static void cut(GuiGraphicsExtractor g, Identifier id, int x, int y, int w, int h, int u0, int v0,
                           int W, int H, int capR, int capB, int tw, int th) {
        w = Math.min(w, W);
        h = Math.min(h, H);
        int lw = w - capR, lh = h - capB;
        blit(g, id, x, y, u0, v0, lw, lh, tw, th);
        blit(g, id, x + lw, y, u0 + W - capR, v0, capR, lh, tw, th);
        blit(g, id, x, y + lh, u0, v0 + H - capB, lw, capB, tw, th);
        blit(g, id, x + lw, y + lh, u0 + W - capR, v0 + H - capB, capR, capB, tw, th);
    }

    /** Horizontal cut only (button, slider groove): full height. */
    public static void cutH(GuiGraphicsExtractor g, Identifier id, int x, int y, int w, int u0, int v0, int W, int h,
                            int capR, int tw, int th) {
        w = Math.min(w, W);
        blit(g, id, x, y, u0, v0, w - capR, h, tw, th);
        blit(g, id, x + w - capR, y, u0 + W - capR, v0, capR, h, tw, th);
    }

    /* ================================================================ colours */

    public static int argb(int rgb, float a) {
        int al = Math.round(255 * Math.max(0f, Math.min(1f, a)));
        return al << 24 | (rgb & 0xFFFFFF);
    }

    /** White with alpha only (to modulate a blit). */
    public static int white(float a) {
        return argb(0xFFFFFF, a);
    }

    /* ================================================================ text */

    private static final Map<String, String> CAPS = new ConcurrentHashMap<>();
    private static final Map<String, String> PLAIN = new ConcurrentHashMap<>();

    /** Capitals without accents (ArcadePix x1 labels). Memoised: called every frame. */
    public static String caps(String s) {
        if (s == null) return "";
        String r = CAPS.get(s);
        if (r == null) {
            if (CAPS.size() > 4096) CAPS.clear();
            r = fold(s).toUpperCase(Locale.ROOT);
            CAPS.put(s, r);
        }
        return r;
    }

    /** Same case, accents stripped (ArcadePix help lines). Memoised. */
    public static String plain(String s) {
        if (s == null) return "";
        String r = PLAIN.get(s);
        if (r == null) {
            if (PLAIN.size() > 4096) PLAIN.clear();
            r = fold(s);
            PLAIN.put(s, r);
        }
        return r;
    }

    private static String fold(String s) {
        String n = Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        StringBuilder b = new StringBuilder(n.length());
        for (int i = 0; i < n.length(); i++) {
            char c = n.charAt(i);
            switch (c) {
                case '—', '–' -> b.append('-');
                case '’', '‘' -> b.append('\'');
                case '“', '”', '«', '»' -> b.append('"');
                case '…' -> b.append("...");
                case ' ', ' ' -> b.append(' ');
                case 'œ' -> b.append("oe");
                case 'Œ' -> b.append("OE");
                case 'æ' -> b.append("ae");
                case 'Æ' -> b.append("AE");
                default -> b.append(c);
            }
        }
        return b.toString();
    }

    /** Screen pixels per GUI unit. */
    public static int guiScale() {
        return Math.max(1, Minecraft.getInstance().getWindow().getGuiScale());
    }

    /** Half-size ArcadePix factor, crisp at every scale (2/3 at scale 3, 3/4 at scale 1). */
    public static float smallFactor() {
        int k = guiScale();
        if (k == 1) return 0.75f;
        return Math.max(1, Math.round(k / 2f)) / (float) k;
    }

    /** Snaps a GUI coordinate to the screen pixel grid (crisp text). */
    public static float snap(float v) {
        int k = guiScale();
        return Math.round(v * k) / (float) k;
    }

    public static void scaled(GuiGraphicsExtractor g, Font f, Component c, float x, float y, int col, float s) {
        g.pose().pushMatrix();
        g.pose().translate(snap(x), snap(y));
        g.pose().scale(s, s);
        g.text(f, c, 0, 0, col, false);
        g.pose().popMatrix();
    }

    /** Width in GUI units of {@code s} in ArcadePix x1 capitals. */
    public static int width1(Font f, String s) {
        return Math.max(0, f.width(Theme.text(caps(s))) - 1);
    }

    /**
     * ArcadePix x1 in capitals, top of the caps at y. anchor: 0 left, 1 centre, 2 right. Returns the width.
     */
    public static int text1(GuiGraphicsExtractor g, Font f, String s, float x, float y, int col, int anchor,
                            boolean shadow) {
        Component c = Theme.text(caps(s));
        int w = Math.max(0, f.width(c) - 1);
        int x0 = Math.round(anchor == 1 ? x - w / 2f : anchor == 2 ? x - w : x);
        int yy = Math.round(y);
        if (shadow) g.text(f, c, x0 + 1, yy + 1, SHADOW, false);
        g.text(f, c, x0, yy, col, false);
        return w;
    }

    /** ArcadePix x1, middle of the caps at ymid (caps are 7 units tall). */
    public static int text1Mid(GuiGraphicsExtractor g, Font f, String s, float x, float ymid, int col, int anchor) {
        return text1(g, f, s, x, ymid - 3.5f, col, anchor, false);
    }

    /** Width in GUI units of {@code s} in half-size ArcadePix (case kept). */
    public static float widthSmall(Font f, String s) {
        return f.width(Theme.text(plain(s))) * smallFactor();
    }

    /** Half-size ArcadePix (case kept), middle of the caps at ymid. Returns the width. */
    public static float small(GuiGraphicsExtractor g, Font f, String s, float x, float ymid, int col, int anchor) {
        float k = smallFactor();
        Component c = Theme.text(plain(s));
        float w = f.width(c) * k;
        float x0 = anchor == 1 ? x - w / 2f : anchor == 2 ? x - w : x;
        // drawn at y, ArcadePix caps span y .. y + 7 font units (same as text1): middle at 3.5
        scaled(g, f, c, x0, ymid - 3.5f * k, col, k);
        return w;
    }

    /** {@code s} cut with "..." to fit {@code maxW} GUI units in ArcadePix x1 capitals. */
    public static String ellipsis1(Font f, String s, int maxW) {
        String c = caps(s);
        if (width1(f, c) <= maxW) return c;
        String e = c;
        while (e.length() > 1 && width1(f, e + "...") > maxW) e = e.substring(0, e.length() - 1);
        return e.trim() + "...";
    }

    /** {@code s} cut with "..." to fit {@code maxW} GUI units in half-size ArcadePix. */
    public static String ellipsisSmall(Font f, String s, float maxW) {
        String c = plain(s);
        if (widthSmall(f, c) <= maxW) return c;
        String e = c;
        while (e.length() > 1 && widthSmall(f, e + "...") > maxW) e = e.substring(0, e.length() - 1);
        return e.trim() + "...";
    }

    /* ================================================================ real pixels */

    /** Switches to screen pixels (1 unit = 1 px) until {@link #endPx}. */
    public static void beginPx(GuiGraphicsExtractor g) {
        float k = 1f / guiScale();
        g.pose().pushMatrix();
        g.pose().scale(k, k);
    }

    public static void endPx(GuiGraphicsExtractor g) {
        g.pose().popMatrix();
    }
}
