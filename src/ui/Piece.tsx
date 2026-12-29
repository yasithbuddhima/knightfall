import type { PieceSymbol } from 'chess.js'

const shapes = {
  p: (
    <path d="M8 7a4 4 0 1 1 6.3 3.3c-.1 1.2.3 2.2 1.4 3.3l1.9 2.1.4 2.3H6l.4-2.3 1.9-2.1c1.1-1.1 1.5-2.1 1.4-3.3A4 4 0 0 1 8 7Zm-2.9 12h13.8l1.1 2H4z" />
  ),
  n: (
    <path
      fillRule="evenodd"
      d="m9 2 4.4 2c5 .6 6.8 6.2 5.9 14H6.8c.7-3.1 3-4.9 5.4-6.3l1.4-2.8C10.6 11.2 9 10 7 13l-3-1.7.1-2.1L9 4.6Zm-.2 6 2.9-1.8-.8 2zM6 19h13l1.2 2H4.8z"
    />
  ),
  b: (
    <path d="M10.7 3.6a1.6 1.6 0 1 1 2.6 0l1.4 1.6-3.8 4.4 1.1 1 3.7-4.2c3.1 3.9 1.7 6.1-.7 8H9c-4.7-3.6-2-6.7 1.7-10.8ZM7 15.4h10l1.7 2.6H5.3ZM5 19h14l1.5 2h-17z" />
  ),
  r: <path d="M4.5 3H8v3h2.3V3h3.4v3H16V3h3.5v5L17 10H7L4.5 8Zm3 8h9l.8 5H6.7ZM6 17h12l2 4H4z" />,
  q: (
    <path d="M3 9a1.4 1.4 0 1 1 .8-.2l3.7 4-1-6.5a1.4 1.4 0 1 1 1-.4l3.2 6.2.8-7a1.5 1.5 0 1 1 1 0l.8 7 3.2-6.2a1.4 1.4 0 1 1 1 .4l-1 6.5 3.7-4A1.4 1.4 0 1 1 21 9l-3.3 8H6.3zm3.3 9h11.4l1.3 3H5z" />
  ),
  k: (
    <path d="M11 1h2v2h2v2h-2v2h-2V5H9V3h2zm1 7c1 .7 1.6 2.5 1 5 3-10 13-3 4 4H7c-9-7 1-14 4-4-.6-2.5 0-4.3 1-5Zm-5 10h10l1.4 3H5.6Z" />
  ),
}

export function Piece({ type, size = 18 }: { type: PieceSymbol; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      {shapes[type]}
    </svg>
  )
}
