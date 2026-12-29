# Knightfall • cinematic chess replay

Turn a completed chess game into a live-feeling 3D performance. The audience sees one move at a time, follows each character across the board and can download the film. There is no live feed or AI dependency.

## Experience

- Paste standard chess PGN, upload a file or choose a public game by Chess.com username and archive month. Validate moves before replacing the current game.
- Start with a playable example. Show the players and notation alongside the stage. Let viewers play, pause, change speed, scrub, step, jump to moves and switch to a wide view.
- Plan shots over the whole match. Hold a view across quiet replies, get close enough to see a shield go up, then let the camera come to rest after the hit. When a king escapes check, stay with him through his next step.
- Let viewers switch the fictional English story and captions on or off. Mute the preview independently or choose a silent export.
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

## Directing the match

White POV is the starting view. Choose Black POV to face the other direction. In either seat the camera follows the action without changing its compass direction. It starts wide, pushes in toward the first actor, and anticipates the next reply. During a check the lens follows the threat to the king. The camera pulls back for the final result. Choose Fixed POV to see the whole board throughout. Cinematic enables the moving shots described below. The static GitHub Pages build accepts files or pasted PGN. Brilliant moves marked with `!!` or `$3` get turquoise highlights and an on-screen label in each view and in MP4 exports.

In the sample game, White’s queen moves to f6 with check. She pauses, brings her sword across her chest, and bows. The black knight takes her. The white bishop delivers mate. The camera cuts to the defeated king as the last line lands.

![The queen’s farewell on f6](queen.webp)

- **Time.** Each move gets time for its distance, role and type of confrontation. A recapture can be quicker than a first attack. A check reserves time for a response. Capture and castling poses keep the two characters distinct.
- **Acting.** The arms, weapons, eyes, boots and capes have separate pivots. Neighbors watch the last destination or brace for a strike. A captured piece reacts to contact, sheds fragments and leaves the board before the attacker settles. The stable starting square identifies the same individual throughout the film.
- **Camera.** The director tries different heights and angles, penalizes blocked views and fits a fixed lens to key poses. The camera follows a separate path from the actor so it can lead or lag behind. The opening, clashes, royal reactions and quiet exchanges use different framing.
- **Story.** A queen’s farewell requires that the opponent capture her immediately, that she did not just take another queen, and that her side mate within two more moves. Other events can trigger lines for castling, promotion, the first loss or a draw. The story is an interpretation of the board and never changes a legal move or result.
- **Sound.** The preview and exported movie use the same timing for the actor’s feet, the clash and the fall. At faster speeds the director leaves out lines that would overlap and can use a shorter ending. Each voice keeps its original pitch. The replay shuffles the two speakers in pairs and shares the selected recordings and captions with the exporter. Rewinding keeps the current telling. Starting another replay from the end changes the opening speaker.

## Technical direction

React and TypeScript supply the player. chess.js resolves the PGN into a series of plies, each representing one player's turn. Each event records the positions before and after, stable character identities, affected squares, choreography and timing. Three.js samples the scene at a given timestamp for both viewing and rendering. Procedural 3D characters and browser video encoding keep a local game on the device.

The highest priority is a complete replay from import to download. Saved libraries, server render jobs and additional art sets are future options. No model API is needed to interpret the moves or direct the camera.

## References

- [Chess.com game downloads](https://support.chess.com/en/articles/8705305-how-do-i-get-a-pgn-of-my-game)
- [Chess.com public API](https://support.chess.com/en/articles/9650547-what-is-the-pubapi-and-how-do-i-use-it)
- [chess.js documentation](https://github.com/jhlywa/chess.js/blob/master/website/docs/index.md)
