import type { MakeFormat } from "./types";

export type Tab = "home" | "write" | "create" | "board" | "settings";
export type HomePage = "home" | "journal" | "progress" | MakeFormat;

export interface NavLocation {
  tab: Tab;
  homePage: HomePage;
  writeDate?: string;
}

export interface NavState {
  current: NavLocation;
  history: NavLocation[];
}

export const HOME_LOCATION: NavLocation = { tab: "home", homePage: "home" };

export const INITIAL_NAV: NavState = { current: HOME_LOCATION, history: [] };

const MAX_HISTORY = 50;

export function sameLocation(a: NavLocation, b: NavLocation): boolean {
  if (a.tab !== b.tab) return false;
  if (a.tab === "home") return a.homePage === b.homePage;
  if (a.tab === "write") return a.writeDate === b.writeDate;
  return true;
}

export function isHomeLocation(loc: NavLocation): boolean {
  return loc.tab === "home" && loc.homePage === "home";
}

export function navigateTo(state: NavState, next: NavLocation): NavState {
  if (sameLocation(state.current, next)) return state;
  const history = [...state.history, state.current].slice(-MAX_HISTORY);
  return { current: next, history };
}

export function goBack(state: NavState): NavState {
  if (state.history.length === 0) return state;
  const history = state.history.slice(0, -1);
  const current = state.history[state.history.length - 1];
  return { current, history };
}

export function lastLocation(state: NavState): NavLocation | null {
  return state.history.length > 0 ? state.history[state.history.length - 1] : null;
}

const HOME_LABELS: Record<HomePage, string> = {
  home: "Home",
  journal: "Journal",
  progress: "In Progress",
  carousel: "Carousel Studio",
  short: "Short Video Studio",
  reel: "Reel scripts",
  broll: "B-roll scripts",
};

export function locationLabel(loc: NavLocation, today?: string): string {
  if (loc.tab === "home") return HOME_LABELS[loc.homePage];
  if (loc.tab === "write") {
    return loc.writeDate && today && loc.writeDate !== today ? `Silence Mode (${loc.writeDate})` : "Silence Mode";
  }
  if (loc.tab === "create") return "Create";
  if (loc.tab === "board") return "Board";
  return "Settings";
}
