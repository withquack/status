-- The tally's memory between rounds, one row for each part: `state`, `load`, `history <check id>` and `rows` (see
-- round.ts). Times are in seconds.
CREATE TABLE figures (
  part TEXT PRIMARY KEY,
  -- When it was last fetched, whether or not that worked.
  tried INTEGER NOT NULL,
  -- When it was last fetched and that worked; null if never.
  at INTEGER,
  -- The last good figures, as JSON; null if never.
  value TEXT
);

-- What status.quack.host/api/service-status answers with: one row, put in place by each round.
CREATE TABLE answer (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  etag TEXT NOT NULL,
  body TEXT NOT NULL
);
