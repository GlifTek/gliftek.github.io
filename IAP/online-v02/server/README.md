# GlifTek Combat Dojo — Modular deployment

This folder is deliberately isolated. The archive contains only the `IAP/` directory. Never replace, delete, or edit the main website's root index.html or any other root file.

## Render configuration

Deploy the existing GlifTek GitHub repository as a **new, independent web service**. Use the branch that publishes the IAP/ folder, and set:

- Root Directory: `IAP`
- Runtime: Node
- Build Command: `npm --prefix online-v02/server ci`
- Start Command: `npm --prefix online-v02/server start`
- Health Check Path: `/health`
- Plan: Free (prototype)
- Region: Ohio (or closer to both players)

The server serves the same modular dojo at its own URL, and accepts WebSockets from the GlifTek website. After the Render service comes online, set `DEFAULT_MULTIPLAYER_SERVER` in `IAP/online-v02/scripts/dojo.js` to the actual HTTPS Render service URL. No host or join codes are required.

Do not upload node_modules. The package lock will install the exact required dependency.

## Folder structure

`IAP/index.html` is the game entry point. Everything new lives below `IAP/online-v02/` (scripts, styles, models, animations, textures, audio, effects, server), avoiding collisions with earlier project assets. All original asset bytes are preserved. The server exposes only the listed game asset directories, not source code in the server directory.

## Local development

From IAP/online-v02/server:
```
npm ci
npm test
npm start
```

Open http://localhost:3000 on two windows, then press Online Versus. Both players join a public queue, with IAP first and GRAFT second. The server is authoritative. The current match and queue are in memory and are not persistent.

For separate testing queues use the same shared URL with ?room=your-test-name; a queue name is not an authentication boundary. The Free Render plan can sleep and may take approximately a minute to wake. This is a test build, not production-ranked combat.
