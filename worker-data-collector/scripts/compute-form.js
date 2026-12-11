#!/usr/bin/env node

/**
 * Compute form for all teams from existing match data in local D1 database.
 *
 * Usage:
 *   npx wrangler d1 execute football-data --local --command="SELECT * FROM leagues;"
 *   node scripts/compute-form.js
 *
 * This script reads from the local .wrangler/state/v3/d1/football-data.db file
 * and updates the standings.form column.
 */

import Database from 'better-sqlite3';
import { join } from 'path';
import { existsSync } from 'fs';

const DB_PATH = join(process.cwd(), '.wrangler', 'state', 'v3', 'd1', 'miniflare-D1DatabaseObject', '53c080c730ce7560ae9809ef4346e08cb9ed85cd12999ebbaa74e8e14c84ad81.sqlite');

function main() {
  console.log('🔄 Computing form from existing match data...\n');

  if (!existsSync(DB_PATH)) {
    console.error(`❌ Database not found at ${DB_PATH}`);
    console.error('Run `npx wrangler dev` first to create local DB, or use --remote flag');
    process.exit(1);
  }

  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');

  try {
    // Get current season per league
    const leagues = db.prepare(`
      SELECT id, code, name FROM leagues
      WHERE code IN ('PL', 'PD', 'SA', 'BL1', 'FL1', 'DED', 'PPL', 'CL')
    `).all();

    console.log(`Found ${leagues.length} leagues\n`);

    let totalUpdated = 0;

    for (const league of leagues) {
      const season = db.prepare(`
        SELECT MAX(season) as season FROM standings WHERE league_id = ?
      `).get(league.id)?.season;

      if (!season) {
        console.log(`  ⚠️  ${league.code}: No standings yet`);
        continue;
      }

      console.log(`  📊 ${league.code} (${league.name}) - Season ${season}`);

      // Get all teams in this league FROM STANDINGS (correct league_id per competition)
      const standingsTeams = db.prepare(`
        SELECT s.team_id as id, t.name, s.position
        FROM standings s
        JOIN teams t ON t.id = s.team_id
        WHERE s.league_id = ? AND s.season = ?
        ORDER BY s.position
      `).all(league.id, season);

      let leagueUpdated = 0;

      for (const team of standingsTeams) {
        // Get last 5 finished matches for this team in this league
        const matches = db.prepare(`
          SELECT winner, home_team_id, away_team_id, utc_date
          FROM matches
          WHERE (home_team_id = ? OR away_team_id = ?)
            AND league_id = ?
            AND status = 'FINISHED'
          ORDER BY utc_date DESC
          LIMIT 5
        `).all(team.id, team.id, league.id);

        if (matches.length === 0) continue;

        // Build form string (newest first, then reverse for oldest-first display)
        let form = '';
        for (const m of matches) {
          if (m.winner === 'HOME_TEAM') {
            form += m.home_team_id === team.id ? 'W' : 'L';
          } else if (m.winner === 'AWAY_TEAM') {
            form += m.away_team_id === team.id ? 'W' : 'L';
          } else if (m.winner === 'DRAW') {
            form += 'D';
          }
        }

        // Reverse to show oldest→newest (standard form display)
        form = form.split('').reverse().join('');

        // Update standings
        const result = db.prepare(`
          UPDATE standings
          SET form = ?, updated_at = CURRENT_TIMESTAMP
          WHERE league_id = ? AND team_id = ? AND season = ?
        `).run(form, league.id, team.id, season);

        if (result.changes > 0) {
          leagueUpdated++;
          totalUpdated++;
        }
      }

      console.log(`     ✅ Updated ${leagueUpdated}/${standingsTeams.length} teams`);
    }

    console.log(`\n🎉 Done! Updated form for ${totalUpdated} teams across all leagues.`);

    // Show sample results
    const sample = db.prepare(`
      SELECT l.code, t.name, s.position, s.form
      FROM standings s
      JOIN leagues l ON l.id = s.league_id
      JOIN teams t ON t.id = s.team_id
      WHERE s.form IS NOT NULL
      ORDER BY l.code, s.position
      LIMIT 20
    `).all();

    console.log('\n📋 Sample results:');
    console.table(sample);

  } catch (err) {
    console.error('❌ Error:', err);
    process.exit(1);
  } finally {
    db.close();
  }
}

main();