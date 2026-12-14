export const UPDATE_FORM = `
  WITH competition(league_id, season, code) AS (VALUES (?, ?, ?)),
  fixtures AS (
    SELECT m.id, m.utc_date, m.home_team_id, m.away_team_id, m.winner
    FROM matches m
    JOIN competition c ON c.league_id = m.league_id AND c.season = m.season
    WHERE m.status = 'FINISHED' AND m.matchday IS NOT NULL
      AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL
      AND m.winner IN ('HOME_TEAM', 'AWAY_TEAM', 'DRAW')
      AND (c.code <> 'CL' OR m.stage = 'LEAGUE_STAGE')
  ),
  results AS (
    SELECT id, utc_date, home_team_id AS team_id,
      CASE winner WHEN 'HOME_TEAM' THEN 'W' WHEN 'DRAW' THEN 'D' ELSE 'L' END AS result
    FROM fixtures
    UNION ALL
    SELECT id, utc_date, away_team_id AS team_id,
      CASE winner WHEN 'AWAY_TEAM' THEN 'W' WHEN 'DRAW' THEN 'D' ELSE 'L' END AS result
    FROM fixtures
  ),
  ranked AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY team_id ORDER BY utc_date DESC, id DESC) AS recency
    FROM results
  ),
  recent AS (
    SELECT team_id, GROUP_CONCAT(result, '') OVER (
      PARTITION BY team_id ORDER BY utc_date, id
      ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
    ) AS form
    FROM ranked WHERE recency <= 5
  )
  UPDATE standings
  SET form = (SELECT form FROM recent WHERE recent.team_id = standings.team_id LIMIT 1)
  WHERE league_id = (SELECT league_id FROM competition)
    AND season = (SELECT season FROM competition)
`;
