-- One row per (activist, shift) the activist was in a team for when the action was finished.
-- Activists are never hard-deleted and finished actions cannot be deleted, so no cascades.
CREATE TABLE participation (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    activist_id  bigint      NOT NULL REFERENCES activist (id),
    action_id    bigint      NOT NULL REFERENCES action (id),
    shift_id     bigint      NOT NULL REFERENCES shift (id),
    shift_number smallint    NOT NULL,
    team_number  integer     NOT NULL,
    created_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (activist_id, shift_id)
);

CREATE INDEX participation_activist_idx ON participation (activist_id);
