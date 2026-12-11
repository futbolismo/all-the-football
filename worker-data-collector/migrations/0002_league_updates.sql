-- League updates tracking for incremental sync
CREATE TABLE league_updates (
  league_id INTEGER PRIMARY KEY,
  last_update DATETIME NOT NULL,
  FOREIGN KEY (league_id) REFERENCES leagues(id)
);