CREATE TABLE IF NOT EXISTS workspaces (
  session_hash TEXT PRIMARY KEY NOT NULL CHECK(length(session_hash)=64 AND session_hash NOT GLOB '*[^0-9a-f]*'),
  atoms TEXT NOT NULL CHECK(json_valid(atoms) AND json_type(atoms)='array' AND json_array_length(atoms)<=24 AND length(CAST(atoms AS BLOB))<24000),
  updated_at TEXT NOT NULL
);
