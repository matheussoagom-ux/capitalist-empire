import type { AssetClass, BizType, District, GameState, Kind, Sector } from "./types";

export const DISTRICTS: Record<District, { name: string; color: string; icon: string; desc: string; rent: number; reBeta: number }> = {
  fin: { name: "Centro Financeiro", color: "#38bdf8", icon: "🏦", desc: "Bancos, bolsa de valores e torres corporativas.", rent: 1.8, reBeta: 1.0 },
  com: { name: "Bairro Comercial", color: "#fb923c", icon: "🛍️", desc: "Lojas, restaurantes e muito movimento.", rent: 1.4, reBeta: 0.9 },
  ind: { name: "Distrito Industrial", color: "#a8a29e", icon: "🏭", desc: "Fábricas, galpões e grandes empresas.", rent: 0.7, reBeta: 0.8 },
  res: { name: "Bairros Residenciais", color: "#4ade80", icon: "🏘️", desc: "Casas, apartamentos e vida de bairro.", rent: 0.85, reBeta: 0.7 },
  nob: { name: "Região Nobre", color: "#e879f9", icon: "💎", desc: "Mansões, coberturas e imóveis de luxo.", rent: 2.0, reBeta: 1.2 },
  tec: { name: "Polo Tecnológico", color: "#22d3ee", icon: "🛰️", desc: "Startups, campi e empresas de tecnologia.", rent: 1.5, reBeta: 1.3 },
};
export const DISTRICT_IDS = Object.keys(DISTRICTS) as District[];

/* ─────────────── PROGRESSÃO ─────────────── */
export const TIERS = [
  { name: "Sobrevivência Financeira", icon: "🥫", nw: 0, goal: "Faça bicos, pague as contas e junte as primeiras economias.", unlock: "Bicos, quartos para alugar, bancos populares, Tesouro Selic e CDB." },
  { name: "Primeiro Emprego", icon: "💼", nw: 4000, goal: "Consiga um emprego formal ou alcance R$ 4 mil de patrimônio.", unlock: "Cartões de crédito, empréstimos, ações, fundos e carros usados." },
  { name: "Primeiro Investimento", icon: "📈", nw: 8000, goal: "Tenha ao menos R$ 500 investidos e R$ 8 mil de patrimônio.", unlock: "FIIs, criptomoedas, financiamentos, imóveis pequenos." },
  { name: "Primeiro Negócio", icon: "🏪", nw: 40000, goal: "Chegue a R$ 40 mil de patrimônio para abrir sua primeira empresa.", unlock: "Restaurantes, lojas e transporte. Crédito empresarial." },
  { name: "Empresário", icon: "🏢", nw: 300000, goal: "Tenha uma empresa e R$ 300 mil de patrimônio.", unlock: "Supermercados, concessionárias, construtoras e tecnologia. Atlas Private Bank." },
  { name: "Grande Empresário", icon: "🏭", nw: 3000000, goal: "Administre 2+ empresas e alcance R$ 3 milhões.", unlock: "Fábricas, bancos próprios, expansão nacional e imóveis corporativos." },
  { name: "Magnata", icon: "👑", nw: 40000000, goal: "R$ 40 milhões de patrimônio e reputação 40+.", unlock: "Helicópteros, superiates, torres corporativas e expansão global." },
  { name: "Bilionário", icon: "🌍", nw: 1000000000, goal: "R$ 1 bilhão de patrimônio e reputação 60+.", unlock: "Jatos, ilhas particulares e o topo do mundo financeiro." },
];

export function tierReached(s: GameState, t: number, invested: number): boolean {
  const nw = s.nw;
  switch (t) {
    case 1: return !!s.job || s.expMonths > 0 || nw >= 4000;
    case 2: return s.tier >= 1 && invested >= 500 && nw >= 8000;
    case 3: return s.tier >= 2 && nw >= 40000;
    case 4: return s.tier >= 3 && s.biz.length >= 1 && nw >= 300000;
    case 5: return s.tier >= 4 && s.biz.length >= 2 && nw >= 3e6;
    case 6: return s.tier >= 5 && nw >= 4e7 && s.rep >= 40;
    case 7: return s.tier >= 6 && nw >= 1e9 && s.rep >= 60;
  }
  return false;
}

/* ─────────────── BANCOS ─────────────── */
export interface BankDef {
  id: string; name: string; short: string; color: string; tagline: string;
  sav: number; fee: number; feeWaive: number; xfer: number; spread: number; mortSpread: number; bizSpread: number;
  minScore: number; loanMult: number; cardScore: number; cardMult: number; cardFee: number; revolving: number;
  minTier: number; minNW: number; openMin: number; icon: string;
}
export const BANKS: BankDef[] = [
  { id: "povo", name: "Banco do Povo", short: "Povo", color: "#22c55e", icon: "🏛️", tagline: "Banco público: juros baixos, exigências simples.", sav: 0.7, fee: 0, feeWaive: 0, xfer: 0, spread: 0.1, mortSpread: 0.025, bizSpread: 0.06, minScore: 280, loanMult: 4, cardScore: 340, cardMult: 1.4, cardFee: 0, revolving: 0.12, minTier: 0, minNW: 0, openMin: 0 },
  { id: "horizonte", name: "Horizonte Digital", short: "Horizonte", color: "#a855f7", icon: "📲", tagline: "Banco 100% digital, sem tarifas e boa rentabilidade.", sav: 0.92, fee: 0, feeWaive: 0, xfer: 0, spread: 0.16, mortSpread: 0.05, bizSpread: 0.1, minScore: 400, loanMult: 5, cardScore: 420, cardMult: 2.0, cardFee: 0, revolving: 0.13, minTier: 0, minNW: 0, openMin: 50 },
  { id: "nacional", name: "Banco Nacional", short: "Nacional", color: "#3b82f6", icon: "🏦", tagline: "Tradicional e completo. Tarifa mensal, grande rede.", sav: 0.78, fee: 28, feeWaive: 15000, xfer: 3, spread: 0.11, mortSpread: 0.035, bizSpread: 0.07, minScore: 480, loanMult: 7, cardScore: 500, cardMult: 3.0, cardFee: 240, revolving: 0.11, minTier: 1, minNW: 0, openMin: 100 },
  { id: "atlas", name: "Atlas Private Bank", short: "Atlas", color: "#eab308", icon: "💠", tagline: "Private banking: melhores taxas para grandes patrimônios.", sav: 0.97, fee: 0, feeWaive: 0, xfer: 0, spread: 0.055, mortSpread: 0.02, bizSpread: 0.035, minScore: 680, loanMult: 14, cardScore: 700, cardMult: 6, cardFee: 1800, revolving: 0.08, minTier: 4, minNW: 500000, openMin: 100000 },
];
export const bankOf = (id: string) => BANKS.find((b) => b.id === id)!;

/* ─────────────── ATIVOS ─────────────── */
export interface AssetDef {
  id: string; name: string; cls: AssetClass; sector: Sector | "multi"; desc: string; p0: number; vol: number; beta: number; drift: number; yld: number;
  sR: number; sG: number; sI: number; liq: number; fee?: number; comp?: { id: string; w: number }[]; fixed?: number; color: string; minTier: number;
}
const S = (id: string, name: string, sector: Sector, p0: number, vol: number, beta: number, drift: number, yld: number, sR: number, sG: number, sI: number, liq: number, color: string, desc: string): AssetDef =>
  ({ id, name, cls: "stock", sector, p0, vol, beta, drift, yld, sR, sG, sI, liq, color, desc, minTier: 1 });
export const STOCKS: AssetDef[] = [
  S("NVTK", "NovaTech", "tech", 84.2, 0.021, 1.3, 0.12, 0.004, 0.9, 1.2, 0.3, 90e6, "#38bdf8", "Gigante de hardware e dispositivos inteligentes."),
  S("QBIT", "Quantum Bits", "tech", 212, 0.03, 1.6, 0.15, 0, 1.1, 1.4, 0.3, 60e6, "#818cf8", "Computação quântica e IA. Alto risco, alto potencial."),
  S("CLD9", "CloudNine", "tech", 47.5, 0.026, 1.4, 0.14, 0, 1.0, 1.3, 0.3, 70e6, "#22d3ee", "Computação em nuvem e software por assinatura."),
  S("AURB", "Banco Aurora", "finance", 31.8, 0.016, 1.0, 0.08, 0.07, -0.8, 0.9, 0, 120e6, "#f59e0b", "Banco de varejo. Lucra mais com juros altos."),
  S("ATLS", "Atlas Capital", "finance", 142, 0.017, 1.1, 0.09, 0.045, -0.5, 1.0, 0, 80e6, "#eab308", "Gestora e banco de investimento."),
  S("MTLB", "MetalBras", "industry", 22.4, 0.02, 1.1, 0.08, 0.06, 0.3, 1.4, -0.2, 90e6, "#a8a29e", "Siderurgia e mineração. Reflete o ciclo global."),
  S("FRVP", "Ferrovia Prime", "industry", 58, 0.014, 0.8, 0.08, 0.05, 0.4, 0.9, 0.1, 50e6, "#94a3b8", "Logística ferroviária e portuária."),
  S("PTRX", "Petrolux", "energy", 36.5, 0.022, 0.9, 0.08, 0.09, 0, 0.6, -0.6, 140e6, "#f97316", "Petróleo e gás. Sobe quando a inflação sobe."),
  S("SMAX", "SuperMax Varejo", "consumer", 18.7, 0.017, 0.8, 0.07, 0.04, 0.4, 0.6, 0.1, 100e6, "#4ade80", "Rede de supermercados. Defensiva."),
  S("BRGR", "Burger Rei", "consumer", 96, 0.018, 0.9, 0.09, 0.025, 0.5, 0.9, 0.1, 60e6, "#ef4444", "Fast-food global com franquias."),
  S("MODA", "Moda Urbana", "consumer", 12.3, 0.024, 1.2, 0.09, 0.03, 0.6, 1.3, 0.2, 40e6, "#ec4899", "Varejo de moda. Sensível ao consumo."),
  S("VIDA", "VidaPlus Saúde", "health", 64, 0.014, 0.6, 0.09, 0.03, 0.3, 0.3, 0, 60e6, "#14b8a6", "Hospitais e planos de saúde. Muito defensiva."),
  S("CNHZ", "Construtora Horizonte", "construction", 15.9, 0.023, 1.3, 0.09, 0.05, 1.4, 1.3, 0.2, 45e6, "#f43f5e", "Incorporação imobiliária. Odeia juros altos."),
];
const stockIds = STOCKS.map((s) => s.id);
const FUNDS: AssetDef[] = [
  { id: "FIDX", name: "Fundo Índice IC", cls: "fund", sector: "multi", desc: "Replica uma cesta com todas as ações do mercado.", p0: 100, vol: 0.004, beta: 1, drift: 0, yld: 0, sR: 0, sG: 0, sI: 0, liq: 500e6, fee: 0.003, comp: stockIds.map((id) => ({ id, w: 1 / stockIds.length })), fixed: 0, color: "#60a5fa", minTier: 1 },
  { id: "FALP", name: "Multimercado Alpha", cls: "fund", sector: "multi", desc: "Gestão ativa: 50% ações defensivas, 10% cripto e 40% renda fixa.", p0: 100, vol: 0.003, beta: 1, drift: 0, yld: 0, sR: 0, sG: 0, sI: 0, liq: 300e6, fee: 0.018, comp: [{ id: "NVTK", w: 0.1 }, { id: "AURB", w: 0.12 }, { id: "PTRX", w: 0.1 }, { id: "VIDA", w: 0.12 }, { id: "SMAX", w: 0.06 }, { id: "BTCR", w: 0.1 }], fixed: 0.4, color: "#c084fc", minTier: 1 },
  { id: "FTEC", name: "Tech Growth FIA", cls: "fund", sector: "multi", desc: "Concentrado em empresas de tecnologia. Volátil.", p0: 100, vol: 0.004, beta: 1, drift: 0, yld: 0, sR: 0, sG: 0, sI: 0, liq: 200e6, fee: 0.015, comp: [{ id: "NVTK", w: 0.3 }, { id: "QBIT", w: 0.3 }, { id: "CLD9", w: 0.3 }], fixed: 0.1, color: "#22d3ee", minTier: 1 },
  { id: "FDIV", name: "Fundo de Dividendos", cls: "fund", sector: "multi", desc: "Ações maduras pagadoras de dividendos, reinvestidos.", p0: 100, vol: 0.003, beta: 1, drift: 0, yld: 0, sR: 0, sG: 0, sI: 0, liq: 200e6, fee: 0.01, comp: [{ id: "AURB", w: 0.2 }, { id: "PTRX", w: 0.2 }, { id: "MTLB", w: 0.15 }, { id: "FRVP", w: 0.15 }, { id: "SMAX", w: 0.15 }, { id: "CNHZ", w: 0.15 }], fixed: 0, color: "#fbbf24", minTier: 1 },
  { id: "FRDI", name: "Renda Fixa DI Plus", cls: "fund", sector: "multi", desc: "Acompanha a taxa Selic. Baixíssimo risco.", p0: 100, vol: 0.0005, beta: 1, drift: 0, yld: 0, sR: 0, sG: 0, sI: 0, liq: 800e6, fee: 0.004, comp: [], fixed: 1, color: "#34d399", minTier: 1 },
];
const CRYPTO: AssetDef[] = [
  { id: "BTCR", name: "BitCrown", cls: "crypto", sector: "crypto", desc: "A criptomoeda original. Reserva de valor digital.", p0: 62000, vol: 0.038, beta: 1, drift: 0.2, yld: 0, sR: 0, sG: 0, sI: 0, liq: 400e6, color: "#f59e0b", minTier: 2 },
  { id: "ETHR", name: "Ethera", cls: "crypto", sector: "crypto", desc: "Plataforma de contratos inteligentes.", p0: 3150, vol: 0.047, beta: 1.2, drift: 0.2, yld: 0, sR: 0, sG: 0, sI: 0, liq: 250e6, color: "#818cf8", minTier: 2 },
  { id: "SOLX", name: "Solaris", cls: "crypto", sector: "crypto", desc: "Rede rápida e barata. Muito volátil.", p0: 180, vol: 0.062, beta: 1.4, drift: 0.2, yld: 0, sR: 0, sG: 0, sI: 0, liq: 80e6, color: "#2dd4bf", minTier: 2 },
  { id: "DOGM", name: "DogeMoon", cls: "crypto", sector: "crypto", desc: "Memecoin. Pode dobrar ou virar pó.", p0: 0.42, vol: 0.09, beta: 1.6, drift: 0.1, yld: 0, sR: 0, sG: 0, sI: 0, liq: 30e6, color: "#facc15", minTier: 2 },
];
const FIIS: AssetDef[] = [
  { id: "SHPR", name: "Shopping Prime FII", cls: "reit", sector: "reit", desc: "Rede de shopping centers. Renda mensal.", p0: 98, vol: 0.009, beta: 0.5, drift: 0.05, yld: 0.095, sR: 1.4, sG: 0.8, sI: 0.1, liq: 25e6, color: "#fb923c", minTier: 2 },
  { id: "LOGI", name: "Logística Brasil FII", cls: "reit", sector: "reit", desc: "Galpões logísticos alugados a grandes varejistas.", p0: 108, vol: 0.008, beta: 0.5, drift: 0.05, yld: 0.088, sR: 1.2, sG: 0.7, sI: 0.1, liq: 25e6, color: "#a3e635", minTier: 2 },
  { id: "TORR", name: "Torres Corporativas FII", cls: "reit", sector: "reit", desc: "Lajes corporativas no centro financeiro.", p0: 74, vol: 0.01, beta: 0.6, drift: 0.04, yld: 0.1, sR: 1.5, sG: 1.0, sI: 0.1, liq: 20e6, color: "#38bdf8", minTier: 2 },
  { id: "RECB", name: "Papel Recebíveis FII", cls: "reit", sector: "reit", desc: "Crédito imobiliário indexado. Rende mais com juros altos.", p0: 93, vol: 0.006, beta: 0.3, drift: 0.04, yld: 0.125, sR: -0.5, sG: 0.3, sI: -0.3, liq: 30e6, color: "#e879f9", minTier: 2 },
];
export const ASSETS: AssetDef[] = [...STOCKS, ...FUNDS, ...FIIS, ...CRYPTO];
export const ASSET: Record<string, AssetDef> = Object.fromEntries(ASSETS.map((a) => [a.id, a]));
export const SECTOR_NAMES: Record<string, string> = {
  tech: "Tecnologia", finance: "Financeiro", industry: "Indústria", energy: "Energia", consumer: "Consumo", health: "Saúde", construction: "Construção", crypto: "Cripto", reit: "Imobiliário", multi: "Multimercado",
};
export const SECTORS: Sector[] = ["tech", "finance", "industry", "energy", "consumer", "health", "construction", "crypto", "reit"];
export function riskOf(vol: number) {
  return vol < 0.011 ? "Baixo" : vol < 0.021 ? "Médio" : vol < 0.045 ? "Alto" : "Extremo";
}

/* Renda fixa */
export const BOND_KINDS = [
  { kind: "selic" as const, name: "Tesouro Selic", desc: "Rende a Selic. Liquidez diária, sem risco de preço.", term: 0, minTier: 0, risk: "Baixo" },
  { kind: "pre" as const, name: "CDB Prefixado 1 ano", desc: "Taxa travada na compra. Vender antes pode gerar perda se os juros subirem.", term: 360, minTier: 0, risk: "Baixo" },
  { kind: "ipca" as const, name: "Tesouro IPCA+ 5 anos", desc: "Protege da inflação + juro real. Preço oscila com os juros.", term: 1800, minTier: 1, risk: "Médio" },
  { kind: "deb" as const, name: "Debênture Corporativa 2 anos", desc: "Paga Selic + 4%. Risco de calote em recessões.", term: 720, minTier: 1, risk: "Alto" },
];

/* ─────────────── EMPRESAS ─────────────── */
export interface BizDef {
  name: string; icon: string; tier: number; start: number; price: number; cost: number; prod: number; minStaff: number; wage: number; rent: number; util: number;
  D: number; el: number; mult: number; g: number; u: number; s: number; r: number; i: number; unit: string; desc: string; fit: Partial<Record<District, number>>; color: string;
}
export const BIZ: Record<BizType, BizDef> = {
  restaurante: { name: "Restaurante", icon: "🍽️", tier: 3, start: 80000, price: 42, cost: 17.5, prod: 9, minStaff: 3, wage: 2400, rent: 6000, util: 1500, D: 245, el: 1.8, mult: 3.0, g: 0.9, u: 0.8, s: 0.4, r: 0.2, i: 0.2, unit: "clientes", desc: "Alta demanda local, margens apertadas e muito sensível ao consumo.", color: "#f97316", fit: { com: 1.25, fin: 1.2, nob: 1.1, tec: 1.0, res: 0.9, ind: 0.7 } },
  roupas: { name: "Loja de Roupas", icon: "👗", tier: 3, start: 70000, price: 140, cost: 63, prod: 2.6, minStaff: 3, wage: 2000, rent: 5500, util: 1400, D: 52, el: 2.0, mult: 3.0, g: 1.1, u: 0.8, s: 0.5, r: 0.3, i: 0.3, unit: "vendas", desc: "Margem alta por peça, mas a demanda cai rápido em crises.", color: "#ec4899", fit: { com: 1.3, nob: 1.2, fin: 1.0, res: 0.9, tec: 0.8, ind: 0.5 } },
  transporte: { name: "Empresa de Transporte", icon: "🚚", tier: 3, start: 250000, price: 38, cost: 18.5, prod: 14, minStaff: 5, wage: 2500, rent: 9000, util: 2500, D: 540, el: 2.0, mult: 3.5, g: 0.8, u: 0.5, s: 0.2, r: 0.3, i: 0.3, unit: "corridas", desc: "Frota de veículos. Combustível pesa no custo (petróleo!).", color: "#eab308", fit: { com: 1.1, fin: 1.1, ind: 1.0, res: 1.0, tec: 1.0, nob: 0.9 } },
  supermercado: { name: "Supermercado", icon: "🛒", tier: 4, start: 220000, price: 85, cost: 62, prod: 9, minStaff: 6, wage: 2000, rent: 14000, util: 6000, D: 380, el: 2.2, mult: 3.0, g: 0.3, u: 0.3, s: 0.1, r: 0.1, i: 0.0, unit: "cestas", desc: "Demanda estável mesmo em crises. Margem baixa e escala alta.", color: "#22c55e", fit: { res: 1.3, com: 1.1, nob: 0.9, fin: 0.8, tec: 0.8, ind: 0.7 } },
  concessionaria: { name: "Concessionária", icon: "🚗", tier: 4, start: 700000, price: 82000, cost: 67500, prod: 0.045, minStaff: 8, wage: 4500, rent: 30000, util: 6000, D: 1.6, el: 2.5, mult: 4.0, g: 1.0, u: 1.0, s: 0.5, r: 1.3, i: 0.2, unit: "veículos", desc: "Tickets altos. Juros altos derrubam as vendas.", color: "#3b82f6", fit: { com: 1.2, nob: 1.1, ind: 1.0, fin: 0.9, res: 0.8, tec: 0.8 } },
  construtora: { name: "Construtora", icon: "🏗️", tier: 4, start: 1200000, price: 450000, cost: 330000, prod: 0.0045, minStaff: 15, wage: 3200, rent: 20000, util: 8000, D: 0.3, el: 2.2, mult: 4.0, g: 1.0, u: 0.7, s: 0.4, r: 1.6, i: 0.3, unit: "obras", desc: "Projetos imobiliários. Muito ligada a juros e mercado de imóveis.", color: "#f43f5e", fit: { res: 1.2, nob: 1.2, com: 1.0, fin: 1.0, tec: 1.0, ind: 1.0 } },
  tech: { name: "Empresa de Tecnologia", icon: "💻", tier: 4, start: 300000, price: 1800, cost: 300, prod: 0.45, minStaff: 5, wage: 7500, rent: 16000, util: 5000, D: 6.5, el: 1.3, mult: 7.0, g: 1.2, u: 0.5, s: 0.9, r: 0.7, i: 0.1, unit: "contratos", desc: "Margens enormes, salários altos e valuation explosivo se der certo.", color: "#06b6d4", fit: { tec: 1.5, fin: 1.1, com: 0.8, nob: 0.7, res: 0.7, ind: 0.6 } },
  fabrica: { name: "Fábrica", icon: "🏭", tier: 5, start: 800000, price: 3500, cost: 2350, prod: 0.22, minStaff: 15, wage: 2600, rent: 26000, util: 14000, D: 20, el: 1.6, mult: 4.0, g: 1.2, u: 0.5, s: 0.3, r: 0.6, i: 0.4, unit: "lotes", desc: "Produção industrial em escala. Sensível ao crescimento e aos custos.", color: "#a8a29e", fit: { ind: 1.5, res: 0.6, com: 0.6, fin: 0.6, tec: 0.7, nob: 0.5 } },
  banco: { name: "Banco / Fintech", icon: "🏦", tier: 5, start: 5000000, price: 900, cost: 280, prod: 0.85, minStaff: 20, wage: 6000, rent: 60000, util: 20000, D: 175, el: 1.5, mult: 5.0, g: 0.8, u: 0.6, s: 0.5, r: -0.5, i: 0.1, unit: "contratos", desc: "Lucra com spread de juros. Cresce com o crédito, sofre com calotes.", color: "#eab308", fit: { fin: 1.4, com: 1.1, tec: 1.0, nob: 0.9, res: 0.9, ind: 0.8 } },
};
export const BIZ_IDS = Object.keys(BIZ) as BizType[];
export const SCOPES = [
  { name: "Local", d: 1, comp: 1, cost: 0, branches: 0 },
  { name: "Regional", d: 5, comp: 1.5, cost: 6, branches: 3 },
  { name: "Nacional", d: 25, comp: 2.2, cost: 50, branches: 10 },
  { name: "Global", d: 100, comp: 3, cost: 400, branches: 25 },
];
export const WAGE_LVL = [
  { name: "Abaixo do mercado", m: 0.85, prod: 0.9 },
  { name: "Mercado", m: 1, prod: 1 },
  { name: "Acima do mercado", m: 1.2, prod: 1.07 },
  { name: "Premium", m: 1.5, prod: 1.12 },
];
export const LVL_COST = [0, 0.04, 0.09, 0.15, 0.23, 0.33];
export const RIVAL_NAMES: Record<BizType, [string[], string[]]> = {
  restaurante: [["Sabor", "Cantina", "Bistrô", "Forno", "Tempero", "Mesa"], ["Nobre", "da Vovó", "Central", "Gourmet", "Prime", "do Chef"]],
  roupas: [["Moda", "Estilo", "Trama", "Vestir", "Fashion", "Elegance"], ["Urbana", "Plus", "Chic", "Mix", "Store", "& Cia"]],
  transporte: [["Rápido", "Via", "Trans", "Logi", "Expresso", "Rota"], ["Norte", "Brasil", "Cargo", "Mover", "Sul", "Prime"]],
  supermercado: [["Super", "Mercado", "Atacado", "Hiper", "Empório", "Rede"], ["Bom Preço", "Econômico", "Família", "Central", "Mix", "Vila"]],
  concessionaria: [["Auto", "Motor", "Veículos", "Carros", "Speed", "Drive"], ["Premium", "Center", "Brasil", "Elite", "Plus", "Show"]],
  construtora: [["Constru", "Edifica", "Alicerce", "Obra", "Torre", "Cimento"], ["Forte", "Nova Era", "Mais", "Prime", "Habitat", "Engenharia"]],
  tech: [["Byte", "Nuvem", "Pixel", "Cod", "Data", "Logic"], ["Labs", "Systems", "Soft", "Hub", "Works", "AI"]],
  fabrica: [["Indústrias", "Metal", "Plast", "Máquinas", "Fábrica", "Têxtil"], ["Unidas", "Brasil", "Forte", "Sul", "Norte", "Global"]],
  banco: [["Credi", "Finan", "Banco", "Capital", "Invest", "Pay"], ["Fácil", "Ágil", "Seguro", "Plus", "Nova", "One"]],
};

/* ─────────────── VIDA ─────────────── */
export const EDU_NAMES = ["Fundamental", "Ensino Médio", "Técnico", "Superior", "Pós / MBA"];
export interface JobDef { id: string; name: string; edu: number; sal: number; exp: number; rep: number; icon: string; desc: string }
export const JOBS: JobDef[] = [
  { id: "j_entrega", name: "Entregador CLT", edu: 0, sal: 1650, exp: 0, rep: 0, icon: "🛵", desc: "Rotas de entrega pela cidade." },
  { id: "j_caixa", name: "Operador(a) de Caixa", edu: 0, sal: 1800, exp: 0, rep: 0, icon: "🧾", desc: "Atendimento em supermercado." },
  { id: "j_prod", name: "Auxiliar de Produção", edu: 0, sal: 1950, exp: 0, rep: 0, icon: "🏭", desc: "Linha de produção no distrito industrial." },
  { id: "j_vend", name: "Vendedor(a)", edu: 1, sal: 2400, exp: 0, rep: 0, icon: "🛍️", desc: "Comissões e metas no comércio." },
  { id: "j_adm", name: "Auxiliar Administrativo", edu: 1, sal: 2800, exp: 3, rep: 0, icon: "🗂️", desc: "Rotinas de escritório." },
  { id: "j_banc", name: "Atendente de Banco", edu: 1, sal: 3200, exp: 6, rep: 8, icon: "🏦", desc: "Atendimento em agência bancária." },
  { id: "j_ti", name: "Técnico em TI", edu: 2, sal: 4700, exp: 6, rep: 0, icon: "🖥️", desc: "Suporte e infraestrutura." },
  { id: "j_ana", name: "Analista Financeiro", edu: 3, sal: 8000, exp: 6, rep: 8, icon: "📊", desc: "Análise de crédito e investimentos." },
  { id: "j_eng", name: "Engenheiro(a)", edu: 3, sal: 9800, exp: 12, rep: 8, icon: "📐", desc: "Projetos industriais e civis." },
  { id: "j_dev", name: "Desenvolvedor(a) de Software", edu: 3, sal: 12000, exp: 12, rep: 8, icon: "👨‍💻", desc: "Programação para startups." },
  { id: "j_ger", name: "Gerente de Agência", edu: 3, sal: 16500, exp: 36, rep: 25, icon: "🧑‍💼", desc: "Lidera uma agência." },
  { id: "j_ops", name: "Gerente de Operações", edu: 4, sal: 26000, exp: 48, rep: 35, icon: "⚙️", desc: "Opera grandes unidades." },
  { id: "j_dir", name: "Diretor(a) Executivo", edu: 4, sal: 46000, exp: 84, rep: 50, icon: "🧠", desc: "Direção de grandes empresas." },
  { id: "j_ceo", name: "Executivo C-Level", edu: 4, sal: 105000, exp: 120, rep: 65, icon: "👔", desc: "Topo da carreira corporativa." },
];
export const JOB: Record<string, JobDef> = Object.fromEntries(JOBS.map((j) => [j.id, j]));
export interface GigDef { id: string; name: string; pay: [number, number]; energy: number; edu: number; item?: string; car?: boolean; icon: string }
export const GIGS: GigDef[] = [
  { id: "g_entrega", name: "Entregas de bicicleta", pay: [60, 110], energy: 30, edu: 0, icon: "🚲" },
  { id: "g_limpeza", name: "Serviços gerais", pay: [75, 125], energy: 35, edu: 0, icon: "🧹" },
  { id: "g_aulas", name: "Aulas particulares", pay: [95, 170], energy: 25, edu: 1, icon: "📚" },
  { id: "g_design", name: "Freelance de design", pay: [170, 320], energy: 30, edu: 2, item: "notebook", icon: "🎨" },
  { id: "g_app", name: "Motorista de aplicativo", pay: [200, 340], energy: 35, edu: 0, car: true, icon: "🚕" },
  { id: "g_consult", name: "Consultoria financeira", pay: [450, 950], energy: 25, edu: 3, item: "notebook", icon: "💹" },
];
export interface CourseDef { id: string; name: string; edu: number; days: number; cost: number; req: number; icon: string; desc: string }
export const COURSES: CourseDef[] = [
  { id: "c_medio", name: "Supletivo de Ensino Médio", edu: 1, days: 60, cost: 1400, req: 0, icon: "📖", desc: "Abre vagas de vendas e administrativo." },
  { id: "c_tec", name: "Curso Técnico em TI", edu: 2, days: 120, cost: 6500, req: 1, icon: "🔧", desc: "Vagas técnicas e freelas de design." },
  { id: "c_sup", name: "Graduação (Adm / Engenharia)", edu: 3, days: 360, cost: 42000, req: 1, icon: "🎓", desc: "Analista, engenheiro, desenvolvedor." },
  { id: "c_mba", name: "MBA Executivo Internacional", edu: 4, days: 180, cost: 55000, req: 3, icon: "🏅", desc: "Gerência, diretoria e C-Level." },
];
export const FOODS: Record<string, { name: string; cost: number; h: number; hap: number; qol: number; icon: string }> = {
  basic: { name: "Básica", cost: 420, h: 55, hap: -4, qol: 30, icon: "🥫" },
  normal: { name: "Equilibrada", cost: 850, h: 72, hap: 0, qol: 50, icon: "🍝" },
  good: { name: "Saudável Premium", cost: 1700, h: 85, hap: 4, qol: 70, icon: "🥗" },
  gourmet: { name: "Gourmet & Chef Pessoal", cost: 4800, h: 92, hap: 8, qol: 90, icon: "🍣" },
};
export const TRANSPORTS: Record<string, { name: string; cost: number; qol: number; en: number; icon: string }> = {
  bike: { name: "A pé / Bicicleta", cost: 0, qol: 20, en: -4, icon: "🚲" },
  public: { name: "Transporte público", cost: 190, qol: 30, en: -2, icon: "🚌" },
  app: { name: "Apps de corrida", cost: 750, qol: 55, en: 0, icon: "📱" },
  car: { name: "Carro próprio", cost: 0, qol: 70, en: 3, icon: "🚗" },
};
export interface RentalDef { id: string; name: string; district: District; rent: number; qol: number; tier: number; icon: string }
export const RENTALS: RentalDef[] = [
  { id: "r_quarto", name: "Quarto compartilhado", district: "res", rent: 480, qol: 10, tier: 0, icon: "🛏️" },
  { id: "r_kit", name: "Kitnet", district: "res", rent: 950, qol: 20, tier: 0, icon: "🚪" },
  { id: "r_apt1", name: "Apartamento 1 quarto", district: "res", rent: 1900, qol: 34, tier: 1, icon: "🏢" },
  { id: "r_apt2", name: "Apartamento 2 quartos", district: "com", rent: 3400, qol: 46, tier: 2, icon: "🏢" },
  { id: "r_casa", name: "Casa com quintal", district: "res", rent: 4800, qol: 56, tier: 2, icon: "🏡" },
  { id: "r_loft", name: "Loft no Polo Tech", district: "tec", rent: 7200, qol: 62, tier: 3, icon: "🌆" },
  { id: "r_apt3", name: "Apartamento alto padrão", district: "nob", rent: 15000, qol: 74, tier: 4, icon: "🌇" },
  { id: "r_cob", name: "Cobertura no Centro Financeiro", district: "fin", rent: 38000, qol: 86, tier: 5, icon: "🏙️" },
  { id: "r_mans", name: "Mansão de temporada", district: "nob", rent: 120000, qol: 94, tier: 6, icon: "🏰" },
];
export const RENTAL: Record<string, RentalDef> = Object.fromEntries(RENTALS.map((r) => [r.id, r]));
export interface PropDef { id: string; name: string; kind: string; district: District; base: number; rentY: number; qol: number; rep: number; tier: number; icon: string; sqm: number }
export const PROPS: PropDef[] = [
  { id: "p_kit", name: "Kitnet Vila Nova", kind: "Kitnet", district: "res", base: 95000, rentY: 0.0058, qol: 20, rep: 0, tier: 2, icon: "🚪", sqm: 24 },
  { id: "p_apt1", name: "Apto 2Q Jardim das Flores", kind: "Apartamento", district: "res", base: 260000, rentY: 0.005, qol: 40, rep: 1, tier: 2, icon: "🏢", sqm: 58 },
  { id: "p_casa1", name: "Casa Térrea Bairro Alto", kind: "Casa", district: "res", base: 420000, rentY: 0.0048, qol: 52, rep: 2, tier: 2, icon: "🏡", sqm: 120 },
  { id: "p_studio", name: "Studio Boulevard", kind: "Apartamento", district: "com", base: 340000, rentY: 0.0054, qol: 42, rep: 1, tier: 2, icon: "🏢", sqm: 45 },
  { id: "p_loft", name: "Loft Polo Tech", kind: "Loft", district: "tec", base: 780000, rentY: 0.005, qol: 62, rep: 4, tier: 3, icon: "🌆", sqm: 90 },
  { id: "p_sala", name: "Sala Comercial Av. Central", kind: "Comercial", district: "fin", base: 650000, rentY: 0.0062, qol: 0, rep: 1, tier: 3, icon: "🗄️", sqm: 60 },
  { id: "p_apt3", name: "Apto Alto Padrão Vista Mar", kind: "Apartamento", district: "nob", base: 2400000, rentY: 0.0042, qol: 76, rep: 8, tier: 4, icon: "🌇", sqm: 220 },
  { id: "p_loja", name: "Loja de Rua Premium", kind: "Comercial", district: "com", base: 5200000, rentY: 0.0056, qol: 0, rep: 3, tier: 4, icon: "🏬", sqm: 300 },
  { id: "p_galpao", name: "Galpão Logístico", kind: "Industrial", district: "ind", base: 3200000, rentY: 0.006, qol: 0, rep: 2, tier: 4, icon: "🏗️", sqm: 2500 },
  { id: "p_cob", name: "Cobertura Duplex Centro", kind: "Cobertura", district: "fin", base: 7500000, rentY: 0.004, qol: 86, rep: 14, tier: 5, icon: "🏙️", sqm: 400 },
  { id: "p_mans", name: "Mansão do Lago", kind: "Mansão", district: "nob", base: 22000000, rentY: 0.0035, qol: 95, rep: 25, tier: 5, icon: "🏰", sqm: 1200 },
  { id: "p_pred", name: "Edifício Comercial Prime", kind: "Edifício", district: "fin", base: 38000000, rentY: 0.0052, qol: 0, rep: 10, tier: 5, icon: "🏢", sqm: 9000 },
  { id: "p_parque", name: "Parque Industrial Vale", kind: "Industrial", district: "ind", base: 120000000, rentY: 0.0054, qol: 0, rep: 15, tier: 6, icon: "🏭", sqm: 80000 },
  { id: "p_torre", name: "Torre Corporativa Atlântica", kind: "Torre", district: "fin", base: 180000000, rentY: 0.005, qol: 0, rep: 22, tier: 6, icon: "🌃", sqm: 60000 },
  { id: "p_campus", name: "Campus Tecnológico Vanguard", kind: "Campus", district: "tec", base: 260000000, rentY: 0.005, qol: 0, rep: 25, tier: 6, icon: "🛰️", sqm: 120000 },
  { id: "p_ilha", name: "Ilha Privada Esmeralda", kind: "Ilha", district: "nob", base: 750000000, rentY: 0.003, qol: 100, rep: 60, tier: 7, icon: "🏝️", sqm: 900000 },
];
export const PROP: Record<string, PropDef> = Object.fromEntries(PROPS.map((p) => [p.id, p]));
export interface ItemDef { id: string; name: string; cat: "tech" | "car" | "luxury"; price: number; qol: number; rep: number; dep: number; up: number; tier: number; icon: string; desc: string }
export const ITEMS: ItemDef[] = [
  { id: "phone", name: "Smartphone", cat: "tech", price: 1800, qol: 2, rep: 0, dep: 0.3, up: 0, tier: 0, icon: "📱", desc: "Essencial para viver na cidade." },
  { id: "notebook", name: "Notebook Profissional", cat: "tech", price: 4200, qol: 3, rep: 0, dep: 0.25, up: 0, tier: 0, icon: "💻", desc: "Libera freelas de design e consultoria." },
  { id: "console", name: "Console + TV 4K", cat: "tech", price: 6500, qol: 6, rep: 0, dep: 0.2, up: 0, tier: 1, icon: "🎮", desc: "Lazer em casa melhora a felicidade." },
  { id: "car1", name: "Hatch Usado", cat: "car", price: 24000, qol: 8, rep: 2, dep: 0.12, up: 420, tier: 1, icon: "🚗", desc: "Econômico e confiável." },
  { id: "car2", name: "Compacto 0 km", cat: "car", price: 78000, qol: 11, rep: 5, dep: 0.13, up: 700, tier: 2, icon: "🚙", desc: "Seu primeiro carro novo." },
  { id: "car3", name: "Sedan Executivo", cat: "car", price: 190000, qol: 14, rep: 9, dep: 0.12, up: 1100, tier: 3, icon: "🚘", desc: "Presença em reuniões de negócio." },
  { id: "car4", name: "SUV Premium", cat: "car", price: 380000, qol: 18, rep: 14, dep: 0.11, up: 1800, tier: 4, icon: "🚙", desc: "Conforto e status." },
  { id: "car5", name: "Esportivo Italiano", cat: "car", price: 1200000, qol: 22, rep: 22, dep: 0.06, up: 4200, tier: 5, icon: "🏎️", desc: "Velocidade e prestígio." },
  { id: "car6", name: "Supercarro Edição Limitada", cat: "car", price: 6500000, qol: 26, rep: 36, dep: -0.03, up: 9000, tier: 6, icon: "🏎️", desc: "Colecionável que se valoriza." },
  { id: "watch", name: "Relógio Suíço", cat: "luxury", price: 52000, qol: 4, rep: 4, dep: -0.02, up: 0, tier: 2, icon: "⌚", desc: "Símbolo clássico de sucesso." },
  { id: "jewel", name: "Joias de Alta Joalheria", cat: "luxury", price: 180000, qol: 5, rep: 7, dep: 0, up: 0, tier: 3, icon: "💎", desc: "Reserva de valor com estilo." },
  { id: "wine", name: "Adega de Vinhos Raros", cat: "luxury", price: 420000, qol: 6, rep: 8, dep: -0.05, up: 0, tier: 4, icon: "🍷", desc: "Coleção que se valoriza com o tempo." },
  { id: "art", name: "Obra de Arte Contemporânea", cat: "luxury", price: 1500000, qol: 7, rep: 14, dep: -0.06, up: 0, tier: 5, icon: "🖼️", desc: "Mecenato e valorização." },
  { id: "boat", name: "Lancha de Luxo", cat: "luxury", price: 3800000, qol: 14, rep: 18, dep: 0.05, up: 14000, tier: 5, icon: "🛥️", desc: "Fins de semana no mar." },
  { id: "heli", name: "Helicóptero Executivo", cat: "luxury", price: 22000000, qol: 18, rep: 28, dep: 0.05, up: 90000, tier: 6, icon: "🚁", desc: "Fuja do trânsito da cidade." },
  { id: "yacht", name: "Superiate", cat: "luxury", price: 85000000, qol: 24, rep: 45, dep: 0.04, up: 380000, tier: 6, icon: "🛳️", desc: "O ápice do luxo marítimo." },
  { id: "jet", name: "Jato Executivo", cat: "luxury", price: 260000000, qol: 28, rep: 60, dep: 0.05, up: 1200000, tier: 7, icon: "✈️", desc: "O mundo inteiro como quintal." },
];
export const ITEM: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

/* ─────────────── EVENTOS ECONÔMICOS ─────────────── */
export interface EventDef {
  id: string; title: string; text: string; kind: Kind; w: number; dur: number;
  eco?: { gdp?: number; infl?: number; unemp?: number; sent?: number; sel?: number };
  mkt?: number; jump?: number; sec?: Partial<Record<Sector, [number, number]>>; dem?: Record<string, number>; cost?: Record<string, number>;
  re?: number; minDay?: number; cd?: number; crisis?: boolean; special?: "ma" | "bull" | "bear";
}
export const EVENTS: EventDef[] = [
  { id: "crise", title: "Crise financeira global", text: "Bancos quebram no exterior e o pânico chega à bolsa local. Crédito seca, demanda desaba e o desemprego dispara.", kind: "bad", w: 0.7, dur: 120, eco: { gdp: -5, unemp: 3.5, sent: -0.7, infl: -0.5, sel: -1 }, mkt: -0.16, jump: -12, sec: { finance: [-8, -0.05], construction: [-6, -0.05], crypto: [-10, -0.1] }, dem: { all: 0.85, concessionaria: 0.65, construtora: 0.7, banco: 0.8, restaurante: 0.85, roupas: 0.8 }, re: -6, minDay: 150, cd: 700, crisis: true },
  { id: "bolha", title: "Estouro da bolha tecnológica", text: "Avaliações exageradas de empresas de tecnologia despencam. Investidores fogem do setor.", kind: "bad", w: 0.6, dur: 90, eco: { gdp: -1, sent: -0.4 }, jump: -3, sec: { tech: [-18, -0.22], crypto: [-8, -0.1] }, dem: { tech: 0.7 }, minDay: 120, cd: 500, crisis: true },
  { id: "petroleo", title: "Choque do petróleo", text: "Conflito no exterior dispara o preço do barril. Combustíveis e fretes ficam mais caros.", kind: "bad", w: 0.7, dur: 100, eco: { infl: 3.5, gdp: -1.5, sent: -0.3 }, sec: { energy: [10, 0.1], industry: [-4, -0.04] }, cost: { transporte: 1.3, fabrica: 1.15, supermercado: 1.08, all: 1.03 }, dem: { transporte: 0.92 }, minDay: 90, cd: 400 },
  { id: "boom", title: "Boom econômico", text: "Crescimento acima do esperado: consumo aquecido e empregos em alta.", kind: "good", w: 1, dur: 150, eco: { gdp: 3, unemp: -2, sent: 0.5 }, mkt: 0.1, jump: 4, dem: { all: 1.12 }, re: 3, cd: 300 },
  { id: "ia", title: "Revolução da Inteligência Artificial", text: "Uma nova geração de IA transforma indústrias. Empresas de tecnologia disparam.", kind: "good", w: 0.8, dur: 120, eco: { sent: 0.3, gdp: 0.5 }, sec: { tech: [10, 0.15] }, dem: { tech: 1.3 }, cd: 400 },
  { id: "pandemia", title: "Pandemia global", text: "Uma nova doença paralisa a economia. Restaurantes e lojas fecham, saúde e tecnologia sobem.", kind: "bad", w: 0.4, dur: 140, eco: { gdp: -4, unemp: 3, sent: -0.6 }, mkt: -0.08, jump: -14, sec: { health: [8, 0.1], tech: [2, 0.03] }, dem: { restaurante: 0.4, roupas: 0.55, transporte: 0.6, concessionaria: 0.7, supermercado: 1.15, tech: 1.15, all: 0.9 }, minDay: 240, cd: 1200, crisis: true },
  { id: "corte", title: "Banco Central corta os juros", text: "A taxa Selic é reduzida. Crédito mais barato e fundos imobiliários em alta.", kind: "good", w: 1, dur: 60, eco: { sel: -1.5, sent: 0.3 }, sec: { reit: [5, 0.04], tech: [3, 0.03], construction: [5, 0.05] }, dem: { concessionaria: 1.2, construtora: 1.2 }, minDay: 60, cd: 250 },
  { id: "aperto", title: "Aperto monetário surpresa", text: "O Banco Central eleva os juros acima do esperado para conter preços.", kind: "bad", w: 0.9, dur: 60, eco: { sel: 2, sent: -0.3 }, sec: { reit: [-6, -0.05], tech: [-5, -0.04], finance: [3, 0.02], construction: [-7, -0.06] }, dem: { concessionaria: 0.85, construtora: 0.8 }, minDay: 60, cd: 250 },
  { id: "safra", title: "Safra recorde", text: "A produção agrícola bate recorde. Alimentos mais baratos, inflação em queda.", kind: "good", w: 0.8, dur: 90, eco: { infl: -1 }, sec: { consumer: [3, 0.03] }, dem: { supermercado: 1.05 }, cost: { supermercado: 0.92, restaurante: 0.94 }, cd: 300 },
  { id: "greve", title: "Greve geral dos transportes", text: "Paralisação afeta o abastecimento e o fluxo de clientes por algumas semanas.", kind: "bad", w: 0.6, dur: 20, sec: { industry: [-3, 0] }, dem: { all: 0.92 }, cost: { transporte: 1.1, all: 1.02 }, minDay: 60, cd: 200 },
  { id: "bancario", title: "Escândalo bancário", text: "Fraudes em grandes bancos abalam a confiança no sistema financeiro.", kind: "bad", w: 0.5, dur: 60, eco: { sent: -0.3 }, sec: { finance: [-10, -0.06] }, dem: { banco: 0.75 }, minDay: 90, cd: 400 },
  { id: "bull", title: "Rali das criptomoedas", text: "Adoção institucional impulsiona o mercado cripto a novas máximas.", kind: "good", w: 0.8, dur: 60, sec: { crypto: [25, 0.3] }, special: "bull", cd: 250 },
  { id: "bear", title: "Governo restringe criptomoedas", text: "Novas regras restringem exchanges e derrubam o mercado cripto.", kind: "bad", w: 0.6, dur: 40, sec: { crypto: [-30, -0.3] }, special: "bear", cd: 300 },
  { id: "crise_imob", title: "Crise imobiliária", text: "Estoque de imóveis encalha e os preços caem. Construtoras sofrem.", kind: "bad", w: 0.5, dur: 120, eco: { gdp: -1.5, sent: -0.3 }, sec: { construction: [-15, -0.1], finance: [-4, -0.03], reit: [-8, -0.05] }, dem: { construtora: 0.55 }, re: -10, minDay: 150, cd: 600, crisis: true },
  { id: "habitacao", title: "Programa habitacional do governo", text: "Subsídios aquecem o mercado imobiliário e a construção civil.", kind: "good", w: 0.8, dur: 120, eco: { sent: 0.2 }, sec: { construction: [8, 0.06], reit: [3, 0.02] }, dem: { construtora: 1.3 }, re: 5, cd: 400 },
  { id: "reforma", title: "Reforma tributária aprovada", text: "Simplificação de impostos melhora a confiança dos empresários.", kind: "good", w: 0.6, dur: 40, eco: { sent: 0.25, gdp: 0.4 }, jump: 2, cd: 400 },
  { id: "enchente", title: "Enchentes atingem a cidade", text: "Chuvas fortes alagam bairros inteiros e prejudicam o comércio.", kind: "bad", w: 0.5, dur: 30, eco: { infl: 0.5 }, dem: { all: 0.95 }, cost: { all: 1.04 }, re: -2, minDay: 60, cd: 250 },
  { id: "fusoes", title: "Onda de fusões e aquisições", text: "Grandes grupos compram concorrentes e consolidam setores inteiros.", kind: "good", w: 0.8, dur: 45, eco: { sent: 0.3 }, jump: 3, special: "ma", cd: 200 },
  { id: "export", title: "Alta das exportações", text: "Demanda externa aquece a indústria nacional.", kind: "good", w: 0.8, dur: 90, eco: { gdp: 1.5 }, sec: { industry: [5, 0.05] }, dem: { fabrica: 1.25, transporte: 1.08 }, cd: 300 },
  { id: "inflacao", title: "Inflação dispara", text: "Preços sobem rápido e o Banco Central precisa reagir.", kind: "bad", w: 0.7, dur: 90, eco: { infl: 3, sent: -0.3, sel: 1 }, cost: { all: 1.06 }, minDay: 90, cd: 400 },
  { id: "commodities", title: "Superciclo de commodities", text: "Minério e petróleo em alta alimentam o setor primário.", kind: "good", w: 0.6, dur: 120, eco: { gdp: 1, infl: 1 }, sec: { energy: [8, 0.07], industry: [6, 0.05] }, cd: 500 },
  { id: "guerra", title: "Guerra comercial", text: "Tarifas travam o comércio internacional e a indústria sofre.", kind: "bad", w: 0.6, dur: 90, eco: { gdp: -1.5, sent: -0.35 }, sec: { industry: [-6, -0.06] }, dem: { fabrica: 0.8 }, minDay: 90, cd: 400 },
  { id: "confianca", title: "Confiança do consumidor dispara", text: "Famílias otimistas aumentam gastos em todo o varejo.", kind: "good", w: 0.9, dur: 60, eco: { sent: 0.3 }, sec: { consumer: [3, 0.03] }, dem: { all: 1.06 }, cd: 200 },
];

/* ─────────────── CONQUISTAS ─────────────── */
export interface AchDef { id: string; name: string; desc: string; icon: string; check?: (s: GameState) => boolean }
export const ACHIEVEMENTS: AchDef[] = [
  { id: "gig", name: "Mão na massa", desc: "Complete seu primeiro bico.", icon: "🚲" },
  { id: "job", name: "Carteira assinada", desc: "Consiga um emprego formal.", icon: "💼", check: (s) => !!s.job },
  { id: "account", name: "Cliente bancário", desc: "Abra uma conta bancária.", icon: "🏦", check: (s) => s.accounts.length > 0 },
  { id: "card", name: "Crédito aprovado", desc: "Receba seu primeiro cartão de crédito.", icon: "💳", check: (s) => s.cards.length > 0 },
  { id: "invest", name: "Investidor", desc: "Faça seu primeiro investimento.", icon: "📈", check: (s) => Object.keys(s.portfolio).length > 0 || s.bonds.length > 0 },
  { id: "dividend", name: "Renda passiva", desc: "Receba seu primeiro dividendo.", icon: "💸", check: (s) => s.divTotal > 0 },
  { id: "diver", name: "Diversificado", desc: "Tenha 6 ou mais ativos diferentes.", icon: "🧺", check: (s) => Object.keys(s.portfolio).length >= 6 },
  { id: "degree", name: "Diplomado", desc: "Conclua uma graduação.", icon: "🎓", check: (s) => s.edu >= 3 },
  { id: "loanpaid", name: "Bom pagador", desc: "Quite um empréstimo.", icon: "✅" },
  { id: "firstbiz", name: "Empreendedor", desc: "Funde sua primeira empresa.", icon: "🏪", check: (s) => s.biz.length > 0 },
  { id: "profit", name: "No azul", desc: "Feche um mês com lucro em uma empresa.", icon: "🟢" },
  { id: "chain", name: "Rede de lojas", desc: "Tenha 5 filiais de uma mesma empresa.", icon: "🔗", check: (s) => s.biz.some((b) => b.branches >= 5) },
  { id: "acquire", name: "Tubarão", desc: "Adquira uma empresa concorrente.", icon: "🦈" },
  { id: "global", name: "Multinacional", desc: "Expanda uma empresa para o escopo Global.", icon: "🌐", check: (s) => s.biz.some((b) => b.scope >= 3) },
  { id: "home", name: "Casa própria", desc: "Compre seu primeiro imóvel.", icon: "🏠", check: (s) => s.props.length > 0 },
  { id: "landlord", name: "Senhorio", desc: "Alugue 3 imóveis ao mesmo tempo.", icon: "🔑", check: (s) => s.props.filter((p) => p.rented).length >= 3 },
  { id: "car", name: "Na estrada", desc: "Compre um carro.", icon: "🚗", check: (s) => s.items.some((i) => i.iid.startsWith("car")) },
  { id: "luxury", name: "Vida de luxo", desc: "Possua um item de luxo de grande valor.", icon: "🛥️", check: (s) => s.items.some((i) => ["boat", "heli", "yacht", "jet", "car5", "car6"].includes(i.iid)) },
  { id: "nw100k", name: "Seis dígitos", desc: "Alcance R$ 100 mil de patrimônio.", icon: "💰", check: (s) => s.nw >= 1e5 },
  { id: "nw1m", name: "Milionário", desc: "Alcance R$ 1 milhão.", icon: "🤑", check: (s) => s.nw >= 1e6 },
  { id: "nw10m", name: "Multimilionário", desc: "Alcance R$ 10 milhões.", icon: "🏆", check: (s) => s.nw >= 1e7 },
  { id: "nw100m", name: "Centimilionário", desc: "Alcance R$ 100 milhões.", icon: "👑", check: (s) => s.nw >= 1e8 },
  { id: "nw1b", name: "Bilionário", desc: "Alcance R$ 1 bilhão.", icon: "🌍", check: (s) => s.nw >= 1e9 },
  { id: "survivor", name: "Sobrevivente", desc: "Atravesse uma crise econômica com patrimônio positivo.", icon: "🛡️" },
  { id: "bankrupt", name: "Aprendendo com os erros", desc: "Sofra uma falência. Levante e tente de novo.", icon: "📉" },
  { id: "philan", name: "Filantropo", desc: "Faça doações significativas.", icon: "❤️", check: (s) => s.phil >= 10 },
];
