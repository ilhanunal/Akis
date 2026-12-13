// Looks for the tavla table. Each one sets the wood, the playing field, the points, and checkers and
// dice in colours that belong with them. Chosen per device in Settings → Tavla masası.

export interface CheckerLook {
  /** Main colour, the darker rim, and the light caught on top. */
  base: string
  rim: string
  shine: string
  /** The carved ring on the face. */
  ring: string
  /** The number written on a tall stack. */
  text: string
}

export type Surface = 'leather' | 'felt' | 'marble' | 'wood' | 'sand'

export interface TavlaTheme {
  id: string
  name: string
  note: string
  /** The frame's wood: light and dark tone of the grain. */
  frame: [string, string]
  /** Inlay along the frame, for tables that have one. */
  inlay?: string
  field: string
  surface: Surface
  pointA: string
  pointB: string
  /** Fine line along each point's edge. */
  pointEdge: string
  bar: [string, string]
  tray: string
  light: CheckerLook
  dark: CheckerLook
  dice: { face: string; edge: string; pip: string }
  /** Highlight for places a checker can go. */
  glow: string
}

export const TAVLA_THEMES: TavlaTheme[] = [
  {
    id: 'ceviz',
    name: 'Ceviz',
    note: 'Kahvehane tavlası',
    frame: ['#7a4e2d', '#4a2c17'],
    field: '#d8b98b',
    surface: 'wood',
    pointA: '#5b2f1a',
    pointB: '#f1e4c6',
    pointEdge: 'rgba(60,30,12,0.35)',
    bar: ['#6e4426', '#3f2513'],
    tray: '#3a2312',
    light: { base: '#f3ead6', rim: '#c9b48c', shine: '#fffaf0', ring: 'rgba(120,90,50,0.28)', text: '#5b3a1e' },
    dark: { base: '#4a2617', rim: '#22100a', shine: '#8a5636', ring: 'rgba(0,0,0,0.35)', text: '#f3e3c8' },
    dice: { face: '#f6f0e2', edge: '#d8ccb0', pip: '#1d140e' },
    glow: '#ffd27a',
  },
  {
    id: 'sedef',
    name: 'Sedef kakma',
    note: 'Abanoz ve sedef işleme',
    frame: ['#3a2a22', '#140d0a'],
    inlay: '#e9eef0',
    field: '#5d2e22',
    surface: 'wood',
    pointA: '#dfe7ea',
    pointB: '#1a120f',
    pointEdge: 'rgba(233,238,240,0.55)',
    bar: ['#2b1d17', '#0f0907'],
    tray: '#120c09',
    light: { base: '#eef2f2', rim: '#b9c6cc', shine: '#ffffff', ring: 'rgba(160,190,210,0.55)', text: '#3a2a22' },
    dark: { base: '#211714', rim: '#070504', shine: '#5b4338', ring: 'rgba(233,238,240,0.45)', text: '#eef2f2' },
    dice: { face: '#f2f5f4', edge: '#c9d3d6', pip: '#7a2e3a' },
    glow: '#bfe6ff',
  },
  {
    id: 'cuha',
    name: 'Yeşil çuha',
    note: 'Kumaş zemin, maun çerçeve',
    frame: ['#6b2a1c', '#3a130b'],
    field: '#1f5a40',
    surface: 'felt',
    pointA: '#a32a22',
    pointB: '#efe6cf',
    pointEdge: 'rgba(0,0,0,0.25)',
    bar: ['#5a2316', '#2c0d07'],
    tray: '#163f2d',
    light: { base: '#f5f1e8', rim: '#cfc6b2', shine: '#ffffff', ring: 'rgba(0,0,0,0.14)', text: '#a32a22' },
    dark: { base: '#a8211c', rim: '#5e0e0b', shine: '#e2615a', ring: 'rgba(0,0,0,0.25)', text: '#fff4e6' },
    dice: { face: '#fbfaf6', edge: '#d9d4c6', pip: '#111111' },
    glow: '#fff09a',
  },
  {
    id: 'gece',
    name: 'Gece',
    note: 'Lacivert kadife, altın işleme',
    frame: ['#23252e', '#0b0c10'],
    inlay: '#c9a96e',
    field: '#17213a',
    surface: 'felt',
    pointA: '#c9a96e',
    pointB: '#3b4a68',
    pointEdge: 'rgba(201,169,110,0.4)',
    bar: ['#1a1c24', '#08090c'],
    tray: '#0d1222',
    light: { base: '#ece2c8', rim: '#b9a272', shine: '#fffbea', ring: 'rgba(150,120,60,0.35)', text: '#17213a' },
    dark: { base: '#1d2230', rim: '#07090e', shine: '#4b5570', ring: 'rgba(201,169,110,0.55)', text: '#ece2c8' },
    dice: { face: '#1d2230', edge: '#0d1018', pip: '#e3c98f' },
    glow: '#e3c98f',
  },
  {
    id: 'mermer',
    name: 'Mermer',
    note: 'Beyaz mermer, bordo deri',
    frame: ['#6e2634', '#3b111b'],
    inlay: '#c9a96e',
    field: '#eeeae4',
    surface: 'marble',
    pointA: '#7a2e3a',
    pointB: '#a59d92',
    pointEdge: 'rgba(0,0,0,0.18)',
    bar: ['#5e1f2c', '#2f0c14'],
    tray: '#d9d3ca',
    light: { base: '#fbf8f1', rim: '#d6cdbd', shine: '#ffffff', ring: 'rgba(122,46,58,0.22)', text: '#7a2e3a' },
    dark: { base: '#7a2e3a', rim: '#3e121b', shine: '#b45d6b', ring: 'rgba(255,255,255,0.22)', text: '#fbf3ea' },
    dice: { face: '#fbf8f1', edge: '#ddd4c4', pip: '#7a2e3a' },
    glow: '#e9b44c',
  },
  {
    id: 'kumsal',
    name: 'Kumsal',
    note: 'Kum, deniz ve mercan',
    frame: ['#9a8061', '#5e4a35'],
    field: '#e7d4ae',
    surface: 'sand',
    pointA: '#2b8a86',
    pointB: '#e07a5f',
    pointEdge: 'rgba(60,40,20,0.22)',
    bar: ['#866b4e', '#54412e'],
    tray: '#cdb88f',
    light: { base: '#fbf6ec', rim: '#dccbb0', shine: '#ffffff', ring: 'rgba(43,138,134,0.3)', text: '#1f3b57' },
    dark: { base: '#1f3b57', rim: '#0c1a29', shine: '#4f7598', ring: 'rgba(251,246,236,0.3)', text: '#fbf6ec' },
    dice: { face: '#fffdf7', edge: '#e2d6bf', pip: '#1f3b57' },
    glow: '#fff3b0',
  },
]

export const tavlaTheme = (id: string) => TAVLA_THEMES.find((t) => t.id === id) ?? TAVLA_THEMES[0]
