# TrapForge

**Build the Danger. Beat the Odds.**

TrapForge is a competitive two-player browser platformer. The Architect builds a live obstacle course while the Runner races through Neon Foundry. Both players face the other player’s traps once each match.

## Local development

1. Install Node.js 22.12 or newer.
2. Run `npm ci` from the repository root.
3. Run `npm run dev` to start the frontend and the game server. For the backend alone, run `npm run dev:server`. It binds to `0.0.0.0:3000` by default and exposes `/api/health`.
4. Run `npm test` for physics, round rules, and two-client Socket.IO integration. Run `npm run build -w @trapforge/client` for a production frontend build.

To change the backend port in development, set `PORT` and set `TRAPFORGE_API_ORIGIN` to the matching HTTP origin. Vite forwards Socket.IO and API traffic to that server. `npm start` serves the production frontend from `client/dist` when it is present.

## Play and test from two devices

1. Connect both laptops to the same network. Start `npm run dev` on one laptop and open the Vite **Network** URL on both. If necessary, allow the Vite port through the host’s firewall for the private network.
2. Enter a name on each laptop. Create a room on one and join with its six-character code on the other. Choose different roles and select **Ready up**.
3. As Architect, drag a trap into a marked bay or select it and click a bay. The preview snaps to nearby available bays. Hold the trap near the left or right viewport edge to pan. Press **Escape** or release outside the viewport to cancel. You start with 100 energy and regenerate two per second up to 100. Traps show a two-second warning before activation. Removal unlocks after five seconds and refunds up to half the purchase cost. The server checks placements against the Runner, existing obstacles, and protected areas.
4. As Runner, use **A/D** or the arrow keys to move, **W/Space** to jump, and **Shift** to dash. You have three lives. Collect coins, use checkpoints, and reach the finish within three minutes. The Architect wins the round if time or lives run out.
5. Check that both screens show the new trap, energy changes, hits, remaining time, and progress. At intermission, ready up on both laptops. Verify that the roles switch and the new round resets the map.
6. After Round 2, compare the results on both screens. A finish beats a failed run, then the fastest finish or greatest distance decides. Remaining lives break ties. Equal results produce a draw. Both players can vote for a rematch.

If each laptop runs its own Vite server, point both clients’ `VITE_GAME_SERVER_URL` at the same backend origin. Set the backend’s comma-separated `CLIENT_ORIGIN` to the exact page origins of the two clients, including ports.

## Deployment

Sites can serve the frontend bundle. The persistent Express and Socket.IO process needs a separate Node.js host with a public HTTPS endpoint and WebSocket upgrades on `/socket.io`. Run a single instance with `npm start` and the host-provided `PORT`. The backend keeps rooms in memory, so an instance restart clears active matches and multiple independent instances would split the players.

For a separate Sites frontend, verify the backend’s public `/api/health` endpoint, set `VITE_GAME_SERVER_URL` to that HTTPS origin, and run `npm run build:sites -w @trapforge/client`. The build emits `dist/client` for Sites static hosting. Set `CLIENT_ORIGIN` on the backend to the exact deployed Site origin, then repeat the two-device test against the published URL. For single-origin hosting, build with the regular frontend command and let the Node process serve `client/dist`.

## Contributions and integration

- **Developer A** built the Canvas Runner, movement and collision physics, fixed-timestep simulation, Express and Socket.IO backend, shared maps and protocol, and server tests.
- **Developer B** built the Architect’s trap tools and world view, room entry and lobby, role and readiness UI, results screens, and visual components.
- The integrated app uses one socket per browser and routes server snapshots to each role. `RunnerScreen` receives `state`, `socket`, and the shared `audio` controller. `ArchitectScreen` receives `state`, `send`, `pending`, `error`, and `audio`. The shared `createGameSocket` and `request` helpers live in `client/src/multiplayer/socket.js`.

The current game includes coins and checkpoints. Power-ups and Architect special abilities are outside this build.

## Socket.IO contract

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

The server publishes complete `game:state` snapshots to both room members. Store the latest snapshot, including the state returned by create/join. The top-level fields are `code`, `phase`, `players`, `round`, `roundResults`, `winnerId`, and `activity`. Each player has `id`, `name`, `role`, `ready`, and `rematch`. Round results include server-counted `obstaclesPlaced` and `trapHits`. After a disconnect, the remaining player returns to the lobby and the room stays joinable. Empty rooms are removed immediately. `room:closed` with `{ reason, message }` indicates expiry of an idle room. A disconnected player can join again.

| Phase | Screen behavior |
| --- | --- |
| `lobby` | Select a role and ready up. Two ready players begin the first countdown. |
| `countdown` | Show the assigned gameplay view with `round.countdownMs`. Construction and input begin at zero. |
| `playing` | Render the assigned gameplay view. Snapshots arrive at 20 Hz; simulation runs at 60 Hz. |
| `intermission` | Show the first result. The player roles already reflect Round 2. Both players must ready up before the map resets and the next countdown starts. |
| `results` | Show `roundResults` and `winnerId` (null for a draw). Two rematch votes return both players to the lobby. |

The Architect can draw previews from `MAP.slots`, `MAP.platforms` and `MAP.protectedAreas` in `shared/map.js`, using `OBSTACLES` for labels and pricing. A slot is unavailable when occupied or overlapped by the Runner. Use `round.elapsedMs` against each obstacle's `activatesAtMs` and `removableAtMs`, and draw active shapes at the server-provided `bounds`. `round.energy`, `round.remainingMs`, `round.runner`, and the top-level `activity` supply the Architect HUD. Obstacles arm after two seconds and can be removed after five seconds. The server validates all actions.

The Runner uses A/D or the arrow keys to move, W/Space/Up to jump, and Shift to dash through traps. Holding jump gives more height. Checkpoints restore position after damage. Falling into a pit always costs one life. Coins are tracked separately from the match score.
