import type { District } from "./types";
import { mulberry } from "./util";

export const CELL = 240;
export const ROAD = 48;
export const COLS = 12;
export const ROWS = 8;
export const WORLD_W = COLS * CELL;
export const WORLD_H = ROWS * CELL;
export const BLOCK = CELL - ROAD;

export const DIST_GRID: District[][] = [
  ["nob", "fin", "tec"],
  ["res", "com", "ind"],
];
export const distAt = (i: number, j: number): District => DIST_GRID[Math.min(1, Math.floor(j / 4))][Math.min(2, Math.floor(i / 4))];

export interface Poi { id: string; name: string; icon: string; app: string; tab?: string; arg?: string; cell: [number, number]; color: string; hgt: number; district: District }
export const POIS: Poi[] = [
  { id: "bolsa", name: "Bolsa de Valores", icon: "📈", app: "invest", cell: [5, 1], color: "#34d399", hgt: 190, district: "fin" },
  { id: "bnac", name: "Banco Nacional", icon: "🏦", app: "bank", arg: "nacional", cell: [4, 2], color: "#3b82f6", hgt: 150, district: "fin" },
  { id: "atlas", name: "Atlas Private Bank", icon: "💠", app: "bank", arg: "atlas", cell: [6, 2], color: "#eab308", hgt: 170, district: "fin" },
  { id: "junta", name: "Junta Comercial", icon: "🏢", app: "biz", tab: "found", cell: [5, 3], color: "#f472b6", hgt: 110, district: "fin" },
  { id: "bcentral", name: "Banco Central", icon: "🏛️", app: "eco", cell: [7, 1], color: "#f59e0b", hgt: 130, district: "fin" },
  { id: "bhori", name: "Horizonte Digital", icon: "📲", app: "bank", arg: "horizonte", cell: [9, 1], color: "#a855f7", hgt: 120, district: "tec" },
  { id: "incub", name: "Incubadora Tech", icon: "🚀", app: "biz", tab: "found", arg: "tech", cell: [10, 2], color: "#22d3ee", hgt: 140, district: "tec" },
  { id: "univ", name: "Universidade", icon: "🎓", app: "life", tab: "edu", cell: [9, 3], color: "#818cf8", hgt: 100, district: "tec" },
  { id: "bpovo", name: "Banco do Povo", icon: "🏛️", app: "bank", arg: "povo", cell: [1, 5], color: "#22c55e", hgt: 80, district: "res" },
  { id: "empregos", name: "Centro de Empregos", icon: "💼", app: "life", tab: "work", cell: [2, 6], color: "#fb923c", hgt: 70, district: "res" },
  { id: "imob", name: "Imobiliária Lar Doce", icon: "🏠", app: "estate", cell: [1, 7], color: "#4ade80", hgt: 70, district: "res" },
  { id: "casa", name: "Minha Residência", icon: "🛏️", app: "life", tab: "home", cell: [3, 5], color: "#38bdf8", hgt: 60, district: "res" },
  { id: "super", name: "Supermercado Central", icon: "🛒", app: "life", tab: "basics", cell: [5, 5], color: "#22c55e", hgt: 70, district: "com" },
  { id: "conc", name: "Concessionária Prime", icon: "🚗", app: "shop", tab: "cars", cell: [6, 6], color: "#3b82f6", hgt: 70, district: "com" },
  { id: "shop", name: "Shopping Prime", icon: "🛍️", app: "shop", tab: "tech", cell: [5, 7], color: "#ec4899", hgt: 100, district: "com" },
  { id: "parque", name: "Parque Industrial", icon: "🏭", app: "biz", tab: "rivals", cell: [9, 5], color: "#a8a29e", hgt: 90, district: "ind" },
  { id: "porto", name: "Galpões & Porto", icon: "🏗️", app: "estate", tab: "commercial", cell: [10, 6], color: "#94a3b8", hgt: 80, district: "ind" },
  { id: "imobp", name: "Imobiliária Prime", icon: "🏰", app: "estate", tab: "luxury", cell: [1, 1], color: "#e879f9", hgt: 110, district: "nob" },
  { id: "boutique", name: "Boutique de Luxo", icon: "💎", app: "shop", tab: "luxury", cell: [2, 2], color: "#f0abfc", hgt: 80, district: "nob" },
  { id: "marina", name: "Marina Iate Clube", icon: "🛥️", app: "shop", tab: "luxury", cell: [3, 1], color: "#38bdf8", hgt: 60, district: "nob" },
];

export interface Bld {
  x: number; y: number; w: number; h: number; hgt: number; wall: string; roof: string; d: District; seed: number; poi?: Poi; trim?: string; kind: string;
}
export interface Rect { x: number; y: number; w: number; h: number }
export interface City {
  blds: Bld[];
  cells: Bld[][];
  slots: Record<District, Rect[]>;
  parks: Rect[];
  trees: { x: number; y: number; r: number; c: string }[];
  lamps: { x: number; y: number }[];
  byDist: Record<District, Bld[]>;
}

const PAL: Record<District, { walls: string[]; roofs: string[]; trim?: string[] }> = {
  fin: { walls: ["#1e3a5f", "#24476e", "#1b3355", "#2a4f7a"], roofs: ["#34628f", "#3b6fa0", "#2d5681"], trim: ["#38bdf8", "#7dd3fc"] },
  com: { walls: ["#8b5e3c", "#7c4a3a", "#6b4f6e", "#9a6b43", "#5f6f8c"], roofs: ["#b4783f", "#a0583f", "#87648a", "#c0894d"], trim: ["#fb923c", "#f472b6", "#facc15"] },
  ind: { walls: ["#57534e", "#4b5563", "#52525b", "#5b5750"], roofs: ["#78716c", "#6b7280", "#71717a"] },
  res: { walls: ["#e7d9c3", "#d9c7a8", "#cbd5c0", "#e3cfc0", "#c9d2e0"], roofs: ["#b4533c", "#8a4a3a", "#64748b", "#a35d3a"] },
  nob: { walls: ["#f1ece4", "#e8e2d6", "#ddd6c8"], roofs: ["#3f3f46", "#52525b", "#44403c"], trim: ["#e879f9"] },
  tec: { walls: ["#134e4a", "#0f3d4a", "#1e3a5f", "#312e81"], roofs: ["#155e75", "#0e7490", "#4338ca"], trim: ["#22d3ee", "#e879f9", "#a3e635"] },
};

export function buildCity(): City {
  const rnd = mulberry(20250101);
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const blds: Bld[] = [];
  const cells: Bld[][] = Array.from({ length: COLS * ROWS }, () => []);
  const slots: Record<District, Rect[]> = { fin: [], com: [], ind: [], res: [], nob: [], tec: [] };
  const parks: Rect[] = [];
  const trees: City["trees"] = [];
  const lamps: City["lamps"] = [];
  const byDist: Record<District, Bld[]> = { fin: [], com: [], ind: [], res: [], nob: [], tec: [] };
  const slotsWanted: Record<District, number> = { fin: 5, com: 6, ind: 6, res: 5, nob: 4, tec: 5 };

  const add = (i: number, j: number, b: Omit<Bld, "seed" | "wall" | "roof"> & { wall?: string; roof?: string }) => {
    const p = PAL[b.d];
    const full: Bld = { ...b, wall: b.wall ?? pick(p.walls), roof: b.roof ?? pick(p.roofs), trim: b.trim ?? (p.trim ? pick(p.trim) : undefined), seed: Math.floor(rnd() * 1e6) };
    blds.push(full);
    cells[j * COLS + i].push(full);
    if (!b.poi) byDist[b.d].push(full);
    return full;
  };

  const chosen = new Set<string>();
  for (const d of Object.keys(slotsWanted) as District[]) {
    const cand: [number, number][] = [];
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) if (distAt(i, j) === d && !POIS.some((p) => p.cell[0] === i && p.cell[1] === j)) cand.push([i, j]);
    for (let k = cand.length - 1; k > 0; k--) {
      const r = Math.floor(rnd() * (k + 1));
      [cand[k], cand[r]] = [cand[r], cand[k]];
    }
    cand.slice(0, slotsWanted[d]).forEach(([i, j]) => chosen.add(i + "," + j));
  }
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      const d = distAt(i, j);
      const bx = i * CELL + ROAD / 2;
      const by = j * CELL + ROAD / 2;
      const B = BLOCK;
      // postes de luz
      lamps.push({ x: bx + 3, y: by + 3 }, { x: bx + B - 3, y: by + B - 3 });
      const poi = POIS.find((p) => p.cell[0] === i && p.cell[1] === j);
      if (poi) {
        add(i, j, { x: bx + 20, y: by + 40, w: B - 40, h: B - 66, hgt: poi.hgt, d, poi, kind: "poi", wall: undefined, roof: undefined });
        continue;
      }
      if (chosen.has(i + "," + j)) {
        slots[d].push({ x: bx, y: by, w: B, h: B });
        continue;
      }
      if (rnd() < (d === "res" || d === "nob" ? 0.1 : 0.05)) {
        parks.push({ x: bx, y: by, w: B, h: B });
        for (let k = 0; k < 9; k++) trees.push({ x: bx + 16 + rnd() * (B - 32), y: by + 16 + rnd() * (B - 32), r: 8 + rnd() * 7, c: pick(["#166534", "#15803d", "#14532d"]) });
        continue;
      }
      if (d === "fin") {
        if (rnd() < 0.7) add(i, j, { x: bx + 14, y: by + 30, w: B - 28, h: B - 50, hgt: 110 + rnd() * 120, d, kind: "tower" });
        else {
          add(i, j, { x: bx + 12, y: by + 30, w: 76, h: B - 50, hgt: 70 + rnd() * 80, d, kind: "tower" });
          add(i, j, { x: bx + 100, y: by + 30, w: 80, h: B - 50, hgt: 90 + rnd() * 90, d, kind: "tower" });
        }
      } else if (d === "com") {
        for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) add(i, j, { x: bx + 10 + c * 92, y: by + 28 + a * 80, w: 80, h: 62, hgt: 24 + rnd() * 24, d, kind: "shop" });
      } else if (d === "ind") {
        add(i, j, { x: bx + 10, y: by + 30, w: B - 20, h: 62, hgt: 40 + rnd() * 25, d, kind: "factory" });
        add(i, j, { x: bx + 10, y: by + 110, w: B - 20, h: 58, hgt: 30 + rnd() * 20, d, kind: "factory" });
      } else if (d === "res") {
        if (rnd() < 0.3) add(i, j, { x: bx + 18, y: by + 36, w: B - 36, h: B - 60, hgt: 60 + rnd() * 40, d, kind: "apt" });
        else for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) add(i, j, { x: bx + 8 + c * 62, y: by + 26 + a * 56, w: 50, h: 40, hgt: 18 + rnd() * 14, d, kind: "house" });
      } else if (d === "nob") {
        add(i, j, { x: bx + 16, y: by + 34, w: B - 32, h: 52, hgt: 30 + rnd() * 14, d, kind: "villa" });
        add(i, j, { x: bx + 16, y: by + 108, w: B - 32, h: 52, hgt: 30 + rnd() * 14, d, kind: "villa" });
        for (let k = 0; k < 5; k++) trees.push({ x: bx + 14 + rnd() * (B - 28), y: by + 92 + rnd() * 10, r: 7 + rnd() * 5, c: "#15803d" });
      } else {
        if (rnd() < 0.6) add(i, j, { x: bx + 26, y: by + 36, w: B - 52, h: B - 66, hgt: 70 + rnd() * 70, d, kind: "glass" });
        else {
          add(i, j, { x: bx + 14, y: by + 32, w: 80, h: 70, hgt: 40 + rnd() * 40, d, kind: "glass" });
          add(i, j, { x: bx + 104, y: by + 90, w: 74, h: 72, hgt: 50 + rnd() * 50, d, kind: "glass" });
        }
      }
    }
  }
  return { blds, cells, slots, parks, trees, lamps, byDist };
}

export function poiDoor(b: Bld) {
  return { x: b.x + b.w / 2, y: b.y + b.h + 16 };
}
