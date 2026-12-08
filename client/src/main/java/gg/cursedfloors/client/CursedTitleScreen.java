package gg.cursedfloors.client;

import gg.cursedfloors.client.menu.Colors;
import gg.cursedfloors.client.menu.MenuDraw;
import gg.cursedfloors.client.menu.MenuEntryButton;
import gg.cursedfloors.client.menu.QuitConfirmScreen;
import gg.cursedfloors.client.options.CursedOptionsScreen;
import gg.cursedfloors.client.scene.MenuScene;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.multiplayer.JoinMultiplayerScreen;
import net.minecraft.client.gui.screens.worldselection.SelectWorldScreen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.network.chat.Component;
import net.minecraft.sounds.SoundEvents;

/**
 * Cursed Floors title screen: the Reborn main menu layout (splash, then left vertical menu),
 * recoloured black and red for the JJK art direction.
 *
 * <ul>
 *   <li>SPLASH (once per session): the scene alone and a small "Appuie sur [space bar]", bottom left. Any key or
 *       click opens the menu on the same scene.</li>
 *   <li>MENU: JOUER (bigger, joins the server the launcher passes, players online on hover),
 *       AUTRES SERVEURS (vanilla server list), NEWS and BOUTIQUE (placeholders), OPTIONS,
 *       QUITTER (confirm modal). Version top-right, credits bottom-right.</li>
 * </ul>
 * Background: {@link MenuScene}.
 */
public final class CursedTitleScreen extends Screen {

    public static final int MENU_X = 34;
    public static final float ENTRY_SCALE = 2.0f, ENTRY_SCALE_PRIMARY = 2.8f;
    public static final int ENTRY_H = 22, ENTRY_H_PRIMARY = 32, ENTRY_GAP = 6;

    private static final String PROMPT = "Appuie sur";
    private static final String CREDIT_1 = "CURSED FLOORS 2026 - TOUS DROITS RESERVES";
    private static final String CREDIT_2 = "SERVEUR NON AFFILIE A MOJANG NI A MICROSOFT";

    private static final int ENTRIES = 6;

    private static boolean splashDone;
    private static long openedAt, menuAt;

    public CursedTitleScreen() {
        super(Component.literal("Cursed Floors"));
    }

    @Override
    protected void init() {
        ServerStatus.INSTANCE.refreshSoon();
        if (openedAt == 0) openedAt = System.currentTimeMillis();
        if (!splashDone) return;

        Minecraft mc = this.minecraft;
        int y = menuStartY(this.height, ENTRIES);
        y = addEntry("JOUER", false, ENTRY_SCALE_PRIMARY, ENTRY_H_PRIMARY, y, b -> ServerTarget.join(mc, this),
            true);
        // Any other server: vanilla list (add, edit, direct connection).
        y = addEntry("AUTRES SERVEURS", false, ENTRY_SCALE, ENTRY_H, y,
            b -> mc.gui.setScreen(new JoinMultiplayerScreen(this)), false);
        y = addEntry("NEWS", true, ENTRY_SCALE, ENTRY_H, y, b -> {}, false);
        y = addEntry("BOUTIQUE", true, ENTRY_SCALE, ENTRY_H, y, b -> {}, false);
        y = addEntry("OPTIONS", false, ENTRY_SCALE, ENTRY_H, y,
            b -> mc.gui.setScreen(new CursedOptionsScreen(this)), false);
        addEntry("QUITTER", false, ENTRY_SCALE, ENTRY_H, y, b -> mc.gui.setScreen(new QuitConfirmScreen(this)), false);

        if (FabricLoader.getInstance().isDevelopmentEnvironment() || Boolean.getBoolean("cursed.devMenu")) {
            addRenderableWidget(new MenuEntryButton(this.width - 110, 34, 100, 14, "SOLO (DEV)", 1f,
                b -> mc.gui.setScreen(new SelectWorldScreen(this))));
        }
    }

    private int addEntry(String label, boolean placeholder, float scale, int h, int y, Button.OnPress action,
                         boolean playerCount) {
        int w = Math.max(140, MenuEntryButton.labelWidth(this.font, label, scale) + 24);
        MenuEntryButton e = new MenuEntryButton(MENU_X, y, w, h, label, scale, action);
        if (placeholder) e.placeholder();
        e.appearAt(menuAt + 150 + 70L * this.children().size());
        if (playerCount) {
            e.withHoverInfo(() -> {
                if (ServerTarget.host() == null) return "LISTE DES SERVEURS";
                ServerStatus s = ServerStatus.INSTANCE;
                return switch (s.state()) {
                    case ONLINE -> s.players() + " EN LIGNE";
                    case OFFLINE -> "HORS LIGNE";
                    case UNKNOWN -> "";
                };
            });
        }
        addRenderableWidget(e);
        return y + h + ENTRY_GAP;
    }

    /** First entry Y: the whole block is centred around 52% of the height (Reborn layout). */
    public static int menuStartY(int screenH, int count) {
        int block = ENTRY_H_PRIMARY + (count - 1) * ENTRY_H + (count - 1) * ENTRY_GAP;
        return Math.round(screenH * 0.52f) - block / 2;
    }

    @Override
    public boolean shouldCloseOnEsc() {
        return false;
    }

    // ---- Splash -> menu ----------------------------------------------------

    private void advance() {
        splashDone = true;
        menuAt = System.currentTimeMillis();
        this.minecraft.getSoundManager().play(SimpleSoundInstance.forUI(SoundEvents.UI_BUTTON_CLICK, 1.0F));
        this.rebuildWidgets();
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (!splashDone) {
            advance();
            return true;
        }
        return super.keyPressed(event);
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
        if (!splashDone) {
            advance();
            return true;
        }
        return super.mouseClicked(event, doubleClick);
    }

    // ---- Rendering ---------------------------------------------------------

    @Override
    public void extractBackground(GuiGraphicsExtractor g, int mouseX, int mouseY, float a) {
        MenuScene.draw(g);
        if (splashDone) {                                           // darker under the menu
            float in = ease((System.currentTimeMillis() - menuAt) / 700f);
            MenuDraw.horizontalFade(g, 0, 0, this.width * 2 / 5, this.height, Colors.withAlpha(0xFF040206, 0.82f * in), 0x00040206);
        }
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float a) {
        Font f = this.font;
        if (!splashDone) {
            drawSplash(g, f);
        } else {
            ServerStatus.INSTANCE.maybeRefresh();
            drawWordmark(g, f, ease((System.currentTimeMillis() - menuAt) / 500f));
            MenuDraw.rightAligned(g, f, Theme.text("CURSED FLOORS " + modVersion()), 0.8f, this.width - 14, 12, 0xFFD1D3DA);
            MenuDraw.rightAligned(g, f, Theme.text("ROLEPLAY"), 0.8f, this.width - 14, 20, Colors.ACCENT);
            MenuDraw.rightAligned(g, f, Theme.text(CREDIT_1), 0.6f, this.width - 12, this.height - 17, 0xFFD1D3DA);
            MenuDraw.rightAligned(g, f, Theme.text(CREDIT_2), 0.6f, this.width - 12, this.height - 10, 0xFF9C9BA4);
        }
        super.extractRenderState(g, mouseX, mouseY, a);
    }

    /** Nothing but the scene and the prompt, bottom left. */
    private void drawSplash(GuiGraphicsExtractor g, Font f) {
        long age = System.currentTimeMillis() - openedAt;
        if (age < 1800) g.fill(0, 0, this.width, this.height, Colors.withAlpha(0xFF040206, 1f - ease(age / 1800f)));
        float a = ease((age - 1300) / 1200f) * 0.92f;
        if (a <= 0.02f) return;
        int gui = this.minecraft.getWindow().getGuiScale();
        int x = Math.round(this.width * 0.09f), y = Math.round(this.height * 0.87f);
        Component label = Theme.prompt(PROMPT, gui);
        g.text(f, label, x, y, Colors.withAlpha(0xFFFFF4EE, a), false);
        drawKey(g, gui, (x + f.width(label)) * gui, (y + 7) * gui, a, age);
    }

    /**
     * Space bar key after the prompt (Reborn's key hints: dark box, thin border, pictogram), tapped now and then. Drawn in
     * screen pixels, sizes given for 1080p; {@code x} is the end of the text, {@code baseline} its baseline.
     */
    private static void drawKey(GuiGraphicsExtractor g, int gui, int x, int baseline, float a, long age) {
        float k = gui / 2f;
        int w = Math.round(34 * k), h = Math.round(20 * k), px = Math.max(1, Math.round(k)), st = Math.max(1, Math.round(1.5f * k));
        long beat = age % 2800;
        boolean down = beat > 2500 && beat < 2680;
        int x0 = x + Math.round(9 * k), y0 = baseline - Math.round(16 * k) + (down ? 2 * px : 0);
        g.pose().pushMatrix();
        g.pose().scale(1f / gui, 1f / gui);
        if (!down) box(g, x0, y0 + 2 * px, w, h, px, Colors.withAlpha(0xFF6E4A4E, 0.55f * a));      // thickness of the key
        box(g, x0, y0, w, h, px, Colors.withAlpha(0xFF8A6468, a));
        box(g, x0 + px, y0 + px, w - 2 * px, h - 2 * px, px, Colors.withAlpha(0xFF1A1114, a));
        int bw = Math.round(14 * k), bh = Math.round(5 * k), bx = x0 + (w - bw) / 2, by = y0 + (h - bh) / 2 + px;
        int ink = Colors.withAlpha(0xFFF3F0EA, a);
        g.fill(bx, by, bx + st, by + bh, ink);
        g.fill(bx + bw - st, by, bx + bw, by + bh, ink);
        g.fill(bx + st, by + bh - st, bx + bw - st, by + bh, ink);
        g.pose().popMatrix();
    }

    /** Filled box with its four corner pixels cut. */
    private static void box(GuiGraphicsExtractor g, int x, int y, int w, int h, int c, int color) {
        g.fill(x + c, y, x + w - c, y + c, color);
        g.fill(x, y + c, x + w, y + h - c, color);
        g.fill(x + c, y + h - c, x + w - c, y + h, color);
    }

    /** CURSED / FLOORS above the entries. */
    private void drawWordmark(GuiGraphicsExtractor g, Font f, float a) {
        int x = MENU_X + 16, y = menuStartY(this.height, ENTRIES) - 88;
        MenuDraw.text(g, f, Theme.text("CURSED"), x, y, 4f, Colors.withAlpha(Colors.WHITE_PURE, a), false);
        MenuDraw.text(g, f, Theme.text("FLOORS"), x, y + 34, 4f, Colors.withAlpha(Colors.ACCENT, a), false);
    }

    private static float ease(float t) {
        t = Math.max(0f, Math.min(1f, t));
        return t * t * (3 - 2 * t);
    }

    private static String modVersion() {
        return FabricLoader.getInstance().getModContainer("cursed-client")
            .map(c -> c.getMetadata().getVersion().getFriendlyString()).orElse("?").toUpperCase();
    }
}
