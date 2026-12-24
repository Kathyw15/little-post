CREATE TABLE orders(
 id TEXT PRIMARY KEY, mode TEXT NOT NULL CHECK(mode IN ('print','deliver')),
 qty INTEGER NOT NULL CHECK(qty IN (1,2)), amount INTEGER NOT NULL,
 created INTEGER NOT NULL, expires INTEGER NOT NULL, checkout TEXT UNIQUE,
 status TEXT NOT NULL DEFAULT 'pending', email TEXT, shipping TEXT, customer TEXT,
 payment TEXT, notified INTEGER DEFAULT 0, renders INTEGER DEFAULT 0
);
CREATE INDEX by_owner ON orders(email,status);
CREATE INDEX expiry ON orders(expires);
CREATE TABLE gifts(
 id TEXT PRIMARY KEY, oid TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
 slot INTEGER NOT NULL, draft TEXT NOT NULL, version INTEGER DEFAULT 0,
 state TEXT DEFAULT 'draft', files TEXT, request TEXT, tracking TEXT,
 UNIQUE(oid,slot)
);
CREATE TABLE access(
 hash TEXT PRIMARY KEY, kind TEXT NOT NULL, oid TEXT, email TEXT, expires INTEGER NOT NULL
);
CREATE INDEX tokens_expiry ON access(expires);
CREATE TABLE assets(
 id TEXT PRIMARY KEY, oid TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
 kind TEXT NOT NULL, ready INTEGER DEFAULT 0
);
CREATE INDEX files_owner ON assets(oid);
CREATE TABLE mail_limits(email TEXT PRIMARY KEY, expires INTEGER);
