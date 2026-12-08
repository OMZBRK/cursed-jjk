package gg.cursedfloors.client.mixin;

import com.llamalad7.mixinextras.injector.v2.WrapWithCondition;
import com.mojang.renderpearl.api.pipeline.RenderPipeline;
import gg.cursedfloors.client.Theme;
import gg.cursedfloors.client.scene.VeilScene;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.LoadingOverlay;
import net.minecraft.resources.Identifier;
import net.minecraft.util.Util;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.Redirect;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import java.util.function.IntSupplier;

/**
 * Resource loading screen (boot, F3+T, server pack): near-black instead of
 * Mojang red, no Mojang logo, a thin red progress bar under a red mark.
 * Vanilla timing (fade in/out, overlay removal) is untouched. Drawn with
 * fills only: custom fonts are not loaded yet during the first reload.
 */
@Mixin(LoadingOverlay.class)
public abstract class LoadingOverlayMixin {
    @Shadow private float currentProgress;
    @Shadow private long fadeOutStart;
    @Shadow private long fadeInStart;
    @Shadow @Final private boolean fadeIn;

    @Redirect(method = "extractRenderState", at = @At(value = "INVOKE", target = "Ljava/util/function/IntSupplier;getAsInt()I"))
    private int cursed$background(IntSupplier brand) {
        return Theme.BG;
    }

    @WrapWithCondition(method = "extractRenderState", at = @At(value = "INVOKE",
        target = "Lnet/minecraft/client/gui/GuiGraphicsExtractor;blit(Lcom/mojang/renderpearl/api/pipeline/RenderPipeline;Lnet/minecraft/resources/Identifier;IIFFIIIIIII)V"))
    private boolean cursed$noMojangLogo(GuiGraphicsExtractor g, RenderPipeline p, Identifier id, int x, int y,
                                        float u, float v, int w, int h, int rw, int rh, int tw, int th, int col) {
        return false;
    }

    @WrapWithCondition(method = "extractRenderState", at = @At(value = "INVOKE",
        target = "Lnet/minecraft/client/gui/screens/LoadingOverlay;extractProgressBar(Lnet/minecraft/client/gui/GuiGraphicsExtractor;IIIIF)V"))
    private boolean cursed$noMojangBar(LoadingOverlay self, GuiGraphicsExtractor g, int x0, int y0, int x1, int y1, float fade) {
        return false;
    }

    @Inject(method = "extractRenderState", at = @At("TAIL"))
    private void cursed$draw(GuiGraphicsExtractor g, int mouseX, int mouseY, float a, CallbackInfo ci) {
        Minecraft mc = Minecraft.getInstance();
        if (this.fadeIn && mc.gui != null && VeilScene.under(mc.gui.screen())) {   // server pack while joining
            VeilScene.drawPack(g, this.currentProgress);
            return;
        }
        long now = Util.getMillis();
        float out = this.fadeOutStart > -1L ? (now - this.fadeOutStart) / 1000f : -1f;
        float in = this.fadeInStart > -1L ? (now - this.fadeInStart) / 500f : -1f;
        float alpha;
        if (out >= 1f) alpha = 1f - Math.min(1f, out - 1f);
        else if (this.fadeIn) alpha = Math.max(0f, Math.min(1f, in));
        else alpha = 1f;
        float barAlpha = out < 1f ? 1f - Math.max(0f, Math.min(1f, out)) : 0f;
        if (alpha <= 0.01f) return;

        int w = g.guiWidth();
        int h = g.guiHeight();
        int cx = w / 2;
        int cy = Math.round(h * 0.45f);

        // mark: red square with a chamfer and a dark inner slot
        int s = Math.max(14, Math.min(w, h) / 12);
        int red = Theme.alpha(Theme.RED, alpha);
        int cut = Math.max(2, s / 5);
        for (int i = 0; i < cut; i++) {
            g.fill(cx - s / 2, cy - s / 2 + i, cx + s / 2 - (cut - i), cy - s / 2 + i + 1, red);
            g.fill(cx - s / 2 + (cut - i), cy + s / 2 - i - 1, cx + s / 2, cy + s / 2 - i, red);
        }
        g.fill(cx - s / 2, cy - s / 2 + cut, cx + s / 2, cy + s / 2 - cut, red);
        int inner = Math.max(2, s / 6);
        g.fill(cx - inner / 2, cy - s / 4, cx + inner / 2 + 1, cy + s / 4, Theme.alpha(Theme.BG, alpha));

        // progress bar
        if (barAlpha > 0.01f) {
            int bw = Math.min(220, w / 3);
            int by = Math.round(h * 0.70f);
            g.fill(cx - bw / 2, by, cx + bw / 2, by + 2, Theme.alpha(Theme.LINE_STRONG, barAlpha));
            int fill = Math.round(bw * Math.max(0f, Math.min(1f, this.currentProgress)));
            g.fill(cx - bw / 2, by, cx - bw / 2 + fill, by + 2, Theme.alpha(Theme.RED, barAlpha));
        }
    }
}
