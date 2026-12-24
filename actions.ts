import type { Business, GameState, Loan, BizType, District } from "./types";
import {
  ASSET, BANKS, BIZ, BOND_KINDS, COURSES, DISTRICTS, GIGS, ITEM, JOB, PROP, RENTAL, SCOPES, bankOf, type BankDef, type JobDef,
} from "./data";
import {
  bizFixed, bizValue, bondValue, bondYield, credit, debit, flow, incomeEstimate, liquid, netWorth, note, news, primaryAcc, propValue, redeemBond,
  rivalValue, unlock, unitCostOf, itemValue, bondTax, checkTier,
} from "./engine";
import { aprToMonthly, clamp, money, pick, pmt, rnd, uid } from "./util";

export type Res = { ok: boolean; msg: string };
export type Pay = { m: "cash" } | { m: "card"; bank: string } | { m: "fin"; bank: string; months: number; down: number };
const ok = (msg = ""): Res => ({ ok: true, msg });
const no = (msg: string): Res => ({ ok: false, msg });

/* ───────── BANCO ───────── */
export function openAccount(s: GameState, bankId: string): Res {
  const b = bankOf(bankId);
  if (s.accounts.some((a) => a.bankId === bankId)) return no("Você já tem conta neste banco.");
  if (s.tier < b.minTier) return no("Este banco ainda não está disponível para o seu perfil.");
  if (s.nw < b.minNW) return no(`Exige patrimônio mínimo de ${money(b.minNW)}.`);
  if (b.openMin > 0 && liquid(s) < b.openMin) return no(`Depósito mínimo de abertura: ${money(b.openMin)}.`);
  if (s.dirty > 0 && b.id !== "povo") return no("Seu nome está sujo. Só o Banco do Povo aceita abrir conta.");
  if (b.openMin > 0) debit(s, b.openMin, "Depósito de abertura de conta", "wallet");
  s.accounts.push({ bankId, balance: b.openMin, opened: s.day, interest: 0 });
  if (!s.primary) s.primary = bankId;
  note(s, `🏦 Conta aberta no ${b.name}.`, "good");
  return ok(`Conta aberta no ${b.name}!`);
}
export function setPrimary(s: GameState, bankId: string): Res {
  if (!s.accounts.some((a) => a.bankId === bankId)) return no("Sem conta neste banco.");
  s.primary = bankId;
  return ok("Conta principal definida. Salário e rendimentos cairão aqui.");
}
export function deposit(s: GameState, bankId: string, amt: number): Res {
  const a = s.accounts.find((x) => x.bankId === bankId);
  if (!a) return no("Abra uma conta primeiro.");
  if (!(amt > 0)) return no("Informe um valor.");
  if (s.wallet + 1e-6 < amt) return no("Dinheiro insuficiente na carteira.");
  s.wallet -= amt;
  a.balance += amt;
  return ok(`${money(amt)} depositados.`);
}
export function withdraw(s: GameState, bankId: string, amt: number): Res {
  const a = s.accounts.find((x) => x.bankId === bankId);
  if (!a) return no("Conta inexistente.");
  if (!(amt > 0)) return no("Informe um valor.");
  if (a.balance + 1e-6 < amt) return no("Saldo insuficiente.");
  a.balance -= amt;
  s.wallet += amt;
  return ok(`${money(amt)} sacados.`);
}
export function transfer(s: GameState, from: string, to: string, amt: number): Res {
  if (from === to) return no("Escolha contas diferentes.");
  if (!(amt > 0)) return no("Informe um valor.");
  const src = from === "wallet" ? null : s.accounts.find((a) => a.bankId === from);
  const dst = to === "wallet" ? null : s.accounts.find((a) => a.bankId === to);
  if (from !== "wallet" && !src) return no("Conta de origem inválida.");
  if (to !== "wallet" && !dst) return no("Conta de destino inválida.");
  const fee = src && dst ? bankOf(from).xfer : 0;
  const have = src ? src.balance : s.wallet;
  if (have + 1e-6 < amt + fee) return no("Saldo insuficiente (considerando tarifa).");
  if (src) src.balance -= amt + fee;
  else s.wallet -= amt;
  if (dst) dst.balance += amt;
  else s.wallet += amt;
  if (fee) flow(s, "Tarifas bancárias", -fee);
  return ok(`Transferência de ${money(amt)} concluída${fee ? ` (tarifa ${money(fee)})` : ""}.`);
}

export function loanApr(s: GameState, bank: BankDef, kind: Loan["kind"]) {
  const spread = kind === "imobiliario" ? bank.mortSpread : kind === "empresarial" ? bank.bizSpread : bank.spread;
  const risk = Math.max(0, (700 - s.score) / 100) * (kind === "pessoal" ? 0.025 : 0.012);
  return s.eco.selic / 100 + spread + risk + (kind === "veiculo" ? 0.03 : 0);
}
export const LOAN_MAX_TERM: Record<Loan["kind"], number> = { pessoal: 60, veiculo: 60, imobiliario: 360, empresarial: 120 };
export const LOAN_NAMES: Record<Loan["kind"], string> = { pessoal: "Empréstimo pessoal", veiculo: "Financiamento de veículo", imobiliario: "Financiamento imobiliário", empresarial: "Crédito empresarial" };

export interface Offer { ok: boolean; msg: string; bankId: string; kind: Loan["kind"]; amount: number; months: number; apr: number; rate: number; payment: number; total: number; maxAmount: number }
export function loanOffer(s: GameState, bankId: string, kind: Loan["kind"], amount: number, months: number): Offer {
  const bank = bankOf(bankId);
  const apr = loanApr(s, bank, kind);
  const rate = aprToMonthly(apr);
  months = clamp(Math.round(months), kind === "pessoal" ? 3 : 6, LOAN_MAX_TERM[kind]);
  const payment = pmt(amount, rate, months);
  const base = { bankId, kind, amount, months, apr, rate, payment, total: payment * months, maxAmount: 0 };
  const income = incomeEstimate(s);
  const outstanding = s.loans.reduce((t, l) => t + l.payment * (l.bizId ? 0.5 : 1), 0);
  const nw = Math.max(0, s.nw);
  const secured = kind === "imobiliario" || kind === "veiculo";
  const capPay = (secured || kind === "empresarial" ? 0.5 : 0.4) * income + (kind === "empresarial" ? 0.03 : secured ? 0.02 : 0.01) * nw - outstanding;
  const maxAmt = Math.max(0, kind === "pessoal" ? Math.min(bank.loanMult * income + 0.25 * nw, (capPay * (1 - Math.pow(1 + rate, -months))) / rate) : (capPay * (1 - Math.pow(1 + rate, -months))) / rate);
  base.maxAmount = maxAmt;
  const fail = (msg: string): Offer => ({ ...base, ok: false, msg });
  if (!s.accounts.some((a) => a.bankId === bankId)) return fail("Abra uma conta neste banco antes de pedir crédito.");
  const minTier = kind === "pessoal" ? 1 : kind === "empresarial" ? 3 : 2;
  if (s.tier < minTier) return fail("Crédito deste tipo ainda não disponível para o seu estágio.");
  if (s.dirty > 0) return fail("Seu nome está sujo. Crédito negado.");
  if (s.score < bank.minScore - (secured ? 40 : 0)) return fail(`Score insuficiente: este banco exige ${bank.minScore - (secured ? 40 : 0)}.`);
  if (!(amount > 0)) return fail("Informe um valor.");
  if (amount > maxAmt + 1) return fail(`Valor acima do limite aprovado (${money(maxAmt)}). Sua renda e patrimônio não comportam essa parcela.`);
  return { ...base, ok: true, msg: "Crédito pré-aprovado." };
}
export function createLoan(s: GameState, o: Offer, label: string, extra: { bizId?: string; collateral?: Loan["collateral"] } = {}): Loan {
  const l: Loan = {
    id: uid("ln"), bankId: o.bankId, kind: o.kind, label, principal: o.amount, balance: o.amount, rate: o.rate, apr: o.apr, term: o.months, paid: 0,
    payment: o.payment, late: 0, start: s.day, bizId: extra.bizId, collateral: extra.collateral,
  };
  s.loans.push(l);
  return l;
}
export function takeLoan(s: GameState, bankId: string, kind: Loan["kind"], amount: number, months: number, bizId?: string): Res {
  if (kind === "imobiliario" || kind === "veiculo") return no("Financiamentos são feitos na compra do bem.");
  const o = loanOffer(s, bankId, kind, amount, months);
  if (!o.ok) return no(o.msg);
  if (kind === "empresarial") {
    const b = s.biz.find((x) => x.id === bizId);
    if (!b) return no("Selecione uma empresa.");
    b.cash += amount;
    createLoan(s, o, `Crédito ${b.name}`, { bizId });
  } else {
    const acc = s.accounts.find((a) => a.bankId === bankId)!;
    acc.balance += amount;
    flow(s, "Empréstimos", amount);
    createLoan(s, o, LOAN_NAMES[kind]);
  }
  return ok(`Crédito de ${money(amount)} aprovado! Parcela de ${money(o.payment)} por ${o.months} meses.`);
}
export function payLoan(s: GameState, loanId: string, amount: number): Res {
  const l = s.loans.find((x) => x.id === loanId);
  if (!l) return no("Empréstimo não encontrado.");
  const amt = Math.min(amount, l.balance);
  if (!(amt > 0)) return no("Informe um valor.");
  if (!debit(s, amt, "Amortização de empréstimos", l.bankId)) return no("Saldo insuficiente.");
  l.balance -= amt;
  if (l.balance < 1) {
    s.loans = s.loans.filter((x) => x.id !== l.id);
    unlock(s, "loanpaid");
    return ok("Empréstimo quitado! Seu score agradece.");
  }
  s.score = clamp(s.score + 2, 0, 1000);
  return ok(`${money(amt)} amortizados.`);
}
export function requestCard(s: GameState, bankId: string): Res {
  const bank = bankOf(bankId);
  if (s.cards.some((c) => c.bankId === bankId)) return no("Você já tem um cartão deste banco.");
  if (!s.accounts.some((a) => a.bankId === bankId)) return no("Abra uma conta neste banco primeiro.");
  if (s.tier < 1) return no("Cartões exigem um estágio mais avançado.");
  if (s.dirty > 0) return no("Nome sujo: cartão negado.");
  if (s.score < bank.cardScore) return no(`Score insuficiente: o banco exige ${bank.cardScore}.`);
  const income = incomeEstimate(s);
  if (income < 800 && s.nw < 20000) return no("Renda comprovada insuficiente.");
  const limit = Math.round(Math.max(500, bank.cardMult * income + 0.05 * Math.max(0, s.nw)) / 100) * 100;
  s.cards.push({ bankId, limit, used: 0, billed: 0, dueDay: 0, autoPay: true, opened: s.day });
  return ok(`Cartão ${bank.short} aprovado com limite de ${money(limit)}.`);
}
export function payCard(s: GameState, bankId: string, amount: number): Res {
  const c = s.cards.find((x) => x.bankId === bankId);
  if (!c) return no("Cartão inexistente.");
  const amt = Math.min(amount, c.used);
  if (!(amt > 0)) return no("Nada a pagar.");
  if (!debit(s, amt, "Fatura do cartão", bankId)) return no("Saldo insuficiente.");
  c.used -= amt;
  c.billed = Math.max(0, c.billed - amt);
  return ok(`${money(amt)} pagos no cartão.`);
}
export function raiseLimit(s: GameState, bankId: string): Res {
  const c = s.cards.find((x) => x.bankId === bankId);
  if (!c) return no("Cartão inexistente.");
  const bank = bankOf(bankId);
  const newLim = Math.round(Math.max(500, bank.cardMult * incomeEstimate(s) + 0.05 * Math.max(0, s.nw)) / 100) * 100;
  if (newLim <= c.limit * 1.05) return no("Sem aumento de limite disponível no momento.");
  c.limit = newLim;
  return ok(`Novo limite: ${money(newLim)}.`);
}

/* ───────── PAGAMENTOS GENÉRICOS ───────── */
function tryPay(s: GameState, price: number, pay: Pay, cat: string, loanKind: Loan["kind"], label: string, collateral?: Loan["collateral"]): Res & { loanId?: string } {
  if (pay.m === "cash") {
    if (!debit(s, price, cat)) return no(`Saldo insuficiente: faltam ${money(price - liquid(s))}.`);
    return ok();
  }
  if (pay.m === "card") {
    const c = s.cards.find((x) => x.bankId === pay.bank);
    if (!c) return no("Cartão inexistente.");
    if (c.limit - c.used < price) return no(`Limite insuficiente no cartão (disponível ${money(c.limit - c.used)}).`);
    c.used += price;
    flow(s, cat, -price);
    return ok();
  }
  const minDown = loanKind === "imobiliario" ? 0.2 : 0.1;
  if (pay.down < price * minDown - 1) return no(`Entrada mínima de ${minDown * 100}% (${money(price * minDown)}).`);
  if (pay.down >= price) return no("Entrada maior que o preço: pague à vista.");
  if (liquid(s) + 1e-6 < pay.down) return no("Saldo insuficiente para a entrada.");
  const amount = price - pay.down;
  const o = loanOffer(s, pay.bank, loanKind, amount, pay.months);
  if (!o.ok) return no(o.msg);
  debit(s, pay.down, cat);
  const loan = createLoan(s, o, label, { collateral });
  flow(s, cat, -amount);
  return { ok: true, msg: "", loanId: loan.id };
}

/* ───────── MERCADO ───────── */
const feeOf = (cls: string) => (cls === "crypto" ? 0.003 : cls === "fund" ? 0 : 0.001);
const taxOf = (cls: string) => (cls === "reit" ? 0.2 : 0.15);
export function impactOf(s: GameState, id: string, value: number) {
  return Math.min(0.15, (value / (ASSET[id].liq * s.eco.pl)) * 0.5);
}
export function buyAsset(s: GameState, id: string, value: number): Res {
  const a = ASSET[id];
  if (!a) return no("Ativo inexistente.");
  if (s.tier < a.minTier) return no("Este ativo ainda não está liberado para o seu estágio.");
  if (!(value >= 10)) return no("Valor mínimo de R$ 10.");
  if (!debit(s, value, "Investimentos")) return no("Saldo insuficiente.");
  const fee = feeOf(a.cls);
  const imp = impactOf(s, id, value);
  const px = s.mk.p[id] * (1 + imp);
  const qty = (value * (1 - fee)) / px;
  const pos = s.portfolio[id] ?? { qty: 0, cost: 0 };
  pos.qty += qty;
  pos.cost += value;
  s.portfolio[id] = pos;
  s.mk.p[id] *= 1 + imp * 0.4;
  s.stats.trades++;
  return ok(`Comprou ${qty.toLocaleString("pt-BR", { maximumFractionDigits: 4 })} ${id} por ${money(value)}${imp > 0.002 ? ` (impacto de mercado ${(imp * 100).toFixed(1)}%)` : ""}.`);
}
export function sellAsset(s: GameState, id: string, qty: number): Res {
  const a = ASSET[id];
  const pos = s.portfolio[id];
  if (!pos || pos.qty <= 0) return no("Você não possui este ativo.");
  qty = Math.min(qty, pos.qty);
  if (!(qty > 0)) return no("Informe uma quantidade.");
  const px0 = s.mk.p[id];
  const imp = impactOf(s, id, qty * px0);
  const px = px0 * (1 - imp);
  const gross = qty * px;
  const fee = gross * feeOf(a.cls);
  const costPart = pos.cost * (qty / pos.qty);
  const gain = gross - fee - costPart;
  const tax = Math.max(0, gain) * taxOf(a.cls);
  const net = gross - fee - tax;
  credit(s, net, "Venda de ativos");
  pos.qty -= qty;
  pos.cost -= costPart;
  if (pos.qty < 1e-9) delete s.portfolio[id];
  s.mk.p[id] *= 1 - imp * 0.4;
  s.stats.trades++;
  return ok(`Vendeu ${id}: líquido ${money(net)} (${gain >= 0 ? "lucro" : "prejuízo"} ${money(gain)}, imposto ${money(tax)}).`);
}
export function buyBond(s: GameState, kind: "selic" | "pre" | "ipca" | "deb", amount: number): Res {
  const k = BOND_KINDS.find((x) => x.kind === kind)!;
  if (s.tier < k.minTier) return no("Título não liberado para o seu estágio.");
  if (!(amount >= 100)) return no("Aplicação mínima de R$ 100.");
  if (!debit(s, amount, "Investimentos")) return no("Saldo insuficiente.");
  const rate = kind === "selic" ? 0 : kind === "deb" ? (s.eco.selic + 4) / 100 : bondYield(s, kind);
  s.bonds.push({
    id: uid("bd"), kind, name: k.name, principal: amount, acc: amount, rate, buyDay: s.day, maturity: kind === "selic" ? 0 : s.day + k.term,
    issuer: kind === "deb" ? pick(["Aurora Energia", "MetalBras", "Moda Urbana", "Construtora Horizonte", "Petrolux", "Rede Atlas"]) : undefined,
  });
  s.stats.trades++;
  return ok(`${money(amount)} aplicados em ${k.name}${kind === "selic" ? "" : ` a ${(rate * 100).toFixed(2)}% a.a.`}.`);
}
export function sellBond(s: GameState, id: string): Res {
  const b = s.bonds.find((x) => x.id === id);
  if (!b) return no("Título inexistente.");
  const val = bondValue(s, b);
  const net = redeemBond(s, b);
  return ok(`Resgate: ${money(net)} líquidos (IR ${money(bondTax(s, b, val))}).`);
}

/* ───────── EMPRESAS ───────── */
export function minCapital(s: GameState, type: BizType) {
  return BIZ[type].start * s.eco.pl;
}
export function foundBiz(s: GameState, type: BizType, name: string, district: District, capital: number): Res {
  const t = BIZ[type];
  if (s.tier < t.tier) return no("Tipo de empresa ainda bloqueado.");
  if (!name.trim()) return no("Dê um nome à empresa.");
  const pl = s.eco.pl;
  if (capital < t.start * pl - 1) return no(`Capital mínimo: ${money(t.start * pl)}.`);
  if (!debit(s, capital, "Abertura de empresa")) return no(`Saldo insuficiente (faltam ${money(capital - liquid(s))}).`);
  const stockUnits = t.minStaff * t.prod * 0.8 * 8;
  const cash = capital - t.start * pl * 0.45 - stockUnits * t.cost * pl;
  const b: Business = {
    id: uid("bz"), type, name: name.trim(), district, founded: s.day, cash, staff: t.minStaff, wageLvl: 1, equip: 0, mkt: 0, quality: 0, training: 0, scope: 0, branches: 1,
    priceMult: 1, stock: stockUnits, autoStock: true, autoDraw: false, avgServed: stockUnits / 8, brand: 20, negDays: 0,
    m: { rev: 0, cogs: 0, wages: 0, rent: 0, opex: 0, tax: 0, interest: 0 }, hist: [], daily: [], lastServed: 0, lastDemand: 0, lastShare: 0, lastRev: 0, paidIn: capital, drawn: 0, acquired: 0,
  };
  s.biz.push(b);
  news(s, `${b.name} inaugurada!`, `${t.name} aberta em ${DISTRICTS[district].name}.`, "good");
  return ok(`${b.name} fundada! Contrate, ajuste preços e invista em marketing.`);
}
const getBiz = (s: GameState, id: string) => s.biz.find((b) => b.id === id);
export function hire(s: GameState, id: string, n: number): Res {
  const b = getBiz(s, id);
  if (!b) return no("Empresa inexistente.");
  const t = BIZ[b.type];
  const wage = t.wage * s.eco.pl;
  if (n > 0) {
    const cost = n * wage * 0.5;
    if (b.cash < cost) return no(`Caixa da empresa insuficiente para contratar (custo de recrutamento ${money(cost)}).`);
    b.cash -= cost;
    b.m.opex += cost;
    b.staff += n;
    return ok(`${n} funcionário(s) contratado(s).`);
  }
  const k = Math.min(-n, b.staff);
  if (k <= 0) return no("Sem funcionários para demitir.");
  const cost = k * wage;
  b.cash -= cost;
  b.m.opex += cost;
  b.staff -= k;
  return ok(`${k} demitido(s). Rescisões: ${money(cost)}.`);
}
export function setWageLvl(s: GameState, id: string, lvl: number): Res {
  const b = getBiz(s, id);
  if (!b) return no("Empresa inexistente.");
  b.wageLvl = clamp(lvl, 0, 3);
  return ok("Política salarial atualizada.");
}
export function setMarketing(s: GameState, id: string, lvl: number): Res {
  const b = getBiz(s, id);
  if (!b) return no("Empresa inexistente.");
  b.mkt = clamp(lvl, 0, 5);
  return ok("Orçamento de marketing atualizado.");
}
export function upgradeCost(s: GameState, b: Business, kind: "equip" | "quality" | "training") {
  const t = BIZ[b.type];
  const pl = s.eco.pl;
  if (kind === "equip") return t.start * 0.15 * Math.pow(1.8, b.equip) * pl;
  if (kind === "quality") return t.start * 0.1 * Math.pow(1.8, b.quality) * pl;
  return Math.max(b.staff, 1) * t.wage * pl * 0.6 * (b.training + 1);
}
export function upgrade(s: GameState, id: string, kind: "equip" | "quality" | "training"): Res {
  const b = getBiz(s, id);
  if (!b) return no("Empresa inexistente.");
  if (b[kind] >= 5) return no("Nível máximo.");
  const c = upgradeCost(s, b, kind);
  if (b.cash < c) return no(`Caixa da empresa insuficiente (${money(c)}).`);
  b.cash -= c;
  b[kind]++;
  return ok("Melhoria concluída!");
}
export function setPriceMult(s: GameState, id: string, m: number): Res {
  const b = getBiz(s, id);
  if (!b) return no("Empresa inexistente.");
  b.priceMult = clamp(m, 0.6, 1.8);
  return ok("Preços atualizados.");
}
export function buyStock(s: GameState, id: string, units: number): Res {
  const b = getBiz(s, id);
  if (!b) return no("Empresa inexistente.");
  const c = units * unitCostOf(s, b);
  if (b.cash < c) return no(`Caixa insuficiente (${money(c)}).`);
  b.cash -= c;
  b.stock += units;
  return ok(`Estoque reposto: +${units.toLocaleString("pt-BR")} unidades.`);
}
export function toggleBiz(s: GameState, id: string, key: "autoStock" | "autoDraw"): Res {
  const b = getBiz(s, id);
  if (!b) return no("Empresa inexistente.");
  b[key] = !b[key];
  return ok(b[key] ? "Ativado." : "Desativado.");
}
export function branchCost(s: GameState, b: Business) {
  return BIZ[b.type].start * s.eco.pl * 0.6 * Math.pow(1.22, b.branches - 1);
}
export function expandBranch(s: GameState, id: string): Res {
  const b = getBiz(s, id);
  if (!b) return no("Empresa inexistente.");
  if (b.branches >= 120) return no("Limite de filiais atingido.");
  const c = branchCost(s, b);
  if (b.cash < c) return no(`Caixa da empresa insuficiente: ${money(c)}.`);
  b.cash -= c;
  b.branches++;
  note(s, `🏬 Nova filial de ${b.name} inaugurada!`, "good");
  return ok("Filial aberta! Contrate mais funcionários para atender a demanda.");
}
export function scopeCost(s: GameState, b: Business) {
  const nx = SCOPES[b.scope + 1];
  return nx ? BIZ[b.type].start * s.eco.pl * nx.cost : 0;
}
export function upScope(s: GameState, id: string): Res {
  const b = getBiz(s, id);
  if (!b) return no("Empresa inexistente.");
  const nx = SCOPES[b.scope + 1];
  if (!nx) return no("Já é global.");
  if (b.branches < nx.branches) return no(`Exige ${nx.branches} filiais.`);
  const c = scopeCost(s, b);
  if (b.cash < c) return no(`Caixa insuficiente: ${money(c)}.`);
  b.cash -= c;
  b.scope++;
  news(s, `${b.name} expande para o mercado ${nx.name.toLowerCase()}`, "Nova escala, novos concorrentes e um mercado muito maior.", "good");
  return ok(`Escopo ${nx.name} liberado!`);
}
export function injectCapital(s: GameState, id: string, amt: number): Res {
  const b = getBiz(s, id);
  if (!b) return no("Empresa inexistente.");
  if (!(amt > 0)) return no("Informe um valor.");
  if (!debit(s, amt, "Aporte em empresas")) return no("Saldo pessoal insuficiente.");
  b.cash += amt;
  b.paidIn += amt;
  return ok(`${money(amt)} aportados na empresa.`);
}
export function drawProfit(s: GameState, id: string, amt: number): Res {
  const b = getBiz(s, id);
  if (!b) return no("Empresa inexistente.");
  if (!(amt > 0)) return no("Informe um valor.");
  if (b.cash < amt) return no("Caixa da empresa insuficiente.");
  b.cash -= amt;
  b.drawn += amt;
  credit(s, amt, "Retiradas de empresas");
  return ok(`${money(amt)} retirados.`);
}
export function sellBiz(s: GameState, id: string): Res {
  const b = getBiz(s, id);
  if (!b) return no("Empresa inexistente.");
  const price = bizValue(s, b) * 0.92;
  const loans = s.loans.filter((l) => l.bizId === id);
  const debt = loans.reduce((t, l) => t + l.balance, 0);
  s.loans = s.loans.filter((l) => l.bizId !== id);
  s.biz = s.biz.filter((x) => x.id !== id);
  const net = Math.max(0, price - debt);
  credit(s, net, "Venda de empresas");
  s.stats.sold++;
  news(s, `${b.name} vendida`, `Negócio fechado por ${money(price)}.`, "info");
  return ok(`Empresa vendida por ${money(price)}${debt ? ` (dívidas quitadas: ${money(debt)})` : ""}.`);
}
export function acquireRival(s: GameState, id: string, rid: string): Res {
  const b = getBiz(s, id);
  if (!b) return no("Empresa inexistente.");
  const r = s.rivals[b.type].find((x) => x.id === rid);
  if (!r) return no("Concorrente não encontrada.");
  const cost = rivalValue(s, b.type, r) * 1.15;
  if (!debit(s, cost, "Aquisição de empresas")) return no(`Saldo pessoal insuficiente: ${money(cost)}.`);
  s.rivals[b.type] = s.rivals[b.type].filter((x) => x.id !== rid);
  b.branches++;
  b.staff += Math.max(1, Math.ceil(BIZ[b.type].minStaff * r.strength));
  b.brand = clamp(b.brand + 6, 0, 100);
  b.acquired++;
  b.paidIn += 0;
  unlock(s, "acquire");
  news(s, `${b.name} adquire ${r.name}`, "Fusão concluída: nova filial, equipe incorporada e um concorrente a menos.", "good");
  return ok(`${r.name} adquirida! +1 filial, equipe incorporada.`);
}
export function renameBiz(s: GameState, id: string, name: string): Res {
  const b = getBiz(s, id);
  if (!b || !name.trim()) return no("Nome inválido.");
  b.name = name.trim();
  return ok("Renomeada.");
}
export function bizEstimate(s: GameState, b: Business) {
  const fx = bizFixed(s, b);
  const monthRev = b.lastRev * 30;
  return { fixed: fx.total, monthRev };
}

/* ───────── VIDA ───────── */
export function doGig(s: GameState, gigId: string): Res {
  const g = GIGS.find((x) => x.id === gigId);
  if (!g) return no("Bico inexistente.");
  if (s.edu < g.edu) return no("Escolaridade insuficiente.");
  if (g.item && !s.items.some((i) => i.iid === g.item)) return no("Você precisa de um notebook.");
  if (g.car && !s.items.some((i) => ITEM[i.iid].cat === "car")) return no("Você precisa de um carro.");
  const max = s.job ? 1 : 2;
  if (s.gigsToday >= max) return no("Você já trabalhou o suficiente hoje. Espere o próximo dia.");
  if (s.energy < g.energy) return no("Sem energia! Descanse até o próximo dia.");
  const pay = Math.round(rnd(g.pay[0], g.pay[1]) * s.eco.pl * (0.85 + s.rep / 300 + s.health / 500));
  s.energy -= g.energy;
  s.gigsToday++;
  s.wallet += pay;
  flow(s, "Bicos", pay);
  s.stats.gigs++;
  unlock(s, "gig");
  return ok(`${g.icon} ${g.name}: +${money(pay)} em dinheiro.`);
}
export function jobChance(s: GameState, j: JobDef) {
  if (s.edu < j.edu || s.expMonths < j.exp || s.rep < j.rep) return 0;
  const base = 0.72 - (s.eco.unemp - 7) * 0.03 + Math.min(0.15, (s.edu - j.edu) * 0.06) + s.rep / 500 - (s.health < 40 ? 0.2 : 0);
  return clamp(base, 0.1, 0.92);
}
export function applyJob(s: GameState, jobId: string): Res {
  const j = JOB[jobId];
  if (!j) return no("Vaga inexistente.");
  if (s.cooldown > s.day) return no(`Aguarde ${s.cooldown - s.day} dia(s) para se candidatar de novo.`);
  const c = jobChance(s, j);
  if (c <= 0) return no("Você não atende aos requisitos da vaga.");
  if (s.job?.id === jobId) return no("Você já está nesta vaga.");
  if (Math.random() < c) {
    s.job = { id: jobId, since: s.day, salary: Math.round(j.sal * s.eco.pl * rnd(0.97, 1.06)), perf: 60, months: 0 };
    unlock(s, "job");
    news(s, `Você foi contratado: ${j.name}`, `Novo salário de ${money(s.job.salary)} por mês.`, "good");
    return ok(`Contratado como ${j.name}! Salário ${money(s.job.salary)}/mês.`);
  }
  s.cooldown = s.day + 6;
  return no("Reprovado no processo seletivo. Tente novamente em 6 dias.");
}
export function quitJob(s: GameState): Res {
  if (!s.job) return no("Você não tem emprego.");
  s.job = null;
  return ok("Você pediu demissão.");
}
export function enroll(s: GameState, courseId: string, pay: Pay): Res {
  const c = COURSES.find((x) => x.id === courseId);
  if (!c) return no("Curso inexistente.");
  if (s.study) return no("Você já está estudando.");
  if (s.edu >= c.edu) return no("Você já tem esta formação.");
  if (s.edu < c.req) return no("Pré-requisito não cumprido.");
  const price = c.cost * s.eco.pl;
  const r = tryPay(s, price, pay, "Educação", "pessoal", c.name);
  if (!r.ok) return r;
  s.study = { id: c.id, left: c.days, total: c.days };
  return ok(`Matrícula realizada! Conclusão em ${c.days} dias.`);
}
export function setFood(s: GameState, f: string): Res { s.food = f; return ok("Plano alimentar atualizado."); }
export function setTransport(s: GameState, t: string): Res {
  if (t === "car" && !s.items.some((i) => ITEM[i.iid].cat === "car")) return no("Você não tem carro.");
  s.transport = t;
  return ok("Transporte atualizado.");
}
export function leisure(s: GameState, level: 1 | 2 | 3): Res {
  const cost = [0, 80, 280, 900][level] * s.eco.pl;
  if (!debit(s, cost, "Lazer")) return no("Sem dinheiro para o lazer.");
  s.happiness = clamp(s.happiness + [0, 8, 15, 26][level], 0, 100);
  s.health = clamp(s.health + [0, 1, 3, 6][level], 0, 100);
  if (level >= 2) s.energy = clamp(s.energy + 10, 0, 100);
  return ok(["", "Cinema e lanche: +felicidade.", "Jantar e show: +felicidade e saúde.", "Fim de semana de spa e viagem: tudo renovado!"][level]);
}
export function donate(s: GameState, amt: number): Res {
  if (!(amt >= 10)) return no("Doação mínima de R$ 10.");
  if (!debit(s, amt, "Doações")) return no("Saldo insuficiente.");
  s.phil = Math.min(40, s.phil + (amt / (Math.max(0, s.nw) * 0.02 + 1000)) * 10);
  s.happiness = clamp(s.happiness + 2, 0, 100);
  return ok("Obrigado pela generosidade! Sua reputação cresce ao longo do tempo.");
}

export function rentHome(s: GameState, rid: string): Res {
  const r = RENTAL[rid];
  if (!r) return no("Imóvel inexistente.");
  if (s.tier < r.tier) return no("Este imóvel ainda não está disponível para o seu estágio.");
  if (s.home.kind === "rent" && s.home.id === rid) return no("Você já mora aqui.");
  const dep = r.rent * s.eco.pl;
  if (!debit(s, dep, "Moradia")) return no(`Caução de ${money(dep)} necessária.`);
  s.home = { kind: "rent", id: rid };
  s.rentLate = 0;
  return ok(`Mudança concluída para ${r.name}. Caução paga: ${money(dep)}.`);
}
export function liveIn(s: GameState, pid: string): Res {
  const p = s.props.find((x) => x.pid === pid);
  if (!p) return no("Você não possui este imóvel.");
  if (PROP[pid].qol <= 0) return no("Este imóvel é comercial.");
  p.rented = false;
  s.home = { kind: "own", id: pid };
  return ok(`Você se mudou para ${PROP[pid].name}.`);
}
export function propPrice(s: GameState, pid: string) {
  return propValue(s, { pid, paid: 0, boughtDay: 0, rented: false, reno: 0 }) * 1.03;
}
export function buyProp(s: GameState, pid: string, pay: Pay): Res {
  const d = PROP[pid];
  if (!d) return no("Imóvel inexistente.");
  if (s.tier < d.tier) return no("Imóvel ainda não disponível para o seu estágio.");
  if (s.props.some((p) => p.pid === pid)) return no("Você já possui este imóvel.");
  const price = propPrice(s, pid);
  const r = tryPay(s, price, pay, "Compra de imóveis", "imobiliario", `Financiamento: ${d.name}`, { type: "prop", id: pid });
  if (!r.ok) return r;
  s.props.push({ pid, paid: price, boughtDay: s.day, rented: false, reno: 0, loanId: r.loanId });
  s.rep = clamp(s.rep + d.rep * 0.05, 0, 100);
  return ok(`${d.name} adquirido por ${money(price)}!`);
}
export function sellProp(s: GameState, pid: string): Res {
  const p = s.props.find((x) => x.pid === pid);
  if (!p) return no("Imóvel não encontrado.");
  const price = propValue(s, p) * 0.96 * 0.985;
  const loans = s.loans.filter((l) => l.collateral?.type === "prop" && l.collateral.id === pid);
  const debt = loans.reduce((t, l) => t + l.balance, 0);
  if (debt > price + liquid(s)) return no("O valor da venda não cobre a dívida do financiamento.");
  s.loans = s.loans.filter((l) => !loans.includes(l));
  s.props = s.props.filter((x) => x !== p);
  if (s.home.kind === "own" && s.home.id === pid) s.home = { kind: "street", id: "" };
  credit(s, price - debt, "Venda de imóveis");
  return ok(`Vendido por ${money(price)}${debt ? ` (financiamento quitado: ${money(debt)})` : ""}.`);
}
export function toggleRent(s: GameState, pid: string): Res {
  const p = s.props.find((x) => x.pid === pid);
  if (!p) return no("Imóvel não encontrado.");
  if (s.home.kind === "own" && s.home.id === pid) return no("Você mora neste imóvel. Mude-se antes.");
  p.rented = !p.rented;
  return ok(p.rented ? "Imóvel colocado para alugar." : "Imóvel retirado do aluguel.");
}
export function renovate(s: GameState, pid: string): Res {
  const p = s.props.find((x) => x.pid === pid);
  if (!p) return no("Imóvel não encontrado.");
  if (p.reno >= 3) return no("Reformas máximas realizadas.");
  const c = PROP[pid].base * s.eco.re[PROP[pid].district] * 0.08;
  if (!debit(s, c, "Reformas")) return no(`Saldo insuficiente (${money(c)}).`);
  p.reno++;
  return ok(`Reforma concluída: +5% no valor e no aluguel. Custo ${money(c)}.`);
}
export function itemPrice(s: GameState, iid: string) {
  return ITEM[iid].price * s.eco.pl;
}
export function buyItem(s: GameState, iid: string, pay: Pay): Res {
  const d = ITEM[iid];
  if (!d) return no("Item inexistente.");
  if (s.tier < d.tier) return no("Item ainda não disponível para o seu estágio.");
  if (d.cat !== "car" && s.items.some((i) => i.iid === iid) && d.cat === "tech") return no("Você já tem este item.");
  const price = itemPrice(s, iid);
  const id = uid("it");
  const r = tryPay(s, price, pay, "Compras", "veiculo", `Financiamento: ${d.name}`, { type: "item", id });
  if (!r.ok) return r;
  s.items.push({ uid: id, iid, paid: price, boughtDay: s.day, loanId: r.loanId });
  if (d.cat === "car" && !s.activeCar) s.activeCar = id;
  s.rep = clamp(s.rep + d.rep * 0.05, 0, 100);
  return ok(`${d.icon} ${d.name} adquirido por ${money(price)}!`);
}
export function sellItem(s: GameState, uidv: string): Res {
  const it = s.items.find((x) => x.uid === uidv);
  if (!it) return no("Item não encontrado.");
  const price = itemValue(s, it) * 0.88;
  const loans = s.loans.filter((l) => l.collateral?.type === "item" && l.collateral.id === uidv);
  const debt = loans.reduce((t, l) => t + l.balance, 0);
  if (debt > price + liquid(s)) return no("O valor da venda não cobre o financiamento.");
  s.loans = s.loans.filter((l) => !loans.includes(l));
  s.items = s.items.filter((x) => x !== it);
  if (s.activeCar === uidv) s.activeCar = s.items.find((i) => ITEM[i.iid].cat === "car")?.uid ?? null;
  if (s.transport === "car" && !s.activeCar) s.transport = "public";
  credit(s, price - debt, "Venda de bens");
  return ok(`Vendido por ${money(price)}.`);
}
export function setActiveCar(s: GameState, uidv: string): Res {
  s.activeCar = uidv;
  return ok("Carro principal definido.");
}
export function setPayMethod(s: GameState, m: string) {
  s.payMethod = m;
}

export function refreshNow(s: GameState) {
  const nw = netWorth(s);
  s.nw = nw.nw;
  checkTier(s, nw.stocks + nw.bonds);
}
export { BANKS };
