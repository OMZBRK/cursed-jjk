package gg.cursedfloors.client;

import com.mojang.blaze3d.platform.InputConstants;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.SharedConstants;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.PlayerFaceExtractor;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.multiplayer.JoinMultiplayerScreen;
import net.minecraft.client.gui.screens.options.OptionsScreen;
import net.minecraft.client.gui.screens.worldselection.SelectWorldScreen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.network.chat.Component;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.entity.player.PlayerSkin;

import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Supplier;

/**
 * Replaces the vanilla title screen (see GuiSetScreenMixin), styled like an MMO client:
 * a boot / "press any key" pre-menu, then a main menu with a player card, a system menu,
 * a server-select panel and an ENTER WORLD button.
 *
 * <p>Everything is laid out in a virtual "UI pixel" space of about 640x360, whatever the
 * window size and GUI scale, and drawn with one pixel font at whole multiples so it stays
 * crisp and compact. Input uses the 26.3 SDL constants (left button = 1).
 */
public final class CursedTitleScreen extends Screen {

    private static boolean preMenuDone;
    private static long menuShownAt;

    private record Entry(String label, Runnable action) {}

    private final List<Entry> entries = new ArrayList<>();
    private final List<int[]> rowBoxes = new ArrayList<>();
    private int[] enterBox = new int[4];
    private final long openedAt = System.currentTimeMillis();
    private Supplier<PlayerSkin> skin;
    private int hovered = -2; // -1 = enter world, >= 0 = entry index

    // UI space: 1 UI px = k physical px; drawn through pose().scale(k / guiScale)
    private int k = 1;
    private double gs = 1;
    private int W, H;

    public CursedTitleScreen() {
        super(Component.literal("Cursed Floors"));
    }

    @Override
    protected void init() {
        Minecraft mc = this.minecraft;
        entries.clear();
        entries.add(new Entry("SERVERS", () -> mc.gui.setScreen(new JoinMultiplayerScreen(this))));
        if (FabricLoader.getInstance().isDevelopmentEnvironment() || Boolean.getBoolean("cursed.devMenu")) {
            entries.add(new Entry("SINGLEPLAYER", () -> mc.gui.setScreen(new SelectWorldScreen(this))));
        }
        entries.add(new Entry("OPTIONS", () -> mc.gui.setScreen(new OptionsScreen(this, mc.options))));
        entries.add(new Entry("QUIT GAME", mc::stop));
        try {
            skin = mc.getSkinManager().createLookup(mc.getGameProfile(), false);
        } catch (RuntimeException e) {
            skin = null;
        }
        ServerStatus.INSTANCE.refreshSoon();
    }

    @Override
    public boolean shouldCloseOnEsc() {
        return false;
    }

    // ---- UI space ----------------------------------------------------------

    private void computeScale() {
        gs = Math.max(1, this.minecraft.getWindow().getGuiScale());
        int physW = (int) Math.round(this.width * gs);
        int physH = (int) Math.round(this.height * gs);
        k = Math.max(1, physH / 340);
        W = physW / k;
        H = physH / k;
    }

    private int ui(double gui) {
        return (int) Math.floor(gui * gs / k);
    }

    // ---- Input -------------------------------------------------------------

    private void endPreMenu() {
        preMenuDone = true;
        menuShownAt = System.currentTimeMillis();
        click();
    }

    private void click() {
        this.minecraft.getSoundManager().play(SimpleSoundInstance.forUI(SoundEvents.UI_BUTTON_CLICK, 1.0F));
    }

    private void enterWorld() {
        click();
        ServerTarget.join(this.minecraft, this);
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (!preMenuDone) {
            endPreMenu();
            return true;
        }
        if (event.key() == InputConstants.KEY_RETURN || event.key() == InputConstants.KEY_NUMPADENTER) {
            enterWorld();
            return true;
        }
        return super.keyPressed(event);
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
        if (!preMenuDone) {
            endPreMenu();
            return true;
        }
        if (event.button() == InputConstants.MOUSE_BUTTON_LEFT) {
            computeScale();
            int x = ui(event.x()), y = ui(event.y());
            if (in(enterBox, x, y)) {
                enterWorld();
                return true;
            }
            for (int i = 0; i < rowBoxes.size() && i < entries.size(); i++) {
                if (in(rowBoxes.get(i), x, y)) {
                    click();
                    entries.get(i).action().run();
                    return true;
                }
            }
        }
        return super.mouseClicked(event, doubleClick);
    }

    private static boolean in(int[] b, int x, int y) {
        return x >= b[0] && x < b[2] && y >= b[1] && y < b[3];
    }

    // ---- Rendering ---------------------------------------------------------

    @Override
    public void extractBackground(GuiGraphicsExtractor g, int mouseX, int mouseY, float a) {
        g.fill(0, 0, this.width, this.height, Theme.BG);
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float a) {
        computeScale();
        g.pose().pushMatrix();
        g.pose().scale((float) (k / gs), (float) (k / gs));
        drawBackdrop(g);
        if (!preMenuDone) {
            drawPreMenu(g, this.font);
        } else {
            ServerStatus.INSTANCE.maybeRefresh();
            drawMenu(g, this.font, ui(mouseX), ui(mouseY));
        }
        g.pose().popMatrix();
        super.extractRenderState(g, mouseX, mouseY, a);
    }

    private void drawBackdrop(GuiGraphicsExtractor g) {
        g.fillGradient(0, 0, W, H / 2, 0x16E3232C, 0x00E3232C);
        g.fillGradient(0, H / 2, W, H, 0x00000000, 0x40000000);
        for (int x = 0; x < W; x += 24) g.fill(x, 0, x + 1, H, 0x07FFFFFF);
        for (int y = 0; y < H; y += 24) g.fill(0, y, W, y + 1, 0x07FFFFFF);
        int sweep = (int) ((System.currentTimeMillis() / 30L) % (H + 40)) - 20;
        g.fillGradient(0, sweep - 12, W, sweep, 0x00E3232C, 0x0CE3232C);
        g.fill(0, sweep, W, sweep + 1, 0x18E3232C);
    }

    // ---- Pre-menu ----------------------------------------------------------

    private void drawPreMenu(GuiGraphicsExtractor g, Font font) {
        long t = System.currentTimeMillis() - openedAt;
        screenBrackets(g, 10, Theme.LINE_STRONG);

        String[] boot = {
            "> CURSED FLOORS CLIENT " + modVersion(),
            "> MINECRAFT " + mcVersion(),
            "> SERVER KYOTO ... " + statusWord(),
            "> READY",
        };
        int chars = (int) (t / 16L);
        int by = 18;
        for (String line : boot) {
            int n = Math.min(line.length(), Math.max(0, chars));
            if (n > 0) Draw.text(g, font, line.substring(0, n), 18, by, 1, Theme.DIM);
            chars -= line.length() + 8;
            by += 11;
        }

        int cx = W / 2;
        int y = H / 2 - 44;
        Draw.centered(g, font, "CURSED", cx, y, 3, 0xFFFFFFFF);
        Draw.centered(g, font, "FLOORS", cx, y + 28, 3, Theme.RED);
        int lw = Math.max(Draw.width(font, "CURSED", 3), Draw.width(font, "FLOORS", 3));
        g.fill(cx - lw / 2 - 60, y + 26, cx - lw / 2 - 10, y + 27, Theme.alpha(Theme.RED, 0.6f));
        g.fill(cx + lw / 2 + 10, y + 26, cx + lw / 2 + 60, y + 27, Theme.alpha(Theme.RED, 0.6f));

        float wave = 0.5f + 0.5f * (float) Math.sin((System.currentTimeMillis() % 1600L) / 1600f * Math.PI * 2);
        int bw = 128, bh = 16, bx = cx - bw / 2, byy = y + 70;
        g.fill(bx, byy, bx + bw, byy + bh, 0x99000000);
        corners(g, bx, byy, bx + bw, byy + bh, 4, Theme.alpha(Theme.RED, 0.5f + 0.5f * wave));
        Draw.centered(g, font, "PRESS ANY KEY", cx, byy + 5, 1, Theme.alpha(Theme.FG, 0.45f + 0.55f * wave));

        Draw.centered(g, font, "SEASON 0 - CLOSED BETA", cx, H - 22, 1, Theme.DIM);
    }

    // ---- Main menu ---------------------------------------------------------

    private void drawMenu(GuiGraphicsExtractor g, Font font, int mx, int my) {
        float t = Math.min(1f, (System.currentTimeMillis() - menuShownAt) / 380f);
        float ease = 1f - (1f - t) * (1f - t) * (1f - t);
        int slide = Math.round((1f - ease) * 24f);
        hovered = -2;

        drawTopBar(g, font);
        drawBottomBar(g, font);

        // logo
        int cx = W / 2;
        int logoY = 16 + Math.max(16, (H - 340) / 3 + 26) - slide / 2;
        Draw.centered(g, font, "CURSED", cx, logoY, 3, 0xFFFFFFFF);
        Draw.centered(g, font, "FLOORS", cx, logoY + 28, 3, Theme.RED);
        int sw = Draw.width(font, "SEASON 0", 1);
        int ly = logoY + 62;
        g.fill(cx - sw / 2 - 46, ly + 3, cx - sw / 2 - 8, ly + 4, Theme.LINE_STRONG);
        g.fill(cx + sw / 2 + 8, ly + 3, cx + sw / 2 + 46, ly + 4, Theme.LINE_STRONG);
        Draw.centered(g, font, "SEASON 0", cx, ly, 1, Theme.MUTED);

        int bottom = H - 12 - 16;

        // ---- left column: player card + system menu
        int lx0 = 16 - slide, lx1 = lx0 + 160;
        int menuH = 15 + entries.size() * 18 + 4;
        int menuY0 = bottom - menuH;
        int cardY1 = menuY0 - 10, cardY0 = cardY1 - 40;

        panel(g, lx0, cardY0, lx1, cardY1);
        int fx = lx0 + 8, fy = cardY0 + 8;
        g.fill(fx - 1, fy - 1, fx + 25, fy + 25, Theme.RED);
        g.fill(fx, fy, fx + 24, fy + 24, 0xFF000000);
        if (skin != null) {
            try {
                PlayerFaceExtractor.extractRenderState(g, skin.get(), fx, fy, 24);
            } catch (RuntimeException ignored) {
                // no skin yet: keep the black square
            }
        }
        String name = this.minecraft.getUser().getName().toUpperCase();
        Draw.text(g, font, name, fx + 34, fy + 3, 1, 0xFFFFFFFF);
        Draw.text(g, font, "CLOSED BETA", fx + 34, fy + 15, 1, Theme.DIM);

        panel(g, lx0, menuY0, lx1, bottom);
        header(g, font, lx0, menuY0, lx1, "SYSTEM", null);
        rowBoxes.clear();
        int ry = menuY0 + 17;
        for (int i = 0; i < entries.size(); i++) {
            Entry e = entries.get(i);
            int[] box = {lx0 + 2, ry, lx1 - 2, ry + 17};
            boolean hover = in(box, mx, my);
            if (hover) {
                hovered = i;
                g.fillGradient(box[0], box[1], box[2], box[3], 0x30E3232C, 0x18E3232C);
                g.fill(box[0], box[1], box[0] + 2, box[3], Theme.RED);
                Draw.text(g, font, ">", box[2] - 12, ry + 5, 1, Theme.RED);
            }
            Draw.text(g, font, String.format("%02d", i + 1), lx0 + 9, ry + 5, 1, hover ? Theme.RED : Theme.DIM);
            Draw.text(g, font, e.label(), lx0 + 30, ry + 5, 1, hover ? 0xFFFFFFFF : Theme.SUBTLE);
            rowBoxes.add(box);
            ry += 18;
        }

        // ---- right column: server select + enter world
        int rx1 = W - 16 + slide, rx0 = rx1 - 214;
        int btnH = 28;
        int btnY0 = bottom - btnH, btnY1 = bottom;
        int srvY1 = btnY0 - 10, srvY0 = srvY1 - 15 - 34 - 4;

        panel(g, rx0, srvY0, rx1, srvY1);
        header(g, font, rx0, srvY0, rx1, "SERVER SELECT", "1/1");
        drawServerRow(g, font, rx0 + 4, srvY0 + 18, rx1 - 4, srvY0 + 18 + 32);

        enterBox = new int[]{rx0, btnY0, rx1, btnY1};
        boolean hoverEnter = in(enterBox, mx, my);
        if (hoverEnter) hovered = -1;
        float pulse = 0.5f + 0.5f * (float) Math.sin((System.currentTimeMillis() % 2000L) / 2000f * Math.PI * 2);
        Draw.chamfer(g, rx0 - 1, btnY0 - 1, rx1 + 1, btnY1 + 1, 7, Theme.alpha(Theme.RED, 0.25f + 0.25f * pulse));
        Draw.chamfer(g, rx0, btnY0, rx1, btnY1, 6, hoverEnter ? Theme.RED_HI : Theme.RED);
        g.fill(rx0 + 8, btnY1 - 4, rx1 - 8, btnY1 - 3, 0x40FFFFFF);
        String label = ServerTarget.host() == null ? "SERVER LIST" : "ENTER WORLD";
        int lwid = Draw.width(font, label, 1);
        int tx = (rx0 + rx1) / 2 - (lwid + 12) / 2, ty = (btnY0 + btnY1) / 2;
        for (int i = 0; i < 5; i++) g.fill(tx + i, ty - (4 - i), tx + i + 1, ty + (4 - i) + 1, 0xFFFFFFFF);
        Draw.text(g, font, label, tx + 12, ty - 3, 1, 0xFFFFFFFF);
    }

    private void drawServerRow(GuiGraphicsExtractor g, Font font, int x0, int y0, int x1, int y1) {
        ServerStatus s = ServerStatus.INSTANCE;
        g.fill(x0, y0, x1, y1, 0x22E3232C);
        g.outline(x0, y0, x1 - x0, y1 - y0, Theme.alpha(Theme.RED, 0.7f));
        g.fill(x0, y0, x0 + 2, y1, Theme.RED);

        int dot = switch (s.state()) {
            case ONLINE -> Theme.SUCCESS;
            case OFFLINE -> Theme.RED;
            case UNKNOWN -> Theme.DIM;
        };
        g.fill(x0 + 9, y0 + 8, x0 + 13, y0 + 12, dot);
        Draw.text(g, font, "KYOTO", x0 + 18, y0 + 6, 1, 0xFFFFFFFF);
        Draw.text(g, font, "MAIN SERVER", x0 + 18, y0 + 19, 1, Theme.DIM);

        // population bar
        int bx1 = x1 - 8, bx0 = bx1 - 48, by = y0 + 21;
        g.fill(bx0, by, bx1, by + 3, Theme.LINE_STRONG);
        if (s.state() == ServerStatus.State.ONLINE && s.max() > 0) {
            int fillW = Math.max(1, Math.round((bx1 - bx0) * Math.min(1f, s.players() / (float) s.max())));
            g.fill(bx0, by, bx0 + fillW, by + 3, Theme.RED);
        }
        String pop = s.state() == ServerStatus.State.ONLINE ? s.players() + "/" + s.max() : "-";
        Draw.text(g, font, pop, bx1 - Draw.width(font, pop, 1), y0 + 6, 1, Theme.SUBTLE);

        // ping bars
        int lat = s.latencyMs();
        int lvl = s.state() != ServerStatus.State.ONLINE || lat < 0 ? 0 : lat < 60 ? 4 : lat < 120 ? 3 : lat < 220 ? 2 : 1;
        int px = bx0 - 30;
        for (int i = 0; i < 4; i++) {
            int h = 2 + i * 2;
            g.fill(px + i * 3, y0 + 14 - h, px + i * 3 + 2, y0 + 14, i < lvl ? Theme.SUCCESS : Theme.LINE_STRONG);
        }
        if (lat >= 0 && s.state() == ServerStatus.State.ONLINE) {
            Draw.text(g, font, lat + "MS", px - 4 - Draw.width(font, lat + "MS", 1), y0 + 6, 1, Theme.MUTED);
        }
    }

    private void drawTopBar(GuiGraphicsExtractor g, Font font) {
        g.fill(0, 0, W, 16, 0xE0070708);
        g.fill(0, 16, W, 17, Theme.LINE);
        g.fill(0, 16, 140, 17, Theme.RED);
        // small diamond mark
        int dx = 12, dy = 8;
        for (int i = 0; i < 4; i++) g.fill(dx - i, dy - 3 + i, dx + i + 1, dy - 2 + i, Theme.RED);
        for (int i = 0; i < 3; i++) g.fill(dx - 2 + i, dy + 1 + i, dx + 3 - i, dy + 2 + i, Theme.RED);
        int x = 20;
        Draw.text(g, font, "CURSED", x, 4, 1, 0xFFFFFFFF);
        x += Draw.width(font, "CURSED ", 1);
        Draw.text(g, font, "FLOORS", x, 4, 1, Theme.RED);
        x += Draw.width(font, "FLOORS  ", 1);
        Draw.text(g, font, "/ MAIN MENU", x, 4, 1, Theme.DIM);

        LocalTime now = LocalTime.now();
        String clock = String.format("%02d:%02d", now.getHour(), now.getMinute());
        int cw = Draw.width(font, clock, 1);
        Draw.text(g, font, clock, W - 12 - cw, 4, 1, Theme.FG);
        String ver = "CLIENT " + modVersion();
        Draw.text(g, font, ver, W - 12 - cw - 14 - Draw.width(font, ver, 1), 4, 1, Theme.DIM);
    }

    private void drawBottomBar(GuiGraphicsExtractor g, Font font) {
        int y = H - 12;
        g.fill(0, y, W, H, 0xE0070708);
        g.fill(0, y, W, y + 1, Theme.LINE);
        Draw.text(g, font, "MINECRAFT " + mcVersion(), 12, y + 3, 1, Theme.DIM);
        String hint = "ENTER - JOIN";
        Draw.text(g, font, hint, W - 12 - Draw.width(font, hint, 1), y + 3, 1, Theme.DIM);
    }

    // ---- Shapes ------------------------------------------------------------

    private static void panel(GuiGraphicsExtractor g, int x0, int y0, int x1, int y1) {
        g.fill(x0, y0, x1, y1, 0xD00A0A0D);
        g.outline(x0, y0, x1 - x0, y1 - y0, Theme.LINE_STRONG);
        corners(g, x0 - 1, y0 - 1, x1 + 1, y1 + 1, 5, Theme.RED);
    }

    private static void header(GuiGraphicsExtractor g, Font font, int x0, int y, int x1, String title, String right) {
        g.fill(x0 + 1, y + 1, x1 - 1, y + 14, 0x1EE3232C);
        g.fill(x0 + 1, y + 1, x0 + 3, y + 14, Theme.RED);
        g.fill(x0 + 1, y + 14, x1 - 1, y + 15, Theme.LINE);
        Draw.text(g, font, title, x0 + 8, y + 4, 1, Theme.FG);
        if (right != null) Draw.text(g, font, right, x1 - 8 - Draw.width(font, right, 1), y + 4, 1, Theme.DIM);
    }

    /** L-shaped brackets on the four corners of a box. */
    private static void corners(GuiGraphicsExtractor g, int x0, int y0, int x1, int y1, int c, int col) {
        g.fill(x0, y0, x0 + c, y0 + 1, col);
        g.fill(x0, y0, x0 + 1, y0 + c, col);
        g.fill(x1 - c, y0, x1, y0 + 1, col);
        g.fill(x1 - 1, y0, x1, y0 + c, col);
        g.fill(x0, y1 - 1, x0 + c, y1, col);
        g.fill(x0, y1 - c, x0 + 1, y1, col);
        g.fill(x1 - c, y1 - 1, x1, y1, col);
        g.fill(x1 - 1, y1 - c, x1, y1, col);
    }

    private void screenBrackets(GuiGraphicsExtractor g, int inset, int col) {
        corners(g, inset, inset, W - inset, H - inset, 16, col);
    }

    // ---- Text helpers ------------------------------------------------------

    private static String statusWord() {
        return switch (ServerStatus.INSTANCE.state()) {
            case ONLINE -> "ONLINE";
            case OFFLINE -> "OFFLINE";
            case UNKNOWN -> "CHECKING";
        };
    }

    private static String mcVersion() {
        return SharedConstants.getCurrentVersion().name().toUpperCase();
    }

    private static String modVersion() {
        return FabricLoader.getInstance().getModContainer("cursed-client")
            .map(c -> c.getMetadata().getVersion().getFriendlyString()).orElse("?");
    }
}
