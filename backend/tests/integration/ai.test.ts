import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "../../src/config/env";
import { api, seedCatalog } from "../helpers";

const geminiReply = (vibe: object) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(vibe) }] } }] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const VIBE = {
  title: "Late Night Drive",
  description: "Neon streets and an open road.",
  seen: "City lights blurred through a windscreen",
  moods: [{ id: "nostalgic", weight: 0.6 }, { id: "energetic", weight: 0.4 }],
  energy: 0.6,
  genres: [],
  keywords: ["synth", "night"],
  palette: ["#1e1b4b", "#7c3aed", "#f472b6"],
};

describe("POST /api/ai/vibe", () => {
  const realFetch = globalThis.fetch;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    await seedCatalog();
    env.GEMINI_API_KEY = "test-key";
    fetchMock = vi.fn(async () => geminiReply(VIBE));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });
  afterEach(() => {
    globalThis.fetch = realFetch;
    env.GEMINI_API_KEY = undefined;
  });

  it("turns text into a vibe and a playlist from the catalogue", async () => {
    const res = await api().post("/api/ai/vibe").send({ text: "driving home at 2am" });
    expect(res.status).toBe(200);
    expect(res.body.vibe.title).toBe("Late Night Drive");
    expect(res.body.songs.length).toBeGreaterThan(0);
    expect(res.body.songs[0]).toHaveProperty("reasons");
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.contents[0].parts.at(-1).text).toContain("driving home at 2am");
  });

  it("sends a photo to the model as inline image data", async () => {
    const image = Buffer.from("fake-jpeg-bytes").toString("base64");
    const res = await api().post("/api/ai/vibe").send({ image, mimeType: "image/jpeg" });
    expect(res.status).toBe(200);
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.contents[0].parts[0]).toEqual({ inlineData: { mimeType: "image/jpeg", data: image } });
  });

  it("accepts bodies larger than the app-wide 100 kB limit", async () => {
    const image = "A".repeat(500_000);
    const res = await api().post("/api/ai/vibe").send({ image, mimeType: "image/png" });
    expect(res.status).toBe(200);
  });

  it("rejects empty requests and unsupported image types", async () => {
    expect((await api().post("/api/ai/vibe").send({})).status).toBe(400);
    expect((await api().post("/api/ai/vibe").send({ image: "AAAA", mimeType: "image/gif" })).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 503 when no AI key is configured", async () => {
    env.GEMINI_API_KEY = undefined;
    const res = await api().post("/api/ai/vibe").send({ text: "sunny morning" });
    expect(res.status).toBe(503);
  });

  it("maps a model rate limit to 429", async () => {
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 429 }));
    const res = await api().post("/api/ai/vibe").send({ text: "sunny morning" });
    expect(res.status).toBe(429);
  });
});
