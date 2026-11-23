import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import { PlayerProvider, usePlayer } from "@/contexts/PlayerContext";
import { tokenStore } from "@/lib/api";
import { isPlayable, progressPercent, retreat, sourceLabel, type PlayerState } from "@/lib/player";
import type { Song } from "@/types/music";

vi.mock("sonner", () => ({ toast: { info: vi.fn(), error: vi.fn(), success: vi.fn() } }));

const song = (id: string, extra: Partial<Song> = {}): Song => ({
  id,
  title: `Song ${id}`,
  artist: "Artist",
  artistId: "a1",
  album: "Album",
  duration: 200,
  coverGradient: "#000",
  genre: "Pop",
  moods: [],
  plays: 0,
  year: 2024,
  source: "itunes",
  previewOnly: true,
  audioUrl: `https://audio.example/${id}.m4a`,
  ...extra,
});

/* ----------------------- HTMLMediaElement mock ----------------------- */
let audios: HTMLMediaElement[] = [];
let playImpl: () => Promise<void>;
let mediaDuration = 30;

beforeEach(() => {
  audios = [];
  playImpl = () => Promise.resolve();
  mediaDuration = 30;
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (this: HTMLMediaElement) {
    if (!audios.includes(this)) audios.push(this);
    return playImpl();
  });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
  Object.defineProperty(HTMLMediaElement.prototype, "duration", { configurable: true, get: () => mediaDuration });
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ plays: 1 }), { status: 201, headers: { "Content-Type": "application/json" } })));
  tokenStore.set(null);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  delete (HTMLMediaElement.prototype as any).duration;
});

type Player = ReturnType<typeof usePlayer>;
const setup = () => {
  const ref: { current: Player | null } = { current: null };
  const Probe = () => {
    ref.current = usePlayer();
    return null;
  };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <PlayerProvider>
          <Probe />
        </PlayerProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
  return () => ref.current!;
};
const audio = () => audios[audios.length - 1];

describe("PlayerProvider with real <audio>", () => {
  it("loads and plays the selected track", () => {
    const player = setup();
    act(() => player().playQueue([song("1"), song("2")]));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
    expect(audio().getAttribute("src")).toBe("https://audio.example/1.m4a");
    expect(player().isPlaying).toBe(true);
    expect(player().currentSong?.id).toBe("1");
  });

  it("tracks real progress/duration and seeks the media element", () => {
    const player = setup();
    act(() => player().playSong(song("1")));
    act(() => {
      audio().dispatchEvent(new Event("loadedmetadata"));
      audio().currentTime = 15;
      audio().dispatchEvent(new Event("timeupdate"));
    });
    expect(player().duration).toBe(30);
    expect(player().currentTime).toBe(15);
    expect(player().progress).toBe(50);
    act(() => player().seek(25));
    expect(audio().currentTime).toBe(7.5);
  });

  it("pauses and resumes", () => {
    const player = setup();
    act(() => player().playSong(song("1")));
    act(() => player().togglePlay());
    expect(player().isPlaying).toBe(false);
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    act(() => player().togglePlay());
    expect(player().isPlaying).toBe(true);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);
  });

  it("auto-advances when a track ends and stops at the end of the queue", () => {
    const player = setup();
    act(() => player().playQueue([song("1"), song("2")]));
    act(() => audio().dispatchEvent(new Event("ended")));
    expect(player().currentSong?.id).toBe("2");
    expect(audio().getAttribute("src")).toBe("https://audio.example/2.m4a");
    act(() => audio().dispatchEvent(new Event("ended")));
    expect(player().isPlaying).toBe(false);
  });

  it("repeat-one restarts the same track on end", () => {
    const player = setup();
    act(() => player().playQueue([song("1"), song("2")]));
    act(() => {
      player().cycleRepeat();
      player().cycleRepeat();
    });
    expect(player().repeatMode).toBe("one");
    act(() => {
      audio().currentTime = 29;
      audio().dispatchEvent(new Event("ended"));
    });
    expect(player().currentSong?.id).toBe("1");
    expect(audio().currentTime).toBe(0);
  });

  it("skips a track whose audio fails to load", () => {
    const player = setup();
    act(() => player().playQueue([song("1"), song("2"), song("3")]));
    act(() => audio().dispatchEvent(new Event("error")));
    expect(player().currentSong?.id).toBe("2");
    expect(player().isPlaying).toBe(true);
  });

  it("skips songs without audio (legacy demo data)", () => {
    const player = setup();
    act(() => player().playQueue([song("demo", { audioUrl: null, source: "demo" }), song("2")]));
    expect(player().currentSong?.id).toBe("2");
    expect(audio().getAttribute("src")).toBe("https://audio.example/2.m4a");
  });

  it("stops instead of looping forever when nothing in the queue is playable", () => {
    const player = setup();
    act(() => player().playQueue([song("x", { audioUrl: null }), song("y", { audioUrl: null })]));
    expect(player().isPlaying).toBe(false);
  });

  it("shows the paused state when the browser blocks autoplay", async () => {
    playImpl = () => Promise.reject(Object.assign(new Error("blocked"), { name: "NotAllowedError" }));
    const player = setup();
    await act(async () => {
      player().playSong(song("1"));
    });
    expect(player().isPlaying).toBe(false);
  });

  it("applies volume to the media element", () => {
    const player = setup();
    act(() => player().playSong(song("1")));
    act(() => player().setVolume(40));
    expect(audio().volume).toBeCloseTo(0.4);
  });

  it("previous restarts the track after a few seconds, otherwise goes back", () => {
    const player = setup();
    act(() => player().playQueue([song("1"), song("2")], 1));
    act(() => {
      audio().currentTime = 10;
    });
    act(() => player().prevSong());
    expect(player().currentSong?.id).toBe("2");
    expect(audio().currentTime).toBe(0);
    act(() => player().prevSong());
    expect(player().currentSong?.id).toBe("1");
  });
});

describe("player helpers", () => {
  const base: PlayerState = {
    currentSong: song("2"),
    queue: [song("1"), song("2")],
    isPlaying: true,
    progress: 40,
    volume: 75,
    isShuffle: false,
    repeatMode: "off",
    isFloatingOpen: false,
  };
  it("retreat", () => {
    expect(retreat(base, 10).currentSong?.id).toBe("2");
    expect(retreat(base, 1).currentSong?.id).toBe("1");
  });
  it("progressPercent handles unknown durations", () => {
    expect(progressPercent(5, NaN)).toBe(0);
    expect(progressPercent(5, Infinity)).toBe(0);
    expect(progressPercent(15, 30)).toBe(50);
  });
  it("labels sources", () => {
    expect(sourceLabel(song("1"))).toBe("30s preview");
    expect(sourceLabel(song("1", { source: "jamendo", previewOnly: false }))).toBe("Full track · Jamendo");
    expect(sourceLabel(song("1", { source: "demo", previewOnly: false, audioUrl: null }))).toBe("Demo · no audio");
    expect(isPlayable(song("1", { audioUrl: null }))).toBe(false);
  });
});
