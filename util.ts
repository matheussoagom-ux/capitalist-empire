export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const rint = (a: number, b: number) => Math.floor(rnd(a, b + 1));
export const chance = (p: number) => Math.random() < p;
export function randn() {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
export function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
let _uid = 0;
export function uid(prefix = "id") {
  _uid++;
  return prefix + "_" + Date.now().toString(36) + _uid.toString(36) + Math.floor(Math.random() * 1e4).toString(36);
}

const nf0 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function num(n: number, d = 0) {
  if (!isFinite(n)) return "0";
  return d === 0 ? nf0.format(n) : new Intl.NumberFormat("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
}

/** Dinheiro: completo até 1 milhão, compacto acima. */
export function money(n: number, full = false) {
  if (!isFinite(n)) return "R$ 0";
  const neg = n < 0;
  const a = Math.abs(n);
  let s: string;
  if (full || a < 1e6) s = "R$ " + (a < 100 && !Number.isInteger(a) ? nf2.format(a) : a < 1000 ? nf2.format(a) : nf0.format(a));
  else if (a < 1e9) s = "R$ " + num(a / 1e6, a < 1e7 ? 2 : 1) + " mi";
  else if (a < 1e12) s = "R$ " + num(a / 1e9, 2) + " bi";
  else s = "R$ " + num(a / 1e12, 2) + " tri";
  return neg ? "-" + s : s;
}
export const money2 = (n: number) => (n < 0 ? "-" : "") + "R$ " + nf2.format(Math.abs(n));

export function pct(n: number, d = 1, sign = false) {
  if (!isFinite(n)) return "0%";
  const s = num(n, d) + "%";
  return sign && n > 0 ? "+" + s : s;
}

export const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
export const START_YEAR = 2025;

export function dateOf(day: number) {
  const d0 = Math.max(0, day - 1);
  const year = START_YEAR + Math.floor(d0 / 360);
  const month = Math.floor((d0 % 360) / 30);
  const dom = (d0 % 30) + 1;
  return { year, month, dom, label: `${dom} ${MONTHS[month]} ${year}`, short: `${MONTHS[month]}/${String(year).slice(2)}` };
}

export function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Prestação Price. r = taxa mensal (fração). */
export function pmt(principal: number, r: number, n: number) {
  if (n <= 0) return principal;
  if (r <= 0) return principal / n;
  return (principal * r) / (1 - Math.pow(1 + r, -n));
}
export const aprToMonthly = (apr: number) => Math.pow(1 + apr, 1 / 12) - 1;
