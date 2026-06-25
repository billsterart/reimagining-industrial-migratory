// Main entry point: check West Reservoir open-water swim availability for the
// configured dates, notify on any free slot, and (optionally) auto-book it.
//
// Run locally:    BETTER_TOKEN=... node src/check.js
// In CI:          driven by .github/workflows/check.yml on a schedule.

import { readFileSync, mkdirSync, existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { getTimes, findFreeSlots, book, describeSlot, login } from "./better.js";
import { notify } from "./notify.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

const config = JSON.parse(readFileSync(join(ROOT, "config.json"), "utf8"));

// --- date helpers (everything in Europe/London, the venue's timezone) ---

function londonDate(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  // en-CA formats as YYYY-MM-DD, which is exactly what the API wants.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

// Turn config.alwaysCheck (["today","tomorrow"]) + extraDates + EXTRA_DATES env
// into a sorted, de-duplicated list of YYYY-MM-DD strings.
function resolveDates() {
  const out = new Set();
  for (const item of config.alwaysCheck || []) {
    if (item === "today") out.add(londonDate(0));
    else if (item === "tomorrow") out.add(londonDate(1));
    else out.add(item); // already a YYYY-MM-DD
  }
  for (const d of config.extraDates || []) out.add(d);
  // EXTRA_DATES="2026-07-01,2026-07-02" lets you ask for a one-off day without
  // editing the repo (e.g. from a manual workflow run).
  for (const d of (process.env.EXTRA_DATES || "").split(",")) {
    const t = d.trim();
    if (t) out.add(t);
  }
  return [...out].sort();
}

// --- dedupe state, so we don't re-alert for the same slot every run ---

const STATE_FILE = join(ROOT, ".state", "seen.json");

function loadSeen() {
  try {
    return new Set(JSON.parse(readFileSync(STATE_FILE, "utf8")));
  } catch {
    return new Set();
  }
}

function saveSeen(seen) {
  mkdirSync(dirname(STATE_FILE), { recursive: true });
  // Keep the file from growing forever — cap at the most recent 500 keys.
  writeFileSync(STATE_FILE, JSON.stringify([...seen].slice(-500)));
}

// A slot is "the same" across runs by venue+session id (id encodes the time).
function slotKey(s) {
  return s.id || `${s.date?.raw}T${s.starts_at?.format_24_hour}-${s.composite_key}`;
}

// --- main ---

async function main() {
  const dryRun = process.argv.includes("--dry-run");

  // Get a token: prefer a fresh login, fall back to a hand-grabbed BETTER_TOKEN.
  let token = process.env.BETTER_TOKEN;
  if (!token && process.env.BETTER_EMAIL && process.env.BETTER_PASSWORD) {
    token = await login(process.env.BETTER_EMAIL, process.env.BETTER_PASSWORD);
  }
  if (!token) {
    throw new Error(
      "No auth available. Set BETTER_TOKEN, or BETTER_EMAIL + BETTER_PASSWORD " +
        "once login() is implemented."
    );
  }

  const dates = resolveDates();
  console.log(`Checking ${config.venue} / ${config.activity} for: ${dates.join(", ")}`);

  const seen = loadSeen();
  const newlyFree = [];

  for (const date of dates) {
    let sessions;
    try {
      sessions = await getTimes({
        token,
        venue: config.venue,
        activity: config.activity,
        date,
      });
    } catch (err) {
      console.error(`  ${date}: ${err.message}`);
      continue;
    }

    const free = findFreeSlots(sessions, config.preferences);
    console.log(`  ${date}: ${sessions.length} sessions, ${free.length} with space`);

    for (const s of free) {
      const key = slotKey(s);
      if (seen.has(key)) continue; // already alerted on this one
      seen.add(key);
      newlyFree.push(s);
    }
  }

  if (newlyFree.length === 0) {
    console.log("No new availability.");
    saveSeen(seen);
    return;
  }

  for (const s of newlyFree) {
    const desc = describeSlot(s);

    if (config.autoBook && !dryRun) {
      try {
        await book({ token, session: s });
        await notify("✅ Booked West Reservoir swim", desc);
        console.log(`  BOOKED: ${desc}`);
      } catch (err) {
        await notify(
          "⚠️ West Reservoir slot free — auto-book failed, book it manually!",
          `${desc}\n\n(${err.message})`
        );
        console.log(`  BOOK FAILED: ${desc} — ${err.message}`);
      }
    } else {
      await notify(
        "🏊 West Reservoir slot available",
        `${desc}\n\nBook it: https://bookings.better.org.uk/location/${config.venue}/${config.activity}`
      );
      console.log(`  AVAILABLE: ${desc}`);
    }
  }

  saveSeen(seen);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
