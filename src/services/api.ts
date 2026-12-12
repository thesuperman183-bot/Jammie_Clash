import { CardRarity } from '../data/scoring';
import { FounderId } from '../data/characters';

const DEFAULT_BACKEND_URL = 'https://let-s-jam.onrender.com';

function resolveApiBase(): string {
  const configured =
    (import.meta.env?.VITE_API_URL as string | undefined)?.trim() || DEFAULT_BACKEND_URL;
  const trimmed = configured.replace(/\/+$/, '');
  if (!trimmed || trimmed === '/api') return '/api';
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const pathname = parsed.pathname.replace(/\/+$/, '');
      if (pathname === '' || pathname === '/') {
        return `${parsed.origin}/api`;
      }
      if (pathname.endsWith('/api')) {
        return `${parsed.origin}${pathname}`;
      }
      return `${parsed.origin}${pathname}/api`;
    } catch {
      return '/api';
    }
  }
  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
}

const API_BASE = resolveApiBase();

function isCrossOriginApiBase(base: string): boolean {
  if (base.startsWith('/') || typeof window === 'undefined') return false;
  try {
    return new URL(base, window.location.origin).origin !== window.location.origin;
  } catch {
    return false;
  }
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function extractApiError(data: Record<string, unknown>, status: number): string {
  if (Array.isArray(data?.details) && data.details.length > 0) {
    const joined = data.details.filter((d): d is string => typeof d === 'string').join(', ');
    if (joined) return joined;
  }
  if (typeof data?.error === 'string' && data.error.trim()) return data.error;
  if (typeof data?.message === 'string' && data.message.trim()) return data.message;
  return `Request failed (${status})`;
}

export interface GuestPlayerDTO {
  id: string;
  nickname: string;
  createdAt: string;
}

export interface GameResultDTO {
  id: string;
  playerId: string;
  playerName: string;
  totalScore: number;
  levelReached: number;
  highestCompletedLevel: number;
  villainsDefeated: number;
  wonAll: boolean;
  rarity: CardRarity;
  founderId: FounderId;
  challengeId?: string | null;
  createdAt: string;
}

export interface ChallengeDTO {
  id: string;
  challengerName: string;
  targetScore: number;
  founderId: FounderId;
  rarity: CardRarity;
  createdAt: string;
}

export interface LeaderboardEntryDTO {
  id: string;
  playerName: string;
  totalScore: number;
  rarity: CardRarity;
  villainsDefeated: number;
  createdAt: string;
}

export interface WaitlistResponseDTO {
  ok: boolean;
  message: string;
  alreadyRegistered?: boolean;
  count?: number;
}

export interface WaitlistCountResponseDTO {
  success: boolean;
  count: number;
}

const LOCAL_RESULTS_KEY = 'jammie_local_results_v1';
const LOCAL_CHALLENGES_KEY = 'jammie_local_challenges_v1';
const LOCAL_GUEST_KEY = 'jammie_guest_player_v1';

async function executeFetch(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, {
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
      ...init,
    });
  } catch (err) {
    const raw = (err as Error)?.message || '';
    if (raw.toLowerCase().includes('load failed') || raw.toLowerCase().includes('failed to fetch')) {
      throw new Error('Could not reach the Jammie server. Please check your connection and try again.');
    }
    throw err;
  }
}

function normalizeEndpointPath(path: string): string {
  const withSlash = path.startsWith('/') ? path : `/${path}`;
  return withSlash.startsWith('/api/') ? withSlash.slice(4) : withSlash;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const endpointPath = normalizeEndpointPath(path);
  const crossOrigin = isCrossOriginApiBase(API_BASE);
  let res = await executeFetch(
    crossOrigin ? `/api${endpointPath}` : `${API_BASE}${endpointPath}`,
    init
  );

  if (crossOrigin) {
    const contentType = res.headers.get('content-type') || '';
    const proxyUnavailable = res.status === 404 || !contentType.includes('application/json');
    if (proxyUnavailable) {
      res = await executeFetch(`${API_BASE}${endpointPath}`, init);
    }
  }

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(extractApiError(data, res.status));
  }
  return data as T;
}

export const gameApi = {
  async ensureGuestPlayer(nickname?: string): Promise<GuestPlayerDTO> {
    try {
      const existingRaw = localStorage.getItem(LOCAL_GUEST_KEY);
      if (existingRaw && !nickname) {
        const parsed = JSON.parse(existingRaw) as GuestPlayerDTO;
        if (parsed?.id) return parsed;
      }
    } catch {
      // Ignore parse error
    }

    const fallback: GuestPlayerDTO = {
      id: generateUuid(),
      nickname: nickname?.trim() || 'Jammer',
      createdAt: new Date().toISOString(),
    };

    try {
      const created = await requestJson<GuestPlayerDTO>('/players/guest', {
        method: 'POST',
        body: JSON.stringify({ nickname: fallback.nickname }),
      });
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(LOCAL_GUEST_KEY, JSON.stringify(created));
      }
      return created;
    } catch {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(LOCAL_GUEST_KEY, JSON.stringify(fallback));
      }
      return fallback;
    }
  },

  async saveResult(payload: {
    playerId: string;
    playerName: string;
    totalScore: number;
    levelReached: number;
    highestCompletedLevel: number;
    villainsDefeated: number;
    wonAll: boolean;
    rarity: CardRarity;
    founderId: FounderId;
    challengeId?: string | null;
  }): Promise<GameResultDTO> {
    try {
      const saved = await requestJson<GameResultDTO>('/results', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return saved;
    } catch {
      const localRecord: GameResultDTO = {
        ...payload,
        id: `res_${Date.now().toString(36)}`,
        createdAt: new Date().toISOString(),
      };
      try {
        const list = JSON.parse(localStorage.getItem(LOCAL_RESULTS_KEY) || '[]') as GameResultDTO[];
        list.unshift(localRecord);
        localStorage.setItem(LOCAL_RESULTS_KEY, JSON.stringify(list.slice(0, 30)));
      } catch {
        // Ignore
      }
      return localRecord;
    }
  },

  async getResult(id: string): Promise<GameResultDTO | null> {
    try {
      return await requestJson<GameResultDTO>(`/results/${encodeURIComponent(id)}`);
    } catch {
      try {
        const list = JSON.parse(localStorage.getItem(LOCAL_RESULTS_KEY) || '[]') as GameResultDTO[];
        return list.find((r) => r.id === id) || null;
      } catch {
        return null;
      }
    }
  },

  async createChallenge(payload: {
    challengerName: string;
    targetScore: number;
    founderId: FounderId;
    rarity: CardRarity;
  }): Promise<ChallengeDTO> {
    try {
      return await requestJson<ChallengeDTO>('/challenges', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch {
      const localChallenge: ChallengeDTO = {
        id: `ch_${Math.random().toString(36).slice(2, 9)}`,
        ...payload,
        createdAt: new Date().toISOString(),
      };
      try {
        const map = JSON.parse(localStorage.getItem(LOCAL_CHALLENGES_KEY) || '{}') as Record<string, ChallengeDTO>;
        map[localChallenge.id] = localChallenge;
        localStorage.setItem(LOCAL_CHALLENGES_KEY, JSON.stringify(map));
      } catch {
        // Ignore
      }
      return localChallenge;
    }
  },

  async getChallenge(id: string): Promise<ChallengeDTO | null> {
    try {
      return await requestJson<ChallengeDTO>(`/challenges/${encodeURIComponent(id)}`);
    } catch {
      try {
        const map = JSON.parse(localStorage.getItem(LOCAL_CHALLENGES_KEY) || '{}') as Record<string, ChallengeDTO>;
        return map[id] || null;
      } catch {
        return null;
      }
    }
  },

  async submitWaitlist(payload: {
    name: string;
    email: string;
    score?: number;
    rarity?: CardRarity;
  }): Promise<WaitlistResponseDTO> {
    return await requestJson<WaitlistResponseDTO>('/waitlist', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getWaitlistCount(): Promise<WaitlistCountResponseDTO> {
    return await requestJson<WaitlistCountResponseDTO>('/waitlist/count', {
      method: 'GET',
      cache: 'no-store',
    });
  },

  async getLeaderboard(): Promise<LeaderboardEntryDTO[]> {
    try {
      const data = await requestJson<{ entries: LeaderboardEntryDTO[] }>('/leaderboard');
      return data.entries || [];
    } catch {
      try {
        const list = JSON.parse(localStorage.getItem(LOCAL_RESULTS_KEY) || '[]') as GameResultDTO[];
        return list
          .sort((a, b) => b.totalScore - a.totalScore)
          .slice(0, 10)
          .map((r) => ({
            id: r.id,
            playerName: r.playerName,
            totalScore: r.totalScore,
            rarity: r.rarity,
            villainsDefeated: r.villainsDefeated,
            createdAt: r.createdAt,
          }));
      } catch {
        return [];
      }
    }
  },
};
