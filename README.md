# BUILD OR BREAK

Build. Survive. Outplay.

TrapForge is the repository for a two-player browser platformer. The Architect places traps in marked construction slots while the Runner races through Neon Foundry. Players switch roles for Round 2. A match compares their runs by finish status, finish time or maximum progress, then lives remaining.

## Developer A setup

1. Install Node.js 22.12 or newer.
2. Run `npm ci` from the repository root.
3. Run `npm test` to verify the game rules and multiplayer flow independently of the frontend. To run just the Socket.IO test clients, use `node --test server/test/socket.test.js`.
4. Run `npm run dev:server` to start the server on `0.0.0.0:3000`. The health endpoint is `/api/health`.

`npm run dev` starts Vite and the game server together. On the same LAN, both laptops can open the host's LAN address and Vite port. The Vite proxy forwards same-origin Socket.IO and API requests to the game server. If the backend port changes, set `PORT` on the server and `TRAPFORGE_API_ORIGIN` on Vite to match.

If each laptop runs its own Vite server and connects directly to the shared backend, set `VITE_GAME_SERVER_URL` to the host's LAN address and backend port. On the game server, set `CLIENT_ORIGIN` to the comma-separated page origins shown in the two browsers, for example `http://localhost:5173,http://192.168.1.42:5173`. Use the same setting for separate production origins. Build the frontend with `npm run build -w @trapforge/client`. The game server serves the build in `client/dist` when available.

The current checkout contains Developer A's server, protocol, map, and Runner screen. Developer B owns the landing page, lobby, Architect view, results screens, and React app entry point. Developer A is the point of contact for changes to the initial root configuration or `client/src/multiplayer/`; coordinate changes to the contract before either side updates it.

## Frontend integration

Use one socket for the lifetime of the app. Import `createGameSocket` and `request` from `client/src/multiplayer/socket.js`. Install listeners before calling `socket.connect()`.

The minimal Vite entry point renders `GameShell`. The parent app can pass `<GameShell state={state} socket={socket} Architect={ArchitectScreen} />` after it receives a room snapshot. Both gameplay components receive the latest `RoomSnapshot` as `state` and the connected Socket.IO client as `socket`. The shell renders the role identified by `socket.id` in the snapshot during `countdown` and `playing`, with a placeholder for the Architect until its component is supplied.

The Runner component is also available directly as `<RunnerScreen state={state} socket={socket} />` from `client/src/runner/index.js`. It handles input, sound, HUD, camera, and rendering. The Architect component uses the same props and submits construction commands through `request`. The parent owns the lobby, screen changes, match results, and notices.

Use the names exported by `shared/events.js` and the payload types in `shared/contracts.js`. Commands return an acknowledgement with `ok: true` or `ok: false, error: { code, message }`. Check `ERROR_CODE` for stable error codes and display the server message where appropriate. The `request` helper rejects failed or timed-out commands. Coordinate any changes to event names, payloads, or acknowledgements with Developer B.

| Command | Payload | Successful result |
| --- | --- | --- |
| `room:create` | `{ name }` | `{ playerId, code, state }` |
| `room:join` | `{ name, code }` | `{ playerId, code, state }` |
| `room:leave` | `{}` | Acknowledgement |
| `lobby:role` | `{ role: 'architect' or 'runner' }` | Acknowledgement |
| `lobby:ready` | `{ ready: true or false }` | Acknowledgement |
| `architect:place` | `{ type, slotId }` | `{ id }` |
| `architect:remove` | `{ id }` | `{ refund }` in energy |
| `runner:input` | `{ left, right, jump, dash }` boolean flags | Optional acknowledgement |
| `match:rematch` | `{}` | Acknowledgement |

The server publishes complete `game:state` snapshots to both room members. Store the latest snapshot, including the state returned by create/join. The top-level fields are `code`, `phase`, `players`, `round`, `roundResults`, `winnerId`, and `activity`. Each player has `id`, `name`, `role`, `ready`, and `rematch`. After a disconnect, the remaining player returns to the lobby and the room stays joinable. Empty rooms are removed immediately. `room:closed` with `{ reason, message }` indicates expiry of an idle room. A disconnected socket signs back in by joining again.

| Phase | Screen behavior |
| --- | --- |
| `lobby` | Select a role and ready up. Two ready players begin the first countdown. |
| `countdown` | Show the assigned gameplay view with `round.countdownMs`. Construction and input begin at zero. |
| `playing` | Render the assigned gameplay view. Snapshots arrive at 20 Hz; simulation runs at 60 Hz. |
| `intermission` | Show the first result. The player roles already reflect Round 2. Both players must ready up before the map resets and the next countdown starts. |
| `results` | Show `roundResults` and `winnerId` (null for a draw). Two rematch votes return both players to the lobby. |

The Architect can draw previews from `MAP.slots`, `MAP.platforms` and `MAP.protectedAreas` in `shared/map.js`, using `OBSTACLES` for labels and pricing. A slot is unavailable when occupied or overlapped by the Runner. Use `round.elapsedMs` against each obstacle's `activatesAtMs` and `removableAtMs`, and draw active shapes at the server-provided `bounds`. `round.energy`, `round.remainingMs`, `round.runner`, and the top-level `activity` supply the Architect HUD. Obstacles arm after two seconds and can be removed after five seconds. The server validates all actions.

The Runner uses A/D or the arrow keys to move, W/Space/Up to jump, and Shift to dash through traps. Holding jump gives more height. Checkpoints restore position after damage. Falling into a pit always costs one life. Coins are tracked separately from the match score.
