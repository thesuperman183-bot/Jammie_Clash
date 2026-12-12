-- Jammie Let's Jam — Supabase PostgreSQL Schema
-- Run this in your Supabase SQL Editor if connecting a Supabase project.

CREATE TABLE IF NOT EXISTS public.waitlist (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  score INTEGER,
  rarity TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enforce unique constraint explicitly on normalized lowercase emails
CREATE UNIQUE INDEX IF NOT EXISTS waitlist_email_unique_idx ON public.waitlist (LOWER(email));

CREATE TABLE IF NOT EXISTS public.players (
  id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.results (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  player_name TEXT NOT NULL,
  total_score INTEGER NOT NULL,
  level_reached INTEGER NOT NULL,
  highest_completed_level INTEGER NOT NULL DEFAULT 0,
  villains_defeated INTEGER NOT NULL,
  won_all BOOLEAN NOT NULL DEFAULT FALSE,
  rarity TEXT NOT NULL,
  founder_id TEXT NOT NULL,
  challenge_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.challenges (
  id TEXT PRIMARY KEY,
  challenger_name TEXT NOT NULL,
  target_score INTEGER NOT NULL,
  founder_id TEXT NOT NULL,
  rarity TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Keep waitlist rows private; backend server uses SUPABASE_SERVICE_ROLE_KEY
ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;

-- Ensure service_role has explicit table/sequence privileges
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.waitlist TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.players TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.results TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.challenges TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
