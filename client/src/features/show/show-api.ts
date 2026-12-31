import { api, createApi } from "../../shared/api/client";

export type Game = "answers" | "drawing" | "snow";
export type Stroke = { color: number; points: [number, number][] };
export type Entry = string | Stroke[];
export type Show = {
  code?: string;
  game: Game | null;
  phase: "lobby" | "play" | "review" | "vote" | "results";
  prompt: string;
  round: string;
  endsAt: number | null;
  now: number;
  teams: {
    id: number;
    name: string;
    members: number;
    connected: boolean;
    submitted: boolean;
    voted: boolean;
    snow: number;
    points: number;
    joinCode?: string;
  }[];
  entries: { id: number; entry: Entry; hidden: boolean }[];
  result?: { id: number; score: number }[];
  me?: { id: number; vote?: number };
};

const key = "keep-show-team";
export const teamToken = () => localStorage.getItem(key);
export const setTeamToken = (token: string) => localStorage.setItem(key, token);
export const clearTeamToken = () => localStorage.removeItem(key);
const teamApi = createApi(teamToken);
const publicApi = createApi(() => null);

export const showApi = {
  host: () => api.get<Show | null>("/show/host"),
  create: (round: string | null) =>
    api.post<Show>("/show/host/create", { round }),
  action: (round: string, action: string, extra: object = {}) =>
    api.post<Show>("/show/host", { round, action, ...extra }),
  screen: (code: string) =>
    publicApi.get<Show>("/show/screen/" + encodeURIComponent(code)),
  join: (code: string) =>
    publicApi.post<{ token: string; state: Show }>("/show/join", { code }),
  team: () => teamApi.get<Show>("/show/team"),
  play: (round: string, action: string, extra: object = {}) =>
    teamApi.post<Show>("/show/team", { round, action, ...extra }),
};
