import type {
  Artist,
  VibeMatch,
  AuthResponse,
  CatalogStats,
  HistorySong,
  Mood,
  MoodDetail,
  Paginated,
  Playlist,
  PlaylistDetail,
  RecommendedSong,
  Song,
  ThemeId,
  User,
  UserStats,
} from "@/types/music";

const TOKEN_KEY = "aurolis-token";
const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const tokenStore = {
  get(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token: string | null) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* storage unavailable (private mode) — token lives for this page only */
    }
  },
};

type Query = Record<string, string | number | boolean | undefined>;

const buildUrl = (path: string, query?: Query) => {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== "") params.set(k, String(v));
  const qs = params.toString();
  return `${BASE_URL}/api${path}${qs ? `?${qs}` : ""}`;
};

/** Listeners notified when the server rejects our token, so the UI can sign out. */
const unauthorizedListeners = new Set<() => void>();
export const onUnauthorized = (fn: () => void) => {
  unauthorizedListeners.add(fn);
  return () => {
    unauthorizedListeners.delete(fn);
  };
};

export async function request<T>(method: string, path: string, options: { body?: unknown; query?: Query } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(buildUrl(path, options.query), {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, "Network error — is the server reachable?");
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token) unauthorizedListeners.forEach((fn) => fn());
    throw new ApiError(res.status, (data as { error?: string } | null)?.error ?? `Request failed (${res.status})`, (data as { details?: unknown } | null)?.details);
  }
  return data as T;
}

export const api = {
  auth: {
    register: (body: { username: string; email: string; password: string }) => request<AuthResponse>("POST", "/auth/register", { body }),
    login: (body: { email: string; password: string }) => request<AuthResponse>("POST", "/auth/login", { body }),
    me: () => request<User>("GET", "/auth/me"),
    updateMe: (body: { username?: string; theme?: ThemeId }) => request<User>("PATCH", "/auth/me", { body }),
    changePassword: (body: { currentPassword: string; newPassword: string }) => request<AuthResponse>("POST", "/auth/change-password", { body }),
    logoutAll: () => request<void>("POST", "/auth/logout-all"),
    deleteMe: () => request<void>("DELETE", "/auth/me"),
  },
  songs: {
    list: (query: { q?: string; genre?: string; mood?: string; artistId?: string; sort?: string; page?: number; limit?: number } = {}) =>
      request<Paginated<Song>>("GET", "/songs", { query }),
    get: (id: string) => request<Song>("GET", `/songs/${encodeURIComponent(id)}`),
    play: (id: string) => request<{ songId: string; plays: number }>("POST", `/songs/${encodeURIComponent(id)}/play`),
  },
  artists: {
    list: (limit?: number) => request<Artist[]>("GET", "/artists", { query: { limit } }),
  },
  moods: {
    list: () => request<Mood[]>("GET", "/moods"),
    get: (id: string) => request<MoodDetail>("GET", `/moods/${encodeURIComponent(id)}`),
  },
  stats: () => request<CatalogStats>("GET", "/stats"),
  playlists: {
    list: (scope: "all" | "mine" | "editorial" = "all") => request<Playlist[]>("GET", "/playlists", { query: { scope } }),
    get: (id: string) => request<PlaylistDetail>("GET", `/playlists/${encodeURIComponent(id)}`),
    create: (body: { name: string; description?: string; songIds?: string[]; isPublic?: boolean }) => request<Playlist>("POST", "/playlists", { body }),
    update: (id: string, body: Partial<Pick<Playlist, "name" | "description" | "songIds" | "isPublic">>) =>
      request<Playlist>("PATCH", `/playlists/${encodeURIComponent(id)}`, { body }),
    remove: (id: string) => request<void>("DELETE", `/playlists/${encodeURIComponent(id)}`),
    addSong: (id: string, songId: string) => request<Playlist>("POST", `/playlists/${encodeURIComponent(id)}/songs`, { body: { songId } }),
    removeSong: (id: string, songId: string) =>
      request<Playlist>("DELETE", `/playlists/${encodeURIComponent(id)}/songs/${encodeURIComponent(songId)}`),
  },
  me: {
    likes: () => request<{ songIds: string[]; songs: Song[] }>("GET", "/me/likes"),
    like: (songId: string) => request<{ songId: string; liked: boolean }>("PUT", `/me/likes/${encodeURIComponent(songId)}`),
    unlike: (songId: string) => request<void>("DELETE", `/me/likes/${encodeURIComponent(songId)}`),
    history: (limit = 12) => request<HistorySong[]>("GET", "/me/history", { query: { limit } }),
    stats: () => request<UserStats>("GET", "/me/stats"),
  },
  recommendations: (limit = 8) => request<RecommendedSong[]>("GET", "/recommendations", { query: { limit } }),
  ai: {
    /** Photo (base64) and/or text → AI-read vibe + playlist. */
    vibe: (body: { text?: string; image?: string; mimeType?: string }) => request<VibeMatch>("POST", "/ai/vibe", { body }),
  },
};
