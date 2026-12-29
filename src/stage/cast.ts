import type { Color, PieceSymbol } from 'chess.js'
import { Forge, type Point } from './forge'

const palettes = {
  w: {
    shell: '#fff0d6', plate: '#f8f3e8', steel: '#bdac94', trim: '#ffbf4e', bronze: '#995623',
    cloak: '#234990', silk: '#467dca', hair: '#e6c093', gem: '#00cfff', eyes: '#ffdb70',
    shadow: '#402b29', base: '#846344',
  },
  b: {
    shell: '#302f48', plate: '#494b68', steel: '#161529', trim: '#bdb4e4', bronze: '#716193',
    cloak: '#592388', silk: '#a45ee0', hair: '#262440', gem: '#eb59ff', eyes: '#ff70fa',
    shadow: '#0d0718', base: '#1a1128',
  },
}
type Palette = typeof palettes.w
const sides = [-1, 1]
const pi = Math.PI

function pedestal(g: Forge, p: Palette, pawn: boolean) {
  const r = pawn ? .298 : .352
  g.turn(p.base, [[0,0],[r-.025,0],[r,.026],[r,.06],[r-.03,.09],[0,.09]])
  g.turn(p.trim, [[r-.005,.041],[r+.004,.05],[r+.004,.068],[r-.027,.083],[0,.083]])
  g.turn(p.shell, [[r-.038,.08],[r-.032,.095],[r-.048,.132],[r-.067,.144],[0,.144]])
  g.band(p.bronze,.146,r-.058,r-.062,.018)
}

function cape(g: Forge, p: Palette, h: number, width: number) {
  const points: [number, number][] = [[-width*.73,h],[-width,.035],[0,0],[width,.035],[width*.73,h]]
  g.plate(p.trim,points,[0,.18,-.24],.022,[.18,0,0])
  g.plate(p.cloak,points.map(([x,y]) => [x*.9,y*.96]),[0,.21,-.257],.027,[.18,0,0])
  for (const sign of sides) {
    g.rod(p.silk,[sign*width*.69,.25,-.28],[sign*width*.42,h+.15,-.17],.018,.01)
  }
  const center = .22 + h*.47
  g.gem(p.trim,[0,center,-.258],[width*.42,h*.29,.038],[.18,0,0])
  g.gem(p.gem,[0,center,-.281],[width*.21,h*.15,.032],[.18,0,0])
}

function sword(g: Forge, p: Palette, x: number, y: number, length: number) {
  const grip: Point = [x,y,.18]
  g.rod(p.bronze,[x,y-.16,.18],[x,y+.1,.18],.026)
  g.oval(p.trim,[x,y-.157,.18],[.042,.046,.042],undefined,8)
  g.box(p.trim,[x,y+.1,.18],[.2,.043,.06])
  g.gem(p.gem,[x,y+.106,.213],[.04,.055,.02])
  g.plate('#d2e5ff',[[-.043,.12],[-.036,length-.085],[0,length],[.036,length-.085],[.043,.12]],grip,.018,undefined,.006)
  g.box(p.steel,[x,y+length*.5+.033,.16],[.012,length-.19,.013])
}

function arms(g: Forge, p: Palette, height: number, width: number, heavy = false) {
  for (const s of sides) {
    const x = width*s
    g.rod(p.steel,[x,height,.01],[x,height-.21,.14],.086,.072)
    g.oval(p.trim,[x,height-.038,.012],[.129,.09,.15])
    g.oval(p.plate,[x,height,.012],[.122,.108,.138])
    g.gem(p.trim,[x+s*.106,height,.025],[.025,.07,.065])
    g.oval(p.shell,[x,height-.19,.158],[.084,.088,.082])
    if (heavy) {
      g.box(p.plate,[x,height-.14,.116],[.192,.16,.176])
      g.box(p.trim,[x,height-.1,.116],[.2,.036,.185])
    }
  }
}

function helmet(g: Forge, p: Palette, y: number) {
  g.oval(p.shell,[0,y,0],[.226,.24,.217],undefined,16)
  g.oval(p.shadow,[0,y,.096],[.207,.13,.15])
  for (const s of sides) {
    g.oval(p.eyes,[s*.075,y+.012,.233],[.052,.018,.015],[0,s*.28,s*.27],8)
    g.oval(p.trim,[s*.212,y,0],[.029,.065,.064])
  }
  g.turn(p.plate,[[.231,.022],[.235,.066],[.215,.14],[.144,.2],[0,.246]],[0,y,0],20,.994)
  g.band(p.trim,y+.044,.242,.238,.034)
  g.plate(p.shell,[[0,-.187],[-.152,-.11],[-.16,-.018],[0,-.053],[.16,-.018],[.152,-.11]],[0,y,.205],.026)
  g.gem(p.trim,[0,y-.036,.249],[.031,.123,.032])
  for (const x of [-.096,-.061,.061,.096]) g.box(p.steel,[x,y-.083,.228],[.014,.052,.01])
  g.rod(p.trim,[0,y+.208,0],[0,y+.26,0],.056,.045)
  g.oval(p.silk,[0,y+.269,-.059],[.053,.065,.123],[.24,0,0])
  g.oval(p.cloak,[0,y+.222,-.184],[.049,.048,.11],[-.61,0,0])
}

function soldier(g: Forge, head: Forge, weapon: Forge, p: Palette) {
  g.turn(p.shell,[[.2,.29],[.137,.415],[.18,.567],[.123,.642],[0,.642]])
  g.band(p.bronze,.36,.178,.169,.055)
  cape(g,p,.385,.166)
  arms(g,p,.545,.166)
  helmet(head,p,.758)
  const kite: [number, number][] = [[0,-.19],[-.128,-.052],[-.128,.136],[0,.169],[.128,.136],[.128,-.052]]
  g.plate(p.trim,kite,[-.17,.398,.239],.031,[0,-.32,0])
  g.plate(p.cloak,kite.map(([x,y])=>[x*.83,y*.84]),[-.18,.398,.265],.014,[0,-.32,0])
  g.gem(p.trim,[-.185,.412,.29],[.058,.104,.021])
  sword(weapon,p,.223,.383,.492)
}

function fortress(g: Forge, head: Forge, weapon: Forge, p: Palette) {
  g.turn(p.shell,[[.265,.21],[.246,.3],[.216,.47],[.274,.714],[0,.73]],undefined,12)
  g.band(p.trim,.32,.26,.25,.056,undefined,12)
  g.band(p.steel,.445,.225,.24,.084,undefined,12)
  g.box(p.trim,[0,.45,.226],[.135,.104,.035])
  arms(g,p,.716,.261,true)
  cape(g,p,.566,.226)
  head.turn(p.shell,[[.246,.738],[.238,.982],[.292,1.07],[.292,1.18],[0,1.18]],undefined,12)
  head.band(p.trim,.796,.257,.26,.054,undefined,12)
  head.band(p.shadow,.948,.25,.253,.092,undefined,18)
  head.band(p.trim,1.045,.279,.304,.06,undefined,12)
  for (const s of sides) {
    head.oval(p.eyes,[s*.088,.943,.239],[.056,.02,.022],[0,s*.32,s*.28])
    head.box(p.plate,[s*.165,.876,.18],[.058,.127,.065],[0,s*.63,0])
  }
  head.gem(p.trim,[0,.99,.264],[.044,.117,.038])
  head.band(p.shadow,1.178,.19,.19,.018)
  for (let i=0; i<6; i++) {
    const a = i * pi / 3
    head.box(p.shell,[.229*Math.sin(a),1.228,.229*Math.cos(a)],[.159,.131,.115],[0,a,0])
    head.box(p.trim,[.229*Math.sin(a),1.295,.229*Math.cos(a)],[.165,.021,.12],[0,a,0])
  }
  weapon.rod(p.bronze,[.322,.37,.21],[.322,.917,.21],.037)
  weapon.box(p.steel,[.322,.917,.21],[.168,.188,.158])
  weapon.box(p.trim,[.322,.912,.21],[.175,.057,.166])
}

function charger(g: Forge, head: Forge, p: Palette) {
  // An arched, armored neck and a tapered muzzle give the knight a horse
  // silhouette from the side, with split ears and a groomed mane from behind.
  g.turn(p.shell,[[.24,.15],[.286,.235],[.21,.34],[.235,.431],[0,.515]],undefined,16)
  g.band(p.trim,.3,.266,.256,.057)
  const profile: [number,number][] = [[-.274,.38],[-.32,.61],[-.302,.952],[-.22,1.134],[-.035,1.25],
    [.157,1.186],[.223,1.021],[.076,.92],[.106,.727],[.246,.514],[.226,.36]]
  g.plate(p.shell,profile,[0,0,0],.324,[0,-pi/2,0],.04)
  for (const s of sides) {
    g.plate(p.plate,[[-.25,.519],[-.22,.852],[-.112,1.038],[.004,.865],[.157,.562],[-.041,.435]],
      [s*.197,0,0],.018,[0,-pi/2,0])
    g.gem(p.trim,[s*.216,.73,-.104],[.039,.194,.112])
    g.gem(p.gem,[s*.242,.73,-.104],[.023,.09,.048])
    for (let i=0; i<4; i++) g.rod(p.trim,[s*.217,.52+i*.12,-.26],[s*.217,.43+i*.12,-.09],.022)
  }
  for (let i=0; i<6; i++) {
    const z = -.213 + .012*i*i
    g.oval(i%2 ? p.cloak : p.silk,[0,.62+i*.139,z-.124],[.117,.186,.117],[.61,0,0],10)
  }
  head.oval(p.shell,[0,1.126,.079],[.236,.218,.307],[.119,0,0])
  head.oval(p.plate,[0,1.004,.287],[.164,.14,.248],[.55,0,0])
  head.oval(p.shell,[0,.901,.414],[.146,.116,.119])
  for (const s of sides) {
    head.oval(p.shadow,[s*.069,.915,.509],[.027,.019,.019],undefined,8)
    head.gem(p.shell,[s*.131,1.345,.035],[.074,.159,.085],[.04,0,-s*.197])
    head.oval(p.shadow,[s*.17,1.14,.266],[.057,.047,.046])
    head.oval(p.eyes,[s*.184,1.14,.283],[.044,.025,.029])
    head.rod(p.trim,[s*.165,1.215,.23],[s*.194,1.155,.038],.028)
    head.rod(p.bronze,[s*.191,1.136,.067],[s*.138,.932,.366],.026)
    head.oval(p.trim,[s*.182,.951,.363],[.038,.062,.051])
    head.curl(p.bronze,[[s*.171,.95,.37],[s*.223,.837,.158],[s*.22,.847,-.116]],.018)
  }
  head.curl(p.trim,[[-.154,.91,.358],[0,1.045,.423],[.154,.91,.358]],.025)
  head.gem(p.trim,[0,1.198,.303],[.122,.158,.058],[-.62,0,0])
  head.gem(p.gem,[0,1.202,.345],[.061,.084,.037],[-.62,0,0])
}

function crown(head: Forge, p: Palette, king: boolean) {
  head.band(p.trim,1.296,.231,.244,.101)
  head.band(p.cloak,1.334,.232,.207,.044)
  head.oval(p.silk,[0,1.358,0],[.192,.162,.192])
  for(let i=0; i<8; i++) {
    const a = i*pi/4
    const x = Math.sin(a)
    const z = Math.cos(a)
    const h = i%2 ? .112 : king ? .187 : .229
    head.rod(p.trim,[x*.188,1.34,z*.188],[x*.24,1.34+h,z*.24],.081,.009,5)
    head.oval(p.trim,[x*.24,1.34+h,z*.24],[.032,.032,.032],undefined,7)
    head.gem(p.gem,[x*.236,1.302,z*.236],[.043,.054,.028],[0,a,0])
  }
  if (king) {
    head.box(p.trim,[0,1.618,0],[.065,.323,.069])
    head.box(p.trim,[0,1.667,0],[.226,.062,.068])
    head.gem(p.gem,[0,1.667,0],[.049,.056,.058])
  } else {
    head.oval(p.trim,[0,1.528,0],[.056,.056,.056])
  }
}

function mitre(head: Forge, p: Palette) {
  head.turn(p.shell,[[.218,1.193],[.234,1.29],[.194,1.421],[.051,1.609],[0,1.635]],undefined,16,.817)
  head.band(p.trim,1.222,.234,.238,.064)
  for (const s of sides) {
    head.rod(p.trim,[0,1.226,s*.193],[0,1.58,s*.061],.031,.021)
    head.rod(p.shadow,[.028,1.373,s*.171],[.147,1.49,s*.088],.032,.037)
    head.gem(p.gem,[0,1.296,s*.212],[.066,.093,.039])
  }
  head.oval(p.trim,[0,1.626,0],[.044,.044,.044])
}

function staff(g: Forge, p: Palette, bishop: boolean) {
  g.rod(p.bronze,[.3,.211,.18],[.3,1.164,.18],.028)
  g.band(p.trim,1.099,.033,.076,.108,[.3,0,.18])
  g.gem(p.gem,[.3,1.247,.18],[.062,.126,.062])
  if (bishop) {
    g.curl(p.trim,[[.3,1.141,.18],[.381,1.28,.18],[.332,1.394,.18],[.236,1.331,.18],[.254,1.285,.18]],.023)
  } else {
    g.band(p.trim,1.171,.056,.082,.038,[.3,0,.18])
  }
}

function court(g: Forge, head: Forge, weapon: Forge, p: Palette, role: PieceSymbol) {
  const king = role === 'k'
  const bishop = role === 'b'
  const waist = king ? .203 : .149
  g.turn(p.shell,[[.26,.16],[.277,.221],[waist,.621],[.2,.828],[.141,.94],[0,.94]])
  g.band(p.trim,.241,.28,.272,.047)
  g.band(p.trim,.655,waist+.023,waist+.032,.074)
  g.gem(p.gem,[0,.657,waist+.028],[.057,.073,.034])
  cape(g,p,.685,king ? .294 : .235)
  arms(g,p,.86,.224)
  for (const s of sides) {
    g.rod(p.trim,[s*.192,.914,.09],[0,.789,.201],.021)
    g.rod(p.trim,[s*.117,.626,.147],[s*.16,.27,.217],.012)
  }
  g.gem(p.gem,[0,.807,.212],[.056,.075,.041])
  g.band(p.trim,.947,.165,.217,.044)
  head.oval(p.hair,[0,1.106,-.021],[.213,.235,.21])
  head.oval(p.shadow,[0,1.094,.112],[.174,.173,.12])
  for(const s of sides) {
    head.oval(p.eyes,[s*.068,1.116,.22],[.039,.018,.019],[0,s*.14,s*.153],8)
    head.oval(p.shell,[s*.178,1.119,.046],[.054,.166,.143])
    if (!bishop) for(let i=0; i<3; i++) {
      head.oval(p.hair,[s*(.174-.057*i),1.027,-.114-.054*i],[.075,.178+i*.026,.086],[.16,0,0])
    }
  }
  if (king) {
    head.gem(p.shell,[0,.991,.19],[.173,.204,.085])
    for (const s of sides) head.oval(p.hair,[s*.066,1.03,.233],[.099,.038,.034],[0,0,-s*.233])
  } else {
    head.gem(p.plate,[0,1.02,.2],[.176,.105,.05])
  }
  if (bishop) mitre(head,p)
  else crown(head,p,king)
  if (role === 'q') sword(weapon,p,.282,.69,.598)
  else staff(weapon,p,bishop)
}

export type Cast = ReturnType<typeof sculpt>

export function sculpt(color: Color, role: PieceSymbol) {
  const foot = new Forge(), body = new Forge(), head = new Forge(), weapon = new Forge()
  const p = palettes[color]
  pedestal(foot,p,role === 'p')
  switch (role) {
    case 'n': charger(body,head,p); break
    case 'p': soldier(body,head,weapon,p); break
    case 'r': fortress(body,head,weapon,p); break
    default: court(body,head,weapon,p,role)
  }
  const boot = new Forge()
  if (role === 'r' || role === 'p') {
    boot.oval(p.steel,[0,.226,.036],[.077,.094,.114])
    boot.band(p.trim,.264,.083,.075,.039)
  }
  return { foot: foot.finish()!, body: body.finish()!, head: head.finish()!,
    weapon: weapon.finish(), boot: boot.finish() }
}
