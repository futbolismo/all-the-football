import { Hono } from 'hono';

type Bindings = {
  DB: D1Database;
  FOOTBALL_API_KEY?: string;
  FOOTBALL_API_BASE: string;
};

const app = new Hono<{ Bindings: Bindings }>();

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

// Get last update time for a league (for incremental updates)
async function getLastUpdate(db: D1Database, leagueId: number): Promise<string | null> {
  const result = await db.prepare(`
    SELECT last_update FROM league_updates WHERE league_id = ?
  `).bind(leagueId).first<{ last_update: string }>();
  return result?.last_update || null;
}

// Record the update time for a league
async function recordUpdate(db: D1Database, leagueId: number) {
  await db.prepare(`
    INSERT INTO league_updates (league_id, last_update)
    VALUES (?, datetime('now'))
    ON CONFLICT(league_id) DO UPDATE SET last_update = datetime('now')
  `).bind(leagueId).run();
}

async function upsertLeague(db: D1Database, league: any) {
  await db.prepare(`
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
  ).run();
}

async function upsertTeam(db: D1Database, team: any, leagueId: number) {
  await db.prepare(`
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
  ).run();
}

async function upsertMatch(db: D1Database, match: any, leagueId: number) {
  const score = match.score?.fullTime || {};
  const scoreHT = match.score?.halfTime || {};

  await db.prepare(`
    INSERT INTO matches (id, utc_date, status, matchday, stage, home_team_id, away_team_id, league_id, home_score, away_score, home_score_ht, away_score_ht, winner)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
    score.home ?? null,
    score.away ?? null,
    scoreHT.home ?? null,
    scoreHT.away ?? null,
    match.score?.winner || null
  ).run();
}

async function upsertStandings(db: D1Database, standings: any[], leagueId: number, season: number) {
  for (const standing of standings) {
    await db.prepare(`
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
    ).run();
  }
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

interface TeamRow { id: number; }
interface MatchRow { home_team_id: number; away_team_id: number; winner: string; }

async function computeAndUpdateForm(db: D1Database, leagueId: number, season: number) {
  // Get all teams in this league with their IDs
  const teamsResult = await db.prepare(`
    SELECT id FROM teams WHERE league_id = ?
  `).bind(leagueId).all<TeamRow>();

  for (const team of teamsResult.results) {
    const teamId = team.id;

    // Get last 5 finished matches for this team (home or away)
    const matchesResult = await db.prepare(`
      SELECT m.id, m.home_team_id, m.away_team_id, m.home_score, m.away_score, m.winner, m.utc_date
      FROM matches m
      WHERE (m.home_team_id = ? OR m.away_team_id = ?)
        AND m.status = 'FINISHED'
        AND m.league_id = ?
      ORDER BY m.utc_date DESC
      LIMIT 5
    `).bind(teamId, teamId, leagueId).all<MatchRow>();

    let form = '';
    for (const match of matchesResult.results) {
      if (match.winner === 'HOME_TEAM') {
        form += match.home_team_id === teamId ? 'W' : 'L';
      } else if (match.winner === 'AWAY_TEAM') {
        form += match.away_team_id === teamId ? 'W' : 'L';
      } else if (match.winner === 'DRAW') {
        form += 'D';
      }
    }

    // Update standings with computed form (newest first, so reverse to show oldest→newest)
    if (form) {
      await db.prepare(`
        UPDATE standings
        SET form = ?, updated_at = CURRENT_TIMESTAMP
        WHERE league_id = ? AND team_id = ? AND season = ?
      `).bind(form.split('').reverse().join(''), leagueId, teamId, season).run();
    }
  }
}

async function collectLeagueData(env: Bindings, leagueCode: string, forceFull = false) {
  console.log(`\n📊 [${leagueCode}] Starting ${forceFull ? 'full' : 'incremental'} collection...`);

  // Fetch league info
  console.log(`  📡 Fetching league info...`);
  const leagueData = await fetchFromAPI(env, `/competitions/${leagueCode}`);
  await upsertLeague(env.DB, leagueData);
  const leagueId = leagueData.id;
  console.log(`  ✅ League: ${leagueData.name} (ID: ${leagueId})`);

  // Fetch teams
  console.log(`  📡 Fetching teams...`);
  const teamsData = await fetchFromAPI(env, `/competitions/${leagueCode}/teams`);
  console.log(`  📥 Upserting ${teamsData.teams.length} teams...`);
  for (const team of teamsData.teams) {
    try {
      await upsertTeam(env.DB, team, leagueId);
    } catch (err) {
      console.error(`    ❌ Failed to upsert team ${team.id} (${team.name}):`, err);
      throw err;
    }
  }
  console.log(`  ✅ Teams done`);

  // Get last update time for incremental match fetching
  console.log(`  📅 Getting last update time...`);
  let lastUpdate: string | null = null;
  if (!forceFull) {
    try {
      lastUpdate = await getLastUpdate(env.DB, leagueId);
    } catch (err) {
      console.error(`  ❌ Failed to get last update:`, err);
      throw err;
    }
  }
  console.log(`  📅 Last update: ${lastUpdate || 'never (full sync)'}`);

  // Fetch matches - incremental if we have a last update
  console.log(`  📡 Fetching matches...`);
  let matchesEndpoint = `/competitions/${leagueCode}/matches?status=SCHEDULED,LIVE,FINISHED`;
  if (lastUpdate && !forceFull) {
    const fromDate = new Date(lastUpdate);
    fromDate.setDate(fromDate.getDate() - 1); // 1 day overlap for safety
    const dateFrom = fromDate.toISOString().split('T')[0];
    const dateTo = new Date().toISOString().split('T')[0]; // today
    matchesEndpoint += `&dateFrom=${dateFrom}&dateTo=${dateTo}`;
    console.log(`  📅 Incremental fetch from ${dateFrom} to ${dateTo}`);
  }

  const matchesData = await fetchFromAPI(env, matchesEndpoint);
  console.log(`  📥 Fetched ${matchesData.matches.length} matches, upserting...`);
  let matchCount = 0;
  for (const match of matchesData.matches) {
    matchCount++;
    if (matchCount % 50 === 0) console.log(`    📝 Upserted ${matchCount} matches...`);
    try {
      await upsertMatch(env.DB, match, leagueId);
    } catch (err) {
      console.error(`    ❌ Failed to upsert match ${match.id} (matchday ${match.matchday}, ${match.homeTeam?.name} vs ${match.awayTeam?.name}):`, err);
      throw err;
    }
  }
  console.log(`  ✅ Matches done (${matchesData.matches.length} total)`);

  // Fetch standings
  console.log(`  📡 Fetching standings...`);
  let standingsData;
  try {
    standingsData = await fetchFromAPI(env, `/competitions/${leagueCode}/standings`);
    console.log(`  ✅ Standings fetched`);
  } catch (err) {
    console.error(`  ❌ Failed to fetch standings:`, err);
    throw err;
  }
  if (standingsData.standings && standingsData.standings[0]?.table) {
    const season = new Date().getFullYear();
    const table = standingsData.standings[0].table;
    console.log(`  📥 Upserting ${table.length} standings for season ${season}...`);
    try {
      await upsertStandings(env.DB, table, leagueId, season);
    } catch (err) {
      console.error(`    ❌ Failed to upsert standings:`, err);
      throw err;
    }
    console.log(`  ✅ Standings done`);

    // Compute form from match results
    console.log(`  🔄 Computing form from match history...`);
    try {
      await computeAndUpdateForm(env.DB, leagueId, season);
    } catch (err) {
      console.error(`    ❌ Failed to compute form:`, err);
      throw err;
    }
    console.log(`  ✅ Form computed`);
  } else {
    console.log(`  ⚠️ No standings data available`);
  }

  // Record update time
  await recordUpdate(env.DB, leagueId);

  console.log(`🏁 [${leagueCode}] Completed\n`);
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
      return new Response(JSON.stringify({ status: 'ok', timestamp: new Date().toISOString() }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Manual trigger endpoint - collects today's leagues by default, or all if ?all=true, or specific league if ?league=CODE
    if (new URL(req.url).pathname === '/collect' && req.method === 'POST') {
      const url = new URL(req.url);
      const collectAll = url.searchParams.get('all') === 'true';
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

      try {
        for (const league of leaguesToCollect) {
          await collectLeagueData(env, league.code);
        }
        return new Response(JSON.stringify({ success: true, collected: leaguesToCollect.map(l => l.code) }), { headers: { 'Content-Type': 'application/json' } });
      } catch (error) {
        return new Response(JSON.stringify({ error: String(error) }), { status: 500, headers: { 'Content-Type': 'application/json' } });
      }
    }

    // API: Get all leagues with their current standings
    if (new URL(req.url).pathname === '/api/standings') {
      const url = new URL(req.url);
      const season = url.searchParams.get('season') || new Date().getFullYear().toString();

      const leaguesResult = await env.DB.prepare(`
        SELECT id, name, code, country, logo_url, type
        FROM leagues
        WHERE code IN ('PL', 'PD', 'SA', 'BL1', 'FL1', 'DED', 'PPL', 'CL')
        ORDER BY
          CASE code
            WHEN 'PL' THEN 1 WHEN 'PD' THEN 2 WHEN 'SA' THEN 3 WHEN 'BL1' THEN 4
            WHEN 'FL1' THEN 5 WHEN 'DED' THEN 6 WHEN 'PPL' THEN 7 WHEN 'CL' THEN 8
          END
      `).all();

      const standingsPromises = leaguesResult.results.map(async (league: any) => {
        const standingsResult = await env.DB.prepare(`
          SELECT s.position, s.played, s.won, s.draw, s.lost, s.points,
                 s.goals_for, s.goals_against, s.goal_difference, s.form,
                 t.id as team_id, t.name, t.short_name, t.tla, t.crest_url
          FROM standings s
          JOIN teams t ON t.id = s.team_id
          WHERE s.league_id = ? AND s.season = ?
          ORDER BY s.position
        `).bind(league.id, parseInt(season)).all();

        return {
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

      return new Response(JSON.stringify({
        season: parseInt(season),
        leagues: allStandings
      }), { headers: { 'Content-Type': 'application/json' } });
    }

    // API: Get match history for all teams in a league (for rolling points chart) - MUST BE BEFORE generic /api/standings/{code}
    if (new URL(req.url).pathname.startsWith('/api/standings/') && new URL(req.url).pathname.endsWith('/matches')) {
      const pathParts = new URL(req.url).pathname.split('/');
      const code = pathParts[3]; // /api/standings/{code}/matches
      const url = new URL(req.url);
      const season = url.searchParams.get('season') || new Date().getFullYear().toString();

      const leagueResult = await env.DB.prepare(`
        SELECT id, name, code, country, logo_url, type
        FROM leagues WHERE code = ?
      `).bind(code.toUpperCase()).first<LeagueRecord>();

      if (!leagueResult) {
        return new Response(JSON.stringify({ error: 'League not found' }), {
          status: 404, headers: { 'Content-Type': 'application/json' }
        });
      }

      // Existing standings use the calendar year of collection. Use the snapshot
      // date to identify the July–June season represented by the requested row.
      const snapshot = await env.DB.prepare(`
        SELECT MAX(updated_at) AS collected_at
        FROM standings
        WHERE league_id = ? AND season = ?
      `).bind(leagueResult.id, parseInt(season)).first<{ collected_at: string | null }>();
      const collectedAt = snapshot?.collected_at;
      const seasonStartYear = collectedAt
        ? Number(collectedAt.slice(0, 4)) - (Number(collectedAt.slice(5, 7)) < 7 ? 1 : 0)
        : null;

      const matchesResult = seasonStartYear === null ? { results: [] } : await env.DB.prepare(`
        SELECT m.utc_date, m.matchday, m.home_team_id, m.away_team_id,
               m.home_score, m.away_score, m.winner
        FROM matches m
        WHERE m.league_id = ? AND m.status = 'FINISHED'
          AND m.matchday IS NOT NULL AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL
          AND m.utc_date >= ? AND m.utc_date < ?
        ORDER BY m.utc_date ASC
      `).bind(leagueResult.id, `${seasonStartYear}-07-01`, `${seasonStartYear + 1}-07-01`).all<ChartMatchRow>();

      // Get team info for this league
      const teamsResult = await env.DB.prepare(`
        SELECT t.id, t.name, t.short_name, t.tla, t.crest_url
        FROM teams t
        JOIN standings s ON s.team_id = t.id
        WHERE s.league_id = ? AND s.season = ?
      `).bind(leagueResult.id, parseInt(season)).all<ChartTeamRow>();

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

      return new Response(JSON.stringify({
        season: parseInt(season),
        league: {
          id: leagueResult.id,
          name: leagueResult.name,
          code: leagueResult.code,
        },
        teamMatches: teamRollingPoints,
        teams: teamsResult.results,
      }), { headers: { 'Content-Type': 'application/json' } });
    }

    return new Response('Football Data Collector Worker', { status: 200 });
  },
} satisfies ExportedHandler<Bindings>;