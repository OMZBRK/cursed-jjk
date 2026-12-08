package gg.cursedfloors.client.menu;

import gg.cursedfloors.client.Theme;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import gg.cursedfloors.client.scene.MenuScene;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

/** "Quit Cursed Floors?" modal (port of Reborn's QuitConfirmScreen). */
public class QuitConfirmScreen extends Screen {

    private static final int CARD_W = 320, CARD_H = 150;
    private final Screen parent;

    public QuitConfirmScreen(Screen parent) {
        super(Component.literal("Quitter Cursed Floors"));
        this.parent = parent;
    }

    private int cardW() { return Math.min(CARD_W, this.width - 24); }
    private int cardH() { return Math.min(CARD_H, this.height - 24); }

    @Override
    protected void init() {
        int cx = (this.width - cardW()) / 2, cy = (this.height - cardH()) / 2;
        int bw = 120, bh = 28, gap = 12, by = cy + cardH() - 20 - bh;
        addRenderableWidget(CursedButton.ghost(cx + cardW() / 2 - bw - gap / 2, by, bw, bh, "ANNULER", b -> onClose()));
        addRenderableWidget(CursedButton.danger(cx + cardW() / 2 + gap / 2, by, bw, bh, "QUITTER", b -> this.minecraft.stop()));
    }

    @Override
    public void extractBackground(GuiGraphicsExtractor g, int mouseX, int mouseY, float a) {
        MenuScene.draw(g);
        g.fill(0, 0, this.width, this.height, 0xB0000000);
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float a) {
        Font f = this.font;
        int w = cardW(), h = cardH(), x = (this.width - w) / 2, y = (this.height - h) / 2;
        MenuDraw.dropShadow(g, x, y, w, h, 6);
        MenuDraw.roundedOutlinedRect(g, x, y, w, h, 3, Colors.SURFACE_ELEVATED, Colors.BORDER_STRONG);
        g.fill(x + 12, y, x + w - 12, y + 2, Colors.ACCENT);
        MenuDraw.centered(g, f, Theme.text("QUITTER CURSED FLOORS ?"), 1.4f, this.width / 2, y + 22, Colors.WHITE_PURE, false);
        MenuDraw.centered(g, f, Theme.text("TU VAS ETRE DECONNECTE DU SERVEUR"), 1f, this.width / 2, y + 52, Colors.FOREGROUND_SUBTLE, false);
        MenuDraw.centered(g, f, Theme.text("ET FERMER MINECRAFT."), 1f, this.width / 2, y + 64, Colors.FOREGROUND_SUBTLE, false);
        super.extractRenderState(g, mouseX, mouseY, a);
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }

    @Override
    public void onClose() {
        this.minecraft.gui.setScreen(parent);
    }
}
