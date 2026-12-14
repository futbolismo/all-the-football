ALTER TABLE matches ADD COLUMN season INTEGER;
ALTER TABLE league_updates ADD COLUMN season INTEGER;

-- Legacy records did not carry the provider's season. Infer the start year
-- until the next authoritative full sync for each competition.
UPDATE matches
SET season = CAST(substr(utc_date, 1, 4) AS INTEGER) - (substr(utc_date, 6, 2) < '07');

DELETE FROM standings
WHERE id IN (
  SELECT id FROM (
    SELECT id, ROW_NUMBER() OVER (
      PARTITION BY league_id, team_id,
        CAST(substr(updated_at, 1, 4) AS INTEGER) - (substr(updated_at, 6, 2) < '07')
      ORDER BY updated_at DESC, id DESC
    ) AS snapshot_rank
    FROM standings
  ) WHERE snapshot_rank > 1
);

-- Move legacy keys out of the way before writing canonical keys.
UPDATE standings SET season = -id;
UPDATE standings
SET season = CAST(substr(updated_at, 1, 4) AS INTEGER) - (substr(updated_at, 6, 2) < '07');

CREATE INDEX idx_matches_league_season_date ON matches(league_id, season, utc_date);
