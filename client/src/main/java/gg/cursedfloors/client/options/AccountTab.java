package gg.cursedfloors.client.options;

import gg.cursedfloors.client.ui.DaKit;
import net.minecraft.client.Minecraft;
import net.minecraft.client.Options;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.options.AccessibilityOptionsScreen;
import net.minecraft.client.gui.screens.options.LanguageSelectScreen;
import net.minecraft.client.gui.screens.options.OptionsScreen;
import net.minecraft.client.gui.screens.options.controls.KeyBindsScreen;
import net.minecraft.client.resources.language.LanguageInfo;
import net.minecraft.world.entity.HumanoidArm;
import net.minecraft.world.entity.player.PlayerModelPart;

import java.util.UUID;

/**
 * COMPTE tab (port of Reborn's {@code AccountTab}, without Reborn's backend): Compte (Minecraft identity, read only),
 * Apparence (skin layers, main hand), Langue, Accessibilité, Avancé. Reborn's Discord page is dropped. "Avancé" keeps
 * the escape hatch to the real Minecraft options (other mods' options included), opened without redirection
 * ({@link OptionsRedirect#openVanilla}).
 */
public final class AccountTab {

    private AccountTab() {}

    public static final int ACCOUNT = 0, LOOK = 1, LANGUAGE = 2, ACCESSIBILITY = 3, ADVANCED = 4;

    public static PagedTab tab(Screen screen) {
        return new PagedTab(
            new PagedTab.Page("Compte", new SettingsPage(AccountTab::account), null),
            new PagedTab.Page("Apparence", new SettingsPage(AccountTab::look), AccountTab::resetLook),
            new PagedTab.Page("Langue", new SettingsPage(p -> language(p, screen)), null),
            new PagedTab.Page("Accessibilité", new SettingsPage(p -> accessibility(p, screen)),
                AccountTab::resetAccessibility),
            new PagedTab.Page("Avancé", new SettingsPage(p -> advanced(p, screen)), null));
    }

    // ---- Compte ----
    /** Minecraft identity, read only (name and UUID from the session). */
    private static void account(SettingsPage p) {
        Minecraft mc = Minecraft.getInstance();
        String name = "-";
        String uuid = "-";
        if (mc.getUser() != null) {
            name = mc.getUser().getName();
            UUID id = mc.getUser().getProfileId();
            if (id != null) uuid = id.toString();
        }
        p.valueRow("Pseudo Minecraft", "Depuis ton compte Microsoft.", name, DaKit.ACCENT_HI);
        p.valueRow("UUID", null, uuid, DaKit.SOFT);
    }

    // ---- Apparence ----
    private static final PlayerModelPart[] PARTS = {PlayerModelPart.HAT, PlayerModelPart.JACKET,
        PlayerModelPart.LEFT_SLEEVE, PlayerModelPart.RIGHT_SLEEVE, PlayerModelPart.LEFT_PANTS_LEG,
        PlayerModelPart.RIGHT_PANTS_LEG, PlayerModelPart.CAPE};
    private static final String[] PART_LABELS = {"Chapeau", "Veste", "Manche gauche", "Manche droite",
        "Jambe gauche", "Jambe droite", "Cape"};

    private static void look(SettingsPage p) {
        Options o = Minecraft.getInstance().options;
        if (o == null) return;
        p.choice("Main principale", "La main qui tient l'arme.", new SegmentedWidget.Option[] {
                new SegmentedWidget.Option("LEFT", "Gauche"),
                new SegmentedWidget.Option("RIGHT", "Droite"),
            }, o.mainHand().get().name(),
            v -> GraphicsTab.set(o.mainHand(), HumanoidArm.valueOf(v)));
        for (int i = 0; i < PARTS.length; i++) {
            PlayerModelPart part = PARTS[i];
            p.toggle(PART_LABELS[i], i == 0 ? "Couches du skin vues par les autres joueurs." : null,
                o.isModelPartEnabled(part), v -> {
                    o.setModelPart(part, v);
                    o.save();
                });
        }
    }

    private static void resetLook() {
        Options o = Minecraft.getInstance().options;
        if (o == null) return;
        o.mainHand().set(HumanoidArm.RIGHT);
        for (PlayerModelPart part : PARTS) o.setModelPart(part, true);
        o.save();
    }

    // ---- Langue ----
    private static void language(SettingsPage p, Screen screen) {
        Minecraft mc = Minecraft.getInstance();
        if (mc.options == null) return;
        String name = mc.options.languageCode;
        try {
            LanguageInfo li = mc.getLanguageManager().getLanguage(mc.getLanguageManager().getSelected());
            if (li != null) name = li.toComponent().getString();
        } catch (RuntimeException ignored) {
            // language code as a fallback
        }
        p.value("Langue du jeu", "Textes de Minecraft et des autres mods ; ces menus restent en français.", name);
        p.action("Changer de langue", null, "Choisir", () -> OptionsRedirect.openVanilla(
            new LanguageSelectScreen(screen, mc.options, mc.getLanguageManager())));
    }

    // ---- Accessibilité ----
    private static void accessibility(SettingsPage p, Screen screen) {
        Minecraft mc = Minecraft.getInstance();
        if (mc.options == null) return;
        Options o = mc.options;
        if (mc.getResourcePackRepository().getAvailableIds().contains("high_contrast")) {
            p.toggle("Contraste élevé", "Interface de Minecraft plus contrastée (recharge les ressources).",
                o.highContrast().get(), v -> GraphicsTab.set(o.highContrast(), v));
        }
        p.toggle("Contour des blocs contrasté", "Le bloc visé ressort mieux.", o.highContrastBlockOutline().get(),
            v -> GraphicsTab.set(o.highContrastBlockOutline(), v));
        p.slider("Fond du texte", "Opacité du fond derrière le texte de Minecraft.",
            GraphicsTab.pct(o.textBackgroundOpacity()), 0, 100, "%",
            v -> GraphicsTab.set(o.textBackgroundOpacity(), v / 100.0));
        p.toggle("Fond du texte : tchat seulement", "Sinon, derrière tout le texte.", o.backgroundForChatOnly().get(),
            v -> GraphicsTab.set(o.backgroundForChatOnly(), v));
        p.action("Toutes les options d'accessibilité", "L'écran de Minecraft (narrateur, sous-titres...).", "Ouvrir",
            () -> OptionsRedirect.openVanilla(new AccessibilityOptionsScreen(screen, o)));
    }

    private static void resetAccessibility() {
        Minecraft mc = Minecraft.getInstance();
        if (mc.options == null) return;
        Options o = mc.options;
        if (o.highContrast().get()) o.highContrast().set(false);
        o.highContrastBlockOutline().set(false);
        o.textBackgroundOpacity().set(0.5);
        o.backgroundForChatOnly().set(true);
        o.save();
    }

    // ---- Avancé ----
    private static void advanced(SettingsPage p, Screen screen) {
        Minecraft mc = Minecraft.getInstance();
        if (mc.options == null) return;
        p.action("Options de Minecraft", "Les écrans d'origine, avec les options des autres mods.", "Ouvrir",
            () -> OptionsRedirect.openVanilla(new OptionsScreen(screen, mc.options)));
        p.action("Toutes les touches de Minecraft", "L'écran Commandes d'origine.", "Ouvrir",
            () -> OptionsRedirect.openVanilla(new KeyBindsScreen(screen, mc.options)));
    }
}
