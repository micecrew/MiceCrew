-- The original four roles keep their identifiers, credentials and task references.
PRAGMA defer_foreign_keys=ON;
-- Reinsert into the final table in the same transaction to satisfy existing
-- foreign keys. Renaming a pre-populated table leaves SQLite's deferred count nonzero.
CREATE TABLE saved_roles AS SELECT * FROM roles;
DROP TABLE roles;
CREATE TABLE roles(
 agent TEXT PRIMARY KEY,
 provider TEXT NOT NULL CHECK(provider IN ('muse','duet','dot','grok')),
 name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 40),
 archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
 version INTEGER NOT NULL DEFAULT 1,
 armed INTEGER DEFAULT 0, pair_id TEXT, ticket TEXT, oauth TEXT, expires INTEGER DEFAULT 0, approval TEXT,
 client TEXT, grant_id TEXT, code_hash TEXT, code_until INTEGER DEFAULT 0,
 access_hash TEXT, access_until INTEGER DEFAULT 0, refresh_hash TEXT, refresh_until INTEGER DEFAULT 0,
 seen INTEGER DEFAULT 0, hook TEXT, hook_id TEXT, hook_until INTEGER DEFAULT 0,
 tracking INTEGER NOT NULL DEFAULT 0
);
INSERT INTO roles
 SELECT agent,agent,CASE agent WHEN 'muse' THEN 'Meta Muse' WHEN 'grok' THEN 'Grok Bot' WHEN 'duet' THEN 'Claude Duet' WHEN 'dot' THEN 'ChatGPT Dot' END,
 0,1,armed,pair_id,ticket,oauth,expires,approval,client,grant_id,code_hash,code_until,access_hash,access_until,refresh_hash,refresh_until,seen,hook,hook_id,hook_until,tracking FROM saved_roles;
DROP TABLE saved_roles;
CREATE INDEX machine_providers ON roles(provider,archived);
CREATE UNIQUE INDEX machine_access ON roles(access_hash);
CREATE UNIQUE INDEX machine_refresh ON roles(refresh_hash);
CREATE UNIQUE INDEX machine_grant ON roles(grant_id);
CREATE UNIQUE INDEX machine_code ON roles(code_hash);
CREATE TRIGGER role_changed AFTER UPDATE ON roles BEGIN
 UPDATE meta SET rev=rev+1 WHERE id=1;
END;
CREATE TRIGGER role_added AFTER INSERT ON roles BEGIN
 UPDATE meta SET rev=rev+1 WHERE id=1;
END;
UPDATE meta SET rev=rev+1 WHERE id=1;
