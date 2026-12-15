import type { AllStandingsResponse, LeagueStandings } from './types';

const API_BASE = 'https://football-data-collector.littleark.workers.dev/api';

export async function fetchAllStandings(season?: number): Promise<AllStandingsResponse> {
  const url = new URL(`${API_BASE}/standings`);
  if (season) url.searchParams.set('season', season.toString());

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error('Failed to fetch standings');
  return res.json();
}

export async function fetchLeagueStandings(code: string, season?: number): Promise<LeagueStandings> {
  const url = new URL(`${API_BASE}/standings/${code}`);
  if (season) url.searchParams.set('season', season.toString());

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Failed to fetch ${code} standings`);
  return res.json();
}

export interface TeamMatch {
  matchday: number;
  date: string;
  opponentId: number;
  opponentName: string;
  home: boolean;
  points: number;
  gf: number;
  ga: number;
  cumulativePoints: number;
}

export interface LeagueMatchesResponse {
  season: number;
  league: { id: number; name: string; code: string };
  teamMatches: Record<number, TeamMatch[]>;
  upcomingFixtures?: Array<{
    id: number;
    date: string;
    matchday: number | null;
    homeTeamId: number;
    awayTeamId: number;
  }>;
  teams: Array<{ id: number; name: string; short_name: string; tla: string; crest_url: string }>;
}

export async function fetchLeagueMatches(code: string, season?: number): Promise<LeagueMatchesResponse> {
  const url = new URL(`${API_BASE}/standings/${code}/matches`);
  if (season) url.searchParams.set('season', season.toString());

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Failed to fetch ${code} matches`);
  return res.json();
}
