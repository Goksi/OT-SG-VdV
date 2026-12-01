CREATE TABLE activist_export_log (
    id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id           bigint      REFERENCES app_user (id) ON DELETE SET NULL,
    only_with_actions boolean     NOT NULL,
    succeeded         boolean     NOT NULL,
    exported_at       timestamptz NOT NULL
);

CREATE INDEX activist_export_log_exported_at_idx ON activist_export_log (exported_at DESC, id DESC);
