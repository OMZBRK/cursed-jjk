# server/

Java plugins on the server fork, **one module per system** (combat, permadeath, veils, malice, bosses, economy…), plus the Velocity proxy config.

The play-token check lives here: verify the HMAC token sent by the client mod (`cursed:auth`) with the same `CURSED_PLAY_TOKEN_SECRET` as the API, and kick clients without a valid token.

Owners: Server dev · Combat, Server dev · Systems.
