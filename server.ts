import http from 'node:http';
import path from 'node:path';
import express from 'express';
import dotenv from 'dotenv';
import {
  createChallengeRecord,
  createGuestPlayer,
  getChallengeById,
  getGameResultById,
  getStorageMode,
  getTopLeaderboard,
  getWaitlistCount,
  registerWaitlist,
  saveGameResult,
  type ChallengeRecord,
  type GameResultRecord,
} from './db.ts';

dotenv.config();

function resolveTrustedUpstreamApiBase(): string | null {
  if (process.env.DISABLE_UPSTREAM_PROXY === '1') return null;

  // Never proxy to self when running directly on Render or when Supabase is configured locally
  const isRender =
    process.env.RENDER === 'true' ||
    Boolean(process.env.RENDER_SERVICE_ID) ||
    Boolean(process.env.RENDER_EXTERNAL_URL);
  if (getStorageMode() === 'supabase' && !process.env.REMOTE_API_URL) {
    return null;
  }

  const viteExternal =
    typeof process.env.VITE_API_URL === 'string' && /^https?:\/\//i.test(process.env.VITE_API_URL.trim())
      ? process.env.VITE_API_URL.trim()
      : '';
  const raw = (process.env.REMOTE_API_URL || viteExternal).trim();
  if (!raw || raw.startsWith('/')) return null;

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (isRender) {
      const renderHost = process.env.RENDER_EXTERNAL_URL
        ? new URL(process.env.RENDER_EXTERNAL_URL).host
        : '';
      if (!process.env.REMOTE_API_URL || parsed.host === renderHost) {
        return null;
      }
    }
    const basePath = parsed.pathname.replace(/\/$/, '').replace(/\/api$/, '');
    return `${parsed.origin}${basePath}/api`;
  } catch {
    return null;
  }
}

function isSameHostAsUpstream(reqHost: string | undefined, upstreamBase: string | null): boolean {
  if (!reqHost || !upstreamBase) return false;
  try {
    return new URL(upstreamBase).host.toLowerCase() === reqHost.toLowerCase();
  } catch {
    return false;
  }
}

const UPSTREAM_API_BASE = resolveTrustedUpstreamApiBase();
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function extractUpstreamError(data: Record<string, unknown>): string | null {
  if (Array.isArray(data?.details) && data.details.length > 0) {
    const joined = data.details.filter((d): d is string => typeof d === 'string').join(', ');
    if (joined) return joined;
  }
  if (typeof data?.error === 'string' && data.error.trim()) return data.error;
  if (typeof data?.message === 'string' && data.message.trim()) return data.message;
  return null;
}

async function createApp() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  // Clean CORS handling for /api/* routes (supports cross-origin VITE_API_URL & mobile browsers)
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    } else {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Authorization');

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', async (_req, res) => {
    res.json({
      ok: true,
      status: 'ok',
      service: 'jammie-lets-jam',
      storage: getStorageMode(),
      timestamp: new Date().toISOString(),
    });
  });

  // Guest player creation (supports both /api/players/guest and /api/players)
  const handleCreateGuestPlayer = async (req: express.Request, res: express.Response) => {
    try {
      const nicknameRaw =
        typeof req.body?.nickname === 'string'
          ? req.body.nickname.trim()
          : typeof req.body?.name === 'string'
            ? req.body.name.trim()
            : '';
      const player = await createGuestPlayer(nicknameRaw || 'Jammer');
      res.status(201).json(player);
    } catch (err) {
      console.error('Guest player error:', err);
      res.status(500).json({ error: 'Unable to initialize guest player.' });
    }
  };
  app.post('/api/players/guest', handleCreateGuestPlayer);
  app.post('/api/players', handleCreateGuestPlayer);

  // Save game result
  app.post('/api/results', async (req, res) => {
    try {
      const body = req.body ?? {};
      const totalScore = Math.max(0, Math.min(10000, Math.round(Number(body.totalScore) || 0)));
      const levelReached = Math.max(1, Math.min(5, Math.round(Number(body.levelReached) || 1)));
      const highestCompletedLevel = Math.max(
        0,
        Math.min(5, Math.round(Number(body.highestCompletedLevel ?? body.villainsDefeated) || 0))
      );
      const villainsDefeated = Math.max(0, Math.min(5, Math.round(Number(body.villainsDefeated) || 0)));
      const wonAll = Boolean(body.wonAll) && highestCompletedLevel === 5;
      const rarity = typeof body.rarity === 'string' ? body.rarity : 'None';
      const founderId = typeof body.founderId === 'string' ? body.founderId : 'mark';
      const playerName =
        typeof body.playerName === 'string' && body.playerName.trim()
          ? body.playerName.trim().slice(0, 24)
          : 'Jammer';
      const playerId = typeof body.playerId === 'string' ? body.playerId : crypto.randomUUID();

      const record: GameResultRecord = {
        id: `res_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        playerId,
        playerName,
        totalScore,
        levelReached,
        highestCompletedLevel,
        villainsDefeated,
        wonAll,
        rarity,
        founderId,
        challengeId: typeof body.challengeId === 'string' ? body.challengeId : null,
        createdAt: new Date().toISOString(),
      };

      const saved = await saveGameResult(record);

      if (UPSTREAM_API_BASE) {
        fetch(`${UPSTREAM_API_BASE}/results`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            player_id: UUID_RE.test(playerId) ? playerId : crypto.randomUUID(),
            player_name: playerName,
            level_reached: levelReached,
            highest_completed_level: highestCompletedLevel,
            score: totalScore,
            villains_defeated: villainsDefeated,
            outcome: wonAll ? 'won' : 'lost',
            rarity,
            founder_id: founderId,
          }),
          signal: AbortSignal.timeout(5000),
        }).catch(() => {
          // Best-effort upstream sync
        });
      }

      res.status(201).json(saved);
    } catch (err) {
      console.error('Save result error:', err);
      res.status(500).json({ error: 'Failed to save game result.' });
    }
  });

  // Retrieve single result
  app.get('/api/results/:id', async (req, res) => {
    try {
      const found = await getGameResultById(req.params.id);
      if (!found) {
        res.status(404).json({ error: 'Result not found' });
        return;
      }
      res.json(found);
    } catch (err) {
      console.error('Get result error:', err);
      res.status(500).json({ error: 'Failed to retrieve result.' });
    }
  });

  // Create challenge link record
  app.post('/api/challenges', async (req, res) => {
    try {
      const body = req.body ?? {};
      const challengerName =
        typeof body.challengerName === 'string' && body.challengerName.trim()
          ? body.challengerName.trim().slice(0, 24)
          : 'Jammer';
      const targetScore = Math.max(0, Math.min(10000, Math.round(Number(body.targetScore) || 0)));
      const founderId = typeof body.founderId === 'string' ? body.founderId : 'mark';
      const rarity = typeof body.rarity === 'string' ? body.rarity : 'None';

      const challenge: ChallengeRecord = {
        id: `ch_${Math.random().toString(36).slice(2, 10)}`,
        challengerName,
        targetScore,
        founderId,
        rarity,
        createdAt: new Date().toISOString(),
      };

      const saved = await createChallengeRecord(challenge);

      if (UPSTREAM_API_BASE) {
        fetch(`${UPSTREAM_API_BASE}/challenges`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            player_name: challengerName,
            score: targetScore,
            founder_id: founderId,
            rarity,
          }),
          signal: AbortSignal.timeout(5000),
        }).catch(() => {
          // Best-effort upstream sync
        });
      }

      res.status(201).json(saved);
    } catch (err) {
      console.error('Create challenge error:', err);
      res.status(500).json({ error: 'Failed to create challenge.' });
    }
  });

  // Retrieve challenge info
  app.get('/api/challenges/:id', async (req, res) => {
    try {
      const challenge = await getChallengeById(req.params.id);
      if (!challenge) {
        res.status(404).json({ error: 'Challenge not found' });
        return;
      }
      res.json(challenge);
    } catch (err) {
      console.error('Get challenge error:', err);
      res.status(500).json({ error: 'Failed to retrieve challenge.' });
    }
  });

  // Public live waitlist count (no PII exposed)
  app.get('/api/waitlist/count', async (req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      const useProxy = UPSTREAM_API_BASE && !isSameHostAsUpstream(req.get('host'), UPSTREAM_API_BASE);
      if (useProxy) {
        try {
          const upstreamRes = await fetch(`${UPSTREAM_API_BASE}/waitlist/count`, {
            method: 'GET',
            headers: { Accept: 'application/json' },
            signal: AbortSignal.timeout(5000),
          });
          if (upstreamRes.ok) {
            const data = (await upstreamRes.json().catch(() => ({}))) as Record<string, unknown>;
            if (typeof data?.count === 'number' && Number.isFinite(data.count)) {
              res.json({ success: true, count: data.count });
              return;
            }
          }
        } catch {
          // Fall back to configured Supabase / SQLite DB if upstream count endpoint is unreachable/404
        }
      }

      const count = await getWaitlistCount();
      res.json({ success: true, count });
    } catch (err) {
      const msg = (err as Error)?.message || 'Unknown error';
      console.error('Waitlist count error:', msg);
      res.status(500).json({
        success: false,
        error: 'Unable to fetch waitlist count.',
      });
    }
  });

  // Waitlist registration with validation, normalization, and unique constraint handling
  app.post('/api/waitlist', async (req, res) => {
    try {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const score = typeof req.body?.score === 'number' ? req.body.score : undefined;
      const rarity = typeof req.body?.rarity === 'string' ? req.body.rarity : undefined;

      if (name.length < 2 || name.length > 100) {
        res.status(400).json({ ok: false, error: 'Please enter a valid name (2-100 characters).' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
        return;
      }

      const useProxy = UPSTREAM_API_BASE && !isSameHostAsUpstream(req.get('host'), UPSTREAM_API_BASE);
      if (useProxy) {
        const upstreamRes = await fetch(`${UPSTREAM_API_BASE}/waitlist`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({ name, email, score, rarity }),
          signal: AbortSignal.timeout(15000),
        });

        const upstreamData = (await upstreamRes.json().catch(() => ({}))) as Record<string, unknown>;

        if (upstreamRes.status === 400) {
          res.status(400).json({
            ok: false,
            error: extractUpstreamError(upstreamData) || 'Please check your name and email address.',
          });
          return;
        }

        const upstreamText = `${String(upstreamData?.message || '')} ${String(upstreamData?.error || '')}`;
        const isDuplicate =
          upstreamRes.status === 409 ||
          upstreamData?.alreadyRegistered === true ||
          /already/i.test(upstreamText);

        if (isDuplicate || upstreamRes.ok) {
          let count: number | undefined =
            typeof upstreamData?.count === 'number' && Number.isFinite(upstreamData.count)
              ? upstreamData.count
              : undefined;

          if (count === undefined) {
            try {
              if (getStorageMode() === 'supabase') {
                count = await getWaitlistCount();
              } else {
                const localOutcome = await registerWaitlist({ name, email, score, rarity });
                count = localOutcome.count;
              }
            } catch {
              // Do not break a successful upstream registration if local count read is restricted (e.g. 42501)
            }
          }

          if (isDuplicate) {
            res.status(200).json({
              ok: true,
              alreadyRegistered: true,
              ...(typeof count === 'number' ? { count } : {}),
              message: "You're already on the Jammie waitlist!",
            });
            return;
          }

          res.status(201).json({
            ok: true,
            alreadyRegistered: false,
            ...(typeof count === 'number' ? { count } : {}),
            message:
              typeof upstreamData?.message === 'string' && upstreamData.message.trim()
                ? upstreamData.message
                : "Welcome to Jammie! You're officially on the waitlist.",
          });
          return;
        }

        res.status(502).json({
          ok: false,
          error:
            extractUpstreamError(upstreamData) ||
            'Unable to save waitlist registration right now. Please try again.',
        });
        return;
      }

      const outcome = await registerWaitlist({ name, email, score, rarity });
      res.status(outcome.alreadyRegistered ? 200 : 201).json(outcome);
    } catch (err) {
      console.error('Waitlist registration error:', err);
      res.status(502).json({
        ok: false,
        error: 'Unable to save waitlist registration right now. Please try again.',
      });
    }
  });

  // Leaderboard
  app.get('/api/leaderboard', async (_req, res) => {
    try {
      const entries = await getTopLeaderboard(15);
      res.json({ entries });
    } catch (err) {
      console.error('Leaderboard error:', err);
      res.status(500).json({ error: 'Failed to load leaderboard.' });
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  const httpServer = http.createServer(app);

  // Mount Vite middleware in development, static dist/ in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Avoid colliding with NGINX_PORT when nginx proxies to DEFAULT_APP_PORT (3000)
  const port =
    process.env.NGINX_PORT && process.env.PORT === process.env.NGINX_PORT
      ? Number(process.env.DEFAULT_APP_PORT) || 3000
      : isProd
        ? Number(process.env.PORT) || 3000
        : 3000;

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Jammie Let's Jam server (${getStorageMode()}) running on http://0.0.0.0:${port}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
