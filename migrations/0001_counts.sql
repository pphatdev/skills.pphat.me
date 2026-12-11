-- Install and download counts (functions/_shared/stats.ts), in Turso.
-- Apply once: turso db shell <db> < migrations/0001_counts.sql
-- Running totals per skill: no rows about who installed or downloaded.
CREATE TABLE IF NOT EXISTS counts (
    skill TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('install', 'download')),
    n INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (skill, kind)
);
