CREATE TABLE activist (
    id                    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    first_name            varchar(100) NOT NULL,
    last_name             varchar(100) NOT NULL,
    email                 varchar(320) NULL,
    phone                 varchar(20)  NOT NULL,
    training_completed    boolean      NOT NULL DEFAULT false,
    accreditation_made    boolean      NOT NULL DEFAULT false,
    accreditation_given   boolean      NOT NULL DEFAULT false,
    whatsapp_joined       boolean      NOT NULL DEFAULT false,
    type                  varchar(10)  NOT NULL CHECK (type IN ('STUDENT', 'CITIZEN')),
    faculty_or_profession varchar(200) NULL,
    gender                varchar(10)  NOT NULL CHECK (gender IN ('MALE', 'FEMALE')),
    action_count          integer      NOT NULL DEFAULT 0 CHECK (action_count >= 0),
    -- NameNormalizer output, maintained by the entity; used for search, sorting and paste matching.
    search_first_name     varchar(200) NOT NULL,
    search_last_name      varchar(200) NOT NULL,
    deleted_at            timestamptz  NULL,
    created_at            timestamptz  NOT NULL DEFAULT now(),
    updated_at            timestamptz  NOT NULL DEFAULT now()
);

-- Unique among live (not soft-deleted) activists only (D11, D13).
CREATE UNIQUE INDEX activist_phone_live_uq ON activist (phone) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX activist_email_live_uq ON activist (lower(email)) WHERE deleted_at IS NULL AND email IS NOT NULL;
CREATE INDEX activist_search_name_idx ON activist (search_last_name, search_first_name) WHERE deleted_at IS NULL;
