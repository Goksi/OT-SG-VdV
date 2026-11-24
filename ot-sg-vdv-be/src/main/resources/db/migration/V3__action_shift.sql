CREATE TABLE action (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        varchar(200) NOT NULL,
    action_date date         NOT NULL,
    location    varchar(300) NOT NULL,
    status      varchar(10)  NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'FINISHED')),
    finished_at timestamptz  NULL,
    created_at  timestamptz  NOT NULL DEFAULT now(),
    updated_at  timestamptz  NOT NULL DEFAULT now(),
    CHECK ((status = 'FINISHED') = (finished_at IS NOT NULL))
);

CREATE INDEX action_status_date_idx ON action (status, action_date);

CREATE TABLE shift (
    id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    action_id        bigint   NOT NULL REFERENCES action (id) ON DELETE CASCADE,
    number           smallint NOT NULL CHECK (number IN (1, 2)),
    next_team_number integer  NOT NULL DEFAULT 1,
    UNIQUE (action_id, number)
);
