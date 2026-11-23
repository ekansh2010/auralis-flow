import { ProviderError } from "../http.js";
import type { MusicProvider, ProviderId } from "../types.js";
import { createItunesProvider } from "./itunes.js";
import { createJamendoProvider } from "./jamendo.js";

const defaults: Record<ProviderId, MusicProvider> = {
  itunes: createItunesProvider(),
  jamendo: createJamendoProvider(),
};

let overrides: Partial<Record<ProviderId, MusicProvider>> = {};

/** Test hook: swap providers (e.g. ones built with a mocked fetch). Call with `{}` to reset. */
export const setProviderOverrides = (next: Partial<Record<ProviderId, MusicProvider>>): void => {
  overrides = next;
};

export const getProvider = (id: ProviderId): MusicProvider => overrides[id] ?? defaults[id];

export type ProviderChoice = ProviderId | "auto";

/** "auto" = Jamendo (full tracks) when a client id is configured, otherwise keyless iTunes previews. */
export const resolveProvider = (choice: ProviderChoice = "auto"): MusicProvider => {
  if (choice === "auto") {
    const jamendo = getProvider("jamendo");
    return jamendo.isConfigured() ? jamendo : getProvider("itunes");
  }
  const provider = getProvider(choice);
  if (!provider.isConfigured()) throw new ProviderError(`${provider.label} is not configured`, 400);
  return provider;
};

export const providerStatus = () => ({
  primary: resolveProvider("auto").id,
  jamendoConfigured: getProvider("jamendo").isConfigured(),
  itunesConfigured: getProvider("itunes").isConfigured(),
});
