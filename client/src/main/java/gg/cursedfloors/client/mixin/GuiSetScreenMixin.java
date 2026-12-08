package gg.cursedfloors.client.mixin;

import gg.cursedfloors.client.CursedTitleScreen;
import gg.cursedfloors.client.options.OptionsRedirect;
import net.minecraft.client.gui.Gui;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

/**
 * Every vanilla title screen (boot, disconnect, quit to title) becomes ours, and vanilla options screens
 * open our options instead ({@link OptionsRedirect}).
 */
@Mixin(Gui.class)
public abstract class GuiSetScreenMixin {
    @ModifyVariable(method = "setScreen", at = @At("HEAD"), argsOnly = true)
    private Screen cursed$replaceTitle(Screen screen) {
        if (screen instanceof TitleScreen) return new CursedTitleScreen();
        return OptionsRedirect.redirect(screen);
    }
}
