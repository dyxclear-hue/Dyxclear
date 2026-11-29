export interface WallpaperPreset {
  id: string;
  name: string;
  background: string;
}

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: 'obsidian-mist',
    name: '曜石极简',
    background:
      'radial-gradient(ellipse at 20% 15%, rgba(63, 63, 70, 0.45) 0%, transparent 55%), radial-gradient(ellipse at 85% 85%, rgba(39, 39, 42, 0.55) 0%, transparent 55%), linear-gradient(145deg, #09090b 0%, #111114 55%, #09090b 100%)',
  },
  {
    id: 'midnight-aurora',
    name: '极夜微光',
    background:
      'radial-gradient(ellipse at 18% 20%, rgba(56, 189, 248, 0.18) 0%, transparent 50%), radial-gradient(ellipse at 82% 75%, rgba(129, 140, 248, 0.16) 0%, transparent 52%), linear-gradient(155deg, #050814 0%, #0b1020 55%, #070912 100%)',
  },
  {
    id: 'warm-dusk',
    name: '暖灰余晖',
    background:
      'radial-gradient(ellipse at 75% 18%, rgba(251, 146, 60, 0.16) 0%, transparent 52%), radial-gradient(ellipse at 15% 80%, rgba(168, 85, 247, 0.12) 0%, transparent 55%), linear-gradient(150deg, #100e12 0%, #18141a 55%, #0c0b0e 100%)',
  },
  {
    id: 'forest-zen',
    name: '深林静谧',
    background:
      'radial-gradient(ellipse at 25% 25%, rgba(16, 185, 129, 0.16) 0%, transparent 52%), radial-gradient(ellipse at 80% 80%, rgba(20, 184, 166, 0.12) 0%, transparent 50%), linear-gradient(150deg, #06100e 0%, #0b1815 55%, #060b0a 100%)',
  },
  {
    id: 'pure-black',
    name: '纯粹暗黑',
    background: '#09090b',
  },
];

export const ACCENT_COLORS = [
  '#e4e4e7',
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#38bdf8',
  '#818cf8',
  '#c084fc',
  '#f472b6',
];
