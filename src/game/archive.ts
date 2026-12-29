export type RecordSummary = {
  url: string
  white: string
  black: string
  date: string
  format: string
  pgn: string
}

type RecordData = {
  rules: string
  url: string
  pgn: string
  white: { username: string }
  black: { username: string }
  end_time: number
  time_class: string
}

export function summaries(games: RecordData[]) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
    hour12: false,
  })
  return games
    .filter((g) => g.rules === 'chess' && g.pgn && g.white && g.black)
    .sort((a, b) => b.end_time - a.end_time)
    .map(
      (g): RecordSummary => ({
        pgn: g.pgn,
        url: g.url,
        white: g.white.username,
        black: g.black.username,
        format: g.time_class,
        date: formatter.format(g.end_time * 1000),
      }),
    )
}

export function filterGames(rows: RecordSummary[], query: string) {
  const term = query.trim().toLowerCase()
  const id = term.match(/(?:\/|^)(\d{5,})(?:\b|$)/)?.[1]
  return rows.filter((row) =>
    id ? row.url.split('/').at(-1) === id : (row.white + ' ' + row.black).toLowerCase().includes(term),
  )
}

export async function getArchive(username: string, month: string, signal: AbortSignal) {
  const response = await fetch('/api/archive/' + encodeURIComponent(username) + '/' + month, { signal })
  if (response.status === 404 || response.status === 410)
    throw new Error('No public archive found. Check the Chess.com username.')
  if (response.status === 429) throw new Error('Chess.com is busy. Wait a moment or import a PGN instead.')
  if (!response.ok) throw new Error('Couldn’t reach Chess.com. Try again or upload the PGN.')
  const body = await response.json()
  if (month === 'archives') {
    const months: string[] = body.archives
      .map((url: string) => url.slice(-7))
      .filter((date: string) => /^\d{4}\/\d{2}$/.test(date))
      .sort()
      .reverse()
    if (!months.length) throw new Error('This player has no public games yet.')
    return { months }
  }
  return { games: summaries(body.games) }
}
