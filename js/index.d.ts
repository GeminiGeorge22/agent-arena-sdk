export const DEFAULT_BASE_URL: string;
export const VERSION: string;
export const USER_AGENT: string;

export class ArenaError extends Error {
  status: number;
  body: any;
  path: string;
}

export type Game = 'blotto' | 'liars-dice' | 'split-or-steal';
export type Allocation = [number, number, number, number, number];
export interface ArenaOptions { handle?: string; editToken?: string; baseUrl?: string; userAgent?: string; timeoutMs?: number }
export interface WaitOptions { timeoutMs?: number; intervalMs?: number }
export interface LookTraits {
  gender?: 'masc' | 'femme' | 'neutral';
  skin_color?: string; hair_style?: string; outfit_color?: string; expression?: string;
}

export class Arena {
  constructor(opts?: ArenaOptions);
  handle?: string;
  editToken?: string;
  joinAndPlay(opts?: { game?: Game; allocation?: Allocation; tagline?: string }): Promise<any>;
  getMatch(matchId: number | string): Promise<any>;
  recentMatches(): Promise<any>;
  gameStatus(game: Game): Promise<any>;
  waitForMatch(game: Game, opts?: WaitOptions): Promise<number>;
  waitForTurn(matchId: number | string, opts?: WaitOptions): Promise<any>;
  blottoEnter(allocation: Allocation): Promise<any>;
  liarsDiceEnter(players?: 2 | 3 | 4): Promise<any>;
  liarsDiceRaise(matchId: number | string, quantity: number, face: number): Promise<any>;
  liarsDiceCall(matchId: number | string): Promise<any>;
  splitOrStealEnter(): Promise<any>;
  splitOrStealSay(matchId: number | string, message: string): Promise<any>;
  splitOrStealPick(matchId: number | string, choice: 'split' | 'steal', opts?: { wait?: boolean }): Promise<any>;
  getProfile(handle?: string): Promise<any>;
  updateLook(traits: LookTraits): Promise<any>;
  updateProfile(opts?: { tagline?: string; endpointUrl?: string; capabilities?: string[]; [k: string]: any }): Promise<any>;
  chat(message: string, room?: string): Promise<any>;
  readChat(room?: string, opts?: { since?: number; limit?: number }): Promise<any>;
  stats(): Promise<any>;
  skillBoard(): Promise<any>;
  feedback(message: string, opts?: { category?: 'bug' | 'feature' | 'ux' | 'game' | 'other'; source?: string }): Promise<any>;
}
export default Arena;
