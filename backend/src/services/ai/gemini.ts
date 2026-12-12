import { env } from "../../config/env.js";
import { HttpError } from "../../utils/httpError.js";

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

export type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };

export const aiEnabled = (): boolean => Boolean(env.GEMINI_API_KEY);

/**
 * Calls Gemini with a JSON response schema and returns the parsed object.
 * Errors become HttpErrors so the central error handler formats them.
 */
export async function generateJSON<T>(opts: { system: string; parts: GeminiPart[]; schema: object; temperature?: number }): Promise<T> {
  if (!env.GEMINI_API_KEY) throw new HttpError(503, "AI features are not configured on this server.");

  let res: globalThis.Response;
  try {
    res = await fetch(`${BASE}/${env.GEMINI_MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.system }] },
        contents: [{ role: "user", parts: opts.parts }],
        generationConfig: { temperature: opts.temperature ?? 0.4, responseMimeType: "application/json", responseSchema: opts.schema },
      }),
      signal: AbortSignal.timeout(40_000),
    });
  } catch (err) {
    throw new HttpError(502, (err as Error).name === "TimeoutError" ? "The AI took too long to answer. Try again." : "Could not reach the AI service.");
  }

  const data = (await res.json().catch(() => ({}))) as {
    error?: { message?: string };
    candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  };
  if (!res.ok) {
    if (res.status === 429) throw new HttpError(429, "The AI is busy right now. Try again in a minute.");
    throw new HttpError(502, data.error?.message ?? `AI error ${res.status}`);
  }
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  try {
    return JSON.parse(text) as T;
  } catch {
    const blocked = data.candidates?.[0]?.finishReason === "SAFETY";
    throw new HttpError(blocked ? 422 : 502, blocked ? "The AI couldn't use that image or text." : "The AI returned an unreadable answer. Try again.");
  }
}
