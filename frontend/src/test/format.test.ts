import { describe, expect, it } from "vitest";
import { formatDuration, formatPlays, formatTotalDuration } from "@/lib/format";
import { registerFormSchema } from "@/lib/validation";
import { shouldRetry } from "@/lib/queryClient";
import { ApiError } from "@/lib/api";

describe("formatDuration", () => {
  it.each([
    [0, "0:00"],
    [5, "0:05"],
    [65, "1:05"],
    [389, "6:29"],
    [-3, "0:00"],
  ])("%i seconds -> %s", (input, expected) => {
    expect(formatDuration(input)).toBe(expected);
  });
});

describe("formatPlays", () => {
  it("abbreviates thousands and millions", () => {
    expect(formatPlays(999)).toBe("999");
    expect(formatPlays(1500)).toBe("2K");
    expect(formatPlays(2_847_291)).toBe("2.8M");
  });
});

describe("formatTotalDuration", () => {
  it("formats hours and minutes", () => {
    expect(formatTotalDuration(3600 + 12 * 60 + 30)).toBe("1h 12m");
    expect(formatTotalDuration(0)).toBe("0h 0m");
  });
});

describe("registerFormSchema", () => {
  it("accepts valid input and rejects weak passwords / bad usernames", () => {
    expect(registerFormSchema.safeParse({ username: "nova", email: "a@b.co", password: "Password1" }).success).toBe(true);
    expect(registerFormSchema.safeParse({ username: "nova", email: "a@b.co", password: "password" }).success).toBe(false);
    expect(registerFormSchema.safeParse({ username: "a b", email: "a@b.co", password: "Password1" }).success).toBe(false);
    expect(registerFormSchema.safeParse({ username: "nova", email: "nope", password: "Password1" }).success).toBe(false);
  });
});

describe("shouldRetry", () => {
  it("never retries client errors, retries other failures once", () => {
    expect(shouldRetry(0, new ApiError(404, "nf"))).toBe(false);
    expect(shouldRetry(0, new ApiError(401, "no"))).toBe(false);
    expect(shouldRetry(0, new ApiError(503, "down"))).toBe(true);
    expect(shouldRetry(0, new Error("network"))).toBe(true);
    expect(shouldRetry(1, new Error("network"))).toBe(false);
  });
});
