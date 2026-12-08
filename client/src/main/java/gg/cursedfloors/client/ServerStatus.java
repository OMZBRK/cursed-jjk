package gg.cursedfloors.client;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Live shard status from the Cursed API ({@code -Dcursed.apiUrl} +
 * {@code /server/status}), the same source as the launcher's top bar.
 * Fetched off-thread, at most every 20 s, only while a menu asks for it.
 */
public final class ServerStatus {
    public static final ServerStatus INSTANCE = new ServerStatus();

    public enum State { UNKNOWN, ONLINE, OFFLINE }

    private static final long REFRESH_MS = 20_000L;
    private static final Pattern ONLINE = Pattern.compile("\"online\"\\s*:\\s*(true|false)");
    private static final Pattern PLAYERS = Pattern.compile("\"players\"\\s*:\\s*\\{\\s*\"online\"\\s*:\\s*(\\d+)\\s*,\\s*\"max\"\\s*:\\s*(\\d+)");
    private static final Pattern LATENCY = Pattern.compile("\"latencyMs\"\\s*:\\s*(\\d+)");

    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();
    private volatile State state = State.UNKNOWN;
    private volatile int players;
    private volatile int max;
    private volatile int latencyMs = -1;
    private volatile long lastFetch;
    private volatile boolean inFlight;

    private ServerStatus() {}

    public State state() { return state; }
    public int players() { return players; }
    public int max() { return max; }
    public int latencyMs() { return latencyMs; }

    public void refreshSoon() { lastFetch = 0L; maybeRefresh(); }

    public void maybeRefresh() {
        String api = System.getProperty("cursed.apiUrl");
        if (api == null || api.isBlank() || inFlight) return;
        long now = System.currentTimeMillis();
        if (now - lastFetch < REFRESH_MS) return;
        lastFetch = now;
        inFlight = true;
        String base = api.endsWith("/") ? api.substring(0, api.length() - 1) : api;
        HttpRequest req = HttpRequest.newBuilder(URI.create(base + "/server/status"))
            .timeout(Duration.ofSeconds(6)).GET().build();
        http.sendAsync(req, HttpResponse.BodyHandlers.ofString()).whenComplete((res, err) -> {
            inFlight = false;
            if (err != null || res == null || res.statusCode() != 200) {
                state = State.OFFLINE;
                return;
            }
            parse(res.body());
        });
    }

    private void parse(String body) {
        Matcher m = ONLINE.matcher(body);
        boolean online = m.find() && "true".equals(m.group(1));
        Matcher p = PLAYERS.matcher(body);
        if (p.find()) {
            players = Integer.parseInt(p.group(1));
            max = Integer.parseInt(p.group(2));
        }
        Matcher l = LATENCY.matcher(body);
        latencyMs = l.find() ? Integer.parseInt(l.group(1)) : -1;
        state = online ? State.ONLINE : State.OFFLINE;
    }
}
