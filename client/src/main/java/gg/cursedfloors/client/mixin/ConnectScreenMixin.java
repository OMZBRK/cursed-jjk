package gg.cursedfloors.client.mixin;

import gg.cursedfloors.client.scene.VeilScene;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.events.GuiEventListener;
import net.minecraft.client.gui.screens.ConnectScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.Connection;
import net.minecraft.network.chat.Component;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

import java.util.List;

/** "Connecting to the server" becomes the veil scene. No button: Escape cancels, like the vanilla Cancel button. */
@Mixin(ConnectScreen.class)
public abstract class ConnectScreenMixin extends Screen {
    @Shadow private Component status;
    @Shadow private volatile boolean aborted;
    @Shadow private volatile Connection connection;
    @Shadow @Final private Screen parent;

    protected ConnectScreenMixin(Component title) {
        super(title);
    }

    @Inject(method = "init", at = @At("TAIL"))
    private void cursed$noButton(CallbackInfo ci) {
        for (GuiEventListener e : List.copyOf(this.children())) {
            if (e instanceof Button) this.removeWidget(e);
        }
    }

    @Inject(method = "shouldCloseOnEsc", at = @At("HEAD"), cancellable = true)
    private void cursed$escCancels(CallbackInfoReturnable<Boolean> cir) {
        cir.setReturnValue(true);
    }

    @Override
    public void onClose() {
        this.aborted = true;
        Connection c = this.connection;
        if (c != null) c.disconnect(Component.translatable("connect.aborted"));
        this.minecraft.gui.setScreen(this.parent);
    }

    @Override
    public void extractBackground(GuiGraphicsExtractor g, int mouseX, int mouseY, float a) {
    }

    @Inject(method = "extractRenderState", at = @At("HEAD"), cancellable = true)
    private void cursed$scene(GuiGraphicsExtractor g, int mouseX, int mouseY, float a, CallbackInfo ci) {
        VeilScene.drawConnect(g, this.status);
        ci.cancel();
    }
}
