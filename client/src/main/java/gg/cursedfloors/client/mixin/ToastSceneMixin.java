package gg.cursedfloors.client.mixin;

import gg.cursedfloors.client.scene.VeilScene;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.toasts.ToastManager;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** No vanilla toast (pack download, unverified chat) over the connection scene. */
@Mixin(ToastManager.class)
public abstract class ToastSceneMixin {
    @Inject(method = "extractRenderState", at = @At("HEAD"), cancellable = true)
    private void cursed$notOverScene(GuiGraphicsExtractor g, CallbackInfo ci) {
        if (VeilScene.active()) ci.cancel();
    }
}
