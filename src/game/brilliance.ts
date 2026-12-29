// chess.js validates the game, but history() drops move annotations.
// Count only main-line SAN tokens, excluding headers, comments and variations.
export function brilliantMoves(pgn: string, expected: number) {
  const marked = new Set<number>()
  let depth = 0,
    count = 0
  const tokens =
    /\[(?:"(?:\\.|[^"\\])*"|[^"\]])*\]|\{[^}]*\}|;[^\r\n]*|[()]|\$\d+|[?!]+|(?:0-0-0|0-0|[a-zA-Z][a-zA-Z1-8=\-]+)[+#]?/g
  for (const [token] of pgn.matchAll(tokens)) {
    if (token === '(') depth++
    else if (token === ')') depth--
    else if (depth === 0) {
      if (count && (token === '!!' || token === '$3')) marked.add(count - 1)
      else if (/^[a-zA-Z0]/.test(token)) count++
    }
  }
  // If tokenization ever differs, don't attribute praise to the wrong move.
  return count === expected ? marked : new Set<number>()
}
