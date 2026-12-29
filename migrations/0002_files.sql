-- Bytes are decimal GB. Reservations and objects pending deletion both count.
CREATE TABLE file_capacity (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  used INTEGER NOT NULL DEFAULT 0 CHECK (used BETWEEN 0 AND 8000000000)
);
INSERT INTO file_capacity(id) VALUES(1);
ALTER TABLE tasks ADD COLUMN input_ids TEXT NOT NULL DEFAULT '[]';
CREATE TABLE files (
  id TEXT PRIMARY KEY,
  task_id TEXT REFERENCES tasks(id),
  direction TEXT NOT NULL CHECK(direction IN ('input','output')),
  name TEXT NOT NULL,
  bytes INTEGER NOT NULL CHECK(bytes BETWEEN 1 AND 100000000),
  sha256 TEXT NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('reserved','writing','staged','ready','deleting')),
  created INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  grant_id TEXT,
  ticket TEXT,
  ticket_until INTEGER,
  fetched INTEGER DEFAULT 0,
  receipt TEXT
);
CREATE INDEX files_by_task ON files(task_id, direction, state);
CREATE INDEX files_by_expiry ON files(expires);
CREATE INDEX files_by_state ON files(state, created);
CREATE TRIGGER file_reserved AFTER INSERT ON files BEGIN
  UPDATE file_capacity SET used=used+NEW.bytes WHERE id=1;
  UPDATE meta SET rev=rev+1 WHERE id=1;
END;
CREATE TRIGGER file_freed AFTER DELETE ON files BEGIN
  UPDATE file_capacity SET used=used-OLD.bytes WHERE id=1;
  UPDATE meta SET rev=rev+1 WHERE id=1;
END;
CREATE TRIGGER file_state AFTER UPDATE OF state ON files WHEN OLD.state<>NEW.state BEGIN
  UPDATE meta SET rev=rev+1 WHERE id=1;
END;
-- A queued task must never be visible to an assistant without all its inputs.
CREATE TRIGGER attach_inputs AFTER INSERT ON tasks WHEN NEW.input_ids <> '[]' BEGIN
  UPDATE files SET task_id=NEW.id,state='ready'
    WHERE id IN (SELECT value FROM json_each(NEW.input_ids))
      AND direction='input' AND state='staged' AND task_id IS NULL AND expires>NEW.updated;
  SELECT CASE WHEN changes() <> json_array_length(NEW.input_ids)
    THEN RAISE(ABORT, 'input_not_available') END;
END;
