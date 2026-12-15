import { UPDATE_FORM } from './form.mjs';

type Bindings = {
  DB: D1Database;
  FOOTBALL_API_KEY?: string;
  FOOTBALL_API_BASE: string;
  COLLECT_TOKEN?: string;
};

// Target leagues to collect (free tier covers these major leagues)
const TARGET_LEAGUES = [
  { code: 'PL', name: 'Premier League' },
  { code: 'PD', name: 'La Liga' },
  { code: 'SA', name: 'Serie A' },
  { code: 'BL1', name: 'Bundesliga' },
  { code: 'FL1', name: 'Ligue 1' },
  { code: 'DED', name: 'Eredivisie' },
  { code: 'PPL', name: 'Primeira Liga' },
  { code: 'CL', name: 'Champions League' },
];

const LEAGUES_PER_DAY = 3;

function getLeaguesForToday(): typeof TARGET_LEAGUES {
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
  const startIndex = (dayOfYear * LEAGUES_PER_DAY) % TARGET_LEAGUES.length;
  const selected = [];
  for (let i = 0; i < LEAGUES_PER_DAY; i++) {
    selected.push(TARGET_LEAGUES[(startIndex + i) % TARGET_LEAGUES.length]);
  }
  return selected;
}

const RATE_LIMIT_DELAY_MS = 6500; // 10 req/min = 6s between requests, add buffer

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchFromAPI(env: Bindings, endpoint: string): Promise<any> {
  const apiKey = env.FOOTBALL_API_KEY?.trim();
  if (!apiKey) throw new Error('Missing FOOTBALL_API_KEY binding');
  console.log(`    ⏳ Waiting ${RATE_LIMIT_DELAY_MS/1000}s (rate limit)...`);
  await sleep(RATE_LIMIT_DELAY_MS);
  console.log(`    🌐 GET ${endpoint}`);
  const response = await fetch(`${env.FOOTBALL_API_BASE}${endpoint}`, {
    headers: {
      'X-Auth-Token': apiKey,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`API error: ${response.status} ${response.statusText} - ${errorText}`);
  }

  return response.json();
}

interface LeagueUpdate {
  last_update: string;
  season: number | null;
}

function recordUpdate(db: D1Database, leagueId: number, season: number, startedAt: string) {
  return db.prepare(`
    INSERT INTO league_updates (league_id, last_update, season)
    VALUES (?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), ?)
    ON CONFLICT(league_id) DO UPDATE SET
      last_update = CASE
        WHEN julianday(league_updates.last_update) > julianday(?) THEN NULL
        ELSE excluded.last_update
      END,
      season = excluded.season
  `).bind(leagueId, season, startedAt);
}

function upsertLeague(db: D1Database, league: any) {
  return db.prepare(`
    INSERT INTO leagues (id, name, code, country, logo_url, type)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(code) DO UPDATE SET
      name = excluded.name,
      country = excluded.country,
      logo_url = excluded.logo_url,
      type = excluded.type,
      updated_at = CURRENT_TIMESTAMP
  `).bind(
    league.id,
    league.name,
    league.code,
    league.area?.name || null,
    league.emblem || null,
    league.type || null
  );
}

function upsertTeam(db: D1Database, team: any, leagueId: number) {
  return db.prepare(`
    INSERT INTO teams (id, name, short_name, tla, crest_url, address, website, founded, club_colors, venue, league_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      short_name = excluded.short_name,
      tla = excluded.tla,
      crest_url = excluded.crest_url,
      address = excluded.address,
      website = excluded.website,
      founded = excluded.founded,
      club_colors = excluded.club_colors,
      venue = excluded.venue,
      league_id = excluded.league_id,
      updated_at = CURRENT_TIMESTAMP
  `).bind(
    team.id,
    team.name,
    team.shortName || null,
    team.tla || null,
    team.crest || null,
    team.address || null,
    team.website || null,
    team.founded || null,
    team.clubColors || null,
    team.venue || null,
    leagueId
  );
}

function upsertMatch(db: D1Database, match: ProviderMatch, leagueId: number, season: number) {
  const score = match.score?.fullTime;
  const scoreHT = match.score?.halfTime;

  return db.prepare(`
    INSERT INTO matches (id, utc_date, status, matchday, stage, home_team_id, away_team_id, league_id, home_score, away_score, home_score_ht, away_score_ht, winner, season)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      utc_date = excluded.utc_date,
      status = excluded.status,
      matchday = excluded.matchday,
      stage = excluded.stage,
      home_team_id = excluded.home_team_id,
      away_team_id = excluded.away_team_id,
      league_id = excluded.league_id,
      home_score = excluded.home_score,
      away_score = excluded.away_score,
      home_score_ht = excluded.home_score_ht,
      away_score_ht = excluded.away_score_ht,
      winner = excluded.winner,
      season = excluded.season,
      updated_at = CURRENT_TIMESTAMP
  `).bind(
    match.id,
    match.utcDate,
    match.status,
    match.matchday || null,
    match.stage || null,
    match.homeTeam?.id,
    match.awayTeam?.id,
    leagueId,
    score?.home ?? null,
    score?.away ?? null,
    scoreHT?.home ?? null,
    scoreHT?.away ?? null,
    match.score?.winner || null,
    season
  );
}

function upsertStanding(db: D1Database, standing: ProviderStanding, leagueId: number, season: number) {
  return db.prepare(`
    INSERT INTO standings (league_id, team_id, season, position, played, won, draw, lost, points, goals_for, goals_against, goal_difference, form)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(league_id, team_id, season) DO UPDATE SET
      position = excluded.position,
      played = excluded.played,
      won = excluded.won,
      draw = excluded.draw,
      lost = excluded.lost,
      points = excluded.points,
      goals_for = excluded.goals_for,
      goals_against = excluded.goals_against,
      goal_difference = excluded.goal_difference,
      form = excluded.form,
      updated_at = CURRENT_TIMESTAMP
  `).bind(
    leagueId,
    standing.team?.id,
    season,
    standing.position,
    standing.playedGames,
    standing.won,
    standing.draw,
    standing.lost,
    standing.points,
    standing.goalsFor,
    standing.goalsAgainst,
    standing.goalDifference,
    standing.form || null
  );
}

interface LeagueRecord { id: number; name: string; code: string; }
interface ChartTeamRow {
  id: number;
  name: string;
  short_name: string | null;
  tla: string | null;
  crest_url: string | null;
}
interface ChartMatchRow extends MatchRow {
  utc_date: string;
  matchday: number;
  home_score: number;
  away_score: number;
}
interface ChartMatch {
  matchday: number;
  date: string;
  opponentId: number;
  opponentName: string;
  home: boolean;
  points: number;
  gf: number;
  ga: number;
}

interface MatchRow { home_team_id: number; away_team_id: number; winner: string; }
interface ProviderStanding {
  team: { id: number };
  position: number;
  playedGames: number;
  won: number;
  draw: number;
  lost: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  form?: string | null;
}
interface ProviderMatch {
  id: number;
  utcDate: string;
  status: string;
  matchday: number | null;
  stage: string | null;
  homeTeam: { id: number | null };
  awayTeam: { id: number | null };
  score?: {
    winner?: string | null;
    fullTime?: { home: number | null; away: number | null };
    halfTime?: { home: number | null; away: number | null };
  };
}

function getStandingsTable(payload: {
  standings?: Array<{ type: string; stage?: string; table?: ProviderStanding[] }>;
}, leagueCode: string): ProviderStanding[] {
  const table = payload.standings?.find(group => group.type === 'TOTAL'
    && (leagueCode !== 'CL' || group.stage === 'LEAGUE_STAGE'))?.table;
  if (!table?.length) throw new Error(`No standings available for ${leagueCode}`);
  return table;
}

function getFixtureCountMismatches(
  table: ProviderStanding[],
  fixtures: Iterable<{ home: number; away: number }>,
) {
  const counts = new Map<number, number>();
  for (const { home, away } of fixtures) {
    counts.set(home, (counts.get(home) ?? 0) + 1);
    counts.set(away, (counts.get(away) ?? 0) + 1);
  }
  return table.flatMap(({ team, playedGames }) => {
    const finished = counts.get(team.id) ?? 0;
    return finished === playedGames ? [] : [{ teamId: team.id, standingsPlayed: playedGames, finished }];
  });
}

async function collectLeagueData(env: Bindings, leagueCode: string, forceFull = false) {
  const startedAt = new Date().toISOString();
  const { DB } = env;
  const league = await fetchFromAPI(env, `/competitions/${leagueCode}`);
  const leagueId: number = league.id;
  const season = Number(league.currentSeason?.startDate?.slice(0, 4));
  if (!Number.isInteger(season) || season < 1900) {
    throw new Error(`Missing season start date for ${leagueCode}`);
  }

  const teamData = await fetchFromAPI(env, `/competitions/${leagueCode}/teams?season=${season}`);
  const standingsEndpoint = `/competitions/${leagueCode}/standings?season=${season}`;
  let table = getStandingsTable(await fetchFromAPI(env, standingsEndpoint), leagueCode);

  const update = forceFull ? null : await DB.prepare(`
    SELECT strftime('%Y-%m-%dT%H:%M:%fZ', last_update) AS last_update, season
    FROM league_updates WHERE league_id = ?
  `).bind(leagueId).first<LeagueUpdate>();

  const matchesEndpoint = `/competitions/${leagueCode}/matches?season=${season}`;
  const isIncremental = update?.season === season;
  let endpoint = matchesEndpoint;
  if (isIncremental) {
    const from = new Date(update.last_update);
    from.setUTCDate(from.getUTCDate() - 1);
    const to = new Date(startedAt);
    to.setUTCDate(to.getUTCDate() + 1); // dateTo is exclusive
    endpoint += `&dateFrom=${from.toISOString().slice(0, 10)}&dateTo=${to.toISOString().slice(0, 10)}`;
  }

  const existing = isIncremental ? (await DB.prepare(`
    SELECT id, home_team_id, away_team_id FROM matches
    WHERE league_id = ? AND season = ? AND status = 'FINISHED'
      AND matchday IS NOT NULL AND home_score IS NOT NULL AND away_score IS NOT NULL
      AND (? <> 'CL' OR stage = 'LEAGUE_STAGE')
  `).bind(leagueId, season, leagueCode).all<{
    id: number; home_team_id: number; away_team_id: number;
  }>()).results : [];

  function completedFixtures(matches: ProviderMatch[], incremental: boolean) {
    const result = new Map<number, { home: number; away: number }>();
    if (incremental) {
      for (const match of existing) {
        result.set(match.id, { home: match.home_team_id, away: match.away_team_id });
      }
    }
    for (const match of matches) {
      result.delete(match.id);
      const home = match.homeTeam?.id;
      const away = match.awayTeam?.id;
      if (home != null && away != null && match.status === 'FINISHED' && match.matchday != null
        && match.score?.fullTime?.home != null && match.score?.fullTime?.away != null
        && (leagueCode !== 'CL' || match.stage === 'LEAGUE_STAGE')) {
        result.set(match.id, { home, away });
      }
    }
    return result;
  }

  let { matches }: { matches: ProviderMatch[] } = await fetchFromAPI(env, endpoint);
  let incremental = isIncremental;
  let mismatches = getFixtureCountMismatches(table, completedFixtures(matches, incremental).values());
  if (mismatches.length > 0) {
    console.warn(`Retrying standings and fixtures for ${leagueCode} ${season}`, JSON.stringify(mismatches));
    table = getStandingsTable(await fetchFromAPI(env, standingsEndpoint), leagueCode);
    ({ matches } = await fetchFromAPI(env, matchesEndpoint));
    incremental = false;
    mismatches = getFixtureCountMismatches(table, completedFixtures(matches, false).values());
    if (mismatches.length > 0) {
      throw new Error(`Standings and finished fixtures disagree for ${leagueCode} ${season}: ${JSON.stringify(mismatches)}`);
    }
  }

  const statements = [
    upsertLeague(DB, league),
    ...teamData.teams.map((team: any) => upsertTeam(DB, team, leagueId)),
  ];
  if (!incremental) {
    // Replace the season's stored fixtures as one snapshot.
    statements.push(DB.prepare('DELETE FROM matches WHERE league_id = ? AND season = ?')
      .bind(leagueId, season));
  }
  statements.push(
    ...matches.filter(match => match.homeTeam?.id != null && match.awayTeam?.id != null)
      .map(match => upsertMatch(DB, match, leagueId, season)),
    DB.prepare('DELETE FROM standings WHERE league_id = ? AND season = ?').bind(leagueId, season),
    ...table.map(row => upsertStanding(DB, row, leagueId, season)),
    DB.prepare(UPDATE_FORM).bind(leagueId, season, leagueCode),
    recordUpdate(DB, leagueId, season, startedAt),
  );
  // D1 applies the batch atomically. The final statement rejects stale concurrent syncs.
  await DB.batch(statements);
  console.log(`Collected ${leagueCode} ${season}: ${matches.length} fixtures, ${table.length} teams`);
}

function getRequestedSeason(url: URL) {
  const requested = url.searchParams.get('season');
  if (requested === null) return undefined;
  return /^\d{4}$/.test(requested) ? Number(requested) : null;
}

function defaultSeason() {
  const now = new Date();
  return now.getUTCFullYear() - (now.getUTCMonth() < 6 ? 1 : 0);
}

function publicJson(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': status === 200 ? 'public, max-age=60, s-maxage=300' : 'no-store',
    },
  });
}

// Cron trigger handler
export default {
  async scheduled(event: ScheduledController, env: Bindings, ctx: ExecutionContext) {
    console.log('Cron triggered: Starting football data collection');

    const leaguesToday = getLeaguesForToday();
    console.log(`Collecting ${leaguesToday.length} leagues today:`, leaguesToday.map(l => l.code).join(', '));

    for (const league of leaguesToday) {
      try {
        await collectLeagueData(env, league.code);
      } catch (error) {
        console.error(`Failed to collect ${league.code}:`, error);
      }
    }

    console.log('Football data collection completed');
  },

  async fetch(req: Request, env: Bindings, ctx: ExecutionContext) {
    // Health check endpoint
    if (new URL(req.url).pathname === '/health') {
      return Response.json({ status: 'ok', timestamp: new Date().toISOString() }, {
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    // Manual trigger endpoint - collects today's leagues by default, or all if ?all=true, or specific league if ?league=CODE
    // Use ?forceFull=true to force full sync (ignore last update, fetch all matches)
    if (new URL(req.url).pathname === '/collect' && req.method === 'POST') {
      const token = env.COLLECT_TOKEN?.trim();
      if (!token || req.headers.get('Authorization') !== `Bearer ${token}`) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 });
      }
      const url = new URL(req.url);
      const collectAll = url.searchParams.get('all') === 'true';
      const forceFull = url.searchParams.get('forceFull') === 'true';
      const specificLeague = url.searchParams.get('league')?.toUpperCase();

      let leaguesToCollect: typeof TARGET_LEAGUES;
      if (specificLeague) {
        const league = TARGET_LEAGUES.find(l => l.code === specificLeague);
        if (!league) {
          return new Response(JSON.stringify({ error: `League ${specificLeague} not found` }), {
            status: 404, headers: { 'Content-Type': 'application/json' }
          });
        }
        leaguesToCollect = [league];
      } else if (collectAll) {
        leaguesToCollect = TARGET_LEAGUES;
      } else {
        leaguesToCollect = getLeaguesForToday();
      }

      const collected: string[] = [];
      const failed: string[] = [];
      for (const league of leaguesToCollect) {
        try {
          await collectLeagueData(env, league.code, forceFull);
          collected.push(league.code);
        } catch (error) {
          failed.push(league.code);
          console.error(`Manual collection failed for ${league.code}:`, error);
        }
      }

      return Response.json({ success: failed.length === 0, collected, failed }, {
        status: failed.length === 0 ? 200 : collected.length > 0 ? 207 : 500,
      });
    }

    // API: Get all leagues with their current standings
    if (new URL(req.url).pathname === '/api/standings') {
      const url = new URL(req.url);
      const requestedSeason = getRequestedSeason(url);
      if (requestedSeason === null) return publicJson({ error: 'Invalid season' }, 400);

      const leaguesResult = await env.DB.prepare(`
        SELECT id, name, code, country, logo_url, type,
          (SELECT MAX(s.season) FROM standings s WHERE s.league_id = leagues.id) AS latest_season
        FROM leagues
        WHERE code IN ('PL', 'PD', 'SA', 'BL1', 'FL1', 'DED', 'PPL', 'CL')
        ORDER BY
          CASE code
            WHEN 'PL' THEN 1 WHEN 'PD' THEN 2 WHEN 'SA' THEN 3 WHEN 'BL1' THEN 4
            WHEN 'FL1' THEN 5 WHEN 'DED' THEN 6 WHEN 'PPL' THEN 7 WHEN 'CL' THEN 8
          END
      `).all();

      const standingsPromises = leaguesResult.results.map(async (league: any) => {
        const season = requestedSeason ?? league.latest_season ?? defaultSeason();
        const standingsResult = await env.DB.prepare(`
          SELECT s.position, s.played, s.won, s.draw, s.lost, s.points,
                 s.goals_for, s.goals_against, s.goal_difference, s.form,
                 t.id as team_id, t.name, t.short_name, t.tla, t.crest_url
          FROM standings s
          JOIN teams t ON t.id = s.team_id
          WHERE s.league_id = ? AND s.season = ?
          ORDER BY s.position
        `).bind(league.id, season).all();

        return {
          season,
          league: {
            id: league.id,
            name: league.name,
            code: league.code,
            country: league.country,
            logo_url: league.logo_url,
            type: league.type,
          },
          standings: standingsResult.results.map((row: any) => ({
            position: row.position,
            played: row.played,
            won: row.won,
            draw: row.draw,
            lost: row.lost,
            points: row.points,
            goalsFor: row.goals_for,
            goalsAgainst: row.goals_against,
            goalDifference: row.goal_difference,
            form: row.form,
            team: {
              id: row.team_id,
              name: row.name,
              shortName: row.short_name,
              tla: row.tla,
              crest: row.crest_url,
            }
          }))
        };
      });

      const allStandings = await Promise.all(standingsPromises);

      return publicJson({
        season: requestedSeason ?? Math.max(defaultSeason(), ...allStandings.map(league => league.season)),
        leagues: allStandings
      });
    }

    // API: Get match history for all teams in a league (for rolling points chart) - MUST BE BEFORE generic /api/standings/{code}
    if (new URL(req.url).pathname.startsWith('/api/standings/') && new URL(req.url).pathname.endsWith('/matches')) {
      const pathParts = new URL(req.url).pathname.split('/');
      const code = pathParts[3]; // /api/standings/{code}/matches
      const url = new URL(req.url);
      const requestedSeason = getRequestedSeason(url);
      if (requestedSeason === null) return publicJson({ error: 'Invalid season' }, 400);

      const leagueResult = await env.DB.prepare(`
        SELECT id, name, code, country, logo_url, type
        FROM leagues WHERE code = ?
      `).bind(code.toUpperCase()).first<LeagueRecord>();

      if (!leagueResult) {
        return publicJson({ error: 'League not found' }, 404);
      }

      const snapshot = requestedSeason === undefined
        ? await env.DB.prepare('SELECT MAX(season) AS season FROM standings WHERE league_id = ?')
          .bind(leagueResult.id).first<{ season: number | null }>()
        : undefined;
      const season = requestedSeason ?? snapshot?.season ?? defaultSeason();

      const matchesResult = await env.DB.prepare(`
        SELECT m.utc_date, m.matchday, m.home_team_id, m.away_team_id,
               m.home_score, m.away_score, m.winner
        FROM matches m
        WHERE m.league_id = ? AND m.season = ? AND m.status = 'FINISHED'
          AND m.matchday IS NOT NULL AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL
          AND (? <> 'CL' OR m.stage = 'LEAGUE_STAGE')
        ORDER BY m.utc_date, m.id
      `).bind(leagueResult.id, season, leagueResult.code).all<ChartMatchRow>();

      // Get team info for this league
      const teamsResult = await env.DB.prepare(`
        SELECT t.id, t.name, t.short_name, t.tla, t.crest_url
        FROM teams t
        JOIN standings s ON s.team_id = t.id
        WHERE s.league_id = ? AND s.season = ?
      `).bind(leagueResult.id, season).all<ChartTeamRow>();

      // Build match history per team
      const teamMatches: Record<string, ChartMatch[]> = {};
      for (const team of teamsResult.results) {
        teamMatches[team.id] = [];
      }

      for (const match of matchesResult.results) {
        const homePoints = match.winner === 'HOME_TEAM' ? 3 : match.winner === 'DRAW' ? 1 : 0;
        const awayPoints = match.winner === 'AWAY_TEAM' ? 3 : match.winner === 'DRAW' ? 1 : 0;

        if (teamMatches[match.home_team_id] !== undefined) {
          teamMatches[match.home_team_id].push({
            matchday: match.matchday,
            date: match.utc_date,
            opponentId: match.away_team_id,
            opponentName: teamsResult.results.find(t => t.id === match.away_team_id)?.name || 'Unknown',
            home: true,
            points: homePoints,
            gf: match.home_score,
            ga: match.away_score,
          });
        }
        if (teamMatches[match.away_team_id] !== undefined) {
          teamMatches[match.away_team_id].push({
            matchday: match.matchday,
            date: match.utc_date,
            opponentId: match.home_team_id,
            opponentName: teamsResult.results.find(t => t.id === match.home_team_id)?.name || 'Unknown',
            home: false,
            points: awayPoints,
            gf: match.away_score,
            ga: match.home_score,
          });
        }
      }

      // Compute rolling points for each team
      const teamRollingPoints: Record<string, Array<ChartMatch & { cumulativePoints: number }>> = {};
      for (const [teamId, matches] of Object.entries(teamMatches)) {
        let cumulative = 0;
        teamRollingPoints[teamId] = matches.map(m => {
          cumulative += m.points;
          return { ...m, cumulativePoints: cumulative };
        });
      }

      return publicJson({
        season,
        league: {
          id: leagueResult.id,
          name: leagueResult.name,
          code: leagueResult.code,
        },
        teamMatches: teamRollingPoints,
        teams: teamsResult.results,
      });
    }

    return new Response('Football Data Collector Worker', {
      headers: { 'Cache-Control': 'no-store' },
    });
  },
} satisfies ExportedHandler<Bindings>;