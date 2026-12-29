import type { Color, PieceSymbol } from 'chess.js'
import { Forge, type Point } from './forge'

const palettes = {
  w: {
    shell: '#fff0d6',
    plate: '#f8f3e8',
    steel: '#bdac94',
    trim: '#dc9f43',
    bronze: '#995623',
    cloak: '#263275',
    silk: '#425cbb',
    hair: '#e6c093',
    gem: '#53c2ff',
    eyes: '#ffdb70',
    shadow: '#402b29',
    base: '#846344',
  },
  b: {
    shell: '#302f48',
    plate: '#494b68',
    steel: '#161529',
    trim: '#bdb4e4',
    bronze: '#716193',
    cloak: '#592388',
    silk: '#a45ee0',
    hair: '#262440',
    gem: '#eb59ff',
    eyes: '#ff70fa',
    shadow: '#0d0718',
    base: '#1a1128',
  },
}
type Palette = typeof palettes.w
const sides = [-1, 1]
const pi = Math.PI

function pedestal(g: Forge, p: Palette, pawn: boolean) {
  const r = pawn ? 0.298 : 0.352
  g.turn(p.base, [
    [0, 0],
    [r - 0.025, 0],
    [r, 0.026],
    [r, 0.06],
    [r - 0.03, 0.09],
    [0, 0.09],
  ])
  g.turn(p.trim, [
    [r - 0.005, 0.041],
    [r + 0.004, 0.05],
    [r + 0.004, 0.068],
    [r - 0.027, 0.083],
    [0, 0.083],
  ])
  g.turn(p.shell, [
    [r - 0.038, 0.08],
    [r - 0.032, 0.095],
    [r - 0.048, 0.132],
    [r - 0.067, 0.144],
    [0, 0.144],
  ])
  g.band(p.bronze, 0.146, r - 0.058, r - 0.062, 0.018)
}

function cape(g: Forge, p: Palette, h: number, width: number) {
  const points: [number, number][] = [
    [-width * 0.73, h],
    [-width, 0.035],
    [0, 0],
    [width, 0.035],
    [width * 0.73, h],
  ]
  g.plate(p.trim, points, [0, 0.18, -0.24], 0.022, [0.18, 0, 0])
  g.plate(
    p.cloak,
    points.map(([x, y]) => [x * 0.9, y * 0.96]),
    [0, 0.21, -0.257],
    0.027,
    [0.18, 0, 0],
  )
  for (const sign of sides) {
    g.rod(p.silk, [sign * width * 0.69, 0.25, -0.28], [sign * width * 0.42, h + 0.15, -0.17], 0.018, 0.01)
  }
  const center = 0.22 + h * 0.47
  g.gem(p.trim, [0, center, -0.258], [width * 0.42, h * 0.29, 0.038], [0.18, 0, 0])
  g.gem(p.gem, [0, center, -0.281], [width * 0.21, h * 0.15, 0.032], [0.18, 0, 0])
}

function sword(g: Forge, p: Palette, x: number, y: number, length: number) {
  const grip: Point = [x, y, 0.18]
  g.rod(p.bronze, [x, y - 0.16, 0.18], [x, y + 0.1, 0.18], 0.026)
  g.oval(p.trim, [x, y - 0.157, 0.18], [0.042, 0.046, 0.042], undefined, 8)
  g.box(p.trim, [x, y + 0.1, 0.18], [0.2, 0.043, 0.06])
  g.gem(p.gem, [x, y + 0.106, 0.213], [0.04, 0.055, 0.02])
  g.plate(
    '#d2e5ff',
    [
      [-0.043, 0.12],
      [-0.036, length - 0.085],
      [0, length],
      [0.036, length - 0.085],
      [0.043, 0.12],
    ],
    grip,
    0.018,
    undefined,
    0.006,
  )
  g.box(p.steel, [x, y + length * 0.5 + 0.033, 0.16], [0.012, length - 0.19, 0.013])
}

function arms(g: Forge, p: Palette, height: number, width: number, heavy = false) {
  for (const s of sides) {
    const x = width * s
    g.rod(p.steel, [x, height, 0.01], [x, height - 0.21, 0.14], 0.086, 0.072)
    g.oval(p.trim, [x, height - 0.038, 0.012], [0.129, 0.09, 0.15])
    g.oval(p.plate, [x, height, 0.012], [0.122, 0.108, 0.138])
    g.gem(p.trim, [x + s * 0.106, height, 0.025], [0.025, 0.07, 0.065])
    g.oval(p.shell, [x, height - 0.19, 0.158], [0.084, 0.088, 0.082])
    if (heavy) {
      g.box(p.plate, [x, height - 0.14, 0.116], [0.192, 0.16, 0.176])
      g.box(p.trim, [x, height - 0.1, 0.116], [0.2, 0.036, 0.185])
    }
  }
}

function helmet(g: Forge, p: Palette, y: number) {
  g.oval(p.shell, [0, y, 0], [0.226, 0.24, 0.217], undefined, 16)
  g.oval(p.shadow, [0, y, 0.096], [0.207, 0.13, 0.15])
  for (const s of sides) {
    g.oval(p.eyes, [s * 0.075, y + 0.012, 0.233], [0.052, 0.018, 0.015], [0, s * 0.28, s * 0.27], 8)
    g.oval(p.trim, [s * 0.212, y, 0], [0.029, 0.065, 0.064])
  }
  g.turn(
    p.plate,
    [
      [0.231, 0.022],
      [0.235, 0.066],
      [0.215, 0.14],
      [0.144, 0.2],
      [0, 0.246],
    ],
    [0, y, 0],
    20,
    0.994,
  )
  g.band(p.trim, y + 0.044, 0.242, 0.238, 0.034)
  g.plate(
    p.shell,
    [
      [0, -0.187],
      [-0.152, -0.11],
      [-0.16, -0.018],
      [0, -0.053],
      [0.16, -0.018],
      [0.152, -0.11],
    ],
    [0, y, 0.205],
    0.026,
  )
  g.gem(p.trim, [0, y - 0.036, 0.249], [0.031, 0.123, 0.032])
  for (const x of [-0.096, -0.061, 0.061, 0.096]) g.box(p.steel, [x, y - 0.083, 0.228], [0.014, 0.052, 0.01])
  g.rod(p.trim, [0, y + 0.208, 0], [0, y + 0.26, 0], 0.056, 0.045)
  g.oval(p.silk, [0, y + 0.269, -0.059], [0.053, 0.065, 0.123], [0.24, 0, 0])
  g.oval(p.cloak, [0, y + 0.222, -0.184], [0.049, 0.048, 0.11], [-0.61, 0, 0])
}

function soldier(g: Forge, head: Forge, weapon: Forge, p: Palette) {
  g.turn(p.shell, [
    [0.2, 0.29],
    [0.137, 0.415],
    [0.18, 0.567],
    [0.123, 0.642],
    [0, 0.642],
  ])
  g.band(p.bronze, 0.36, 0.178, 0.169, 0.055)
  cape(g, p, 0.385, 0.166)
  arms(g, p, 0.545, 0.166)
  helmet(head, p, 0.758)
  const kite: [number, number][] = [
    [0, -0.19],
    [-0.128, -0.052],
    [-0.128, 0.136],
    [0, 0.169],
    [0.128, 0.136],
    [0.128, -0.052],
  ]
  g.plate(p.trim, kite, [-0.17, 0.398, 0.239], 0.031, [0, -0.32, 0])
  g.plate(
    p.cloak,
    kite.map(([x, y]) => [x * 0.83, y * 0.84]),
    [-0.18, 0.398, 0.265],
    0.014,
    [0, -0.32, 0],
  )
  g.gem(p.trim, [-0.185, 0.412, 0.29], [0.058, 0.104, 0.021])
  sword(weapon, p, 0.223, 0.383, 0.492)
}

function fortress(g: Forge, head: Forge, weapon: Forge, p: Palette) {
  g.turn(
    p.shell,
    [
      [0.265, 0.21],
      [0.246, 0.3],
      [0.216, 0.47],
      [0.274, 0.714],
      [0, 0.73],
    ],
    undefined,
    12,
  )
  g.band(p.trim, 0.32, 0.26, 0.25, 0.056, undefined, 12)
  g.band(p.steel, 0.445, 0.225, 0.24, 0.084, undefined, 12)
  g.box(p.trim, [0, 0.45, 0.226], [0.135, 0.104, 0.035])
  arms(g, p, 0.716, 0.261, true)
  cape(g, p, 0.566, 0.226)
  head.turn(
    p.shell,
    [
      [0.246, 0.738],
      [0.238, 0.982],
      [0.292, 1.07],
      [0.292, 1.18],
      [0, 1.18],
    ],
    undefined,
    12,
  )
  head.band(p.trim, 0.796, 0.257, 0.26, 0.054, undefined, 12)
  head.band(p.shadow, 0.948, 0.25, 0.253, 0.092, undefined, 18)
  head.band(p.trim, 1.045, 0.279, 0.304, 0.06, undefined, 12)
  for (const s of sides) {
    head.oval(p.eyes, [s * 0.088, 0.943, 0.239], [0.056, 0.02, 0.022], [0, s * 0.32, s * 0.28])
    head.box(p.plate, [s * 0.165, 0.876, 0.18], [0.058, 0.127, 0.065], [0, s * 0.63, 0])
  }
  head.gem(p.trim, [0, 0.99, 0.264], [0.044, 0.117, 0.038])
  head.band(p.shadow, 1.178, 0.19, 0.19, 0.018)
  for (let i = 0; i < 6; i++) {
    const a = (i * pi) / 3
    head.box(p.shell, [0.229 * Math.sin(a), 1.228, 0.229 * Math.cos(a)], [0.159, 0.131, 0.115], [0, a, 0])
    head.box(p.trim, [0.229 * Math.sin(a), 1.295, 0.229 * Math.cos(a)], [0.165, 0.021, 0.12], [0, a, 0])
  }
  weapon.rod(p.bronze, [0.322, 0.37, 0.21], [0.322, 0.917, 0.21], 0.037)
  weapon.box(p.steel, [0.322, 0.917, 0.21], [0.168, 0.188, 0.158])
  weapon.box(p.trim, [0.322, 0.912, 0.21], [0.175, 0.057, 0.166])
}

function charger(g: Forge, head: Forge, p: Palette) {
  // An arched, armored neck and a tapered muzzle give the knight a horse
  // silhouette from the side, with split ears and a groomed mane from behind.
  g.turn(
    p.shell,
    [
      [0.24, 0.15],
      [0.286, 0.235],
      [0.21, 0.34],
      [0.235, 0.431],
      [0, 0.515],
    ],
    undefined,
    16,
  )
  g.band(p.trim, 0.3, 0.266, 0.256, 0.057)
  const profile: [number, number][] = [
    [-0.274, 0.38],
    [-0.32, 0.61],
    [-0.302, 0.952],
    [-0.22, 1.134],
    [-0.035, 1.25],
    [0.157, 1.186],
    [0.223, 1.021],
    [0.076, 0.92],
    [0.106, 0.727],
    [0.246, 0.514],
    [0.226, 0.36],
  ]
  g.plate(p.shell, profile, [0, 0, 0], 0.324, [0, -pi / 2, 0], 0.04)
  for (const s of sides) {
    g.plate(
      p.plate,
      [
        [-0.25, 0.519],
        [-0.22, 0.852],
        [-0.112, 1.038],
        [0.004, 0.865],
        [0.157, 0.562],
        [-0.041, 0.435],
      ],
      [s * 0.197, 0, 0],
      0.018,
      [0, -pi / 2, 0],
    )
    g.gem(p.trim, [s * 0.216, 0.73, -0.104], [0.039, 0.194, 0.112])
    g.gem(p.gem, [s * 0.242, 0.73, -0.104], [0.023, 0.09, 0.048])
    for (let i = 0; i < 4; i++)
      g.rod(p.trim, [s * 0.217, 0.52 + i * 0.12, -0.26], [s * 0.217, 0.43 + i * 0.12, -0.09], 0.022)
  }
  for (let i = 0; i < 6; i++) {
    const z = -0.213 + 0.012 * i * i
    g.oval(
      i % 2 ? p.cloak : p.silk,
      [0, 0.62 + i * 0.139, z - 0.124],
      [0.117, 0.186, 0.117],
      [0.61, 0, 0],
      10,
    )
  }
  head.oval(p.shell, [0, 1.126, 0.079], [0.236, 0.218, 0.307], [0.119, 0, 0])
  head.oval(p.plate, [0, 1.004, 0.287], [0.164, 0.14, 0.248], [0.55, 0, 0])
  head.oval(p.shell, [0, 0.901, 0.414], [0.146, 0.116, 0.119])
  for (const s of sides) {
    head.oval(p.shadow, [s * 0.069, 0.915, 0.509], [0.027, 0.019, 0.019], undefined, 8)
    head.gem(p.shell, [s * 0.131, 1.345, 0.035], [0.074, 0.159, 0.085], [0.04, 0, -s * 0.197])
    head.oval(p.shadow, [s * 0.17, 1.14, 0.266], [0.057, 0.047, 0.046])
    head.oval(p.eyes, [s * 0.184, 1.14, 0.283], [0.044, 0.025, 0.029])
    head.rod(p.trim, [s * 0.165, 1.215, 0.23], [s * 0.194, 1.155, 0.038], 0.028)
    head.rod(p.bronze, [s * 0.191, 1.136, 0.067], [s * 0.138, 0.932, 0.366], 0.026)
    head.oval(p.trim, [s * 0.182, 0.951, 0.363], [0.038, 0.062, 0.051])
    head.curl(
      p.bronze,
      [
        [s * 0.171, 0.95, 0.37],
        [s * 0.223, 0.837, 0.158],
        [s * 0.22, 0.847, -0.116],
      ],
      0.018,
    )
  }
  head.curl(
    p.trim,
    [
      [-0.154, 0.91, 0.358],
      [0, 1.045, 0.423],
      [0.154, 0.91, 0.358],
    ],
    0.025,
  )
  head.gem(p.trim, [0, 1.198, 0.303], [0.122, 0.158, 0.058], [-0.62, 0, 0])
  head.gem(p.gem, [0, 1.202, 0.345], [0.061, 0.084, 0.037], [-0.62, 0, 0])
}

function crown(head: Forge, p: Palette, king: boolean) {
  head.band(p.trim, 1.296, 0.231, 0.244, 0.101)
  head.band(p.cloak, 1.334, 0.232, 0.207, 0.044)
  head.oval(p.silk, [0, 1.358, 0], [0.192, 0.162, 0.192])
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4
    const x = Math.sin(a)
    const z = Math.cos(a)
    const h = i % 2 ? 0.112 : king ? 0.187 : 0.229
    head.rod(p.trim, [x * 0.188, 1.34, z * 0.188], [x * 0.24, 1.34 + h, z * 0.24], 0.081, 0.009, 5)
    head.oval(p.trim, [x * 0.24, 1.34 + h, z * 0.24], [0.032, 0.032, 0.032], undefined, 7)
    head.gem(p.gem, [x * 0.236, 1.302, z * 0.236], [0.043, 0.054, 0.028], [0, a, 0])
  }
  if (king) {
    head.box(p.trim, [0, 1.618, 0], [0.065, 0.323, 0.069])
    head.box(p.trim, [0, 1.667, 0], [0.226, 0.062, 0.068])
    head.gem(p.gem, [0, 1.667, 0], [0.049, 0.056, 0.058])
  } else {
    head.oval(p.trim, [0, 1.528, 0], [0.056, 0.056, 0.056])
  }
}

function mitre(head: Forge, p: Palette) {
  head.turn(
    p.shell,
    [
      [0.218, 1.193],
      [0.234, 1.29],
      [0.194, 1.421],
      [0.051, 1.609],
      [0, 1.635],
    ],
    undefined,
    16,
    0.817,
  )
  head.band(p.trim, 1.222, 0.234, 0.238, 0.064)
  for (const s of sides) {
    head.rod(p.trim, [0, 1.226, s * 0.193], [0, 1.58, s * 0.061], 0.031, 0.021)
    head.rod(p.shadow, [0.028, 1.373, s * 0.171], [0.147, 1.49, s * 0.088], 0.032, 0.037)
    head.gem(p.gem, [0, 1.296, s * 0.212], [0.066, 0.093, 0.039])
  }
  head.oval(p.trim, [0, 1.626, 0], [0.044, 0.044, 0.044])
}

function staff(g: Forge, p: Palette, bishop: boolean) {
  g.rod(p.bronze, [0.3, 0.211, 0.18], [0.3, 1.164, 0.18], 0.028)
  g.band(p.trim, 1.099, 0.033, 0.076, 0.108, [0.3, 0, 0.18])
  g.gem(p.gem, [0.3, 1.247, 0.18], [0.062, 0.126, 0.062])
  if (bishop) {
    g.curl(
      p.trim,
      [
        [0.3, 1.141, 0.18],
        [0.381, 1.28, 0.18],
        [0.332, 1.394, 0.18],
        [0.236, 1.331, 0.18],
        [0.254, 1.285, 0.18],
      ],
      0.023,
    )
  } else {
    g.band(p.trim, 1.171, 0.056, 0.082, 0.038, [0.3, 0, 0.18])
  }
}

function court(g: Forge, head: Forge, weapon: Forge, p: Palette, role: PieceSymbol) {
  const king = role === 'k'
  const bishop = role === 'b'
  const waist = king ? 0.203 : 0.149
  g.turn(p.shell, [
    [0.26, 0.16],
    [0.277, 0.221],
    [waist, 0.621],
    [0.2, 0.828],
    [0.141, 0.94],
    [0, 0.94],
  ])
  g.band(p.trim, 0.241, 0.28, 0.272, 0.047)
  g.band(p.trim, 0.655, waist + 0.023, waist + 0.032, 0.074)
  g.gem(p.gem, [0, 0.657, waist + 0.028], [0.057, 0.073, 0.034])
  cape(g, p, 0.685, king ? 0.294 : 0.235)
  arms(g, p, 0.86, 0.224)
  for (const s of sides) {
    g.rod(p.trim, [s * 0.192, 0.914, 0.09], [0, 0.789, 0.201], 0.021)
    g.rod(p.trim, [s * 0.117, 0.626, 0.147], [s * 0.16, 0.27, 0.217], 0.012)
  }
  g.gem(p.gem, [0, 0.807, 0.212], [0.056, 0.075, 0.041])
  g.band(p.trim, 0.947, 0.165, 0.217, 0.044)
  head.oval(p.hair, [0, 1.106, -0.021], [0.213, 0.235, 0.21])
  head.oval(p.shadow, [0, 1.094, 0.112], [0.174, 0.173, 0.12])
  for (const s of sides) {
    head.oval(p.eyes, [s * 0.068, 1.116, 0.22], [0.039, 0.018, 0.019], [0, s * 0.14, s * 0.153], 8)
    head.oval(p.shell, [s * 0.178, 1.119, 0.046], [0.054, 0.166, 0.143])
    if (!bishop)
      for (let i = 0; i < 3; i++) {
        head.oval(
          p.hair,
          [s * (0.174 - 0.057 * i), 1.027, -0.114 - 0.054 * i],
          [0.075, 0.178 + i * 0.026, 0.086],
          [0.16, 0, 0],
        )
      }
  }
  if (king) {
    head.gem(p.shell, [0, 0.991, 0.19], [0.173, 0.204, 0.085])
    for (const s of sides)
      head.oval(p.hair, [s * 0.066, 1.03, 0.233], [0.099, 0.038, 0.034], [0, 0, -s * 0.233])
  } else {
    head.gem(p.plate, [0, 1.02, 0.2], [0.176, 0.105, 0.05])
  }
  if (bishop) mitre(head, p)
  else crown(head, p, king)
  if (role === 'q') sword(weapon, p, 0.282, 0.69, 0.598)
  else staff(weapon, p, bishop)
}

export type Cast = ReturnType<typeof sculpt>

export function sculpt(color: Color, role: PieceSymbol) {
  const foot = new Forge(),
    body = new Forge(),
    head = new Forge(),
    weapon = new Forge()
  const p = palettes[color]
  pedestal(foot, p, role === 'p')
  switch (role) {
    case 'n':
      charger(body, head, p)
      break
    case 'p':
      soldier(body, head, weapon, p)
      break
    case 'r':
      fortress(body, head, weapon, p)
      break
    default:
      court(body, head, weapon, p, role)
  }
  const boot = new Forge()
  if (role === 'r' || role === 'p') {
    boot.oval(p.steel, [0, 0.226, 0.036], [0.077, 0.094, 0.114])
    boot.band(p.trim, 0.264, 0.083, 0.075, 0.039)
  }
  return {
    foot: foot.finish()!,
    body: body.finish()!,
    head: head.finish()!,
    weapon: weapon.finish(),
    boot: boot.finish(),
  }
}
