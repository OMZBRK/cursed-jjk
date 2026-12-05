package gg.cursedfloors.client.mixin;

import gg.cursedfloors.client.ui.MenuScale;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Gui;
import net.minecraft.client.gui.screens.Screen;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Screen opened or closed: GUI scale of the Cursed menus ({@link MenuScale}). Applied right before the new screen's
 * {@code init} (which reads the scaled size), and again when the last screen closes (back to the player's scale for
 * the HUD). Port of Reborn's {@code MenuScaleMixin}, without the options redirection (that hook lives in
 * {@code GuiSetScreenMixin}).
 */
@Mixin(Gui.class)
public abstract class MenuScaleScreenMixin {

    @Shadow @Final private Minecraft minecraft;
    @Shadow private Screen screen;

    @Inject(method = "setScreen", at = @At(value = "INVOKE", ordinal = 0,
            target = "Lcom/mojang/blaze3d/platform/Window;getGuiScaledWidth()I"))
    private void cursed$menuScaleBeforeInit(Screen s, CallbackInfo ci) {
        MenuScale.apply(minecraft, screen);
    }

    @Inject(method = "setScreen", at = @At("TAIL"))
    private void cursed$menuScaleAfterClose(Screen s, CallbackInfo ci) {
        if (screen == null) MenuScale.apply(minecraft, null);
    }
}
