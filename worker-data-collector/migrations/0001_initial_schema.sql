-- Football Data Collector Schema

-- Leagues table
CREATE TABLE leagues (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  country TEXT,
  logo_url TEXT,
  type TEXT, -- 'LEAGUE', 'CUP', etc.
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Teams table
CREATE TABLE teams (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  short_name TEXT,
  tla TEXT, -- Three letter abbreviation
  crest_url TEXT,
  address TEXT,
  website TEXT,
  founded INTEGER,
  club_colors TEXT,
  venue TEXT,
  league_id INTEGER,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (league_id) REFERENCES leagues(id)
);

-- Matches table
CREATE TABLE matches (
  id INTEGER PRIMARY KEY,
  utc_date DATETIME NOT NULL,
  status TEXT NOT NULL, -- SCHEDULED, LIVE, FINISHED, POSTPONED, CANCELLED
  matchday INTEGER,
  stage TEXT,
  home_team_id INTEGER NOT NULL,
  away_team_id INTEGER NOT NULL,
  league_id INTEGER NOT NULL,
  home_score INTEGER,
  away_score INTEGER,
  home_score_ht INTEGER,
  away_score_ht INTEGER,
  winner TEXT, -- HOME_TEAM, AWAY_TEAM, DRAW
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (home_team_id) REFERENCES teams(id),
  FOREIGN KEY (away_team_id) REFERENCES teams(id),
  FOREIGN KEY (league_id) REFERENCES leagues(id)
);

-- Standings table
CREATE TABLE standings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  league_id INTEGER NOT NULL,
  team_id INTEGER NOT NULL,
  season INTEGER NOT NULL,
  position INTEGER NOT NULL,
  played INTEGER NOT NULL,
  won INTEGER NOT NULL,
  draw INTEGER NOT NULL,
  lost INTEGER NOT NULL,
  points INTEGER NOT NULL,
  goals_for INTEGER NOT NULL,
  goals_against INTEGER NOT NULL,
  goal_difference INTEGER NOT NULL,
  form TEXT, -- e.g., "WWDLW"
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (league_id) REFERENCES leagues(id),
  FOREIGN KEY (team_id) REFERENCES teams(id),
  UNIQUE(league_id, team_id, season)
);

-- Indexes for common queries
CREATE INDEX idx_matches_league_date ON matches(league_id, utc_date);
CREATE INDEX idx_matches_team_date ON matches(home_team_id, utc_date);
CREATE INDEX idx_matches_away_team_date ON matches(away_team_id, utc_date);
CREATE INDEX idx_standings_league_season ON standings(league_id, season);
CREATE INDEX idx_teams_league ON teams(league_id);