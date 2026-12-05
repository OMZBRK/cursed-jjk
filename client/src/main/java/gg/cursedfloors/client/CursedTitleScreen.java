package gg.cursedfloors.client;

import gg.cursedfloors.client.menu.Colors;
import gg.cursedfloors.client.menu.MenuDraw;
import gg.cursedfloors.client.menu.MenuEntryButton;
import gg.cursedfloors.client.menu.QuitConfirmScreen;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.options.OptionsScreen;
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
 *   <li>SPLASH (once per session): dark veil, CURSED / FLOORS wordmark, pulsing
 *       "APPUIE SUR UNE TOUCHE", credits at the bottom. Any key or click opens the menu.</li>
 *   <li>MENU: JOUER (bigger, joins the server the launcher passes, players online on hover),
 *       NEWS and BOUTIQUE (placeholders), OPTIONS, QUITTER (confirm modal). Version top-right,
 *       credits bottom-right.</li>
 * </ul>
 * Background: near-black to deep red gradient, side vignette and slow rising red embers.
 */
public final class CursedTitleScreen extends Screen {

    public static final int MENU_X = 34;
    public static final float ENTRY_SCALE = 2.0f, ENTRY_SCALE_PRIMARY = 2.8f;
    public static final int ENTRY_H = 22, ENTRY_H_PRIMARY = 32, ENTRY_GAP = 6;

    private static final int BG_TOP = 0xFF070708;
    private static final int BG_BOTTOM = 0xFF2A0709;
    private static final String PROMPT = "APPUIE SUR UNE TOUCHE";
    private static final String CREDIT_1 = "CURSED FLOORS 2026 - TOUS DROITS RESERVES";
    private static final String CREDIT_2 = "SERVEUR NON AFFILIE A MOJANG NI A MICROSOFT";

    private static boolean splashDone;

    public CursedTitleScreen() {
        super(Component.literal("Cursed Floors"));
    }

    @Override
    protected void init() {
        ServerStatus.INSTANCE.refreshSoon();
        if (!splashDone) return;

        Minecraft mc = this.minecraft;
        int y = menuStartY(this.height, 5);
        y = addEntry("JOUER", false, ENTRY_SCALE_PRIMARY, ENTRY_H_PRIMARY, y, b -> ServerTarget.join(mc, this),
            true);
        y = addEntry("NEWS", true, ENTRY_SCALE, ENTRY_H, y, b -> {}, false);
        y = addEntry("BOUTIQUE", true, ENTRY_SCALE, ENTRY_H, y, b -> {}, false);
        y = addEntry("OPTIONS", false, ENTRY_SCALE, ENTRY_H, y,
            b -> mc.gui.setScreen(new OptionsScreen(this, mc.options)), false);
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
        int w = this.width, h = this.height;
        // dark -> deep red, eased so the red sits low
        int steps = 48;
        for (int i = 0; i < steps; i++) {
            float t0 = (float) i / steps, t1 = (float) (i + 1) / steps;
            int y0 = Math.round(h * t0), y1 = Math.round(h * t1);
            g.fillGradient(0, y0, w, y1, Colors.lerp(BG_TOP, BG_BOTTOM, t0 * t0), Colors.lerp(BG_TOP, BG_BOTTOM, t1 * t1));
        }
        int band = Math.max(48, w / 6);
        MenuDraw.horizontalFade(g, 0, 0, band, h, 0x66000000, 0x00000000);
        MenuDraw.horizontalFade(g, w - band, 0, band, h, 0x00000000, 0x66000000);
        drawEmbers(g, w, h);
        int scrim = Math.max(64, h / 5);
        MenuDraw.verticalFade(g, 0, 0, w, scrim, 0x66000000, 0x00000000);
        MenuDraw.verticalFade(g, 0, h - scrim, w, scrim, 0x00000000, 0x88000000);
    }

    /** Slow rising red embers (cursed energy), deterministic from time, no state. */
    private static void drawEmbers(GuiGraphicsExtractor g, int w, int h) {
        long now = System.currentTimeMillis();
        for (int i = 0; i < 46; i++) {
            long seed = i * 2654435761L;
            float speed = 9f + (seed >>> 7 & 15);          // px per second
            float period = (h + 40) / speed;
            float phase = (seed >>> 3 & 1023) / 1023f;
            float t = ((now / 1000f) / period + phase) % 1f;
            int y = Math.round(h + 20 - t * (h + 40));
            float sway = (float) Math.sin(now / 1400.0 + i) * 6f;
            int x = Math.round(((seed >>> 11 & 4095) / 4095f) * w + sway);
            int size = 1 + (int) (seed >>> 17 & 1) + (h > 400 ? 1 : 0);
            float life = (float) Math.sin(t * Math.PI);
            int col = Colors.withAlpha((seed >>> 19 & 1) == 0 ? Colors.ACCENT : 0xFFFF6B5A, 0.25f + 0.65f * life);
            g.fill(x, y, x + size, y + size, col);
        }
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float a) {
        Font f = this.font;
        if (!splashDone) {
            drawSplash(g, f);
        } else {
            ServerStatus.INSTANCE.maybeRefresh();
            MenuDraw.rightAligned(g, f, Theme.text("CURSED FLOORS " + modVersion()), 0.8f, this.width - 14, 12, 0xFFD1D3DA);
            MenuDraw.rightAligned(g, f, Theme.text("ROLEPLAY"), 0.8f, this.width - 14, 20, Colors.ACCENT);
            MenuDraw.rightAligned(g, f, Theme.text(CREDIT_1), 0.6f, this.width - 12, this.height - 17, 0xFFD1D3DA);
            MenuDraw.rightAligned(g, f, Theme.text(CREDIT_2), 0.6f, this.width - 12, this.height - 10, 0xFF9C9BA4);
        }
        super.extractRenderState(g, mouseX, mouseY, a);
    }

    private void drawSplash(GuiGraphicsExtractor g, Font f) {
        int w = this.width, h = this.height;
        g.fill(0, 0, w, h, 0xB8000000);

        // wordmark (no logo yet): CURSED / FLOORS, sized from the screen height
        float s = Math.max(2f, Math.round(h / 135f));
        int lineH = Math.round(9 * s);
        int top = Math.round(h * 0.36f) - lineH;
        MenuDraw.centered(g, f, Theme.text("CURSED"), s, w / 2, top, Colors.WHITE_PURE, true);
        MenuDraw.centered(g, f, Theme.text("FLOORS"), s, w / 2, top + lineH, Colors.ACCENT, true);
        int lw = Math.round(f.width(Theme.text("CURSED")) * s);
        int ly = top + lineH - Math.round(s);
        g.fill(w / 2 - lw / 2 - 70, ly, w / 2 - lw / 2 - 14, ly + 1, Colors.withAlpha(Colors.ACCENT, 0.7f));
        g.fill(w / 2 + lw / 2 + 14, ly, w / 2 + lw / 2 + 70, ly + 1, Colors.withAlpha(Colors.ACCENT, 0.7f));

        float t = (System.currentTimeMillis() % 1400L) / 1400f;
        float wave = 0.5f + 0.5f * (float) Math.sin(t * Math.PI * 2.0);
        int col = (Math.round((0.3f + 0.7f * wave) * 255f) << 24) | 0x00FFFFFF;
        MenuDraw.trackedCentered(g, f, PROMPT, 1.8f, 0.25f, w / 2, Math.round(h * 0.72f), col);

        MenuDraw.centered(g, f, Theme.text(CREDIT_1), 0.8f, w / 2, h - 20, 0xFFE5E6EA, true);
        MenuDraw.centered(g, f, Theme.text(CREDIT_2), 0.8f, w / 2, h - 11, 0xFF9C9BA4, true);
    }

    private static String modVersion() {
        return FabricLoader.getInstance().getModContainer("cursed-client")
            .map(c -> c.getMetadata().getVersion().getFriendlyString()).orElse("?").toUpperCase();
    }
}
