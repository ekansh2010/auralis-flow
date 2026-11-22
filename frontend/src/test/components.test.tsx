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
});
