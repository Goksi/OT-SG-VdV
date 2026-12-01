CREATE TABLE accreditation_order_draft (
    activist_id bigint      PRIMARY KEY REFERENCES activist (id) ON DELETE CASCADE,
    added_at    timestamptz NOT NULL
);
