/**
 * Imports real tracks into MongoDB (idempotent upserts).
 *
 *   npm run import:music                       # auto: Jamendo if JAMENDO_CLIENT_ID is set, else iTunes
 *   npm run import:music -- --provider itunes  # force a provider
 *   npm run import:music -- --max-jobs 5 --moods calm,focus
 *
 * Reads MONGODB_URI (and JAMENDO_CLIENT_ID) from the environment / .env.
 * Set IMPORT_DNS_SERVERS=8.8.8.8,1.1.1.1 if your resolver cannot resolve mongodb+srv records.
 */
import dns from "dns";
import mongoose from "mongoose";
import { env } from "../src/config/env.js";
import { connectDb, disconnectDb } from "../src/database/connection.js";
import { Artist, Song } from "../src/models/index.js";
import type { ProviderChoice } from "../src/music/providers/index.js";
import { runSync, syncStatus } from "../src/services/musicSync.service.js";

const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

const main = async () => {
  if (process.env.IMPORT_DNS_SERVERS) dns.setServers(process.env.IMPORT_DNS_SERVERS.split(",").map((s) => s.trim()));
  const provider = (arg("provider") ?? "auto") as ProviderChoice;
  if (!["auto", "itunes", "jamendo"].includes(provider)) throw new Error(`Unknown provider "${provider}"`);
  const maxJobs = arg("max-jobs") ? Number(arg("max-jobs")) : undefined;
  const moods = arg("moods")?.split(",").filter(Boolean);

  // Never seed (no demo data / dev admin) when pointing at a real database.
  await connectDb(env.MONGODB_URI, { seed: false });
  console.log(`Connected to database "${mongoose.connection.name}"`);
  await Promise.all([Song.createIndexes(), Artist.createIndexes()]);

  const summary = await runSync({ provider, maxJobs, moods, onProgress: (m) => console.log(`  ${m}`) });
  console.log("\nImport summary:");
  console.log(JSON.stringify({ ...summary, errors: summary.errors.slice(0, 10) }, null, 2));
  console.log("\nCatalogue by source:", JSON.stringify((await syncStatus()).sources));
};

main()
  .then(() => disconnectDb())
  .catch(async (err) => {
    console.error("Import failed:", err instanceof Error ? err.message : err);
    await disconnectDb().catch(() => undefined);
    process.exit(1);
  });
