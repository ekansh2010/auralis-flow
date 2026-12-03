import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { PanelProvider } from "@/contexts/PanelContext";
import { PlayerProvider, usePlayer } from "@/contexts/PlayerContext";
import CommandMenu from "@/components/CommandMenu";
import QueuePanel from "@/components/QueuePanel";
import { advance, clearUpcoming, dequeue, enqueue, enqueueNext, reorder, sleepFade, type PlayerState } from "@/lib/player";
import { loadSession, saveSession, SESSION_KEY } from "@/lib/session";
import type { Song } from "@/types/music";

vi.mock("sonner", () => ({ toast: { info: vi.fn(), error: vi.fn(), success: vi.fn() } }));

const song = (id: string): Song => ({
  id, title: `Song ${id}`, artist: "Artist", artistId: "a1", album: "", duration: 200, coverGradient: "#000", genre: "Pop", moods: [], plays: 0,
  year: 2024, source: "itunes", previewOnly: true, audioUrl: `https://audio.example/${id}.m4a`,
});
const [a, b, c] = ["1", "2", "3"].map(song);
const state: PlayerState = {
  currentSong: a, queue: [a, b, c], isPlaying: true, progress: 0, volume: 75, isShuffle: false, repeatMode: "off", isFloatingOpen: false,
};
const ids = (s: PlayerState) => s.queue.map((x) => x.id).join("");

describe("queue editing", () => {
  it("adds once, plays next, removes, reorders and clears", () => {
    expect(ids(enqueue(state, b))).toBe("123");
    expect(ids(enqueue(state, song("4")))).toBe("1234");
    expect(ids(enqueueNext(state, c))).toBe("132");
    expect(ids(enqueueNext(state, a))).toBe("123");
    expect(ids(dequeue(state, "2"))).toBe("13");
    expect(ids(dequeue(state, "1"))).toBe("123");
    expect(ids(reorder(state, "3", "2"))).toBe("132");
    expect(ids(reorder(state, "3", "nope"))).toBe("123");
    expect(ids(clearUpcoming({ ...state, currentSong: b }))).toBe("12");
  });

  it("does not shuffle back into the song that just played", () => {
    expect(advance({ ...state, isShuffle: true }, () => 0).currentSong?.id).toBe("2");
  });

  it("fades only at the end of the sleep timer", () => {
    expect([sleepFade(60_000), sleepFade(6_000), sleepFade(-5)]).toEqual([1, 0.5, 0]);
  });
});

describe("saved session", () => {
  it("round-trips, and rejects anything damaged", () => {
    saveSession({ queue: [a, b], songId: "2", time: 12, volume: 40 });
    expect(loadSession()).toMatchObject({ songId: "2", time: 12, volume: 40 });
    for (const bad of ["{", "null", '{"queue":5}', '{"queue":[{}],"songId":"x"}']) {
      localStorage.setItem(SESSION_KEY, bad);
      expect(loadSession()).toBeNull();
    }
  });

  it("keeps the current song when a long queue is trimmed", () => {
    saveSession({ queue: Array.from({ length: 200 }, (_, i) => song(String(i))), songId: "199", time: 0, volume: 75 });
    expect(loadSession()).toMatchObject({ songId: "199" });
    expect(loadSession()!.queue.length).toBeLessThanOrEqual(60);
  });
});

describe("player session, sleep timer and shortcuts", () => {
  type Player = ReturnType<typeof usePlayer>;
  let player: Player;
  let audio: HTMLMediaElement | undefined;
  const fetchMock = vi.fn();
  const Probe = () => {
    player = usePlayer();
    return null;
  };
  const mount = () =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AuthProvider>
          <ThemeProvider>
            <PlayerProvider>
              <PanelProvider>
                <MemoryRouter>
                  <Probe />
                  <QueuePanel />
                  <CommandMenu />
                </MemoryRouter>
              </PanelProvider>
            </PlayerProvider>
          </ThemeProvider>
        </AuthProvider>
      </QueryClientProvider>,
    );
  const plays = () => fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/play")).length;

  beforeEach(() => {
    audio = undefined;
    fetchMock.mockReset().mockImplementation(async () => new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (this: HTMLMediaElement) {
      // eslint-disable-next-line @typescript-eslint/no-this-alias -- the mock captures the element it is called on
      audio = this;
      return Promise.resolve();
    });
    Object.defineProperty(HTMLMediaElement.prototype, "duration", { configurable: true, get: () => 30 });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    delete (HTMLMediaElement.prototype as unknown as { duration?: number }).duration;
  });

  it("restores paused, resumes at the saved time and counts a play only once it starts", () => {
    saveSession({ queue: [a, b], songId: "2", time: 12, volume: 40 });
    mount();
    expect(player.currentSong?.id).toBe("2");
    expect(player.isPlaying).toBe(false);
    expect(player.progress).toBe(40);
    expect(plays()).toBe(0);
    act(() => player.togglePlay());
    act(() => void audio!.dispatchEvent(new Event("loadedmetadata")));
    expect(audio!.currentTime).toBe(12);
    expect(plays()).toBe(1);
    act(() => player.togglePlay());
    act(() => player.togglePlay());
    expect(plays()).toBe(1);
  });

  it("fades out, pauses and restores the volume when the sleep timer ends", () => {
    vi.useFakeTimers();
    mount();
    act(() => player.playQueue([a, b]));
    act(() => player.setSleepTimer(1));
    act(() => void vi.advanceTimersByTime(54_000));
    expect(audio!.volume).toBeLessThan(0.75);
    expect(player.isPlaying).toBe(true);
    act(() => void vi.advanceTimersByTime(7_000));
    expect(player.isPlaying).toBe(false);
    expect(player.sleepTimer).toBeNull();
    expect(audio!.volume).toBe(0.75);
  });

  it("can stop after the current song", () => {
    mount();
    act(() => player.playQueue([a, b]));
    act(() => player.setSleepTimer("track"));
    act(() => void audio!.dispatchEvent(new Event("ended")));
    expect(player.currentSong?.id).toBe("2");
    expect(player.isPlaying).toBe(false);
  });

  it("answers shortcuts, but not while typing", () => {
    mount();
    act(() => player.playQueue([a, b]));
    fireEvent.keyDown(window, { key: " " });
    expect(player.isPlaying).toBe(false);
    fireEvent.keyDown(window, { key: "ArrowRight", shiftKey: true });
    expect(player.currentSong?.id).toBe("2");
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const input = screen.getByPlaceholderText(/search songs/i);
    input.focus();
    fireEvent.keyDown(input, { key: "l" });
    expect(player.isLiked("2")).toBe(false);
  });

  it("lists and edits the queue", () => {
    mount();
    act(() => player.playQueue([a, b, c]));
    fireEvent.keyDown(window, { key: "q" });
    fireEvent.click(screen.getByLabelText("Move Song 3 up"));
    expect(player.queue.map((s) => s.id)).toEqual(["1", "3", "2"]);
    fireEvent.click(screen.getByLabelText("Remove Song 2"));
    fireEvent.click(screen.getByText("Clear"));
    expect(player.queue.map((s) => s.id)).toEqual(["1"]);
  });
});
