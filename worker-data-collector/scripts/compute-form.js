#!/usr/bin/env node

import Database from 'better-sqlite3';
import { UPDATE_FORM } from '../src/form.mjs';

const [databasePath] = process.argv.slice(2);
if (!databasePath || process.argv.length !== 3 || databasePath.startsWith('-')) {
  console.error('Usage: node scripts/compute-form.js <local-d1-sqlite-file>');
  process.exitCode = 1;
} else {
  let db;
  try {
    db = new Database(databasePath, { fileMustExist: true });
    const seasons = db.prepare(`
      SELECT l.id, l.code, MAX(s.season) AS season
      FROM leagues l JOIN standings s ON s.league_id = l.id
      GROUP BY l.id
    `).all();

    const updateForm = db.prepare(UPDATE_FORM);
    const total = db.transaction(() => seasons.reduce((count, league) =>
      count + updateForm.run(league.id, league.season, league.code).changes, 0,
    ))();
    console.log(`Updated form for ${total} standings rows.`);
  } catch (error) {
    console.error('Could not update form:', error.message);
    process.exitCode = 1;
  } finally {
    db?.close();
  }
}
