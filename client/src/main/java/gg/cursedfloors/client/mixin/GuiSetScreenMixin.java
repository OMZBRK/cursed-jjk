package gg.cursedfloors.client.mixin;

import gg.cursedfloors.client.CursedTitleScreen;
import net.minecraft.client.gui.Gui;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

/** Every vanilla title screen (boot, disconnect, quit to title) becomes ours. */
@Mixin(Gui.class)
public abstract class GuiSetScreenMixin {
    @ModifyVariable(method = "setScreen", at = @At("HEAD"), argsOnly = true)
    private Screen cursed$replaceTitle(Screen screen) {
        return screen instanceof TitleScreen ? new CursedTitleScreen() : screen;
    }
}
