package gg.cursedfloors.client.options;

import net.minecraft.client.AttackIndicatorStatus;
import net.minecraft.client.Minecraft;
import net.minecraft.client.Options;
import net.minecraft.client.gui.components.ChatComponent;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.options.ChatOptionsScreen;
import net.minecraft.world.entity.player.ChatVisiblity;

import java.util.Locale;

/**
 * INTERFACE tab: the generic part of Reborn's {@code InterfaceTab}. Affichage (in-game GUI scale, attack indicator,
 * menu blur...) and Chat (vanilla chat options). Reborn's HUD editor, key reminders, crosshair editor, camera presets,
 * name tags, tab list, ground items and footstep colours are dropped: they drive Reborn systems that do not exist
 * here.
 */
public final class InterfaceTab {

    private InterfaceTab() {}

    /** Sub-category indexes (direct opening: vanilla chat screen redirected here). */
    public static final int DISPLAY = 0, CHAT = 1;

    private static final AttackIndicatorStatus[] ATTACK = {AttackIndicatorStatus.OFF, AttackIndicatorStatus.CROSSHAIR,
        AttackIndicatorStatus.HOTBAR};
    private static final String[] ATTACK_LABELS = {"Aucun", "Au viseur", "Sur la barre"};

    public static PagedTab tab(Screen screen) {
        return new PagedTab(
            new PagedTab.Page("Affichage", new SettingsPage(InterfaceTab::display), InterfaceTab::resetDisplay),
            new PagedTab.Page("Tchat", new SettingsPage(p -> chat(p, screen)), InterfaceTab::resetChat));
    }

    private static Options options() {
        return Minecraft.getInstance().options;
    }

    // ---- Affichage ----
    private static void display(SettingsPage p) {
        Options o = options();
        if (o == null) return;
        Minecraft mc = Minecraft.getInstance();
        // Auto + every scale the window allows (at most 5 choices besides Auto)
        int maxScale = Math.max(1, Math.min(5, mc.getWindow().calculateScale(0, mc.isEnforceUnicode())));
        SegmentedWidget.Option[] scales = new SegmentedWidget.Option[maxScale + 1];
        scales[0] = new SegmentedWidget.Option("0", "Auto");
        for (int i = 1; i <= maxScale; i++) scales[i] = new SegmentedWidget.Option(String.valueOf(i), String.valueOf(i));
        p.choice("Taille de l'interface en jeu", "Barre de vie, tchat, écrans de Minecraft ; ces menus ne bougent pas.",
            scales, String.valueOf(Math.min(o.guiScale().get(), maxScale)),
            v -> GraphicsTab.set(o.guiScale(), parse(v)));
        p.cycle("Indicateur d'attaque", "Recharge de l'attaque.", ATTACK_LABELS,
            Math.max(0, GraphicsTab.indexOf(ATTACK, o.attackIndicator().get())),
            i -> GraphicsTab.set(o.attackIndicator(), ATTACK[i]));
        p.slider("Flou des menus", "Flou du jeu derrière les écrans de Minecraft.", o.menuBackgroundBlurriness().get(), 0,
            10, "", v -> GraphicsTab.set(o.menuBackgroundBlurriness(), v));
        p.slider("Durée des notifications", "Combien de temps les notifications restent affichées.",
            (int) Math.round(o.notificationDisplayTime().get() * 10), 5, 100,
            v -> String.format(Locale.ROOT, "x%.1f", v / 10.0),
            v -> GraphicsTab.set(o.notificationDisplayTime(), v / 10.0));
        p.toggle("Indicateur de sauvegarde", "Petit logo pendant une sauvegarde du monde.", o.showAutosaveIndicator().get(),
            v -> GraphicsTab.set(o.showAutosaveIndicator(), v));
        p.toggle("Infos de débogage réduites", "Écran F3 abrégé.", o.reducedDebugInfo().get(),
            v -> GraphicsTab.set(o.reducedDebugInfo(), v));
    }

    private static void resetDisplay() {
        Options o = options();
        if (o == null) return;
        o.guiScale().set(0);
        o.attackIndicator().set(AttackIndicatorStatus.CROSSHAIR);
        o.menuBackgroundBlurriness().set(5);
        o.notificationDisplayTime().set(1.0);
        o.showAutosaveIndicator().set(true);
        o.reducedDebugInfo().set(false);
        o.save();
    }

    // ---- Tchat ----
    private static void chat(SettingsPage p, Screen screen) {
        Options o = options();
        if (o == null) return;
        p.choice("Affichage du tchat", null, new SegmentedWidget.Option[] {
                new SegmentedWidget.Option("FULL", "Tout"),
                new SegmentedWidget.Option("SYSTEM", "Commandes"),
                new SegmentedWidget.Option("HIDDEN", "Masqué"),
            }, o.chatVisibility().get().name(),
            v -> GraphicsTab.set(o.chatVisibility(), ChatVisiblity.valueOf(v)));
        p.slider("Taille du texte", null, GraphicsTab.pct(o.chatScale()), 0, 100, "%",
            v -> GraphicsTab.set(o.chatScale(), v / 100.0));
        p.slider("Largeur", null, GraphicsTab.pct(o.chatWidth()), 0, 100, "%",
            v -> GraphicsTab.set(o.chatWidth(), v / 100.0));
        p.slider("Hauteur ouvert", null, GraphicsTab.pct(o.chatHeightFocused()), 0, 100, "%",
            v -> GraphicsTab.set(o.chatHeightFocused(), v / 100.0));
        p.slider("Hauteur fermé", null, GraphicsTab.pct(o.chatHeightUnfocused()), 0, 100, "%",
            v -> GraphicsTab.set(o.chatHeightUnfocused(), v / 100.0));
        p.slider("Opacité du texte", null, GraphicsTab.pct(o.chatOpacity()), 0, 100, "%",
            v -> GraphicsTab.set(o.chatOpacity(), v / 100.0));
        p.slider("Interligne", null, GraphicsTab.pct(o.chatLineSpacing()), 0, 100, "%",
            v -> GraphicsTab.set(o.chatLineSpacing(), v / 100.0));
        p.slider("Délai des messages", "Attente avant d'afficher un nouveau message.",
            (int) Math.round(o.chatDelay().get() * 10), 0, 60,
            v -> v == 0 ? "Aucun" : String.format(Locale.ROOT, "%.1f s", v / 10.0),
            v -> GraphicsTab.set(o.chatDelay(), v / 10.0));
        p.toggle("Couleurs", "Couleurs dans les messages.", o.chatColors().get(), v -> GraphicsTab.set(o.chatColors(), v));
        p.toggle("Liens web", "Liens cliquables dans le tchat.", o.chatLinks().get(), v -> GraphicsTab.set(o.chatLinks(), v));
        p.toggle("Confirmer les liens", "Demande avant d'ouvrir un lien.", o.chatLinksPrompt().get(),
            v -> GraphicsTab.set(o.chatLinksPrompt(), v));
        p.toggle("Suggestions de commandes", "Propose la suite d'une commande pendant la frappe.",
            o.autoSuggestions().get(), v -> GraphicsTab.set(o.autoSuggestions(), v));
        p.action("Toutes les options du tchat", "L'écran de Minecraft (narrateur, tchat sécurisé...).", "Ouvrir",
            () -> OptionsRedirect.openVanilla(new ChatOptionsScreen(screen, o)));
    }

    private static void resetChat() {
        Options o = options();
        if (o == null) return;
        o.chatVisibility().set(ChatVisiblity.FULL);
        o.chatScale().set(1.0);
        o.chatWidth().set(1.0);
        o.chatHeightFocused().set(1.0);
        o.chatHeightUnfocused().set(ChatComponent.defaultUnfocusedPct());
        o.chatOpacity().set(1.0);
        o.chatLineSpacing().set(0.0);
        o.chatDelay().set(0.0);
        o.chatColors().set(true);
        o.chatLinks().set(true);
        o.chatLinksPrompt().set(true);
        o.autoSuggestions().set(true);
        o.save();
    }

    private static int parse(String v) {
        try {
            return Integer.parseInt(v);
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}
