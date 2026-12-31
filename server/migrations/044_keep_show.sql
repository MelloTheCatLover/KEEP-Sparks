CREATE TABLE IF NOT EXISTS keep_show (
  id integer PRIMARY KEY CHECK (id = 1),
  state jsonb NOT NULL
);
