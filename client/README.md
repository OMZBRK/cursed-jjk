# client/

Fabric client mod (`cursed-client`) for Minecraft 26.3. Fabric Loader only, no Fabric API, so the launcher ships one jar.

What it does today:

- **Loading screen:** near-black instead of Mojang red, red mark and thin red progress bar.
- **Pre-menu:** "Press any key" over the Cursed Floors wordmark, once per session.
- **Main menu:** PLAY joins the server the launcher passes (`-Dcursed.server.host` / `-Dcursed.server.port`), OPTIONS, QUIT. Live shard status from the API (`-Dcursed.apiUrl` + `/server/status`). Bebas Neue and Inter, like the launcher.

Without the launcher properties, PLAY opens the multiplayer list.

## Build

JDK 25 required.

```powershell
$env:JAVA_HOME = "<path to a JDK 25>"
./gradlew build       # build/libs/cursed-client-<version>.jar
./gradlew runClient   # dev client with the mod
```

## Ship to players

Upload the jar (GitHub release asset), add it to the manifest `files` as `mods/cursed-client-<version>.jar` with its SHA-256 and size, sign and import it (see `docs/operations/deploy.md`). The launcher downloads it on the next launch.

Planned: HUD (HP, cursed energy, Grade), the `cursed:auth` play-token handshake, in-game menus.

Fonts: Bebas Neue and Inter, SIL Open Font License (`src/main/resources/assets/cursed/font/ofl-inter.txt`).
