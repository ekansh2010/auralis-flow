import { describe, expect, it } from "vitest";
import { seedDatabase } from "../../src/database/seed";
import { DEMO_PASSWORD, DEMO_USER, DEV_ADMIN } from "../../src/database/seedData";
import { Artist, Like, Mood, Playlist, Song, User } from "../../src/models";
import { api } from "../helpers";

describe("seedDatabase", () => {
  it("seeds moods only (no demo data, no admin) when demo is off and no admin is configured", async () => {
    await seedDatabase({ demo: false, allowDevAdmin: false });
    expect(await Mood.countDocuments()).toBe(5);
    expect(await Song.countDocuments()).toBe(0);
    expect(await User.countDocuments()).toBe(0);
  });

  it("seeds the full demo catalogue, demo listener and configured admin", async () => {
    await seedDatabase({ demo: true, adminEmail: "boss@aurolis.test", adminPassword: "SuperSecret1", adminUsername: "boss" });
    expect(await Artist.countDocuments()).toBe(8);
    expect(await Song.countDocuments()).toBe(18);
    expect(await Playlist.countDocuments({ ownerId: null })).toBe(5);
    expect(await Playlist.countDocuments({ ownerId: DEMO_USER.id })).toBe(1);
    expect(await Like.countDocuments({ userId: DEMO_USER.id })).toBe(10);
    expect(await User.findOne({ email: "boss@aurolis.test" }).lean()).toMatchObject({ role: "admin", username: "boss" });

    const admin = await api().post("/api/auth/login").send({ email: "boss@aurolis.test", password: "SuperSecret1" });
    expect(admin.status).toBe(200);
    expect(admin.body.user.role).toBe("admin");
    const demo = await api().post("/api/auth/login").send({ email: DEMO_USER.email, password: DEMO_PASSWORD });
    expect(demo.status).toBe(200);
  });

  it("every seeded song's moods reference existing moods", async () => {
    await seedDatabase({ demo: true, allowDevAdmin: false });
    const moodIds = new Set((await Mood.find().lean()).map((m) => m.id));
    const songs = await Song.find().lean();
    expect(songs.every((s) => s.moods.length > 0 && s.moods.every((m) => moodIds.has(m)))).toBe(true);
  });

  it("is idempotent and never overwrites existing data", async () => {
    await seedDatabase({ demo: true, allowDevAdmin: true });
    await Song.updateOne({ id: "1" }, { title: "Edited" });
    await seedDatabase({ demo: true, allowDevAdmin: true });
    expect(await Song.countDocuments()).toBe(18);
    expect(await User.countDocuments({ role: "admin" })).toBe(1);
    expect((await Song.findOne({ id: "1" }).lean())!.title).toBe("Edited");
  });

  it("uses dev fallback admin only when allowed", async () => {
    await seedDatabase({ demo: false, allowDevAdmin: true });
    expect(await User.exists({ email: DEV_ADMIN.email, role: "admin" })).not.toBeNull();
  });

  it("does not seed demo catalogue when songs already exist", async () => {
    await Song.create({ id: "x", title: "Only", artistId: "a", album: "b", duration: 1, coverGradient: "#fff", genre: "g", year: 2020 });
    await seedDatabase({ demo: true, allowDevAdmin: false });
    expect(await Song.countDocuments()).toBe(1);
    expect(await Artist.countDocuments()).toBe(0);
  });

  it("skips admin creation when the email belongs to an existing user", async () => {
    await User.create({ id: "u1", username: "someone", email: "taken@aurolis.test", passwordHash: "x" });
    await seedDatabase({ demo: false, adminEmail: "taken@aurolis.test", adminPassword: "Password1" });
    expect(await User.countDocuments({ role: "admin" })).toBe(0);
  });
});
