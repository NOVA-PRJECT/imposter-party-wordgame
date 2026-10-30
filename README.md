# 🕵️‍♂️ Imposter Group

> **Same room. Own phone. Find the imposter!**

**Imposter Group** is an exciting, fast-paced local multiplayer word game designed for friends and families hanging out in the same room. No app downloads, no sign-ups, and no hassle — simply open the website on any smartphone browser, enter a room code, and start playing instantly!

---

## ✨ Key Features

- 📱 **Play on Any Smartphone:** Mobile-first, sleek design optimized for all mobile web browsers.
- 🚀 **Instant Room Creation:** Create a private room in seconds with a shareable 6-character code.
- 🎨 **Avatar Color Customization:** Pick your unique player color from a rich 18-color palette.
- 📚 **Diverse Word Packs:** Play across multiple categories including General Knowledge, Occupations, House Items, Celebrities, and Animals.
- ✏️ **Custom Word Builder:** Create custom secret words, meanings, and hints live in the lobby to include inside jokes!
- 💡 **Hint Mode:** Enable optional 1-word clues for the Imposter to help them blend in.
- 📖 **Meaning Mode:** Provide definitions for Crewmates to ensure everyone knows the word.
- ⏱️ **Custom Voting Timers:** Set timed voting rounds for fast-paced pressure or leave timers off for casual play.
- 🚨 **Real-Time Synchronized Play:** Live turn progression, real-time vote tracking, and dramatic identity reveals across all connected devices.
- 👑 **Host Control & Auto-Migration:** Full control over game settings with automatic host transfer if a player leaves.

---

## 🎮 How to Play

### 1. Join the Room
* **Host** taps **Create Room** and shares the 6-letter room code.
* **Players** enter the code on their own phones to join.
* Everyone chooses their avatar color.

### 2. Secret Role Assignment
* 🟢 **Crewmates** secretly receive the secret word (e.g., *"Volcano"*).
* 🔴 **Imposters** receive a secret alert that they are the Imposter (and an optional 1-word hint).

### 3. Discussion Phase
* Talk out loud in the physical room! Give subtle clues to prove you know the word without giving it away to the Imposter.
* The Imposter must listen carefully, fake confidence, and pretend they know the word.

### 4. Voting & Elimination
* The host calls a vote when discussion ends.
* Players cast their secret votes on their phones.
* The player with the most votes is eliminated and their identity is revealed!

### 5. Win Conditions
* 🟢 **Crewmates Win:** If all Imposters are successfully voted off.
* 🔴 **Imposters Win:** If Imposters equal or outnumber the surviving Crewmates.
## Development and verification

Use Node.js 22.12+ (verified with Node 24). Install with `npm ci` in both `backend` and `frontend`.

- Start the server: `npm --prefix backend run dev` (port 4000 by default).
- Start the browser app: `npm --prefix frontend run dev` (port 5173 by default).
- Run server and real Socket.IO multiplayer tests: `npm --prefix backend test`.
- Run browser state/component tests: `npm --prefix frontend test`.
- Check TypeScript and build: `npm --prefix frontend run build`.

Set `VITE_BACKEND_URL` in `frontend/.env` to the backend's URL; it is embedded during the frontend build. Set `FRONTEND_URL` in `backend/.env` to the frontend origin (or comma-separated origins). For phone testing, use a backend address reachable from the phones rather than `localhost`.

## Connection and game behavior

The lobby reports online players separately from reconnecting players. At least three **online** players are required to start. A disconnected player has 60 seconds to recover their seat; a refresh or network reconnection automatically rejoins with the private token stored in that tab. Player identity, role, ballot, phase, remaining timer, and results are restored. If the host disconnects, control transfers immediately to a connected player.

Only players online at the start receive roles. A player who was offline at the start can return as a spectator and play the next game. Disconnected seats remain alive during their recovery window if they were participating, but voting does not wait for them. After the recovery window, the seat and its ballots are removed and win conditions are checked. Voting with no timer finishes when all connected, living players have voted. Ties eliminate nobody, and the same word remains in use until that game ends.

Custom-word-only games require at least one custom word. Settings and custom words can only be edited in the lobby. Replay returns everyone to the lobby and clears the previous roles, votes, timers, and result.

Deploy the frontend and backend together because room recovery uses the updated socket protocol. Rooms live in the memory of **one backend process**: restarting the process ends its rooms. Multiple independent replicas cannot share rooms with this storage model. No hosted deployment or physical-phone session is included in the local verification above.
