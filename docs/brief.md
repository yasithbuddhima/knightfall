# Knightfall • cinematic chess replay

Turn a completed chess game into a live-feeling 3D performance. The audience sees one move at a time, follows each character across the board and can download the film. There is no live feed or AI dependency.

## Experience

- Paste standard chess PGN, upload a file or choose a public game by Chess.com username and archive month. Validate moves before replacing the current game.
- Start with a playable example. Show the players and notation alongside the stage. Let viewers play, pause, change speed, scrub, step, jump to moves and switch to a wide view.
- Plan a camera shot for each move. Establish the origin, track the character, show the outcome and leave time to read the destination. Keep the board orientation consistent. Use wider shots for castling and checks.
- Render an MP4 of the full game from the same timeline. Show the recorded result even if play ends early. Only identify a cause like resignation when supported by the game record.

## Cast

Each army has an original silhouette and color scheme. The role should be clear at a glance, even from the back. Idle motion, anticipation, travel, attack, reaction and defeat give characters personality without changing the board state.

| Role | Direction |
| --- | --- |
| Pawn | Marches with short purposeful steps, braces before a capture and transforms on promotion. |
| Knight | Crouches, springs over other pieces and lands with a visible rebound. |
| Bishop | Glides on a diagonal with a sweeping gesture. |
| Rook | Winds up, charges in a straight line and brakes with weight. |
| Queen | Moves in a quick graceful sweep, turning to face her target. |
| King | Takes a measured step, reacts to check and coordinates with his rook during castling. |

## Technical direction

React and TypeScript supply the player. chess.js resolves the PGN into a series of plies, each representing one player's turn. Each event records the positions before and after, stable character identities, affected squares, choreography and timing. Three.js samples the scene at a given timestamp for both viewing and rendering. Start with procedural 3D characters and browser video encoding so a local game can stay on the device.

The highest priority is a complete replay from import to download. Saved libraries, server render jobs, narration and additional art sets are future options. No model API is needed to interpret the moves or direct the camera.

## References

- [Chess.com game downloads](https://support.chess.com/en/articles/8705305-how-do-i-get-a-pgn-of-my-game)
- [Chess.com public API](https://support.chess.com/en/articles/9650547-what-is-the-pubapi-and-how-do-i-use-it)
- [chess.js documentation](https://github.com/jhlywa/chess.js/blob/master/website/docs/index.md)
