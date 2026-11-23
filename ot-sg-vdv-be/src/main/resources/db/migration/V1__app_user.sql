CREATE TABLE app_user (
    id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    google_subject varchar(255) NOT NULL UNIQUE,
    email          varchar(320) NOT NULL,
    display_name   varchar(200) NOT NULL,
    role           varchar(20)  NOT NULL DEFAULT 'COORDINATOR' CHECK (role IN ('COORDINATOR', 'ADMINISTRATOR')),
    status         varchar(20)  NOT NULL CHECK (status IN ('PENDING', 'ACTIVE', 'SUSPENDED')),
    created_at     timestamptz  NOT NULL DEFAULT now(),
    updated_at     timestamptz  NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX app_user_email_lower_uq ON app_user (lower(email));
