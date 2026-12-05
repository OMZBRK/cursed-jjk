package gg.cursedfloors.client;

import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.ConnectScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.multiplayer.JoinMultiplayerScreen;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.multiplayer.resolver.ServerAddress;

/**
 * Game server to join. The launcher passes it as JVM properties
 * ({@code -Dcursed.server.host}, {@code -Dcursed.server.port}); without them
 * (vanilla launch, dev) PLAY opens the multiplayer list instead.
 */
public final class ServerTarget {
    private ServerTarget() {}

    public static String host() {
        String h = System.getProperty("cursed.server.host");
        return h == null || h.isBlank() ? null : h.trim();
    }

    public static int port() {
        try {
            int p = Integer.parseInt(System.getProperty("cursed.server.port", "25565").trim());
            return p > 0 && p < 65536 ? p : 25565;
        } catch (NumberFormatException e) {
            return 25565;
        }
    }

    public static String describe() {
        return host() == null ? "none (multiplayer list)" : "port " + port();
    }

    public static void join(Minecraft mc, Screen parent) {
        String host = host();
        if (host == null) {
            mc.gui.setScreen(new JoinMultiplayerScreen(parent));
            return;
        }
        int port = port();
        ServerData data = new ServerData("Cursed Floors", host + (port == 25565 ? "" : ":" + port), ServerData.Type.OTHER);
        data.setResourcePackStatus(ServerData.ServerPackStatus.ENABLED);
        ConnectScreen.startConnecting(parent, mc, new ServerAddress(host, port), data, false, null);
    }
}
