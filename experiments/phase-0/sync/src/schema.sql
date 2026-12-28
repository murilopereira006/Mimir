CREATE TABLE IF NOT EXISTS user_counter (
  user_id text PRIMARY KEY,
  seq bigint NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS annotations (
  user_id text NOT NULL,
  id text NOT NULL,
  rev integer NOT NULL,
  fields jsonb NOT NULL,
  field_versions jsonb NOT NULL,
  current_revision_id text,
  deleted boolean NOT NULL DEFAULT false,
  PRIMARY KEY (user_id, id)
);
CREATE TABLE IF NOT EXISTS revisions (
  user_id text NOT NULL,
  id text NOT NULL,
  annotation_id text NOT NULL,
  body text NOT NULL,
  parent_id text,
  device_id text NOT NULL,
  is_conflict boolean NOT NULL,
  position bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (user_id, id)
);
CREATE INDEX IF NOT EXISTS revisions_by_annotation ON revisions (user_id, annotation_id);
CREATE TABLE IF NOT EXISTS change_log (
  user_id text NOT NULL,
  annotation_id text NOT NULL,
  seq bigint NOT NULL,
  deleted boolean NOT NULL,
  PRIMARY KEY (user_id, annotation_id)
);
CREATE INDEX IF NOT EXISTS change_log_by_seq ON change_log (user_id, seq);
CREATE TABLE IF NOT EXISTS applied_ops (
  user_id text NOT NULL,
  op_id text NOT NULL,
  result jsonb NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, op_id)
);
