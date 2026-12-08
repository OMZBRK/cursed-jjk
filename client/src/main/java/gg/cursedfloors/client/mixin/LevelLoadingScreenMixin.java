package gg.cursedfloors.client.mixin;

import gg.cursedfloors.client.scene.VeilScene;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.LevelLoadingScreen;
import net.minecraft.client.multiplayer.LevelLoadTracker;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.Redirect;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** World loading on a server: the veil scene goes on, and closes with the veil falling. Single player stays vanilla. */
@Mixin(LevelLoadingScreen.class)
public abstract class LevelLoadingScreenMixin {
    @Shadow private float smoothedProgress;
    @Shadow private LevelLoadTracker loadTracker;

    @Inject(method = "extractRenderState", at = @At("HEAD"), cancellable = true)
    private void cursed$scene(GuiGraphicsExtractor g, int mouseX, int mouseY, float a, CallbackInfo ci) {
        if (!VeilScene.forWorld()) return;
        VeilScene.drawWorld(g, this.loadTracker != null && this.loadTracker.hasProgress() ? this.smoothedProgress : -1f);
        ci.cancel();
    }

    @Inject(method = "extractBackground", at = @At("HEAD"), cancellable = true)
    private void cursed$noBackground(GuiGraphicsExtractor g, int mouseX, int mouseY, float a, CallbackInfo ci) {
        if (VeilScene.forWorld()) ci.cancel();
    }

    @Redirect(method = "tick", at = @At(value = "INVOKE",
        target = "Lnet/minecraft/client/gui/screens/LevelLoadingScreen;onClose()V"))
    private void cursed$veilFalls(LevelLoadingScreen self) {
        if (VeilScene.mayClose()) self.onClose();
    }
}
