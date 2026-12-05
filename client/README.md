# client/

Fabric client mod (`cursed-client`) for Minecraft 26.3. Needs no separate Fabric API install: the two modules it uses (`fabric-resource-loader-v1`, `fabric-api-base`) are bundled inside the jar, so the launcher ships one file.

What it does today:

- **Loading screen:** near-black instead of Mojang red, red mark and thin red progress bar.
- **Pre-menu:** boot lines, the Cursed Floors wordmark and "Press any key", once per session.
- **Main menu, MMO-client style:** player card (skin face and name), SYSTEM menu (servers, options, quit), SERVER SELECT panel with live status, players and ping from the API (`-Dcursed.apiUrl` + `/server/status`), and ENTER WORLD (or Enter), which joins the server the launcher passes (`-Dcursed.server.host` / `-Dcursed.server.port`).
- **Scale:** laid out in a virtual space of about 640x360, drawn at whole multiples of the window size, so it stays compact and crisp at any resolution and GUI scale.
- **Font:** ArcadePix everywhere (pixel font, same as the Reborn menus).

Without the launcher properties, ENTER WORLD opens the multiplayer list.

## Build

JDK 25 required.

```powershell
$env:JAVA_HOME = "<path to a JDK 25>"
./gradlew build       # build/libs/cursed-client-<version>.jar
./gradlew runClient   # dev client (may crash on the TTF font: public lwjgl-freetype; test through the launcher instead)
```

## Ship to players

Upload the jar (GitHub release asset), add it to the manifest `files` as `mods/cursed-client-<version>.jar` with its SHA-256 and size, sign and import it (see `docs/operations/deploy.md`). The launcher downloads it on the next launch.

Planned: HUD (HP, cursed energy, Grade), the `cursed:auth` play-token handshake, in-game menus.

Font: ArcadePix by Reekee (`src/main/resources/assets/cursed/font/arcadepix.ttf`).
