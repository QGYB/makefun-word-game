# Wordfall Forge
[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/QGYB/makefun-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/QGYB/makefun-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

Catch a shower of letters and forge the longest word your tray can make. Every unused letter stays in the tray, so picking what to catch matters as much as picking when to forge.

## Play

Run `node serve.ts --port 8080` and open `http://localhost:8080/` in desktop Chrome. The game serves from `game/` with no build or external dependencies.

Press **Enter** or click **Play the shift**. Steer the catcher with **Left** and **Right**, or move the mouse across the five lanes. Press **Space** or click **Forge** to turn a subset of the tray into the longest matching word of at least three letters. A failed attempt keeps the tray intact. Escape or **Pause** pauses play.

- Every letter used earns 20 points. Clearing the entire tray earns 40 more, plus 20 for each preceding clean forge in the current chain.
- The tray holds eight letters. A ninth catch empties the tray, resets the chain and costs one of three lives. A partial forge also resets the chain.
- The rain accelerates every 30 seconds. The shift ends when you lose your third life or reach the 150-second bell. The result shows your score, highest-scoring words and the browser's stored best.

## Screenshots and hand-in

The queries listed in `shots.json` render the title, an active shift and the result. The active and result scenes run the same simulation as live play, with a seeded driver steering and forging along the way.

`MAKEFUN_OUTPUT_DIR=out node main.ts` copies the game and screenshots and builds the dossier.
