CREATE TABLE shift_signup (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    shift_id    bigint      NOT NULL REFERENCES shift (id) ON DELETE CASCADE,
    activist_id bigint      NOT NULL REFERENCES activist (id),
    created_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (shift_id, activist_id)
);

CREATE INDEX shift_signup_activist_idx ON shift_signup (activist_id);

CREATE TABLE team (
    id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    shift_id           bigint  NOT NULL REFERENCES shift (id) ON DELETE CASCADE,
    number             integer NOT NULL,
    material_given     boolean NOT NULL DEFAULT false,
    building_tag_given boolean NOT NULL DEFAULT false,
    UNIQUE (shift_id, number)
);

-- One team per sign-up, hence one team per shift per activist.
CREATE TABLE team_member (
    id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id   bigint NOT NULL REFERENCES team (id) ON DELETE CASCADE,
    signup_id bigint NOT NULL UNIQUE REFERENCES shift_signup (id) ON DELETE CASCADE
);

CREATE INDEX team_member_team_idx ON team_member (team_id);
