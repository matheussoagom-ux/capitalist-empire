"use client";
import { useSyncExternalStore } from "react";
import type { GameState, Kind } from "./types";
import { hydrate, netWorth, newGame, tick, checkTier } from "./engine";
import type { Res } from "./actions";

const SAVE_KEY = "imperio-capitalista-save-v1";
const PREF_KEY = "imperio-capitalista-prefs-v1";

/* ───────── estado do jogo ───────── */
let state: GameState | null = null;
let rev = 0;
const listeners = new Set<() => void>();
export const getState = () => state;
export function emit() {
  rev++;
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export function useGame(): GameState | null {
  useSyncExternalStore(subscribe, () => rev, () => 0);
  return state;
}
export function useRev() {
  return useSyncExternalStore(subscribe, () => rev, () => 0);
}

/* ───────── UI ───────── */
export interface UIState {
  app: string | null;
  tab: string;
  arg: string;
  nonce: number;
  speed: number;
  autoPause: boolean;
  sound: boolean;
  pauseInApps: boolean;
  resume: number;
}
export const ui: UIState = { app: null, tab: "", arg: "", nonce: 0, speed: 0, autoPause: true, sound: true, pauseInApps: true, resume: 0 };
let uiRev = 0;
const uiListeners = new Set<() => void>();
const uiSub = (l: () => void) => {
  uiListeners.add(l);
  return () => {
    uiListeners.delete(l);
  };
};
export function emitUI() {
  uiRev++;
  uiListeners.forEach((l) => l());
}
export function useUI() {
  useSyncExternalStore(uiSub, () => uiRev, () => 0);
  return ui;
}
export function openApp(app: string, tab = "", arg = "") {
  if (!ui.app && ui.pauseInApps && ui.speed > 0) {
    ui.resume = ui.speed;
    ui.speed = 0;
  }
  ui.app = app;
  ui.tab = tab;
  ui.arg = arg;
  ui.nonce++;
  emitUI();
}
export function closeApp() {
  ui.app = null;
  if (ui.resume) {
    ui.speed = ui.resume;
    ui.resume = 0;
    lastTick = performance.now();
  }
  emitUI();
}
export function setSpeed(n: number) {
  ui.speed = n;
  lastTick = performance.now();
  emitUI();
  savePrefs();
}

/* ───────── toasts ───────── */
export interface Toast { id: number; text: string; kind: Kind }
let toasts: Toast[] = [];
let toastSeq = 0;
let toastRev = 0;
const toastListeners = new Set<() => void>();
export function toast(text: string, kind: Kind = "info") {
  if (!text) return;
  toastSeq++;
  const t = { id: toastSeq, text, kind };
  toasts = [...toasts.slice(-4), t];
  toastRev++;
  toastListeners.forEach((l) => l());
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id);
    toastRev++;
    toastListeners.forEach((l) => l());
  }, 5200);
}
export function useToasts() {
  useSyncExternalStore(
    (l) => {
      toastListeners.add(l);
      return () => {
        toastListeners.delete(l);
      };
    },
    () => toastRev,
    () => 0,
  );
  return toasts;
}
let lastNote = 0;
function flushNotes(s: GameState) {
  let pause = false;
  for (const n of s.inbox) {
    if (n.id > lastNote) {
      lastNote = n.id;
      toast(n.text, n.kind);
      if (/^(🚨|💥|⚠️)/.test(n.text)) pause = true;
    }
  }
  if (pause && ui.autoPause && ui.speed > 0) setSpeed(0);
}

/* ───────── ações ───────── */
export function act<T extends Res>(fn: (s: GameState) => T, silent = false): T {
  const s = state;
  if (!s) return { ok: false, msg: "Sem jogo." } as T;
  const r = fn(s);
  const nw = netWorth(s);
  s.nw = nw.nw;
  checkTier(s, nw.stocks + nw.bonds);
  if (!silent && r.msg) toast(r.msg, r.ok ? "good" : "bad");
  flushNotes(s);
  emit();
  return r;
}

/* ───────── tempo ───────── */
export const DAY_MS = 1100;
let lastTick = 0;
export function dayProgress() {
  if (!ui.speed) return -1;
  return Math.min(1, (performance.now() - lastTick) / (DAY_MS / ui.speed));
}
export function advance(days: number) {
  const s = state;
  if (!s) return;
  for (let i = 0; i < days; i++) tick(s);
  flushNotes(s);
  emit();
  save();
}
let timer: ReturnType<typeof setInterval> | null = null;
function startLoop() {
  if (timer) return;
  lastTick = performance.now();
  timer = setInterval(() => {
    const s = state;
    if (!s || !ui.speed) {
      lastTick = performance.now();
      return;
    }
    const step = DAY_MS / ui.speed;
    const now = performance.now();
    let n = 0;
    while (now - lastTick >= step && n < 5) {
      lastTick += step;
      tick(s);
      n++;
    }
    if (now - lastTick > step * 5) lastTick = now;
    if (n) {
      flushNotes(s);
      emit();
    }
  }, 50);
}
let saveTimer: ReturnType<typeof setInterval> | null = null;

/* ───────── persistência ───────── */
export function save() {
  if (!state) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    /* quota */
  }
}
function savePrefs() {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify({ autoPause: ui.autoPause, sound: ui.sound, pauseInApps: ui.pauseInApps }));
  } catch {
    /* ignore */
  }
}
export function setPref(k: "autoPause" | "sound" | "pauseInApps", v: boolean) {
  ui[k] = v;
  savePrefs();
  emitUI();
}
export function hasSave() {
  try {
    return !!localStorage.getItem(SAVE_KEY);
  } catch {
    return false;
  }
}
export function saveInfo() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState;
    return { name: s.name, day: s.day, nw: s.nw, tier: s.tier };
  } catch {
    return null;
  }
}
function boot(s: GameState) {
  state = s;
  lastNote = s.seq;
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY) ?? "{}");
    if (typeof p.autoPause === "boolean") ui.autoPause = p.autoPause;
    if (typeof p.sound === "boolean") ui.sound = p.sound;
    if (typeof p.pauseInApps === "boolean") ui.pauseInApps = p.pauseInApps;
  } catch {
    /* ignore */
  }
  ui.speed = 0;
  ui.resume = 0;
  ui.app = null;
  startLoop();
  if (!saveTimer) {
    saveTimer = setInterval(save, 12000);
    window.addEventListener("beforeunload", save);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        save();
        if (ui.speed) setSpeed(0);
      }
    });
  }
  emit();
  emitUI();
}
export function loadGame(): boolean {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const s = hydrate(JSON.parse(raw));
    if (!s) return false;
    boot(s);
    return true;
  } catch {
    return false;
  }
}
export function startNew(name: string) {
  const s = newGame(name);
  boot(s);
  save();
  setSpeed(1);
}
export function quitToTitle() {
  save();
  state = null;
  ui.speed = 0;
  ui.resume = 0;
  ui.app = null;
  emit();
  emitUI();
}
export function resetGame() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* ignore */
  }
  state = null;
  ui.speed = 0;
  ui.app = null;
  emit();
  emitUI();
}
export function exportSave(): string {
  return state ? JSON.stringify(state) : "";
}
export function importSave(text: string): boolean {
  try {
    const s = hydrate(JSON.parse(text));
    if (!s) return false;
    boot(s);
    save();
    return true;
  } catch {
    return false;
  }
}

export async function submitScore() {
  const s = state;
  if (!s) return;
  try {
    const r = await fetch("/api/leaderboard", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: s.name, nw: Math.round(s.nw), tier: s.tier, days: s.day }) });
    if (r.ok) toast("🏆 Pontuação registrada no ranking global!", "good");
    else toast("Não foi possível registrar agora.", "bad");
  } catch {
    toast("Sem conexão com o ranking.", "bad");
  }
}
