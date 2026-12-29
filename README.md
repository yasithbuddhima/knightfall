# Knightfall

Replay a completed chess game as a 3D film. Two armies wake under the moon, guards raise their shields, and armored horses leap across the board. Watch the story unfold with sound and captions, switch to a fixed overview, or download the full replay as an MP4.

![The first pawn exchange in the Immortal Game](docs/first-clash.webp)

## Run locally

Use Node.js 22 and npm. The project has also been tested with Node 18.19.1.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Press **Play** to begin at the opening position with **Cinematic** and **Story** enabled. The sample follows the traditional [Immortal Game score](https://www.chessworld.net/chessclubs/openingguide/immortal-game.asp), including its final mating line.

In the sample at 1× speed, watch the first clash at **0:10**, the first knight jump at **0:29** and the queen’s farewell at **2:07**. [See the opening position](docs/studio.webp).

## Import a match

- **Chess.com** — Choose **Import game**, enter either player's username, then select a month. Search within that month by opponent, game ID or game link. Select the match to load it. Archive dates use UTC. As a working example, try `Hikaru` in February 2025 and search for `134496561013`.
- **PGN file or text** — Paste one game or upload a `.pgn` or `.txt` file up to 512 KB. Check the text and select **Import game**. The same tab lets you reload the sample from the beginning. [How to download a PGN from Chess.com](https://support.chess.com/en/articles/8705305-how-do-i-get-a-pgn-of-my-game).

Standard chess is supported. The player follows the main line, including custom starting positions, castling, en passant, captures and promotion. A PGN containing only moves is enough. Games without a result end with “End of replay” unless the position determines the outcome. The move pacing is cinematic. Recorded clock readings appear when available.

## Watch and export

Select a move to jump to its final position. Drag the timeline to inspect an animation. Use the camera menu to switch between **Cinematic** and **Overview**, and the two arrows in the upper right of the scene to flip the board. The crosshair next to **Game info** brings the active move back into view.

**Story** adds occasional English narration and matching captions to Cinematic. These lines are fictional. They follow events in the game and say nothing about the historical players’ thoughts. Turn Story off to keep the cameras and effects. **Overview** keeps the board steady and highlights the start and end squares.

| Shortcut | Action |
| --- | --- |
| Space | Play or pause |
| Left / right arrow | Previous / next move |
| Home / End | Starting position / result |
| F | Fullscreen |
| M | Mute or unmute the preview, keeping captions visible |
| S | Toggle Story in Cinematic |

**Export video** creates the whole film from the opening to the result using the selected camera and board orientation. Choose 480p, 720p or 1080p and a speed from 0.5× to 3×. Keep the tab open, then choose **Download MP4**. Canceling or closing the dialog stops the render. Movies use H.264 at 24 fps with optional AAC audio. The export has its own sound checkbox. Story captions remain in the movie if Story is enabled, even when you export silently.

Rendering happens on your device. A long game can take several minutes, especially on software graphics. A lower resolution and higher playback speed reduce the number of pixels to encode. Reloading clears the current game and any undownloaded video.

## How it works

- React and TypeScript provide the playback controls. [chess.js](https://github.com/jhlywa/chess.js) validates PGN and generates the legal moves. Each character keeps its identity across the timeline, including when a pawn promotes.
- Three.js builds the board, articulated characters, camera and effects. A lightweight CPU renderer draws the same 3D scene when accelerated WebGL 2 is unavailable. The CPU path uses simpler shading.
- The browser samples the same timeline for playback and export. [h264-mp4-encoder](https://github.com/TrevorSundberg/h264-mp4-encoder) runs in workers. Mediabunny combines the video with the audio track, using a browser AAC encoder when available and a WebAssembly encoder otherwise.
- The Vite server forwards only public archive and monthly game requests to the [Chess.com Published-Data API](https://support.chess.com/en/articles/9650547-what-is-the-pubapi-and-how-do-i-use-it). Chess.com may cache recent games. Local PGNs stay in the browser. No AI service, API key, database or account is required.

## Build and verify

```sh
npm test
npm run build
npm run preview
```

The dev and preview servers both include the archive route. Serving only the static `dist/` folder requires a separate host for [the archive handler](server/archive.ts) at `/api/archive/` to use Chess.com browsing.

The browser tests run against a previously built `dist/` and start a private preview server. They use a fixture for archive results so they work offline after installation.

```sh
npx playwright install --with-deps chromium
npm run test:e2e
```

See the [project brief](docs/brief.md) and [art and sound credits](docs/art.md).
