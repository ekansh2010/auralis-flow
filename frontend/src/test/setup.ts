import "@testing-library/jest-dom";
import { afterEach } from "vitest";

// The player remembers its session on the device; tests must not inherit each other's.
afterEach(() => localStorage.removeItem("aurolis-session"));

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});

// jsdom does not implement media playback; the player uses a real HTMLAudioElement.
Object.defineProperty(HTMLMediaElement.prototype, "play", { configurable: true, writable: true, value: () => Promise.resolve() });
Object.defineProperty(HTMLMediaElement.prototype, "pause", { configurable: true, writable: true, value: () => undefined });

// jsdom has no layout: cmdk's list measures itself and scrolls items into view.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.scrollIntoView ??= () => undefined;
