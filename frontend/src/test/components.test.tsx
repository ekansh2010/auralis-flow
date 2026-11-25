import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import MoodCard from "@/components/MoodCard";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { PlayerProvider } from "@/contexts/PlayerContext";
import Auth from "@/pages/Auth";
import MoodSelector from "@/pages/MoodSelector";
import Profile from "@/pages/Profile";
import Library from "@/pages/Library";
import { tokenStore } from "@/lib/api";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const renderWithProviders = (ui: React.ReactNode) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <ThemeProvider>
          <PlayerProvider>
            <MemoryRouter>{ui}</MemoryRouter>
          </PlayerProvider>
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
};

describe("MoodCard", () => {
  it("renders mood info and handles clicks", () => {
    const onClick = vi.fn();
    render(
      <MoodCard
        mood={{ id: "calm", name: "Calm", emoji: "🌊", description: "Peaceful", gradient: "#000", songCount: 7 }}
        isActive={false}
        onClick={onClick}
      />,
    );
    expect(screen.getByText("Calm")).toBeInTheDocument();
    expect(screen.getByText("7 tracks")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalled();
  });
});

describe("pages wired to the API", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    tokenStore.set(null);
  });
  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("MoodSelector loads moods from /api/moods and a mood's songs on click", async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url === "/api/moods") {
        return Promise.resolve(json(200, [{ id: "happy", name: "Happy", emoji: "😊", description: "Joy", gradient: "#000", songCount: 1 }]));
      }
      if (url === "/api/moods/happy") {
        return Promise.resolve(
          json(200, {
            id: "happy",
            name: "Happy",
            emoji: "😊",
            description: "Joy",
            gradient: "#000",
            songCount: 1,
            songs: [{ id: "3", title: "Solar Flare", artist: "Chrome Saints", artistId: "a3", album: "Supernova", duration: 267, coverGradient: "#000", genre: "Synthwave", moods: ["happy"], plays: 10, year: 2023 }],
          }),
        );
      }
      return Promise.resolve(json(404, { error: "nf" }));
    });

    renderWithProviders(<MoodSelector />);
    fireEvent.click(await screen.findByText("Happy"));
    expect(await screen.findByText("Solar Flare")).toBeInTheDocument();
    expect(screen.getByText(/1 tracks curated/)).toBeInTheDocument();
  });

  it("Auth page validates client-side before calling the API", async () => {
    renderWithProviders(<Auth />);
    fireEvent.click(screen.getByText("Create one"));
    fireEvent.change(screen.getByLabelText("Username"), { target: { value: "nova" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "nova@aurolis.test" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "short" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/8 characters/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("Auth page shows server errors on failed login", async () => {
    fetchMock.mockResolvedValue(json(401, { error: "Invalid email or password" }));
    renderWithProviders(<Auth />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "who@aurolis.test" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Wrong1234" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Invalid email or password"));
    expect(fetchMock.mock.calls[0][0]).toBe("/api/auth/login");
  });
  describe("while a stored session is still being verified", () => {
    const user = { id: "u1", username: "nova", email: "nova@aurolis.test", role: "user", theme: "neon-noir" };
    let releaseMe: () => void = () => undefined;
    beforeEach(() => {
      tokenStore.set("stored-token");
      fetchMock.mockImplementation((url: string) => {
        if (url === "/api/auth/me") return new Promise<Response>((resolve) => (releaseMe = () => resolve(json(200, user))));
        if (url.startsWith("/api/playlists")) return Promise.resolve(json(200, []));
        if (url.startsWith("/api/me/likes")) return Promise.resolve(json(200, { songIds: [], songs: [] }));
        if (url.startsWith("/api/me/stats")) return Promise.resolve(json(200, { likedCount: 0, playCount: 0, minutesListened: 0, playlistCount: 0, topGenres: [] }));
        if (url.startsWith("/api/songs")) return Promise.resolve(json(200, { items: [], total: 0, page: 1, limit: 100 }));
        if (url.startsWith("/api/stats")) return Promise.resolve(json(200, { songCount: 0, totalDurationSeconds: 0, totalPlays: 0, genres: [] }));
        return Promise.resolve(json(404, { error: "not mocked" }));
      });
    });
    afterEach(() => tokenStore.set(null));

    it("Profile shows a placeholder, not the guest sign-in prompt, then the user", async () => {
      renderWithProviders(<Profile />);
      expect(screen.queryByText(/sign in to save your music/i)).not.toBeInTheDocument();
      expect(screen.queryByText("Listener")).not.toBeInTheDocument();
      releaseMe();
      expect(await screen.findByRole("heading", { name: /nova/ })).toBeInTheDocument();
      expect(screen.getByText("Account security")).toBeInTheDocument();
    });

    it("Library playlists tab does not offer 'Sign in' before the session resolves", async () => {
      renderWithProviders(<Library />);
      fireEvent.click(screen.getByRole("button", { name: "Playlists" }));
      expect(screen.queryByText(/sign in to create playlists/i)).not.toBeInTheDocument();
      releaseMe();
      expect(await screen.findByRole("button", { name: "New playlist" })).toBeInTheDocument();
    });
  });
});
