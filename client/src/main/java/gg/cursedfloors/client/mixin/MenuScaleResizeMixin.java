package gg.cursedfloors.client.mixin;

import gg.cursedfloors.client.ui.MenuScale;
import net.minecraft.client.Minecraft;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;

/** Window resized or GUI scale changed while a Cursed menu is open: keep the menu scale ({@link MenuScale}). */
@Mixin(Minecraft.class)
public abstract class MenuScaleResizeMixin {

    @ModifyArg(method = "resizeGui", at = @At(value = "INVOKE",
            target = "Lcom/mojang/blaze3d/platform/Window;setGuiScale(I)V"))
    private int cursed$menuScale(int scale) {
        Minecraft mc = (Minecraft) (Object) this;
        return MenuScale.fit(mc.getWindow(), scale, mc.gui == null ? null : mc.gui.screen());
    }
}
