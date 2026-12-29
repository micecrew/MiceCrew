CREATE TABLE roles(
 agent TEXT PRIMARY KEY CHECK(agent IN ('muse','duet','dot','grok')),
 armed INTEGER DEFAULT 0, pair_id TEXT, ticket TEXT, oauth TEXT, expires INTEGER DEFAULT 0, approval TEXT,
 client TEXT, grant_id TEXT, code_hash TEXT, code_until INTEGER DEFAULT 0,
 access_hash TEXT, access_until INTEGER DEFAULT 0, refresh_hash TEXT, refresh_until INTEGER DEFAULT 0,
 seen INTEGER DEFAULT 0, hook TEXT, hook_id TEXT, hook_until INTEGER DEFAULT 0,
 tracking INTEGER NOT NULL DEFAULT 0
);
INSERT INTO roles(agent) VALUES ('muse'),('duet'),('dot'),('grok');
CREATE TABLE meta (id INTEGER PRIMARY KEY,rev INTEGER NOT NULL);
INSERT INTO meta VALUES (1,0);
CREATE TABLE tasks(
 id TEXT PRIMARY KEY,agent TEXT NOT NULL REFERENCES roles(agent),
 ext TEXT,title TEXT NOT NULL,detail TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL CHECK(status IN ('queued','working','waiting','blocked','done','cancelled')),
 updated INTEGER NOT NULL,version INTEGER NOT NULL DEFAULT 1,note TEXT NOT NULL DEFAULT '',answer TEXT NOT NULL DEFAULT '',
 who TEXT NOT NULL,entry TEXT NOT NULL,
 delivery TEXT,tries INTEGER DEFAULT 0,retry_at INTEGER, UNIQUE(agent,ext)
);
CREATE INDEX inbox ON tasks(agent,status,updated);
CREATE INDEX by_date ON tasks(updated DESC);
CREATE INDEX pending ON tasks(delivery,retry_at);
CREATE TABLE history (seq INTEGER PRIMARY KEY,task TEXT NOT NULL, stamp INTEGER NOT NULL, who TEXT NOT NULL,status TEXT NOT NULL,note TEXT NOT NULL);
CREATE INDEX task_events ON history(task,seq DESC);
CREATE TRIGGER task_new AFTER INSERT ON tasks BEGIN
 INSERT INTO history(task,stamp,who,status,note) VALUES(NEW.id,NEW.updated,NEW.who,NEW.status,NEW.entry);
 UPDATE meta SET rev=rev+1 WHERE id=1;
END;
CREATE TRIGGER task_changed AFTER UPDATE OF version ON tasks BEGIN
 INSERT INTO history(task,stamp,who,status,note) VALUES(NEW.id,NEW.updated,NEW.who,NEW.status,NEW.entry);
 UPDATE meta SET rev=rev+1 WHERE id=1;
END;
CREATE TRIGGER delivery_changed AFTER UPDATE OF delivery ON tasks WHEN old.delivery IS NOT NEW.delivery BEGIN
 UPDATE meta SET rev=rev+1 WHERE id=1;
END;
CREATE TRIGGER role_changed AFTER UPDATE ON roles BEGIN
 UPDATE meta SET rev=rev+1 WHERE id=1;
END;
