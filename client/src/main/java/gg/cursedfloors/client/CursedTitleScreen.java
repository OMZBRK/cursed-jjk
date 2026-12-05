package gg.cursedfloors.client;

import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.SharedConstants;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.options.OptionsScreen;
import net.minecraft.client.gui.screens.worldselection.SelectWorldScreen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * Replaces the vanilla title screen (see GuiSetScreenMixin).
 *
 * <p>Two stages, like the Reborn client: a pre-menu ("press any key") shown
 * once per session, then the main menu with PLAY (joins the server the
 * launcher passed), OPTIONS and QUIT. Black and red, launcher fonts.
 */
public final class CursedTitleScreen extends Screen {

    /** The pre-menu is shown once per game session, not after each disconnect. */
    private static boolean preMenuDone;

    private record Entry(String label, boolean primary, Runnable action) {}

    private final List<Entry> entries = new ArrayList<>();
    private final List<int[]> boxes = new ArrayList<>(); // x0, y0, x1, y1 per entry, filled while drawing
    private long openedAt;

    public CursedTitleScreen() {
        super(Component.literal("Cursed Floors"));
    }

    @Override
    protected void init() {
        openedAt = System.currentTimeMillis();
        entries.clear();
        Minecraft mc = this.minecraft;
        entries.add(new Entry("PLAY", true, () -> ServerTarget.join(mc, this)));
        if (FabricLoader.getInstance().isDevelopmentEnvironment() || Boolean.getBoolean("cursed.devMenu")) {
            entries.add(new Entry("SINGLEPLAYER (DEV)", false, () -> mc.gui.setScreen(new SelectWorldScreen(this))));
        }
        entries.add(new Entry("OPTIONS", false, () -> mc.gui.setScreen(new OptionsScreen(this, mc.options))));
        entries.add(new Entry("QUIT", false, mc::stop));
        ServerStatus.INSTANCE.refreshSoon();
    }

    @Override
    public boolean shouldCloseOnEsc() {
        return false;
    }

    // ---- Input -------------------------------------------------------------

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (!preMenuDone) {
            enterMenu();
            return true;
        }
        if (event.key() == 257 || event.key() == 335) { // Enter / keypad Enter = PLAY
            entries.get(0).action().run();
            return true;
        }
        return super.keyPressed(event);
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
        if (!preMenuDone) {
            enterMenu();
            return true;
        }
        if (event.button() == 0) {
            for (int i = 0; i < boxes.size() && i < entries.size(); i++) {
                int[] b = boxes.get(i);
                if (event.x() >= b[0] && event.x() < b[2] && event.y() >= b[1] && event.y() < b[3]) {
                    entries.get(i).action().run();
                    return true;
                }
            }
        }
        return super.mouseClicked(event, doubleClick);
    }

    private void enterMenu() {
        preMenuDone = true;
        openedAt = System.currentTimeMillis();
    }

    // ---- Rendering ---------------------------------------------------------

    @Override
    public void extractBackground(GuiGraphicsExtractor g, int mouseX, int mouseY, float a) {
        g.fill(0, 0, this.width, this.height, Theme.BG);
        // faint red light from the top-right, like the launcher shell
        g.fillGradient(this.width / 2, 0, this.width, this.height / 2, 0x14E3232C, 0x00E3232C);
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float a) {
        Font font = this.font;
        float t = Math.min(1f, (System.currentTimeMillis() - openedAt) / 350f);
        if (!preMenuDone) {
            drawPreMenu(g, font, t);
        } else {
            ServerStatus.INSTANCE.maybeRefresh();
            drawMenu(g, font, mouseX, mouseY, t);
        }
        super.extractRenderState(g, mouseX, mouseY, a);
    }

    private void drawWordmark(GuiGraphicsExtractor g, Font font, float x, float y, float scale, boolean centered, float alpha) {
        Component cursed = Theme.display("CURSED");
        Component floors = Theme.display("FLOORS");
        float lineH = 9f * scale * 0.88f;
        float cx = centered ? x - Draw.width(font, cursed, scale) / 2f : x;
        float fx = centered ? x - Draw.width(font, floors, scale) / 2f : x;
        Draw.text(g, font, cursed, cx, y, scale, Theme.alpha(0xFFFFFFFF, alpha));
        Draw.text(g, font, floors, fx, y + lineH, scale, Theme.alpha(Theme.RED, alpha));
    }

    private void drawTag(GuiGraphicsExtractor g, Font font, String label, int x, int y) {
        float scale = 0.62f;
        float w = Draw.trackedWidth(font, label, Theme::bold, scale, 1.2f);
        int x1 = x + Math.round(w) + 8;
        Draw.chamfer(g, x, y, x1, y + 10, 2, Theme.RED);
        Draw.tracked(g, font, label, Theme::bold, x + 4, y + 2.4f, scale, 1.2f, 0xFFFFFFFF);
    }

    private void drawPreMenu(GuiGraphicsExtractor g, Font font, float t) {
        int cx = this.width / 2;
        float scale = Math.max(3f, Math.min(this.height / 34f, 7f));
        float blockH = 9f * scale * 0.88f * 2f;
        float y = this.height * 0.42f - blockH / 2f;
        drawWordmark(g, font, cx, y + (1f - t) * 6f, scale, true, t);

        // pulsing prompt
        float wave = 0.5f + 0.5f * (float) Math.sin((System.currentTimeMillis() % 1600L) / 1600f * Math.PI * 2);
        String prompt = "PRESS ANY KEY";
        float ps = 0.8f;
        float pw = Draw.trackedWidth(font, prompt, Theme::bold, ps, 2.2f);
        Draw.tracked(g, font, prompt, Theme::bold, cx - pw / 2f, this.height * 0.74f, ps, 2.2f,
            Theme.alpha(Theme.FG, (0.35f + 0.65f * wave) * t));
        g.fill(cx - 12, Math.round(this.height * 0.74f) + 12, cx + 12, Math.round(this.height * 0.74f) + 13, Theme.alpha(Theme.RED, t));

        String foot = "SEASON 0  ·  CLOSED BETA  ·  ONE LIFE";
        float fs = 0.6f;
        float fw = Draw.trackedWidth(font, foot, Theme::body, fs, 1.4f);
        Draw.tracked(g, font, foot, Theme::body, cx - fw / 2f, this.height - 16, fs, 1.4f, Theme.DIM);
    }

    private void drawMenu(GuiGraphicsExtractor g, Font font, int mouseX, int mouseY, float t) {
        int left = Math.max(24, this.width / 14);
        float slide = (1f - t) * 8f;

        // status bar (bottom), drawn first so the menu sits above it
        int barH = 14;
        int barY = this.height - barH;
        g.fill(0, barY, this.width, this.height, 0xFF050506);
        g.fill(0, barY, this.width, barY + 1, Theme.LINE);
        String version = "MINECRAFT " + SharedConstants.getCurrentVersion().name().toUpperCase() + "  ·  FABRIC";
        Draw.tracked(g, font, version, Theme::body, left, barY + 4.5f, 0.55f, 1f, Theme.MUTED);
        drawShard(g, font, this.width - 10, barY + 4);

        // red horizon line above the status bar
        g.fill(0, barY - 1, this.width / 3, barY, Theme.alpha(Theme.RED, 0.6f));

        // identity
        int top = Math.round(this.height * 0.16f + slide);
        drawTag(g, font, "SEASON 0", left, top);
        Draw.tracked(g, font, "PRE-PRODUCTION", Theme::body, left + 52, top + 2.6f, 0.58f, 1.4f, Theme.MUTED);
        float scale = Math.max(2.6f, Math.min(this.height / 52f, 5f));
        drawWordmark(g, font, left - 1, top + 16, scale, false, t);
        int afterTitle = Math.round(top + 16 + 9f * scale * 0.88f * 2f + 6);
        Draw.text(g, font, Theme.body("Japan is sealed into 49 Floors. You only get one life."),
            left, afterTitle, 0.75f, Theme.SUBTLE);

        // entries
        boxes.clear();
        int y = afterTitle + 22;
        for (Entry e : entries) {
            if (e.primary()) {
                int w = 132, h = 24;
                boolean hover = mouseX >= left && mouseX < left + w && mouseY >= y && mouseY < y + h;
                Draw.chamfer(g, left, y, left + w, y + h, 5, hover ? Theme.RED_HI : Theme.RED);
                // play triangle
                int tx = left + 10, ty = y + h / 2;
                for (int i = 0; i < 7; i++) g.fill(tx + i, ty - (6 - i), tx + i + 1, ty + (6 - i) + 1, 0xFFFFFFFF);
                Draw.text(g, font, Theme.display("PLAY"), left + 24, y + 5.5f, 1.65f, 0xFFFFFFFF);
                String sub = playHint();
                Draw.tracked(g, font, sub, Theme::body, left + w + 8, y + 9, 0.55f, 1.2f, Theme.MUTED);
                boxes.add(new int[]{left, y, left + w, y + h});
                y += h + 10;
            } else {
                float s = 1.15f;
                Component label = Theme.display(e.label());
                int w = Math.max(80, Draw.width(font, label, s) + 16);
                int h = 15;
                boolean hover = mouseX >= left && mouseX < left + w && mouseY >= y && mouseY < y + h;
                if (hover) {
                    g.fill(left, y, left + w, y + h, 0x1AE3232C);
                    g.fill(left, y + 2, left + 2, y + h - 2, Theme.RED);
                }
                Draw.text(g, font, label, left + 8, y + 3.5f, s, hover ? 0xFFFFFFFF : Theme.SUBTLE);
                boxes.add(new int[]{left, y, left + w, y + h});
                y += h + 3;
            }
        }
    }

    private String playHint() {
        ServerStatus s = ServerStatus.INSTANCE;
        if (ServerTarget.host() == null) return "OPENS THE SERVER LIST";
        return switch (s.state()) {
            case ONLINE -> s.players() + " / " + s.max() + " ONLINE";
            case OFFLINE -> "SERVER OFFLINE";
            case UNKNOWN -> "KYOTO SHARD";
        };
    }

    private void drawShard(GuiGraphicsExtractor g, Font font, int right, int y) {
        ServerStatus s = ServerStatus.INSTANCE;
        String label = switch (s.state()) {
            case ONLINE -> "KYOTO SHARD  ·  " + s.players() + " / " + s.max() + " ONLINE" + (s.latencyMs() >= 0 ? "  ·  " + s.latencyMs() + " MS" : "");
            case OFFLINE -> "KYOTO SHARD  ·  OFFLINE";
            case UNKNOWN -> "KYOTO SHARD";
        };
        float w = Draw.trackedWidth(font, label, Theme::body, 0.55f, 1f);
        int x = Math.round(right - w);
        int dot = switch (s.state()) {
            case ONLINE -> Theme.SUCCESS;
            case OFFLINE -> Theme.RED;
            case UNKNOWN -> Theme.DIM;
        };
        g.fill(x - 7, y + 1, x - 3, y + 5, dot);
        Draw.tracked(g, font, label, Theme::body, x, y + 0.5f, 0.55f, 1f, Theme.MUTED);
    }
}
