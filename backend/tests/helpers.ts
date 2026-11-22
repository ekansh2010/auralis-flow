import request from "supertest";
import { createApp } from "../src/app";
import { Artist, Mood, Playlist, Song, User } from "../src/models";
import { SEED_ARTISTS, SEED_MOODS, SEED_PLAYLISTS, SEED_SONGS } from "../src/database/seedData";

/** App under test: DB is connected by tests/setup.ts, no static hosting. */
export const app = createApp({ staticDir: null, autoConnect: false });

export const api = () => request(app);

let counter = 0;

export interface TestUser {
  token: string;
  user: { id: string; username: string; email: string; role: string; theme: string; createdAt: string };
  password: string;
}

export const registerUser = async (overrides: Partial<{ username: string; email: string; password: string }> = {}): Promise<TestUser> => {
  counter += 1;
  const body = {
    username: overrides.username ?? `listener_${counter}`,
    email: overrides.email ?? `listener${counter}@aurolis.test`,
    password: overrides.password ?? "Music1234",
  };
  const res = await api().post("/api/auth/register").send(body);
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.token, user: res.body.user, password: body.password };
};

/** Registers a user and promotes them to admin directly in the DB. */
export const registerAdmin = async (): Promise<TestUser> => {
  const admin = await registerUser();
  await User.updateOne({ id: admin.user.id }, { role: "admin" });
  return { ...admin, user: { ...admin.user, role: "admin" } };
};

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

/** Loads the demo catalogue (artists, songs, moods, editorial playlists). */
export const seedCatalog = async () => {
  await Artist.insertMany(SEED_ARTISTS);
  await Song.insertMany(SEED_SONGS);
  await Mood.insertMany(SEED_MOODS);
  await Playlist.insertMany(SEED_PLAYLISTS.map((p) => ({ ...p, songIds: [...p.songIds], ownerId: null, isPublic: true })));
};

export const GRADIENT = "linear-gradient(135deg, #111111, #222222)";
