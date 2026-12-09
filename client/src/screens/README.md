# Developer B frontend

From the repository root, install Node.js 22.12 or newer, then run:

```sh
npm ci
npm run dev
```

Open the URL Vite prints in two browser windows. For two laptops on the same LAN, open the host’s LAN URL from both laptops. The Vite proxy forwards Socket.IO to the game server on port 3001.

1. Enter a display name in each window. Create a room in the first window and copy its six-character code. Join with that code in the second window.
2. Pick one Architect and one Runner. Select **Ready up** in both windows.
3. As Architect, choose a trap and click a numbered bay. Pan with the overview, viewport scrollbar, or arrow buttons. **Find Runner** centers the viewport on the Runner. The server confirms each placement and removal. An amber warning marks a trap during its two-second arming delay. Removal unlocks after five seconds.
4. When Round 1 ends, select **Ready for Round 2** in both windows. The server assigns the swapped roles and starts a fresh countdown.
5. After the match, both players can request a rematch. **Exit room** returns a player to the landing page.

```sh
npm test
npm run build -w @trapforge/client
```

The Architect uses live snapshots of the map, obstacles, energy, and activity through the existing Socket.IO utility. The results count distinct obstacle IDs seen each round and non-fall damage events from the server activity feed. The server reports coins and the Runner’s dash cooldown. Power-up counts and Architect special abilities are unavailable on the current server.

Use the root README’s environment settings if you run the server on another port or deploy the client and server to separate origins.
