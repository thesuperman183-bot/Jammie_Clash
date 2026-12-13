import { CardRarity } from '../data/scoring';
import { FounderId } from '../data/characters';

function resolveApiBase(): string {
  const configured = (import.meta.env?.VITE_API_URL as string | undefined)?.trim();
  if (!configured) return '/api';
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
  const res = await executeFetch(`${API_BASE}${endpointPath}`, init);

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(extractApiError(data, res.status));
  }
  return data as T;
}

const WAITLIST_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbzYacKv8tyvw2oLkq2He8gRPH66q-HPjGgscWQMUwRQckpsxPWOJNWVKjkFdvywYtsJOA/exec';

function fetchWaitlistCountJsonp(timeoutMs = 10000): Promise<WaitlistCountResponseDTO> {
  return new Promise((resolve, reject) => {
    const callbackName = `__jammieWaitlistCb_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const script = document.createElement('script');
    let settled = false;

    const cleanup = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      delete (window as unknown as Record<string, unknown>)[callbackName];
      script.remove();
    };

    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error('Waitlist count request timed out.'));
    }, timeoutMs);

    (window as unknown as Record<string, unknown>)[callbackName] = (data: unknown) => {
      cleanup();
      if (
        data &&
        typeof data === 'object' &&
        'count' in data &&
        typeof (data as { count: unknown }).count === 'number'
      ) {
        const d = data as { success?: boolean; ok?: boolean; count: number };
        resolve({
          success: d.success ?? d.ok ?? true,
          count: d.count,
        });
      } else {
        reject(new Error('Invalid waitlist count response.'));
      }
    };

    script.src = `${WAITLIST_APPS_SCRIPT_URL}?callback=${encodeURIComponent(callbackName)}`;
    script.async = true;
    script.onerror = () => {
      cleanup();
      reject(new Error('Failed to load waitlist count.'));
    };

    document.head.appendChild(script);
  });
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
    let beforeCount: number | null = null;
    try {
      const before = await fetchWaitlistCountJsonp();
      beforeCount = before.count;
    } catch {
      // Proceed even if initial count fetch fails; we will still poll after POST.
    }

    try {
      // Use no-cors + text/plain so the browser sends the POST without preflight or
      // failing on the Apps Script 302 -> script.googleusercontent.com redirect.
      await fetch(WAITLIST_APPS_SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify(payload),
      });
    } catch {
      throw new Error('Network error: unable to reach waitlist server. Please try again.');
    }

    // Poll the JSONP count endpoint to check if the registration incremented the count.
    let afterCount: number | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      await new Promise((resolve) => window.setTimeout(resolve, 900));
      try {
        const res = await fetchWaitlistCountJsonp();
        afterCount = res.count;
        if (beforeCount !== null && afterCount > beforeCount) {
          return {
            ok: true,
            message: "Welcome to Jammie! You're officially on the waitlist.",
            alreadyRegistered: false,
            count: afterCount,
          };
        }
      } catch {
        // Continue polling on transient error
      }
    }

    return {
      ok: false,
      message:
        'Could not confirm registration because the waitlist count did not increase. If you already registered, you are on the list; otherwise please try again.',
      count: afterCount ?? beforeCount ?? undefined,
    };
  },

  async getWaitlistCount(): Promise<WaitlistCountResponseDTO> {
    return await fetchWaitlistCountJsonp();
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
