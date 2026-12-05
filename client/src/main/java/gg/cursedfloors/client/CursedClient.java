package gg.cursedfloors.client;

import net.fabricmc.api.ClientModInitializer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** Entry point. The UI work happens in the mixins and {@link CursedTitleScreen}. */
public final class CursedClient implements ClientModInitializer {
    public static final Logger LOG = LoggerFactory.getLogger("cursed-client");

    @Override
    public void onInitializeClient() {
        LOG.info("Cursed Floors client loaded (server target: {})", ServerTarget.describe());
        ServerStatus.INSTANCE.refreshSoon();
    }
}
