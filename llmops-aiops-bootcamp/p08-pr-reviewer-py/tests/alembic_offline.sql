BEGIN;

CREATE TABLE alembic_version (
    version_num VARCHAR(32) NOT NULL, 
    CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num)
);

-- Running upgrade  -> 0001

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE pull_requests (
    id UUID DEFAULT gen_random_uuid() NOT NULL, 
    repo_full_name TEXT NOT NULL, 
    pr_number INTEGER NOT NULL, 
    head_sha TEXT NOT NULL, 
    installation_id BIGINT NOT NULL, 
    status TEXT DEFAULT 'pending' NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
    PRIMARY KEY (id)
);

CREATE TABLE findings (
    id UUID DEFAULT gen_random_uuid() NOT NULL, 
    pr_id UUID, 
    file TEXT, 
    line INTEGER, 
    severity TEXT, 
    message TEXT, 
    agent TEXT, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
    PRIMARY KEY (id), 
    FOREIGN KEY(pr_id) REFERENCES pull_requests (id)
);

CREATE TABLE patterns (
    id UUID DEFAULT gen_random_uuid() NOT NULL, 
    repo_full_name TEXT NOT NULL, 
    pattern_text TEXT NOT NULL, 
    frequency INTEGER DEFAULT '1', 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
    PRIMARY KEY (id), 
    UNIQUE (repo_full_name, pattern_text)
);

INSERT INTO alembic_version (version_num) VALUES ('0001') RETURNING alembic_version.version_num;

COMMIT;

