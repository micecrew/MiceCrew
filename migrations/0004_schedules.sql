-- One schedule belongs to one machine. Occurrences are ordinary, independently
-- versioned tasks so replies, history and file grants cannot leak between runs.
CREATE TABLE schedules (
 id TEXT PRIMARY KEY, agent TEXT NOT NULL REFERENCES roles(agent),
 mode TEXT NOT NULL CHECK(mode IN ('monitor','dispatch')),
 external_id TEXT, title TEXT NOT NULL, instruction TEXT NOT NULL,
 anchor INTEGER NOT NULL, interval_minutes INTEGER NOT NULL CHECK(interval_minutes BETWEEN 10 AND 525600),
 grace_minutes INTEGER NOT NULL CHECK(grace_minutes BETWEEN 2 AND interval_minutes),
 timeout_minutes INTEGER NOT NULL CHECK(timeout_minutes BETWEEN 5 AND 43200),
 next_due INTEGER NOT NULL, enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),
 version INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL, updated INTEGER NOT NULL,
 UNIQUE(agent,external_id)
);
CREATE INDEX schedules_due ON schedules(enabled,next_due);
ALTER TABLE tasks ADD COLUMN schedule_id TEXT REFERENCES schedules(id);
ALTER TABLE tasks ADD COLUMN scheduled_for INTEGER;
ALTER TABLE tasks ADD COLUMN run_started INTEGER;
ALTER TABLE tasks ADD COLUMN skip_reason TEXT;
ALTER TABLE tasks ADD COLUMN skipped_count INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX schedule_slot ON tasks(schedule_id,scheduled_for) WHERE schedule_id IS NOT NULL;
CREATE INDEX schedule_open ON tasks(schedule_id,scheduled_for) WHERE schedule_id IS NOT NULL AND status NOT IN ('done','cancelled');
CREATE INDEX open_task_ids ON tasks(id) WHERE status NOT IN ('done','cancelled');
CREATE INDEX closed_task_ids ON tasks(updated DESC,id) WHERE status IN ('done','cancelled');
CREATE INDEX schedule_success ON tasks(schedule_id,status,updated) WHERE schedule_id IS NOT NULL;
CREATE TRIGGER schedule_added AFTER INSERT ON schedules BEGIN
 UPDATE meta SET rev=rev+1 WHERE id=1;
END;
CREATE TRIGGER schedule_changed AFTER UPDATE ON schedules BEGIN
 UPDATE meta SET rev=rev+1 WHERE id=1;
END;
-- Never pass a previous account's pending automatic jobs to a replacement.
CREATE TRIGGER stop_scheduled_grant AFTER UPDATE OF grant_id ON roles
 WHEN OLD.grant_id IS NOT NULL AND OLD.grant_id IS NOT NEW.grant_id BEGIN
 UPDATE schedules SET enabled=0,version=version+1,updated=unixepoch()*1000 WHERE agent=OLD.agent AND enabled=1;
 UPDATE tasks SET status='cancelled',delivery=NULL,entry='配對已解除',who='owner',version=version+1,updated=unixepoch()*1000
 WHERE agent=OLD.agent AND schedule_id IS NOT NULL AND status NOT IN ('done','cancelled');
END;
UPDATE meta SET rev=rev+1 WHERE id=1;
