// 辦公室外觀主題：3D 場景配色 + 介面（HUD）配色。
// 只包含顏色與強度，不含任何機密資料。

export const THEME_STORAGE_KEY = 'latai-office-theme';
export const DEFAULT_THEME = 'latai-red-gold';

export const THEMES = {
  'latai-red-gold': {
    id: 'latai-red-gold',
    label: '辣台紅金總部',
    swatch: ['#1a1012', '#b3122c', '#d9b25a'],
    scene: {
      background: '#1b1214',
      fog: ['#1b1214', 40, 105],
      exposure: 1.08,
      ambient: ['#ffd9cf', 0.56],
      hemi: ['#ffc9b8', '#2a1418', 0.44],
      sun: ['#ffe2b0', 1.35, [12, 22, 10]],
      accents: [
        ['#ff2a45', 2.6, [-9, 4.5, -6], 24],
        ['#ffc35c', 2.4, [9, 4.5, 6], 24],
      ],
      materials: {
        wood: ['#4a1a21', { roughness: 0.52 }],
        woodDark: ['#b8923f', { roughness: 0.36, metalness: 0.6 }],
        desk: ['#15101a', { roughness: 0.2, metalness: 0.38, opacity: 1, transparent: false }],
        pants: ['#1d1517', { roughness: 0.62 }],
        slab: ['#22191b', { roughness: 0.82 }],
        plinth: ['#0f0a0b', { roughness: 0.9 }],
        sofa: ['#8e1430', { roughness: 0.72 }],
        sofaDark: ['#5c0b1f', { roughness: 0.72 }],
        metal: ['#d4af55', { roughness: 0.3, metalness: 0.7 }],
        glass: ['#7a1a2a', { opacity: 0.34 }],
        gold: ['#e6bf63', { roughness: 0.28, metalness: 0.72, emissive: '#7a5514', emissiveIntensity: 0.3 }],
        shade: ['#6b1a24', { roughness: 0.6 }],
        pendantShade: ['#7a1f2a', { roughness: 0.6 }],
        pot: ['#3a2a20', { roughness: 0.5, metalness: 0.3 }],
      },
      carpet: { borderBase: '#5a3a1e', borderMix: 0.55, fillBase: '#2a1a1d', fillMix: 0.8, execMix: 0.6 },
      rug: '#6e1226',
      managerPlatform: ['#3a2622', '#c9a24d', 0.3],
      pendant: { bulb: '#fff1d0', emissive: '#ffc46a', emissiveIntensity: 1.7, light: '#ffbf70', intensity: 0.62 },
      floorLamp: { bulb: '#fff1d0', emissive: '#ffc46a', light: '#ffbf70', intensity: 0.9 },
      trim: { visible: true, color: '#e0b454', emissive: '#a87a1e', emissiveIntensity: 0.55 },
      deskEdge: { visible: true, color: '#d9ad50', emissive: '#8a6216', emissiveIntensity: 0.35 },
      grid: { visible: false },
      style: {
        // 紅金總部：黑曜石／大理石辦公桌＋金色飾條，深色西裝＋紅領帶＋金領口
        fx: {
          accentA: ['#e6bf63', { roughness: 0.3, metalness: 0.8, emissive: '#7a5514', emissiveIntensity: 0.45 }],
          accentB: ['#ffb347', { roughness: 0.5, metalness: 0, emissive: '#ff9a1f', emissiveIntensity: 1.5 }],
          suit: ['#171012', { roughness: 0.62, metalness: 0.05 }],
          suit2: ['#2a1a1e', { roughness: 0.6 }],
          tie: ['#c8102e', { roughness: 0.45 }],
          collar: ['#e6bf63', { roughness: 0.3, metalness: 0.8, emissive: '#7a5514', emissiveIntensity: 0.4 }],
          bezel: ['#171012', { roughness: 0.4 }],
          chairSeat: ['#7a1228', { roughness: 0.45, metalness: 0.08 }],
          chairSeatMgr: ['#3d0a16', { roughness: 0.36, metalness: 0.12 }],
          floorGlow: ['#ffa930', { opacity: 0.22 }],
        },
        shirt: { roughness: 0.5, metalness: 0.05, glow: 0 },
      },
      labels: { bg: 'rgba(28,14,17,0.9)', text: '#f6dc9a', border: 'rgba(222,180,86,0.9)' },
    },
  },

  'dark-tech': {
    id: 'dark-tech',
    label: '暗黑科技',
    swatch: ['#0b1220', '#1e3a5f', '#22d3ee'],
    scene: {
      background: '#0a0f1a',
      fog: ['#0a0f1a', 40, 105],
      exposure: 1.08,
      ambient: ['#cfe6ff', 0.52],
      hemi: ['#bcdcff', '#0b1626', 0.44],
      sun: ['#d6ecff', 1.25, [12, 22, 10]],
      accents: [
        ['#22d3ee', 2.2, [-9, 4.5, -6], 24],
        ['#3b82f6', 2.0, [9, 4.5, 6], 24],
      ],
      materials: {
        wood: ['#1b2838', { roughness: 0.6 }],
        woodDark: ['#2b3b4f', { roughness: 0.45, metalness: 0.45 }],
        desk: ['#222c39', { roughness: 0.78, metalness: 0.1, opacity: 1, transparent: false }],
        pants: ['#141c28', { roughness: 0.62 }],
        slab: ['#0f1724', { roughness: 0.85 }],
        plinth: ['#070b12', { roughness: 0.9 }],
        sofa: ['#2b4466', { roughness: 0.78 }],
        sofaDark: ['#1c2f49', { roughness: 0.78 }],
        metal: ['#8fa3b8', { roughness: 0.32, metalness: 0.65 }],
        glass: ['#38bdf8', { opacity: 0.2 }],
        gold: ['#67e8f9', { roughness: 0.3, metalness: 0.6, emissive: '#0e7490', emissiveIntensity: 0.45 }],
        shade: ['#1e293b', { roughness: 0.6 }],
        pendantShade: ['#1e293b', { roughness: 0.6 }],
        pot: ['#334155', { roughness: 0.6 }],
      },
      carpet: { borderBase: '#123248', borderMix: 0.6, fillBase: '#111c2c', fillMix: 0.84, execMix: 0.64 },
      rug: '#16324a',
      managerPlatform: ['#14263a', '#22d3ee', 0.28],
      pendant: { bulb: '#e6fbff', emissive: '#7fe6ff', emissiveIntensity: 1.6, light: '#8fe9ff', intensity: 0.55 },
      floorLamp: { bulb: '#e6fbff', emissive: '#7fe6ff', light: '#8fe9ff', intensity: 0.8 },
      trim: { visible: true, color: '#22d3ee', emissive: '#0891b2', emissiveIntensity: 1.1 },
      deskEdge: { visible: true, color: '#22d3ee', emissive: '#06b6d4', emissiveIntensity: 1.4 },
      grid: { visible: true, color: '#22d3ee', opacity: 0.2 },
      style: {
        // 暗黑科技：霧面深灰工作站＋青色 RGB 燈條＋雙螢幕，科幻戰術外套＋青色面罩耳機
        fx: {
          accentA: ['#22d3ee', { roughness: 0.3, metalness: 0.2, emissive: '#22d3ee', emissiveIntensity: 1.8 }],
          accentB: ['#a78bfa', { roughness: 0.3, metalness: 0.2, emissive: '#8b5cf6', emissiveIntensity: 1.6 }],
          suit: ['#141c28', { roughness: 0.55, metalness: 0.2 }],
          suit2: ['#0c121b', { roughness: 0.45, metalness: 0.3 }],
          lens: ['#22d3ee', { roughness: 0.2, emissive: '#22d3ee', emissiveIntensity: 1.9, opacity: 0.88 }],
          holo: ['#0d2a3a', { roughness: 0.3, emissive: '#38bdf8', emissiveIntensity: 0.95 }],
          bezel: ['#0a0f18', { roughness: 0.35, metalness: 0.2 }],
          chairSeat: ['#1b2635', { roughness: 0.55, metalness: 0.15 }],
          chairSeatMgr: ['#101824', { roughness: 0.45, metalness: 0.2 }],
          floorGlow: ['#22d3ee', { opacity: 0.16 }],
        },
        shirt: { roughness: 0.45, metalness: 0.15, glow: 0.1 },
      },
      labels: { bg: 'rgba(10,20,36,0.9)', text: '#d8f6ff', border: 'rgba(34,211,238,0.85)' },
    },
  },

  'warm-wood': {
    id: 'warm-wood',
    label: '暖木質感',
    swatch: ['#f3e3c8', '#c89a62', '#8a9a6b'],
    scene: {
      background: '#f6ecdc',
      fog: ['#f6ecdc', 46, 110],
      exposure: 1.05,
      ambient: ['#fff1dc', 0.6],
      hemi: ['#fff6e6', '#e2c79c', 0.5],
      sun: ['#ffdf9e', 1.55, [14, 18, 8]],
      accents: [],
      materials: {
        wood: ['#d8b98f', { roughness: 0.7 }],
        woodDark: ['#8a5e36', { roughness: 0.6 }],
        desk: ['#c8986a', { roughness: 0.62, opacity: 1, transparent: false }],
        pants: ['#8a6f52', { roughness: 0.86 }],
        slab: ['#d9b98c', { roughness: 0.86 }],
        plinth: ['#b89366', { roughness: 0.9 }],
        sofa: ['#9aa77f', { roughness: 0.84 }],
        sofaDark: ['#75845f', { roughness: 0.84 }],
        metal: ['#cdbfae', { roughness: 0.34, metalness: 0.5 }],
        glass: ['#f6ecd9', { opacity: 0.22 }],
        gold: ['#c9a15a', { roughness: 0.4, metalness: 0.4, emissive: '#6a4a12', emissiveIntensity: 0.14 }],
        shade: ['#f4e3c4', { roughness: 0.7 }],
        pendantShade: ['#f6e6c8', { roughness: 0.7 }],
        pot: ['#b5704a', { roughness: 0.6 }],
      },
      carpet: { borderBase: '#e6d2ae', borderMix: 0.3, fillBase: '#f1e4cb', fillMix: 0.8, execMix: 0.52 },
      rug: '#d8c39a',
      managerPlatform: ['#e3dcc4', '#8a9a6b', 0.18],
      pendant: { bulb: '#fff4dc', emissive: '#ffd48c', emissiveIntensity: 1.6, light: '#ffd79a', intensity: 0.46 },
      floorLamp: { bulb: '#fff2d6', emissive: '#ffd08a', light: '#ffd49a', intensity: 0.75 },
      trim: { visible: false },
      deskEdge: { visible: false },
      grid: { visible: false },
      style: {
        // 暖木質感：橡木桌＋小盆栽／馬克杯＋暖色椅墊，休閒毛衣帽 T＋圓框眼鏡／棒球帽
        fx: {
          cream: ['#f3e7d0', { roughness: 0.8 }],
          propA: ['#c46a45', { roughness: 0.7 }],
          propB: ['#8fa37a', { roughness: 0.85 }],
          frame: ['#5a3b22', { roughness: 0.5 }],
          bezel: ['#3a2c20', { roughness: 0.5 }],
          chairSeat: ['#d9a066', { roughness: 0.88 }],
          chairSeatMgr: ['#b7773f', { roughness: 0.85 }],
          floorGlow: ['#ffcf8a', { opacity: 0 }],
        },
        shirt: { roughness: 0.94, metalness: 0, glow: 0 },
      },
      labels: { bg: 'rgba(255,250,240,0.95)', text: '#3a2a1a', border: 'rgba(160,120,70,0.35)' },
    },
  },

  'cyber-neon': {
    id: 'cyber-neon',
    label: '霓虹夜城',
    swatch: ['#0d0618', '#ff2bd6', '#00f0ff'],
    scene: {
      background: '#0b0614',
      fog: ['#0b0614', 38, 100],
      exposure: 1.08,
      ambient: ['#d8c8ff', 0.48],
      hemi: ['#c9b4ff', '#140a22', 0.42],
      sun: ['#cdb8ff', 1.0, [12, 22, 10]],
      accents: [
        ['#ff2bd6', 3.4, [-9, 4.2, -6], 26],
        ['#00f0ff', 3.2, [9, 4.2, 6], 26],
        ['#ff2bd6', 1.8, [10, 3.6, -7], 18],
        ['#00f0ff', 1.8, [-10, 3.6, 7], 18],
      ],
      materials: {
        wood: ['#1c1130', { roughness: 0.55 }],
        woodDark: ['#2a1a44', { roughness: 0.45, metalness: 0.4 }],
        desk: ['#241a44', { roughness: 0.1, metalness: 0.3, opacity: 0.62, transparent: true }],
        pants: ['#1a1030', { roughness: 0.5 }],
        slab: ['#120a1f', { roughness: 0.8 }],
        plinth: ['#07040d', { roughness: 0.9 }],
        sofa: ['#3b1d5c', { roughness: 0.76 }],
        sofaDark: ['#26123d', { roughness: 0.76 }],
        metal: ['#9a86c4', { roughness: 0.3, metalness: 0.7 }],
        glass: ['#a855f7', { opacity: 0.26 }],
        gold: ['#ff5ce1', { roughness: 0.3, metalness: 0.5, emissive: '#ff2bd6', emissiveIntensity: 0.8 }],
        shade: ['#241540', { roughness: 0.6 }],
        pendantShade: ['#2e1a50', { roughness: 0.6 }],
        pot: ['#2a1a44', { roughness: 0.6 }],
      },
      carpet: { borderBase: '#2a1248', borderMix: 0.62, fillBase: '#140b22', fillMix: 0.84, execMix: 0.64 },
      rug: '#2a1245',
      managerPlatform: ['#1d1133', '#ff2bd6', 0.3],
      pendant: { bulb: '#ffe6fb', emissive: '#ff6be3', emissiveIntensity: 1.8, light: '#ff5ce1', intensity: 0.6 },
      floorLamp: { bulb: '#e0feff', emissive: '#5cf6ff', light: '#00f0ff', intensity: 0.9 },
      trim: { visible: true, color: '#ff2bd6', emissive: '#ff2bd6', emissiveIntensity: 1.6 },
      deskEdge: { visible: true, color: '#00f0ff', emissive: '#00e5ff', emissiveIntensity: 1.2 },
      grid: { visible: true, color: '#ff2bd6', opacity: 0.12 },
      style: {
        // 霓虹夜城：半透明玻璃桌＋洋紅／青色霓虹邊條＋全像螢幕框，街頭科技外套＋霓虹面罩／耳機／領環
        fx: {
          accentA: ['#ff2bd6', { roughness: 0.3, metalness: 0.2, emissive: '#ff2bd6', emissiveIntensity: 2.0 }],
          accentB: ['#00f0ff', { roughness: 0.3, metalness: 0.2, emissive: '#00f0ff', emissiveIntensity: 1.8 }],
          suit: ['#1a1030', { roughness: 0.5, metalness: 0.2 }],
          suit2: ['#0e0820', { roughness: 0.4, metalness: 0.3 }],
          lens: ['#00f0ff', { roughness: 0.2, emissive: '#00f0ff', emissiveIntensity: 2.0, opacity: 0.9 }],
          holo: ['#12082a', { roughness: 0.3, emissive: '#00f0ff', emissiveIntensity: 0.85 }],
          bezel: ['#0d0818', { roughness: 0.3, metalness: 0.2 }],
          chairSeat: ['#2a1646', { roughness: 0.4, metalness: 0.15 }],
          chairSeatMgr: ['#1b0e33', { roughness: 0.35, metalness: 0.2 }],
          floorGlow: ['#ff2bd6', { opacity: 0.2 }],
        },
        shirt: { roughness: 0.32, metalness: 0.1, glow: 0.28 },
      },
      labels: { bg: 'rgba(16,8,30,0.9)', text: '#fbe9ff', border: 'rgba(255,43,214,0.85)' },
    },
  },

  'classic-light': {
    id: 'classic-light',
    label: '經典明亮',
    swatch: ['#efe4d6', '#c9a27a', '#e0a045'],
    scene: {
      background: '#efe4d6',
      fog: ['#efe4d6', 46, 110],
      exposure: 1.05,
      ambient: ['#fff4e8', 0.62],
      hemi: ['#fff8ee', '#e7d3b0', 0.48],
      sun: ['#fff1d6', 1.45, [12, 22, 10]],
      accents: [],
      materials: {
        wood: ['#c9a27a', { roughness: 0.74 }],
        woodDark: ['#7a5433', { roughness: 0.62 }],
        desk: ['#f7f3ec', { roughness: 0.42, opacity: 1, transparent: false }],
        pants: ['#3e4a5c', { roughness: 0.72 }],
        slab: ['#dcc7a6', { roughness: 0.9 }],
        plinth: ['#c8ae8a', { roughness: 0.92 }],
        sofa: ['#c4785a', { roughness: 0.8 }],
        sofaDark: ['#8d5340', { roughness: 0.8 }],
        metal: ['#d9d3cb', { roughness: 0.32, metalness: 0.55 }],
        glass: ['#f4ecdf', { opacity: 0.22 }],
        gold: ['#e0b15a', { roughness: 0.36, metalness: 0.46, emissive: '#6a4a12', emissiveIntensity: 0.18 }],
        shade: ['#f3e2c2', { roughness: 0.7 }],
        pendantShade: ['#f6e6c8', { roughness: 0.7 }],
        pot: ['#c46a45', { roughness: 0.6 }],
      },
      carpet: { borderBase: '#efe2d0', borderMix: 0.28, fillBase: '#f7f1e6', fillMix: 0.78, execMix: 0.5 },
      rug: '#e7c3a4',
      managerPlatform: ['#d5e4ef', '#d5e4ef', 0],
      pendant: { bulb: '#fff6e4', emissive: '#ffe1a8', emissiveIntensity: 1.6, light: '#ffe3b5', intensity: 0.42 },
      floorLamp: { bulb: '#fff4dd', emissive: '#ffd89a', light: '#ffe0b0', intensity: 0.7 },
      trim: { visible: false },
      deskEdge: { visible: false },
      grid: { visible: false },
      style: {
        // 經典明亮：簡約白／淺木工作桌＋標準螢幕與座椅，俐落白領口的明亮辦公室小人
        fx: {
          collar: ['#ffffff', { roughness: 0.6 }],
          cream: ['#fbf8f2', { roughness: 0.7 }],
          propA: ['#d8d2c8', { roughness: 0.5, metalness: 0.2 }],
          bezel: ['#2c2824', { roughness: 0.48, metalness: 0.08 }],
          chairSeat: ['#7a5433', { roughness: 0.62 }],
          chairSeatMgr: ['#2c2824', { roughness: 0.48 }],
          floorGlow: ['#ffffff', { opacity: 0 }],
        },
        shirt: { roughness: 0.85, metalness: 0, glow: 0 },
      },
      labels: { bg: 'rgba(255,250,244,0.94)', text: '#2a2118', border: null },
    },
  },
};

export const THEME_IDS = Object.keys(THEMES);

export function isThemeId(value) {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(THEMES, value);
}

export function normalizeTheme(value) {
  return isThemeId(value) ? value : DEFAULT_THEME;
}

export function readStoredTheme() {
  try {
    return normalizeTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

export function storeTheme(id) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, normalizeTheme(id));
  } catch {
    // 無法寫入時仍可在本次瀏覽中切換
  }
}
