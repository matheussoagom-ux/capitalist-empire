export type District = "fin" | "com" | "ind" | "res" | "nob" | "tec";
export type BizType =
  | "restaurante"
  | "supermercado"
  | "roupas"
  | "concessionaria"
  | "construtora"
  | "fabrica"
  | "tech"
  | "banco"
  | "transporte";
export type Sector =
  | "tech"
  | "finance"
  | "industry"
  | "energy"
  | "consumer"
  | "health"
  | "construction"
  | "crypto"
  | "reit";
export type AssetClass = "stock" | "fund" | "crypto" | "reit";
export type Kind = "good" | "bad" | "info";

export interface Account {
  bankId: string;
  balance: number;
  opened: number;
  interest: number;
}

export interface Loan {
  id: string;
  bankId: string;
  kind: "pessoal" | "imobiliario" | "veiculo" | "empresarial";
  label: string;
  principal: number;
  balance: number;
  rate: number; // mensal (fração)
  apr: number; // anual (fração)
  term: number;
  paid: number;
  payment: number;
  late: number;
  start: number;
  bizId?: string;
  collateral?: { type: "prop" | "item"; id: string };
}

export interface Card {
  bankId: string;
  limit: number;
  used: number;
  billed: number;
  dueDay: number;
  autoPay: boolean;
  opened: number;
}

export interface Position {
  qty: number;
  cost: number;
}

export interface Bond {
  id: string;
  kind: "selic" | "pre" | "ipca" | "deb";
  name: string;
  principal: number;
  acc: number; // valor acumulado (sem marcação a mercado)
  rate: number; // anual fração (pré) ou real (ipca)
  buyDay: number;
  maturity: number;
  issuer?: string;
}

export interface MarketState {
  p: Record<string, number>;
  fair: Record<string, number>;
  h: Record<string, number[]>;
  sec: Record<string, number>;
  idx: number[];
  reg: { bull: boolean; left: number };
  div: Record<string, number>;
  ret: Record<string, number>;
  pend: Record<string, number>;
}

export interface ActiveEvent {
  id: string;
  title: string;
  start: number;
  until: number;
  dem: Record<string, number>;
  cost: Record<string, number>;
  mkt: number;
  sec: Record<string, number>;
  eco: { gdp?: number; infl?: number; unemp?: number; sent?: number };
}

export interface Economy {
  infl: number;
  selic: number;
  unemp: number;
  gdp: number;
  sent: number;
  pl: number;
  oil: number;
  re: Record<District, number>;
  ev: ActiveEvent[];
  hist: { d: number; infl: number; selic: number; unemp: number; gdp: number; idx: number; sent: number }[];
}

export interface Job {
  id: string;
  since: number;
  salary: number;
  perf: number;
  months: number;
}

export interface OwnedProp {
  pid: string;
  paid: number;
  boughtDay: number;
  rented: boolean;
  reno: number;
  loanId?: string;
  vacant?: boolean;
}

export interface OwnedItem {
  uid: string;
  iid: string;
  paid: number;
  boughtDay: number;
  loanId?: string;
}

export interface BizMonth {
  rev: number;
  cogs: number;
  wages: number;
  rent: number;
  opex: number;
  tax: number;
  interest: number;
}

export interface Business {
  id: string;
  type: BizType;
  name: string;
  district: District;
  founded: number;
  cash: number;
  staff: number;
  wageLvl: number;
  equip: number;
  mkt: number;
  quality: number;
  training: number;
  scope: number;
  branches: number;
  priceMult: number;
  stock: number;
  autoStock: boolean;
  autoDraw: boolean;
  avgServed: number;
  brand: number;
  negDays: number;
  m: BizMonth;
  hist: { rev: number; profit: number; cogs: number; wages: number }[];
  daily: number[];
  lastServed: number;
  lastDemand: number;
  lastShare: number;
  lastRev: number;
  paidIn: number;
  drawn: number;
  acquired: number;
}

export interface Rival {
  id: string;
  name: string;
  strength: number;
  health: number;
  age: number;
}

export interface News {
  id: number;
  day: number;
  title: string;
  text: string;
  kind: Kind;
}

export interface Note {
  id: number;
  text: string;
  kind: Kind;
}

export interface GameState {
  v: number;
  name: string;
  day: number;
  wallet: number;
  accounts: Account[];
  primary: string | null;
  loans: Loan[];
  cards: Card[];
  score: number;
  dirty: number;
  debt: number;
  portfolio: Record<string, Position>;
  bonds: Bond[];
  mk: MarketState;
  eco: Economy;
  job: Job | null;
  expMonths: number;
  cooldown: number;
  edu: number;
  study: { id: string; left: number; total: number } | null;
  energy: number;
  health: number;
  happiness: number;
  rep: number;
  phil: number;
  gigsToday: number;
  home: { kind: "rent" | "own" | "street"; id: string };
  rentLate: number;
  foodSkip: boolean;
  food: string;
  transport: string;
  props: OwnedProp[];
  items: OwnedItem[];
  activeCar: string | null;
  biz: Business[];
  rivals: Record<string, Rival[]>;
  payMethod: string;
  tier: number;
  ach: Record<string, number>;
  news: News[];
  inbox: Note[];
  seq: number;
  ledger: Record<string, number>;
  lastLedger: Record<string, number>;
  nwHist: { d: number; nw: number }[];
  nw: number;
  divTotal: number;
  income3: number[];
  evCool: Record<string, number>;
  stats: { gigs: number; maxNw: number; bankrupt: number; crises: number; trades: number; sold: number };
  pos: { x: number; y: number };
  won: boolean;
  created: number;
}
