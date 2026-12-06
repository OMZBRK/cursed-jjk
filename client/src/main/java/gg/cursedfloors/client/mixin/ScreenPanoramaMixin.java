package gg.cursedfloors.client.mixin;

import gg.cursedfloors.client.menu.MenuBackdrop;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.Screen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Vanilla screens opened out of game (server list, connecting, ...) get our backdrop, not the panorama. */
@Mixin(Screen.class)
public abstract class ScreenPanoramaMixin {
    @Inject(method = "extractPanorama", at = @At("HEAD"), cancellable = true)
    private void cursed$backdrop(GuiGraphicsExtractor g, float a, CallbackInfo ci) {
        MenuBackdrop.draw(g, g.guiWidth(), g.guiHeight());
        ci.cancel();
    }
}
