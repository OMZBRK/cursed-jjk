package gg.cursedfloors.client.mixin;

import gg.cursedfloors.client.scene.VeilScene;
import net.minecraft.client.resources.server.DownloadedPackSource;
import net.minecraft.util.HttpUtil;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

import java.util.OptionalLong;

/** Progress of the server pack download, shown by the veil scene. The vanilla listener still gets every event. */
@Mixin(DownloadedPackSource.class)
public abstract class DownloadedPackSourceMixin {
    @Inject(method = "createDownloadNotifier", at = @At("RETURN"), cancellable = true)
    private void cursed$follow(int count, CallbackInfoReturnable<HttpUtil.DownloadProgressListener> cir) {
        HttpUtil.DownloadProgressListener vanilla = cir.getReturnValue();
        cir.setReturnValue(new HttpUtil.DownloadProgressListener() {
            @Override
            public void requestStart() {
                VeilScene.downloadStart();
                vanilla.requestStart();
            }

            @Override
            public void downloadStart(OptionalLong size) {
                VeilScene.downloadSize(size.orElse(-1L));
                vanilla.downloadStart(size);
            }

            @Override
            public void downloadedBytes(long bytes) {
                VeilScene.downloaded(bytes);
                vanilla.downloadedBytes(bytes);
            }

            @Override
            public void requestFinished(boolean success) {
                VeilScene.downloadEnd();
                vanilla.requestFinished(success);
            }
        });
    }
}
