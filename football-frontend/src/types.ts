export interface Team {
  id: number;
  name: string;
  shortName: string | null;
  tla: string | null;
  crest: string | null;
}

export interface StandingRow {
  position: number;
  played: number;
  won: number;
  draw: number;
  lost: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  form: string | null;
  team: Team;
}

export interface League {
  id: number;
  name: string;
  code: string;
  country: string | null;
  logo_url: string | null;
  type: string | null;
}

export interface LeagueStandings {
  season: number;
  league: League;
  standings: StandingRow[];
}

export interface AllStandingsResponse {
  season: number;
  leagues: LeagueStandings[];
}