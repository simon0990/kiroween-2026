CREATE TABLE handoffs (
  id TEXT PRIMARY KEY NOT NULL,
  sender_token_hash TEXT NOT NULL,
  recipient_token_hash TEXT NOT NULL,
  page_json TEXT NOT NULL,
  revision INTEGER NOT NULL
);
