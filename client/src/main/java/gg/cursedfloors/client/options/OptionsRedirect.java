package gg.cursedfloors.client.options;

import gg.cursedfloors.client.mixin.OptionsSubScreenAccessor;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.gui.screens.options.ChatOptionsScreen;
import net.minecraft.client.gui.screens.options.MouseSettingsScreen;
import net.minecraft.client.gui.screens.options.OptionsScreen;
import net.minecraft.client.gui.screens.options.OptionsSubScreen;
import net.minecraft.client.gui.screens.options.SoundOptionsScreen;
import net.minecraft.client.gui.screens.options.VideoSettingsScreen;
import net.minecraft.client.gui.screens.options.controls.ControlsScreen;
import net.minecraft.client.gui.screens.options.controls.KeyBindsScreen;

/**
 * Players do not see Minecraft's options screens (port of Reborn's {@code RedirectionOptions}): any
 * {@link OptionsScreen} opened (title screen, pause menu, another mod) opens {@link CursedOptionsScreen}, and its
 * sub-screens go to the tab that replaces them (Video -> Graphismes, Sound -> Audio, Controls / Key Binds / Mouse ->
 * Commandes, Chat -> Interface > Tchat). Call {@link #redirect} at the head of {@code Gui#setScreen}.
 *
 * <p><b>Escape hatch</b>: "Options de Minecraft" (screen footer, Compte > Avancé) and the vanilla doors (language,
 * accessibility, audio device, chat) go through {@link #openVanilla}: redirection is suspended until we are back on a
 * Cursed screen, the title screen, the pause menu or the game (vanilla and other mods' sub-screens chain normally
 * meanwhile).
 */
public final class OptionsRedirect {

    private static boolean vanilla;

    private OptionsRedirect() {}

    /** Opens a Minecraft options screen as is (escape hatch). */
    public static void openVanilla(Screen s) {
        vanilla = true;
        Minecraft.getInstance().gui.setScreen(s);
    }

    /** The screen to open instead of {@code s} ({@code s} itself unless it is a Minecraft options screen). */
    public static Screen redirect(Screen s) {
        if (s == null || s instanceof PauseScreen || s instanceof TitleScreen
            || s.getClass().getName().startsWith("gg.cursedfloors.client.")) {
            vanilla = false;
            return s;
        }
        if (vanilla) return s;
        try {
            if (s instanceof OptionsScreen os) return new CursedOptionsScreen(unwrap(os.getLastScreen()));
            CursedOptionsScreen.Tab tab;
            int sub = -1;
            if (s instanceof VideoSettingsScreen) {
                tab = CursedOptionsScreen.Tab.GRAPHICS;
            } else if (s instanceof SoundOptionsScreen) {
                tab = CursedOptionsScreen.Tab.AUDIO;
            } else if (s instanceof ControlsScreen || s instanceof KeyBindsScreen) {
                tab = CursedOptionsScreen.Tab.CONTROLS;
            } else if (s instanceof MouseSettingsScreen) {
                tab = CursedOptionsScreen.Tab.CONTROLS;
                sub = ControlsTab.SUB_MOUSE;
            } else if (s instanceof ChatOptionsScreen) {
                tab = CursedOptionsScreen.Tab.INTERFACE;
                sub = InterfaceTab.CHAT;
            } else {
                return s;
            }
            Screen parent = ((OptionsSubScreenAccessor) (OptionsSubScreen) s).cursed$lastScreen();
            return new CursedOptionsScreen(unwrap(parent), tab, sub);
        } catch (RuntimeException e) {
            return s;
        }
    }

    /** A vanilla options screen whose parent is our screen goes back to our screen's own parent. */
    private static Screen unwrap(Screen parent) {
        if (parent instanceof CursedOptionsScreen c) return c.parent();
        if (parent instanceof OptionsScreen os) return unwrap(os.getLastScreen());
        return parent;
    }
}
