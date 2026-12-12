import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

export interface GuestPlayerRecord {
  id: string;
  nickname: string;
  createdAt: string;
}

export interface GameResultRecord {
  id: string;
  playerId: string;
  playerName: string;
  totalScore: number;
  levelReached: number;
  highestCompletedLevel: number;
  villainsDefeated: number;
  wonAll: boolean;
  rarity: string;
  founderId: string;
  challengeId?: string | null;
  createdAt: string;
}

export interface ChallengeRecord {
  id: string;
  challengerName: string;
  targetScore: number;
  founderId: string;
  rarity: string;
  createdAt: string;
}

export interface WaitlistInsertOutcome {
  ok: boolean;
  alreadyRegistered: boolean;
  count: number;
  message: string;
}

const SUPABASE_URL = process.env.SUPABASE_URL?.trim().replace(/\/$/, '') || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
const USE_SUPABASE = Boolean(
  SUPABASE_URL &&
    SUPABASE_SERVICE_ROLE_KEY &&
    /^https?:\/\//i.test(SUPABASE_URL) &&
    !SUPABASE_URL.includes('YOUR_')
);

let sqliteDb: DatabaseSync | null = null;

async function getSqliteDb(): Promise<DatabaseSync> {
  if (sqliteDb) return sqliteDb;
  const { DatabaseSync: SqliteDatabaseSync } = await import('node:sqlite');
  const dataDir = path.resolve(process.cwd(), 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'jammie.db');
  const db = new SqliteDatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      nickname TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS results (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      player_name TEXT NOT NULL,
      total_score INTEGER NOT NULL,
      level_reached INTEGER NOT NULL,
      highest_completed_level INTEGER NOT NULL DEFAULT 0,
      villains_defeated INTEGER NOT NULL,
      won_all INTEGER NOT NULL,
      rarity TEXT NOT NULL,
      founder_id TEXT NOT NULL,
      challenge_id TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS challenges (
      id TEXT PRIMARY KEY,
      challenger_name TEXT NOT NULL,
      target_score INTEGER NOT NULL,
      founder_id TEXT NOT NULL,
      rarity TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS waitlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      score INTEGER,
      rarity TEXT,
      created_at TEXT NOT NULL
    );
  `);
  sqliteDb = db;
  return db;
}

function supabaseHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

function parseContentRangeTotal(headerVal: string | null): number {
  if (!headerVal) return 0;
  const parts = headerVal.split('/');
  if (parts.length !== 2) return 0;
  const num = Number(parts[1]);
  return Number.isFinite(num) ? num : 0;
}

export async function getWaitlistCount(): Promise<number> {
  if (USE_SUPABASE) {
    // HEAD with Prefer: count=exact avoids PostgREST 416 Range Not Satisfiable on empty tables
    const headRes = await fetch(`${SUPABASE_URL}/rest/v1/waitlist?select=*`, {
      method: 'HEAD',
      headers: supabaseHeaders({
        Prefer: 'count=exact',
      }),
    });
    if (headRes.ok) {
      return parseContentRangeTotal(headRes.headers.get('content-range'));
    }

    const getRes = await fetch(`${SUPABASE_URL}/rest/v1/waitlist?select=email&limit=1`, {
      method: 'GET',
      headers: supabaseHeaders({
        Prefer: 'count=exact',
      }),
    });
    if (!getRes.ok) {
      const errText = await getRes.text().catch(() => '');
      throw new Error(`Supabase waitlist count error (${getRes.status}): ${errText}`);
    }
    return parseContentRangeTotal(getRes.headers.get('content-range'));
  }

  const db = await getSqliteDb();
  const row = db.prepare('SELECT COUNT(DISTINCT email) AS count FROM waitlist').get() as {
    count: number;
  };
  return Number(row?.count || 0);
}

export async function registerWaitlist(params: {
  name: string;
  email: string;
  score?: number;
  rarity?: string;
}): Promise<WaitlistInsertOutcome> {
  const normalizedName = params.name.trim().slice(0, 100);
  const normalizedEmail = params.email.trim().toLowerCase().slice(0, 160);
  const createdAt = new Date().toISOString();

  if (USE_SUPABASE) {
    const insertWithBody = async (payload: Record<string, unknown>) =>
      fetch(`${SUPABASE_URL}/rest/v1/waitlist`, {
        method: 'POST',
        headers: supabaseHeaders({
          Prefer: 'return=representation',
        }),
        body: JSON.stringify(payload),
      });

    let res = await insertWithBody({
      name: normalizedName,
      email: normalizedEmail,
      score: typeof params.score === 'number' ? params.score : null,
      rarity: typeof params.rarity === 'string' ? params.rarity : null,
      created_at: createdAt,
    });

    if (res.status === 400) {
      const errBody = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
      // If an existing waitlist table omits optional score/rarity columns, retry minimal payload
      if (errBody?.code === 'PGRST204' || /column/i.test(errBody?.message || '')) {
        res = await insertWithBody({
          name: normalizedName,
          email: normalizedEmail,
        });
      } else if (errBody?.code === '23505') {
        const count = await getWaitlistCount();
        return {
          ok: true,
          alreadyRegistered: true,
          count,
          message: "You're already on the Jammie waitlist!",
        };
      } else {
        throw new Error(errBody?.message || `Supabase waitlist error (${res.status})`);
      }
    }

    if (res.status === 409) {
      const count = await getWaitlistCount();
      return {
        ok: true,
        alreadyRegistered: true,
        count,
        message: "You're already on the Jammie waitlist!",
      };
    }

    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
      if (errBody?.code === '23505') {
        const count = await getWaitlistCount();
        return {
          ok: true,
          alreadyRegistered: true,
          count,
          message: "You're already on the Jammie waitlist!",
        };
      }
      throw new Error(errBody?.message || `Supabase waitlist error (${res.status})`);
    }

    const count = await getWaitlistCount();
    return {
      ok: true,
      alreadyRegistered: false,
      count,
      message: "Welcome to Jammie! You're officially on the waitlist.",
    };
  }

  const db = await getSqliteDb();
  let alreadyRegistered = false;
  try {
    db.prepare(
      'INSERT INTO waitlist (name, email, score, rarity, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(
      normalizedName,
      normalizedEmail,
      typeof params.score === 'number' ? params.score : null,
      typeof params.rarity === 'string' ? params.rarity : null,
      createdAt
    );
  } catch (err) {
    const msg = (err as Error)?.message || '';
    if (msg.includes('UNIQUE') || msg.includes('SQLITE_CONSTRAINT')) {
      alreadyRegistered = true;
    } else {
      throw err;
    }
  }

  const count = await getWaitlistCount();
  if (alreadyRegistered) {
    return {
      ok: true,
      alreadyRegistered: true,
      count,
      message: "You're already on the Jammie waitlist!",
    };
  }

  return {
    ok: true,
    alreadyRegistered: false,
    count,
    message: "Welcome to Jammie! You're officially on the waitlist.",
  };
}

export async function createGuestPlayer(nickname: string): Promise<GuestPlayerRecord> {
  const player: GuestPlayerRecord = {
    id: crypto.randomUUID(),
    nickname: nickname.trim().slice(0, 24) || 'Jammer',
    createdAt: new Date().toISOString(),
  };

  if (USE_SUPABASE) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/players`, {
      method: 'POST',
      headers: supabaseHeaders({ Prefer: 'return=minimal' }),
      body: JSON.stringify({
        id: player.id,
        nickname: player.nickname,
        created_at: player.createdAt,
      }),
    });
    if (!res.ok) {
      throw new Error(`Supabase player insert failed (${res.status})`);
    }
    return player;
  }

  const db = await getSqliteDb();
  db.prepare('INSERT INTO players (id, nickname, created_at) VALUES (?, ?, ?)').run(
    player.id,
    player.nickname,
    player.createdAt
  );
  return player;
}

export async function saveGameResult(record: GameResultRecord): Promise<GameResultRecord> {
  if (USE_SUPABASE) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/results`, {
      method: 'POST',
      headers: supabaseHeaders({ Prefer: 'return=minimal' }),
      body: JSON.stringify({
        id: record.id,
        player_id: record.playerId,
        player_name: record.playerName,
        total_score: record.totalScore,
        level_reached: record.levelReached,
        highest_completed_level: record.highestCompletedLevel,
        villains_defeated: record.villainsDefeated,
        won_all: record.wonAll,
        rarity: record.rarity,
        founder_id: record.founderId,
        challenge_id: record.challengeId ?? null,
        created_at: record.createdAt,
      }),
    });
    if (!res.ok) {
      throw new Error(`Supabase result save failed (${res.status})`);
    }
    return record;
  }

  const db = await getSqliteDb();
  db.prepare(
    `INSERT INTO results (
      id, player_id, player_name, total_score, level_reached, highest_completed_level,
      villains_defeated, won_all, rarity, founder_id, challenge_id, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    record.id,
    record.playerId,
    record.playerName,
    record.totalScore,
    record.levelReached,
    record.highestCompletedLevel,
    record.villainsDefeated,
    record.wonAll ? 1 : 0,
    record.rarity,
    record.founderId,
    record.challengeId ?? null,
    record.createdAt
  );
  return record;
}

export async function getGameResultById(id: string): Promise<GameResultRecord | null> {
  if (USE_SUPABASE) {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/results?id=eq.${encodeURIComponent(id)}&limit=1`,
      { method: 'GET', headers: supabaseHeaders() }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    const r = rows[0];
    if (!r) return null;
    return {
      id: String(r.id),
      playerId: String(r.player_id),
      playerName: String(r.player_name),
      totalScore: Number(r.total_score),
      levelReached: Number(r.level_reached),
      highestCompletedLevel: Number(r.highest_completed_level ?? 0),
      villainsDefeated: Number(r.villains_defeated),
      wonAll: Boolean(r.won_all),
      rarity: String(r.rarity),
      founderId: String(r.founder_id),
      challengeId: r.challenge_id ? String(r.challenge_id) : null,
      createdAt: String(r.created_at),
    };
  }

  const db = await getSqliteDb();
  const r = db.prepare('SELECT * FROM results WHERE id = ? LIMIT 1').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!r) return null;
  return {
    id: String(r.id),
    playerId: String(r.player_id),
    playerName: String(r.player_name),
    totalScore: Number(r.total_score),
    levelReached: Number(r.level_reached),
    highestCompletedLevel: Number(r.highest_completed_level ?? 0),
    villainsDefeated: Number(r.villains_defeated),
    wonAll: Boolean(r.won_all),
    rarity: String(r.rarity),
    founderId: String(r.founder_id),
    challengeId: r.challenge_id ? String(r.challenge_id) : null,
    createdAt: String(r.created_at),
  };
}

export async function createChallengeRecord(challenge: ChallengeRecord): Promise<ChallengeRecord> {
  if (USE_SUPABASE) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/challenges`, {
      method: 'POST',
      headers: supabaseHeaders({ Prefer: 'return=minimal' }),
      body: JSON.stringify({
        id: challenge.id,
        challenger_name: challenge.challengerName,
        target_score: challenge.targetScore,
        founder_id: challenge.founderId,
        rarity: challenge.rarity,
        created_at: challenge.createdAt,
      }),
    });
    if (!res.ok) {
      throw new Error(`Supabase challenge create failed (${res.status})`);
    }
    return challenge;
  }

  const db = await getSqliteDb();
  db.prepare(
    'INSERT INTO challenges (id, challenger_name, target_score, founder_id, rarity, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    challenge.id,
    challenge.challengerName,
    challenge.targetScore,
    challenge.founderId,
    challenge.rarity,
    challenge.createdAt
  );
  return challenge;
}

export async function getChallengeById(id: string): Promise<ChallengeRecord | null> {
  if (USE_SUPABASE) {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/challenges?id=eq.${encodeURIComponent(id)}&limit=1`,
      { method: 'GET', headers: supabaseHeaders() }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    const c = rows[0];
    if (!c) return null;
    return {
      id: String(c.id),
      challengerName: String(c.challenger_name),
      targetScore: Number(c.target_score),
      founderId: String(c.founder_id),
      rarity: String(c.rarity),
      createdAt: String(c.created_at),
    };
  }

  const db = await getSqliteDb();
  const c = db.prepare('SELECT * FROM challenges WHERE id = ? LIMIT 1').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!c) return null;
  return {
    id: String(c.id),
    challengerName: String(c.challenger_name),
    targetScore: Number(c.target_score),
    founderId: String(c.founder_id),
    rarity: String(c.rarity),
    createdAt: String(c.created_at),
  };
}

export async function getTopLeaderboard(limit = 15) {
  if (USE_SUPABASE) {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/results?select=id,player_name,total_score,rarity,villains_defeated,created_at&order=total_score.desc&limit=${limit}`,
      { method: 'GET', headers: supabaseHeaders() }
    );
    if (!res.ok) return [];
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r.id),
      playerName: String(r.player_name),
      totalScore: Number(r.total_score),
      rarity: String(r.rarity),
      villainsDefeated: Number(r.villains_defeated),
      createdAt: String(r.created_at),
    }));
  }

  const db = await getSqliteDb();
  const rows = db
    .prepare(
      'SELECT id, player_name, total_score, rarity, villains_defeated, created_at FROM results ORDER BY total_score DESC LIMIT ?'
    )
    .all(limit) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    playerName: String(r.player_name),
    totalScore: Number(r.total_score),
    rarity: String(r.rarity),
    villainsDefeated: Number(r.villains_defeated),
    createdAt: String(r.created_at),
  }));
}

export function getStorageMode(): 'supabase' | 'sqlite' {
  return USE_SUPABASE ? 'supabase' : 'sqlite';
}
