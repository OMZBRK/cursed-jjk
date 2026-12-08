package gg.cursedfloors.client.mixin;

import gg.cursedfloors.client.scene.VeilScene;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.Hud;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** After the arrival on a server, the black of the veil fades on the game. */
@Mixin(Hud.class)
public abstract class HudFadeMixin {
    @Inject(method = "extractRenderState", at = @At("RETURN"))
    private void cursed$reveal(GuiGraphicsExtractor g, DeltaTracker delta, CallbackInfo ci) {
        VeilScene.drawReveal(g);
    }
}
