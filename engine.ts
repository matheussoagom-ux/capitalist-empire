import type { Account, ActiveEvent, Bond, Business, GameState, Kind, OwnedItem, OwnedProp, Rival, BizType, District, Sector } from "./types";
import {
  ACHIEVEMENTS, ASSET, ASSETS, BANKS, BIZ, BIZ_IDS, DISTRICTS, DISTRICT_IDS, EVENTS, FOODS, ITEM, JOB, JOBS, LVL_COST, PROP, RENTAL, RIVAL_NAMES,
  SCOPES, SECTORS, STOCKS, TIERS, TRANSPORTS, WAGE_LVL, bankOf, tierReached, type EventDef,
} from "./data";
import { chance, clamp, pick, randn, rint, rnd, uid } from "./util";

export const VERSION = 1;

/* ───────── notificações ───────── */
export function note(s: GameState, text: string, kind: Kind = "info") {
  s.seq++;
  s.inbox.push({ id: s.seq, text, kind });
  if (s.inbox.length > 40) s.inbox.shift();
}
export function news(s: GameState, title: string, text: string, kind: Kind = "info") {
  s.seq++;
  s.news.unshift({ id: s.seq, day: s.day, title, text, kind });
  if (s.news.length > 100) s.news.pop();
}
export function unlock(s: GameState, id: string) {
  if (s.ach[id]) return;
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a) return;
  s.ach[id] = s.day;
  note(s, `🏆 Conquista: ${a.name}`, "good");
}

/* ───────── dinheiro ───────── */
export const primaryAcc = (s: GameState): Account | null => s.accounts.find((a) => a.bankId === s.primary) ?? s.accounts[0] ?? null;
export const liquid = (s: GameState) => s.wallet + s.accounts.reduce((t, a) => t + a.balance, 0);
export function flow(s: GameState, cat: string, amt: number) {
  s.ledger[cat] = (s.ledger[cat] ?? 0) + amt;
}
export function credit(s: GameState, amt: number, cat: string) {
  if (amt <= 0) return;
  const a = primaryAcc(s);
  if (a) a.balance += amt;
  else s.wallet += amt;
  flow(s, cat, amt);
}
export function debit(s: GameState, amt: number, cat: string, pref?: string): boolean {
  if (amt <= 0) return true;
  if (liquid(s) + 1e-6 < amt) return false;
  type Src = { get: () => number; take: (v: number) => void };
  const wallet: Src = { get: () => s.wallet, take: (v) => { s.wallet -= v; } };
  const accSrc = (a: Account): Src => ({ get: () => a.balance, take: (v) => { a.balance -= v; } });
  const accs = [...s.accounts].sort((x, y) => (y.bankId === s.primary ? 1 : 0) - (x.bankId === s.primary ? 1 : 0));
  const order: Src[] = [];
  const pa = pref && pref !== "wallet" ? accs.find((a) => a.bankId === pref) : undefined;
  if (pa) {
    order.push(accSrc(pa), wallet);
    accs.filter((a) => a !== pa).forEach((a) => order.push(accSrc(a)));
  } else order.push(wallet, ...accs.map(accSrc));
  let rem = amt;
  for (const o of order) {
    const t = Math.min(o.get(), rem);
    if (t > 0) {
      o.take(t);
      rem -= t;
    }
    if (rem <= 1e-9) break;
  }
  flow(s, cat, -amt);
  return true;
}

/* ───────── valores ───────── */
export function bondYield(s: GameState, kind: Bond["kind"]) {
  if (kind === "pre") return (s.eco.selic + 1) / 100;
  if (kind === "ipca") return Math.max(0.02, (s.eco.selic - s.eco.infl) / 100 + 0.035);
  return s.eco.selic / 100;
}
export function bondValue(s: GameState, b: Bond) {
  if (b.kind === "selic" || b.kind === "deb") return b.acc;
  const rem = Math.max(0, (b.maturity - s.day) / 360);
  const f = Math.pow((1 + b.rate) / (1 + bondYield(s, b.kind)), rem * (b.kind === "ipca" ? 3.5 : 0.95));
  return b.acc * clamp(f, 0.5, 1.3);
}
export const propValue = (s: GameState, p: OwnedProp) => PROP[p.pid].base * s.eco.re[PROP[p.pid].district] * (1 + 0.05 * p.reno);
export function itemValue(s: GameState, it: OwnedItem) {
  const d = ITEM[it.iid];
  const yrs = (s.day - it.boughtDay) / 360;
  const f = d.dep >= 0 ? Math.max(0.1, Math.pow(1 - d.dep, yrs)) : Math.pow(1 - d.dep, yrs);
  return it.paid * f;
}
export function equipValue(s: GameState, b: Business) {
  const t = BIZ[b.type];
  let v = 0;
  for (let l = 0; l < b.equip; l++) v += t.start * 0.15 * Math.pow(1.8, l) * s.eco.pl * 0.6;
  return v;
}
export function unitCostOf(s: GameState, b: Business) {
  const t = BIZ[b.type];
  return t.cost * s.eco.pl * costMult(s, b.type) * (1 - 0.02 * b.equip);
}
export function bizFixed(s: GameState, b: Business) {
  const t = BIZ[b.type];
  const pl = s.eco.pl;
  const w = WAGE_LVL[b.wageLvl];
  const wages = b.staff * t.wage * pl * w.m;
  const rent = t.rent * DISTRICTS[b.district].rent * b.branches * pl * (1 + 0.25 * b.scope);
  const util = t.util * b.branches * pl;
  const base = wages + 0.5 * (rent + util);
  const opex = base * (LVL_COST[b.mkt] + 0.6 * LVL_COST[b.quality] + 0.5 * LVL_COST[b.training] + 0.3 * LVL_COST[b.equip]);
  return { wages, rent, util, opex, total: wages + rent + util + opex };
}
export function bizValue(s: GameState, b: Business) {
  const t = BIZ[b.type];
  const h = b.hist.slice(-6);
  const prof = h.length ? h.reduce((a, x) => a + x.profit, 0) / h.length : 0;
  const mult = t.mult * (0.8 + 0.2 * (1 + s.eco.sent)) * (1 + (b.brand - 50) / 250);
  const book = t.start * s.eco.pl * 0.45 * (1 + 0.8 * (b.branches - 1)) + equipValue(s, b) + t.start * s.eco.pl * 0.3 * SCOPES[b.scope].cost;
  const good = Math.max(book * 0.8, prof * 12 * mult);
  return good + Math.max(b.cash, b.cash < 0 ? b.cash : 0) + b.stock * unitCostOf(s, b);
}
export function bizProfit3(b: Business) {
  const h = b.hist.slice(-3);
  return h.length ? h.reduce((a, x) => a + x.profit, 0) / h.length : 0;
}
export function rivalStrength(s: GameState, type: BizType) {
  return Math.max(0.6, (s.rivals[type] ?? []).reduce((a, r) => a + r.strength, 0));
}
export function rivalValue(s: GameState, type: BizType, r: Rival) {
  return r.strength * BIZ[type].start * s.eco.pl * 2.2 * (0.6 + 0.4 * (r.health / 100)) * (0.85 + 0.15 * (1 + s.eco.sent));
}
export function macroMult(s: GameState, type: BizType) {
  const t = BIZ[type];
  const e = s.eco;
  let m = 1 + (t.g * (e.gdp - 2.4)) / 25 - (t.u * (e.unemp - 7.5)) / 30 + t.s * e.sent * 0.12 - (t.r * (e.selic - 9)) / 45 - (t.i * (e.infl - 4.5)) / 70;
  for (const ev of e.ev) m *= (ev.dem.all ?? 1) * (ev.dem[type] ?? 1);
  return clamp(m, 0.25, 2);
}
export function costMult(s: GameState, type: BizType) {
  let m = 1;
  for (const ev of s.eco.ev) m *= (ev.cost.all ?? 1) * (ev.cost[type] ?? 1);
  return m;
}

export function homeInfo(s: GameState) {
  if (s.home.kind === "rent") {
    const r = RENTAL[s.home.id];
    if (r) return { name: r.name, qol: r.qol, cost: r.rent * s.eco.pl, district: r.district as District, icon: r.icon, rent: true };
  }
  if (s.home.kind === "own") {
    const op = s.props.find((p) => p.pid === s.home.id);
    if (op) {
      const d = PROP[op.pid];
      return { name: d.name, qol: d.qol, cost: propValue(s, op) * 0.0008, district: d.district, icon: d.icon, rent: false };
    }
  }
  return { name: "Abrigo / Situação de rua", qol: 2, cost: 0, district: "res" as District, icon: "⛺", rent: false };
}
export function effTransport(s: GameState) {
  if (s.transport === "car" && !s.items.some((i) => i.uid === s.activeCar)) return "public";
  return s.transport;
}
export function luxScore(s: GameState) {
  let v = 0;
  for (const it of s.items) {
    const d = ITEM[it.iid];
    v += d.cat === "car" && it.uid !== s.activeCar ? d.qol * 0.4 : d.qol;
  }
  return clamp(v, 0, 100);
}
export function qolScore(s: GameState) {
  const h = homeInfo(s);
  const tr = TRANSPORTS[effTransport(s)];
  return Math.round(clamp(0.28 * h.qol + 0.12 * FOODS[s.food].qol + 0.08 * tr.qol + 0.14 * s.health + 0.18 * s.happiness + 0.2 * luxScore(s), 0, 100));
}

export function netWorth(s: GameState) {
  const liq = liquid(s);
  let stocks = 0;
  for (const id in s.portfolio) stocks += s.portfolio[id].qty * (s.mk.p[id] ?? 0);
  let bonds = 0;
  for (const b of s.bonds) bonds += bondValue(s, b);
  let props = 0;
  for (const p of s.props) props += propValue(s, p);
  let items = 0;
  for (const i of s.items) items += itemValue(s, i);
  let biz = 0;
  for (const b of s.biz) biz += bizValue(s, b);
  const loans = s.loans.reduce((t, l) => t + l.balance, 0);
  const cards = s.cards.reduce((t, c) => t + c.used, 0);
  const debts = loans + cards + s.debt;
  return { nw: liq + stocks + bonds + props + items + biz - debts, liq, stocks, bonds, props, items, biz, loans, cards, debt: s.debt, debts };
}
export function incomeEstimate(s: GameState) {
  const avg = s.income3.length ? s.income3.reduce((a, b) => a + b, 0) / s.income3.length : 0;
  const base = Math.max(avg, s.job?.salary ?? 0);
  const biz = s.biz.reduce((t, b) => t + Math.max(0, bizProfit3(b)), 0) * 0.5;
  return base + biz;
}

/* ───────── criação ───────── */
export function makeRival(type: BizType): Rival {
  const [a, b] = RIVAL_NAMES[type];
  return { id: uid("rv"), name: pick(a) + " " + pick(b), strength: rnd(0.6, 1.3), health: rnd(55, 90), age: 0 };
}

export function newGame(name: string): GameState {
  const s: GameState = {
    v: VERSION, name: name || "Jogador", day: 1, wallet: 650, accounts: [], primary: null, loans: [], cards: [], score: 450, dirty: 0, debt: 0,
    portfolio: {}, bonds: [],
    mk: { p: {}, fair: {}, h: {}, sec: {}, idx: [1000], reg: { bull: true, left: 90 }, div: {}, ret: {}, pend: {} },
    eco: { infl: 4.4, selic: 9.25, unemp: 7.8, gdp: 2.4, sent: 0.1, pl: 1, oil: 1, re: { fin: 1, com: 1, ind: 1, res: 1, nob: 1, tec: 1 }, ev: [], hist: [] },
    job: null, expMonths: 0, cooldown: 0, edu: 0, study: null, energy: 100, health: 70, happiness: 50, rep: 5, phil: 0, gigsToday: 0,
    home: { kind: "rent", id: "r_quarto" }, rentLate: 0, foodSkip: false, food: "basic", transport: "public",
    props: [], items: [], activeCar: null, biz: [], rivals: {}, payMethod: "cash", tier: 0, ach: {}, news: [], inbox: [], seq: 0,
    ledger: {}, lastLedger: {}, nwHist: [], nw: 650, divTotal: 0, income3: [], evCool: {},
    stats: { gigs: 0, maxNw: 0, bankrupt: 0, crises: 0, trades: 0, sold: 0 }, pos: { x: 480, y: 1200 }, won: false, created: Date.now(),
  };
  for (const a of ASSETS) {
    s.mk.p[a.id] = a.p0;
    s.mk.fair[a.id] = a.p0;
    s.mk.h[a.id] = [a.p0];
  }
  for (const sec of SECTORS) s.mk.sec[sec] = 0;
  for (const t of BIZ_IDS) s.rivals[t] = Array.from({ length: 5 }, () => makeRival(t));
  for (let i = 0; i < 180; i++) stepMarket(s);
  let infl = 4.4, selic = 9.25, un = 7.8, gdp = 2.4;
  for (let k = 12; k >= 1; k--) {
    infl += randn() * 0.15; selic += Math.round(randn() * 2) * 0.25; un += randn() * 0.15; gdp += randn() * 0.3;
    s.eco.hist.push({ d: 1 - 30 * k, infl: infl, selic, unemp: un, gdp, idx: s.mk.idx[Math.max(0, s.mk.idx.length - 1 - k * 15)] ?? 1000, sent: 0 });
  }
  s.eco.hist.push({ d: 1, infl: s.eco.infl, selic: s.eco.selic, unemp: s.eco.unemp, gdp: s.eco.gdp, idx: s.mk.idx[s.mk.idx.length - 1], sent: s.eco.sent });
  news(s, "Bem-vindo à cidade!", "Você tem R$ 650 no bolso, um quarto alugado e muita ambição. Faça bicos, abra uma conta e comece a construir seu império.", "info");
  note(s, "Bem-vindo ao IMPÉRIO CAPITALISTA! Comece fazendo bicos em Vida → Trabalho.", "info");
  return s;
}

/* ───────── mercado ───────── */
export function stepMarket(s: GameState) {
  const e = s.eco;
  const mk = s.mk;
  let evMkt = 0;
  const evSec: Record<string, number> = {};
  for (const ev of e.ev) {
    evMkt += ev.mkt / 100;
    for (const k in ev.sec) evSec[k] = (evSec[k] ?? 0) + ev.sec[k] / 100;
  }
  for (const sec of SECTORS) mk.sec[sec] = (mk.sec[sec] ?? 0) * 0.94 + randn() * 0.0009;
  const mkt = e.sent * 0.0004 + evMkt + randn() * 0.0072;
  mk.reg.left--;
  if (mk.reg.left <= 0) {
    mk.reg.bull = Math.random() < 0.55;
    mk.reg.left = rint(40, 180);
  }
  const cmk = (mk.reg.bull ? 0.0026 : -0.0024) + e.sent * 0.0006 + randn() * 0.012 + mkt * 0.4;
  const rets: Record<string, number> = {};
  let sum = 0;
  let n = 0;
  for (const a of ASSETS) {
    if (a.cls === "fund") continue;
    const g = a.cls === "crypto" ? (mk.reg.bull ? 0.0012 : -0.001) : a.drift / 360;
    mk.fair[a.id] *= 1 + g;
    const rev = (a.cls === "crypto" ? 0.0015 : 0.004) * Math.log(mk.fair[a.id] / mk.p[a.id]);
    let r: number;
    if (a.cls === "crypto") {
      r = a.beta * cmk + randn() * a.vol * 0.8 + (evSec.crypto ?? 0) + rev;
    } else {
      const macro = (a.sG * (e.gdp - 2.4) - a.sR * (e.selic - 9) - a.sI * (e.infl - 4.5)) * 0.00005;
      const secF = (mk.sec[a.sector] ?? 0) + (evSec[a.sector] ?? 0);
      r = a.drift / 360 + a.beta * mkt + secF + macro + randn() * a.vol * 0.65 + rev;
    }
    r += mk.pend[a.id] ?? 0;
    r = clamp(r, a.cls === "crypto" ? -0.4 : -0.25, a.cls === "crypto" ? 0.5 : 0.25);
    rets[a.id] = r;
    if (a.cls === "stock") {
      sum += r;
      n++;
    }
  }
  for (const a of ASSETS) {
    if (a.cls !== "fund") continue;
    let r = (a.fixed ?? 0) * (e.selic / 100 / 360) * 0.97 - (a.fee ?? 0) / 360;
    for (const c of a.comp ?? []) r += c.w * (rets[c.id] ?? 0);
    r += randn() * a.vol * 0.3;
    rets[a.id] = r;
  }
  for (const a of ASSETS) {
    const r = rets[a.id];
    mk.p[a.id] = Math.max(a.p0 * 0.002, mk.p[a.id] * (1 + r));
    mk.ret[a.id] = r;
    const h = mk.h[a.id];
    h.push(mk.p[a.id]);
    if (h.length > 300) h.shift();
  }
  mk.pend = {};
  mk.idx.push(mk.idx[mk.idx.length - 1] * (1 + sum / Math.max(1, n)));
  if (mk.idx.length > 300) mk.idx.shift();
}

function rateShock(s: GameState, delta: number) {
  if (!delta) return;
  for (const a of ASSETS) {
    if (a.cls === "stock" || a.cls === "reit") s.mk.pend[a.id] = (s.mk.pend[a.id] ?? 0) - a.sR * delta * 0.012;
  }
}

/* ───────── eventos ───────── */
function startEvent(s: GameState, def: EventDef) {
  const e = s.eco;
  const ev: ActiveEvent = {
    id: def.id, title: def.title, start: s.day, until: s.day + def.dur, dem: def.dem ?? {}, cost: def.cost ?? {}, mkt: def.mkt ?? 0, sec: {},
    eco: { gdp: def.eco?.gdp, infl: def.eco?.infl, unemp: def.eco?.unemp, sent: def.eco?.sent },
  };
  for (const k in def.sec ?? {}) ev.sec[k] = (def.sec as Record<string, [number, number]>)[k][1];
  e.ev.push(ev);
  s.evCool[def.id] = s.day + (def.cd ?? 200);
  const k = def.eco ?? {};
  e.gdp = clamp(e.gdp + (k.gdp ?? 0) * 0.6, -12, 10);
  e.infl = clamp(e.infl + (k.infl ?? 0) * 0.6, 0.5, 20);
  e.unemp = clamp(e.unemp + (k.unemp ?? 0) * 0.6, 3, 25);
  e.sent = clamp(e.sent + (k.sent ?? 0) * 0.6, -1, 1);
  if (k.sel) {
    const old = e.selic;
    e.selic = clamp(e.selic + k.sel, 2, 26);
    rateShock(s, e.selic - old);
  }
  for (const a of ASSETS) {
    if (a.cls === "fund") continue;
    let j = 0;
    if (def.jump) j += def.jump * (a.cls === "crypto" ? a.beta * 0.6 : a.beta);
    const sj = def.sec?.[a.sector as Sector];
    if (sj) j += sj[0];
    if (j) s.mk.pend[a.id] = (s.mk.pend[a.id] ?? 0) + j / 100;
  }
  if (def.re) for (const d of DISTRICT_IDS) e.re[d] *= 1 + (def.re / 100) * DISTRICTS[d].reBeta;
  if (def.special === "bull") s.mk.reg = { bull: true, left: def.dur };
  if (def.special === "bear") s.mk.reg = { bull: false, left: def.dur };
  if (def.special === "ma") {
    for (const t of [...BIZ_IDS].sort(() => Math.random() - 0.5).slice(0, 3)) mergeRivals(s, t);
  }
  news(s, def.title, def.text, def.kind);
  note(s, "📰 " + def.title, def.kind);
}

function mergeRivals(s: GameState, t: BizType) {
  const arr = s.rivals[t];
  if (arr.length < 3) return;
  const [a, b] = [...arr].sort(() => Math.random() - 0.5).slice(0, 2);
  const merged: Rival = { id: uid("rv"), name: a.name + " + " + b.name.split(" ")[0], strength: (a.strength + b.strength) * 0.88, health: (a.health + b.health) / 2, age: 0 };
  s.rivals[t] = arr.filter((r) => r !== a && r !== b).concat(merged);
  news(s, `Fusão no setor de ${BIZ[t].name.toLowerCase()}`, `${a.name} e ${b.name} se uniram, criando uma concorrente mais forte.`, "info");
}

function corpNews(s: GameState) {
  const a = pick(STOCKS);
  const r = Math.random();
  let ret: number;
  let title: string;
  let text: string;
  let kind: Kind;
  if (r < 0.3) { ret = rnd(0.04, 0.09); title = `${a.name} supera expectativas`; text = "Lucro do trimestre acima do previsto pelo mercado."; kind = "good"; }
  else if (r < 0.6) { ret = -rnd(0.04, 0.09); title = `${a.name} decepciona no balanço`; text = "Resultados abaixo do esperado pressionam as ações."; kind = "bad"; }
  else if (r < 0.72) { ret = rnd(0.08, 0.14); title = `${a.name} fecha grande contrato`; text = "Novo contrato bilionário melhora as perspectivas."; kind = "good"; }
  else if (r < 0.82) { ret = -rnd(0.12, 0.22); title = `Escândalo contábil na ${a.name}`; text = "Investigação sobre balanços derruba as ações."; kind = "bad"; }
  else if (r < 0.92) { ret = rnd(0.05, 0.1); title = `${a.name} anuncia recompra de ações`; text = "Empresa vai recomprar papéis no mercado."; kind = "good"; }
  else { ret = rnd(0.12, 0.2); title = `Oferta de aquisição pela ${a.name}`; text = "Rumores de fusão impulsionam os papéis."; kind = "good"; }
  s.mk.pend[a.id] = (s.mk.pend[a.id] ?? 0) + ret;
  s.mk.fair[a.id] *= 1 + ret * 0.4;
  news(s, title, text, kind);
  if (s.portfolio[a.id]) note(s, "📰 " + title, kind);
}

function eventsTick(s: GameState) {
  const e = s.eco;
  e.ev = e.ev.filter((ev) => {
    if (ev.until > s.day) return true;
    const def = EVENTS.find((d) => d.id === ev.id);
    news(s, `Fim: ${ev.title}`, "Os efeitos imediatos do evento se dissiparam.", "info");
    if (def?.crisis) {
      s.stats.crises++;
      if (s.nw > 0) unlock(s, "survivor");
    }
    return false;
  });
  if (e.ev.length < 3 && chance(1 / 40)) {
    const pool = EVENTS.filter((d) => s.day >= (d.minDay ?? 45) && (s.evCool[d.id] ?? 0) <= s.day && !e.ev.some((x) => x.id === d.id));
    if (pool.length) {
      const tot = pool.reduce((t, d) => t + d.w, 0);
      let r = Math.random() * tot;
      for (const d of pool) {
        r -= d.w;
        if (r <= 0) {
          startEvent(s, d);
          break;
        }
      }
    }
  }
  if (chance(1 / 11)) corpNews(s);
}

/* ───────── economia mensal ───────── */
function ecoMonth(s: GameState) {
  const e = s.eco;
  for (const ev of e.ev) {
    const k = ev.eco;
    e.gdp += (k.gdp ?? 0) * 0.12;
    e.infl += (k.infl ?? 0) * 0.12;
    e.unemp += (k.unemp ?? 0) * 0.12;
    e.sent += (k.sent ?? 0) * 0.12;
  }
  e.gdp = clamp(e.gdp + (2.4 - e.gdp) * 0.12 + randn() * 0.35, -12, 10);
  e.sent = clamp(e.sent + (0 - e.sent) * 0.1 + randn() * 0.07 + (e.gdp - 2.4) * 0.01, -1, 1);
  const uTarget = 7.5 - 0.55 * (e.gdp - 2.4);
  e.unemp = clamp(e.unemp + (uTarget - e.unemp) * 0.18 + randn() * 0.1, 3.2, 24);
  const iTarget = 4.2 + 0.25 * (e.gdp - 2.4);
  e.infl = clamp(e.infl + (iTarget - e.infl) * 0.15 + randn() * 0.13, 0.4, 20);
  const target = 4.5 + e.infl + 0.6 * (e.infl - 4) + 0.35 * (e.gdp - 2.4);
  const diff = target - e.selic;
  if (Math.abs(diff) >= 0.25 && chance(0.65)) {
    const dl = Math.round(clamp(diff, -0.75, 0.75) / 0.25) * 0.25;
    if (dl) {
      e.selic = clamp(e.selic + dl, 2, 26);
      rateShock(s, dl);
      news(s, dl > 0 ? `Copom eleva a Selic para ${e.selic.toFixed(2)}%` : `Copom reduz a Selic para ${e.selic.toFixed(2)}%`, dl > 0 ? "Juros mais altos encarecem o crédito e favorecem a renda fixa." : "Juros mais baixos estimulam crédito, imóveis e bolsa.", dl > 0 ? "bad" : "good");
    }
  }
  e.oil = clamp(e.oil * (1 + randn() * 0.04), 0.5, 2.5);
  for (const d of DISTRICT_IDS) {
    const g = 0.0035 + (e.infl / 1200) * 0.85 + ((e.gdp - 2.4) / 1200) * 0.5 - (((e.selic - 9) / 1200) * 0.4 * DISTRICTS[d].reBeta) + randn() * 0.0025;
    e.re[d] = Math.max(0.3, e.re[d] * (1 + g));
  }
  e.hist.push({ d: s.day, infl: e.infl, selic: e.selic, unemp: e.unemp, gdp: e.gdp, idx: s.mk.idx[s.mk.idx.length - 1], sent: e.sent });
  if (e.hist.length > 180) e.hist.shift();
}

function rivalsMonth(s: GameState) {
  for (const t of BIZ_IDS) {
    const macro = macroMult(s, t);
    let arr = s.rivals[t];
    for (const r of arr) {
      r.age++;
      r.strength = clamp(r.strength * (1 + randn() * 0.035 + (macro - 1) * 0.04), 0.25, 3.5);
      r.health = clamp(r.health + (macro - 1) * 14 + randn() * 4 + 0.6, 0, 100);
    }
    const dead = arr.filter((r) => r.health < 8 && chance(0.5));
    for (const r of dead) news(s, `${r.name} declara falência`, `A concorrente do setor de ${BIZ[t].name.toLowerCase()} fechou as portas.`, "info");
    arr = arr.filter((r) => !dead.includes(r));
    s.rivals[t] = arr;
    if (arr.length >= 4 && chance(0.03)) mergeRivals(s, t);
    if ((s.rivals[t].length < 5 && chance(0.22 + (macro > 1.05 ? 0.15 : 0))) || s.rivals[t].length < 3) s.rivals[t].push(makeRival(t));
  }
}

/* ───────── empresas ───────── */
export function bankruptBiz(s: GameState, b: Business) {
  s.biz = s.biz.filter((x) => x.id !== b.id);
  const wiped = s.loans.filter((l) => l.bizId === b.id);
  for (const l of wiped) s.score -= 50;
  s.loans = s.loans.filter((l) => l.bizId !== b.id);
  s.score = clamp(s.score - 40, 0, 1000);
  s.rep = clamp(s.rep - 8, 0, 100);
  s.stats.bankrupt++;
  unlock(s, "bankrupt");
  news(s, `${b.name} faliu!`, "Dias seguidos no vermelho levaram a empresa à falência. Ativos liquidados pelos credores.", "bad");
  note(s, `💥 ${b.name} faliu. Reputação e score de crédito afetados.`, "bad");
}

function bizDaily(s: GameState, b: Business) {
  const t = BIZ[b.type];
  const e = s.eco;
  const pl = e.pl;
  const sc = SCOPES[b.scope];
  const w = WAGE_LVL[b.wageLvl];
  const macro = macroMult(s, b.type);
  const fit = t.fit[b.district] ?? 1;
  const rv = rivalStrength(s, b.type) * sc.comp;
  const brandF = 0.25 + 1.25 * Math.pow(b.brand / 100, 0.8);
  const A = (1 + 0.22 * b.quality) * (1 + 0.16 * b.mkt) * brandF * Math.pow(b.priceMult, -t.el) * Math.pow(b.branches, 0.25);
  const share = A / (A + rv);
  const dow = s.day % 7;
  const wk = b.type === "restaurante" || b.type === "roupas" || b.type === "transporte" ? (dow >= 5 ? 0.25 : -0.07) : 0;
  const launch = s.day - b.founded < 45 ? 1.2 : 1;
  const reach = (1 - Math.pow(0.92, b.branches)) / 0.08;
  const demand = t.D * sc.d * reach * fit * macro * share * (0.92 + Math.random() * 0.16) * (1 + wk) * launch;
  const cap = b.staff * t.prod * (1 + 0.2 * b.equip) * (1 + 0.08 * b.training) * w.prod;
  const unitCost = unitCostOf(s, b);
  const pot0 = Math.max(b.avgServed, Math.min(cap, demand));
  if (b.autoStock && b.stock < pot0 * 4) {
    let units = pot0 * 10 - b.stock;
    if (units * unitCost > b.cash) units = Math.max(0, Math.floor(Math.max(0, b.cash) / unitCost * 100) / 100);
    if (units > 0) {
      b.stock += units;
      b.cash -= units * unitCost;
    }
  }
  const potential = Math.min(demand, cap);
  const served = Math.min(potential, b.stock);
  const stockOut = served < potential - 1e-9;
  const price = t.price * pl * b.priceMult;
  const rev = served * price;
  const cogs = served * unitCost;
  b.stock -= served;
  const fx = bizFixed(s, b);
  const admin = rev * 0.012;
  const dW = fx.wages / 30;
  const dR = (fx.rent + fx.util) / 30;
  const dO = fx.opex / 30 + admin;
  const interest = b.cash < 0 ? (-b.cash * 0.15) / 360 : 0;
  b.cash += rev - dW - dR - dO - interest;
  b.m.rev += rev;
  b.m.cogs += cogs;
  b.m.wages += dW;
  b.m.rent += dR;
  b.m.opex += dO;
  b.m.interest += interest;
  const profit = rev - cogs - dW - dR - dO - interest;
  b.daily.push(profit);
  if (b.daily.length > 60) b.daily.shift();
  b.lastServed = served;
  b.lastDemand = demand;
  b.lastShare = share;
  b.lastRev = rev;
  const fill = demand > 0 ? served / demand : 1;
  let db = 0.18 * (1 + 0.45 * b.mkt) + 0.05 * b.quality - 0.3 * Math.pow(b.brand / 100, 2);
  if (stockOut && b.stock < potential) db -= 0.25;
  else if (fill < 0.7) db -= 0.12;
  if (b.priceMult > 1.3) db -= 0.06;
  if (b.cash < 0) db -= 0.2;
  b.brand = clamp(b.brand + db, 0, 100);
  b.avgServed = b.avgServed * 0.92 + served * 0.08;
  if (b.cash < 0) {
    b.negDays++;
    if (b.negDays === 8) note(s, `⚠️ ${b.name} está no vermelho há 8 dias! Injete capital ou corte custos.`, "bad");
    if (b.negDays === 20) note(s, `🚨 ${b.name} corre risco iminente de falência!`, "bad");
    if (b.negDays >= 30) bankruptBiz(s, b);
  } else b.negDays = Math.max(0, b.negDays - 1);
}

/* ───────── diário ───────── */
function accrue(s: GameState) {
  const e = s.eco;
  for (const a of s.accounts) {
    if (a.balance <= 0) continue;
    const apr = Math.max(0.002, (e.selic * bankOf(a.bankId).sav) / 100);
    const i = a.balance * (Math.pow(1 + apr, 1 / 360) - 1);
    a.balance += i;
    a.interest += i;
    flow(s, "Rendimentos", i);
  }
  const dIn = Math.pow(1 + e.selic / 100, 1 / 360) - 1;
  const dInf = Math.pow(1 + e.infl / 100, 1 / 360) - 1;
  for (const b of s.bonds.slice()) {
    if (b.kind === "selic") b.acc *= 1 + dIn * 0.985;
    else if (b.kind === "ipca") b.acc *= (1 + dInf) * Math.pow(1 + b.rate, 1 / 360);
    else b.acc *= Math.pow(1 + b.rate, 1 / 360);
    if (b.kind !== "selic" && s.day >= b.maturity) redeemBond(s, b, true);
  }
}

export function bondTax(s: GameState, b: Bond, value: number) {
  const gain = Math.max(0, value - b.principal);
  return gain * (s.day - b.buyDay < 180 ? 0.225 : 0.15);
}
export function redeemBond(s: GameState, b: Bond, auto = false) {
  const val = bondValue(s, b);
  const tax = bondTax(s, b, val);
  const net = val - tax;
  s.bonds = s.bonds.filter((x) => x.id !== b.id);
  credit(s, net, "Resgate de renda fixa");
  flow(s, "Rendimentos", Math.max(0, val - b.principal - tax));
  if (auto) note(s, `✅ ${b.name} venceu: ${Math.round(net).toLocaleString("pt-BR")} creditados.`, "good");
  return net;
}

function cardsDaily(s: GameState) {
  for (const c of s.cards) {
    if (c.dueDay !== s.day) continue;
    if (c.billed <= 0.01) continue;
    const bank = bankOf(c.bankId);
    if (c.autoPay && debit(s, c.billed, "Fatura do cartão", c.bankId)) {
      c.used = Math.max(0, c.used - c.billed);
      c.billed = 0;
      note(s, `💳 Fatura do ${bank.short} paga automaticamente.`, "info");
    } else {
      const rate = bank.revolving + s.eco.selic / 1000;
      const interest = c.used * rate + c.billed * 0.02;
      c.used += interest;
      c.billed = 0;
      s.score = clamp(s.score - 22, 0, 1000);
      flow(s, "Juros do cartão", -interest);
      note(s, `🚨 Fatura do ${bank.short} NÃO paga! Juros do rotativo de ${(rate * 100).toFixed(1)}% a.m. aplicados.`, "bad");
    }
  }
}

function personalDaily(s: GameState) {
  const home = homeInfo(s);
  const tr = TRANSPORTS[effTransport(s)];
  s.energy = clamp(s.energy + 30 + home.qol * 0.12 + tr.en - (s.job ? 18 : 0) - (s.study ? 8 : 0), 0, 100);
  if (s.study) {
    s.study.left--;
    if (s.study.left <= 0) {
      const c = s.study.id;
      s.study = null;
      const lvl = c === "c_medio" ? 1 : c === "c_tec" ? 2 : c === "c_sup" ? 3 : 4;
      s.edu = Math.max(s.edu, lvl);
      news(s, "Curso concluído!", "Você completou seus estudos. Novas vagas e oportunidades foram liberadas.", "good");
      note(s, "🎓 Curso concluído! Novas vagas disponíveis.", "good");
    }
  }
  const f = FOODS[s.food];
  const tgtH = f.h + home.qol * 0.08 - (s.foodSkip ? 35 : 0) - (s.energy < 15 ? 8 : 0);
  s.health += (clamp(tgtH, 5, 100) - s.health) * 0.03;
  const dpen = s.debt > 0 ? 8 : 0;
  const tgtP = 22 + home.qol * 0.38 + luxScore(s) * 0.35 + f.hap + (s.job ? 6 : s.biz.length ? 4 : -6) + (s.health < 40 ? -10 : 0) - dpen;
  s.happiness += (clamp(tgtP, 5, 100) - s.happiness) * 0.04;
  s.health = clamp(s.health, 0, 100);
  s.happiness = clamp(s.happiness, 0, 100);
  if (chance(1 / 32)) lifeEvent(s);
}

function lifeEvent(s: GameState) {
  const pl = s.eco.pl;
  const r = Math.random();
  if (r < 0.28) {
    if (chance(1.4 - s.health / 100)) {
      const c = Math.round(rnd(200, 2200) * pl);
      if (debit(s, c, "Saúde")) note(s, `🏥 Despesa médica inesperada: -R$ ${c.toLocaleString("pt-BR")}.`, "bad");
      else { s.debt += c; note(s, `🏥 Despesa médica de R$ ${c.toLocaleString("pt-BR")} sem saldo: virou dívida.`, "bad"); }
    }
  } else if (r < 0.45) {
    if (s.wallet > 1500) {
      const loss = Math.round(s.wallet * rnd(0.3, 0.6));
      s.wallet -= loss;
      note(s, `🥷 Você foi furtado! Perdeu R$ ${loss.toLocaleString("pt-BR")} em dinheiro vivo. Guarde seu dinheiro em um banco.`, "bad");
    }
  } else if (r < 0.6) {
    if (s.items.some((i) => ITEM[i.iid].cat === "car")) {
      const c = Math.round(rnd(300, 3000) * pl);
      if (debit(s, c, "Carro")) note(s, `🔧 Seu carro quebrou: conserto de R$ ${c.toLocaleString("pt-BR")}.`, "bad");
    }
  } else if (r < 0.78) {
    if (s.job) {
      const c = Math.round(rnd(300, 1500) * pl);
      credit(s, c, "Bônus");
      note(s, `🎁 Bônus de desempenho no trabalho: +R$ ${c.toLocaleString("pt-BR")}.`, "good");
    }
  } else if (r < 0.9) {
    const c = Math.round(rnd(100, 500) * pl);
    credit(s, c, "Presentes");
    note(s, `💌 Familiares enviaram um presente: +R$ ${c.toLocaleString("pt-BR")}.`, "good");
  } else {
    s.happiness = clamp(s.happiness + 6, 0, 100);
    note(s, "🎉 Um dia incrível! Sua felicidade aumentou.", "good");
  }
}

/* ───────── tick principal ───────── */
export function tick(s: GameState) {
  s.day++;
  const e = s.eco;
  e.pl *= 1 + (Math.pow(1 + e.infl / 100, 1 / 360) - 1);
  eventsTick(s);
  stepMarket(s);
  accrue(s);
  cardsDaily(s);
  for (const b of s.biz.slice()) bizDaily(s, b);
  personalDaily(s);
  if (s.dirty > 0) s.dirty--;
  s.gigsToday = 0;
  if (s.day % 30 === 0) monthEnd(s);
  const nw = netWorth(s);
  s.nw = nw.nw;
  if (s.nw > s.stats.maxNw) s.stats.maxNw = s.nw;
  if (s.day % 3 === 0) {
    checkTier(s, nw.stocks + nw.bonds);
    for (const a of ACHIEVEMENTS) if (!s.ach[a.id] && a.check && a.check(s)) unlock(s, a.id);
  }
  if (!s.won && s.nw >= 1e9) {
    s.won = true;
    news(s, "🌍 VOCÊ É BILIONÁRIO!", "Do absoluto zero ao topo do mundo financeiro. Você construiu um verdadeiro império!", "good");
    note(s, "🌍 VOCÊ SE TORNOU BILIONÁRIO! Parabéns, magnata!", "good");
  }
}

export function checkTier(s: GameState, invested: number) {
  for (let t = s.tier + 1; t < TIERS.length; t++) {
    if (tierReached(s, t, invested)) {
      s.tier = t;
      news(s, `Nova fase: ${TIERS[t].name}`, TIERS[t].unlock, "good");
      note(s, `${TIERS[t].icon} Nova fase: ${TIERS[t].name}! Novas oportunidades liberadas.`, "good");
    } else break;
  }
}

/* ───────── fechamento mensal ───────── */
function bill(s: GameState, amt: number, cat: string): boolean {
  if (amt <= 0) return true;
  if (debit(s, amt, cat, s.primary ?? undefined)) return true;
  s.debt += amt;
  return false;
}

export function seizeLoan(s: GameState, loan: GameState["loans"][number]) {
  s.loans = s.loans.filter((l) => l.id !== loan.id);
  s.score = clamp(s.score - 120, 0, 1000);
  s.rep = clamp(s.rep - 5, 0, 100);
  s.dirty = 180;
  if (loan.collateral?.type === "prop") {
    const p = s.props.find((x) => x.pid === loan.collateral!.id);
    if (p) {
      s.props = s.props.filter((x) => x !== p);
      if (s.home.kind === "own" && s.home.id === p.pid) s.home = { kind: "street", id: "" };
    }
    news(s, "Imóvel retomado pelo banco", `Parcelas atrasadas: o banco executou a garantia do financiamento.`, "bad");
  } else if (loan.collateral?.type === "item") {
    s.items = s.items.filter((x) => x.uid !== loan.collateral!.id);
    if (s.activeCar === loan.collateral.id) s.activeCar = null;
    news(s, "Veículo apreendido", "Parcelas atrasadas: o banco apreendeu o bem financiado.", "bad");
  } else {
    s.debt += loan.balance;
    news(s, "Empréstimo em cobrança", "O saldo devedor foi enviado para cobrança. Você está com o nome sujo.", "bad");
  }
  note(s, "🚨 Inadimplência: bem tomado / nome sujo por 6 meses.", "bad");
}

function monthEnd(s: GameState) {
  const e = s.eco;
  const pl = e.pl;
  const mIdx = ((s.day / 30 - 1) % 12 + 12) % 12;
  /* salário */
  if (s.job) {
    const j = s.job;
    credit(s, j.salary, "Salário");
    j.months++;
    s.expMonths++;
    j.perf += ((s.health + s.happiness + Math.max(40, s.energy)) / 3 - j.perf) * 0.25;
    if (mIdx === 11) {
      credit(s, j.salary, "13º salário");
      note(s, `🎄 13º salário recebido: +R$ ${Math.round(j.salary).toLocaleString("pt-BR")}.`, "good");
    }
    if (j.months % 12 === 0) {
      const raise = Math.max(e.infl / 100, 0) + (j.perf > 60 ? 0.04 : j.perf > 45 ? 0.015 : 0);
      j.salary *= 1 + raise;
      note(s, `📈 Reajuste anual: seu salário subiu ${(raise * 100).toFixed(1)}%.`, "good");
    }
    const layoffP = 0.004 + Math.max(0, e.unemp - 8) * 0.0035 + (j.perf < 35 ? 0.03 : 0);
    if (chance(layoffP)) {
      news(s, "Você foi demitido", "Cortes na empresa afetaram sua vaga. Procure um novo emprego.", "bad");
      note(s, "📉 Você foi demitido! Procure um novo emprego.", "bad");
      s.job = null;
    }
  }
  /* imóveis */
  for (const p of s.props) {
    const d = PROP[p.pid];
    const v = propValue(s, p);
    const living = s.home.kind === "own" && s.home.id === p.pid;
    if (p.rented && !living) {
      p.vacant = chance(0.08 + Math.max(0, e.unemp - 9) * 0.01);
      if (!p.vacant) credit(s, v * d.rentY, "Aluguéis recebidos");
    }
    bill(s, v * 0.0008, "Impostos e manutenção de imóveis");
  }
  /* moradia, comida, transporte */
  const h = homeInfo(s);
  if (s.home.kind === "rent") {
    if (!bill(s, h.cost, "Moradia")) {
      s.rentLate++;
      note(s, "🏠 Aluguel atrasado! Risco de despejo.", "bad");
      if (s.rentLate >= 2) {
        s.home = { kind: "street", id: "" };
        s.rentLate = 0;
        news(s, "Despejado!", "Dois aluguéis atrasados: você perdeu a moradia e foi para um abrigo.", "bad");
      }
    } else s.rentLate = 0;
  } else if (s.home.kind === "own") bill(s, h.cost, "Moradia");
  const f = FOODS[s.food];
  s.foodSkip = !bill(s, f.cost * pl, "Alimentação");
  const tk = effTransport(s);
  if (tk !== "car") bill(s, TRANSPORTS[tk].cost * pl, "Transporte");
  for (const it of s.items) {
    const d = ITEM[it.iid];
    if (d.up > 0) {
      const f2 = d.cat === "car" && (it.uid !== s.activeCar || tk !== "car") ? (it.uid === s.activeCar ? 1 : 0.4) : 1;
      bill(s, d.up * pl * f2, d.cat === "car" ? "Transporte" : "Manutenção de bens");
    }
  }
  /* empréstimos */
  for (const loan of s.loans.slice()) {
    const interest = loan.balance * loan.rate;
    const pay = Math.min(loan.payment, loan.balance + interest);
    let ok = false;
    if (loan.bizId) {
      const b = s.biz.find((x) => x.id === loan.bizId);
      if (b && b.cash >= pay) {
        b.cash -= pay;
        b.m.interest += interest;
        ok = true;
      }
    }
    if (!ok) ok = debit(s, pay, "Parcelas de empréstimos", loan.bankId);
    if (ok) {
      loan.balance = Math.max(0, loan.balance + interest - pay);
      loan.paid++;
      loan.late = 0;
      if (loan.balance < 1 || loan.paid >= loan.term) {
        s.loans = s.loans.filter((l) => l.id !== loan.id);
        unlock(s, "loanpaid");
        note(s, `✅ Empréstimo "${loan.label}" quitado!`, "good");
      }
    } else {
      loan.late++;
      loan.balance += interest + pay * 0.02;
      s.score = clamp(s.score - 20, 0, 1000);
      note(s, `🚨 Parcela atrasada: ${loan.label} (${loan.late}x).`, "bad");
      if (loan.late >= 3) seizeLoan(s, loan);
    }
  }
  /* cartões e tarifas */
  for (const c of s.cards) {
    const bank = bankOf(c.bankId);
    c.used += bank.cardFee / 12;
    c.billed = c.used;
    c.dueDay = s.day + 10;
  }
  for (const a of s.accounts) {
    const bank = bankOf(a.bankId);
    if (bank.fee > 0 && a.balance < bank.feeWaive) {
      const f2 = Math.min(bank.fee, Math.max(0, a.balance));
      a.balance -= f2;
      flow(s, "Tarifas bancárias", -f2);
    }
  }
  /* dívidas */
  if (s.debt > 0) {
    s.debt *= 1.05;
    const pay = Math.min(s.debt, liquid(s) * 0.6);
    if (pay > 1 && debit(s, pay, "Pagamento de dívidas", s.primary ?? undefined)) s.debt -= pay;
    if (s.debt < 1) s.debt = 0;
  }
  /* dividendos */
  const quarter = (mIdx + 1) % 3 === 0;
  for (const id in s.portfolio) {
    const a = ASSET[id];
    const pos = s.portfolio[id];
    let div = 0;
    if (a.cls === "reit") div = pos.qty * s.mk.p[id] * (a.yld / 12) * rnd(0.85, 1.15);
    else if (a.cls === "stock" && quarter && a.yld > 0) div = pos.qty * s.mk.p[id] * (a.yld / 4) * rnd(0.7, 1.3) * (1 + clamp((e.gdp - 2.4) / 20, -0.3, 0.2));
    if (div > 0) {
      credit(s, div, "Dividendos");
      s.divTotal += div;
      s.mk.div[id] = (s.mk.div[id] ?? 0) + div;
    }
  }
  /* debêntures: calote */
  for (const b of s.bonds.slice()) {
    if (b.kind === "deb" && chance(e.gdp < 0 ? 0.012 : 0.002)) {
      s.bonds = s.bonds.filter((x) => x.id !== b.id);
      news(s, `${b.issuer ?? "Emissora"} dá calote em debêntures`, "Investidores perdem todo o valor investido no título.", "bad");
      note(s, `💥 Calote! Você perdeu o investimento em ${b.name}.`, "bad");
    }
  }
  /* empresas */
  let draws = 0;
  for (const b of s.biz.slice()) {
    const m = b.m;
    const pre = m.rev - m.cogs - m.wages - m.rent - m.opex - m.interest;
    const tax = pre > 0 ? pre * 0.15 : 0;
    b.cash -= tax;
    m.tax = tax;
    const profit = pre - tax;
    b.hist.push({ rev: m.rev, profit, cogs: m.cogs, wages: m.wages });
    if (b.hist.length > 36) b.hist.shift();
    if (profit > 0) unlock(s, "profit");
    b.m = { rev: 0, cogs: 0, wages: 0, rent: 0, opex: 0, tax: 0, interest: 0 };
    if (b.autoDraw) {
      const fx = bizFixed(s, b);
      const reserve = fx.total * 2.5 + b.stock * unitCostOf(s, b) * 0.2;
      const ex = (b.cash - reserve) * 0.6;
      if (ex > 100) {
        b.cash -= ex;
        b.drawn += ex;
        draws += ex;
        credit(s, ex, "Retiradas de empresas");
      }
    }
  }
  /* economia e concorrentes */
  ecoMonth(s);
  rivalsMonth(s);
  /* score, reputação */
  scoreMonth(s);
  repMonth(s);
  /* estudos / saldo */
  s.phil *= 0.96;
  const incomeKeys = ["Bicos", "Salário", "13º salário", "Aluguéis recebidos", "Dividendos", "Rendimentos", "Retiradas de empresas", "Bônus"];
  const income = incomeKeys.reduce((t, k) => t + (s.ledger[k] ?? 0), 0);
  s.income3.push(income);
  if (s.income3.length > 3) s.income3.shift();
  s.lastLedger = s.ledger;
  s.ledger = {};
  s.nwHist.push({ d: s.day, nw: s.nw });
  if (s.nwHist.length > 240) s.nwHist.shift();
  void draws;
  const exp = Object.values(s.lastLedger).filter((v) => v < 0).reduce((a, b) => a + b, 0);
  note(s, `📅 Fechamento do mês: entradas R$ ${Math.round(Object.values(s.lastLedger).filter((v) => v > 0).reduce((a, b) => a + b, 0)).toLocaleString("pt-BR")} · saídas R$ ${Math.round(-exp).toLocaleString("pt-BR")}`, "info");
}

function scoreMonth(s: GameState) {
  let d = 1;
  const lim = s.cards.reduce((t, c) => t + c.limit, 0);
  const used = s.cards.reduce((t, c) => t + c.used, 0);
  if (lim > 0) {
    const u = used / lim;
    d += u < 0.3 ? 4 : u > 0.8 ? -6 : 0;
  }
  d += Math.min(9, s.loans.filter((l) => l.late === 0).length * 3);
  if (s.debt > 0) d -= 10;
  if (s.accounts.length && liquid(s) > 1000) d += 2;
  if (s.dirty > 0) d -= 5;
  if (s.job) d += 1;
  s.score = clamp(s.score + d, 0, 1000);
}

function repMonth(s: GameState) {
  const itemRep = Math.min(70, s.items.reduce((t, i) => t + ITEM[i.iid].rep, 0));
  const propRep = Math.min(40, s.props.reduce((t, p) => t + PROP[p.pid].rep, 0));
  const bizRep = Math.min(35, s.biz.reduce((t, b) => t + (bizProfit3(b) > 0 ? 4 : 0) + b.brand / 25, 0));
  const target = clamp(5 + itemRep * 0.5 + propRep * 0.4 + bizRep + Math.min(25, s.phil) + (s.job ? 3 : 0) - (s.dirty > 0 ? 15 : 0) - (s.debt > 0 ? 5 : 0), 0, 100);
  s.rep = clamp(s.rep + (target - s.rep) * 0.2, 0, 100);
}

/* ───────── migração / carregamento ───────── */
export function hydrate(raw: unknown): GameState | null {
  try {
    const s = raw as GameState;
    if (!s || typeof s !== "object" || !s.mk || !s.eco || s.v !== VERSION) return null;
    return s;
  } catch {
    return null;
  }
}

export { JOB, JOBS };
