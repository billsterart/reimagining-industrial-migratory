// Client for the Better (GLL) booking API used by the "Better UK" app and
// bookings.better.org.uk. All endpoints live under better-admin.org.uk/api.
//
// Reverse-engineered from the live site's network traffic. The availability
// endpoint and response shape are confirmed; the login and booking endpoints
// are marked TODO until we capture those requests from the real site.

const API_BASE = "https://better-admin.org.uk/api";

// Headers the site sends on every API call. Without the origin/referer the
// API may reject the request as cross-site.
function baseHeaders(token) {
  const h = {
    accept: "application/json",
    origin: "https://bookings.better.org.uk",
    referer: "https://bookings.better.org.uk/",
  };
  if (token) h.authorization = `Bearer ${token}`;
  return h;
}

// Log in and return a fresh bearer token.
//
// TODO: fill in once we capture the login request. The site is a React app, so
// login is almost certainly a POST to something like /api/auth/customer/login
// returning the `v4.local...` PASETO token we see in the availability call.
// Until then, callers fall back to the BETTER_TOKEN env var (a token grabbed
// by hand — note it expires within hours).
export async function login(email, password) {
  throw new Error(
    "login() not implemented yet — capture the login request from " +
      "bookings.better.org.uk and wire it in. For now set BETTER_TOKEN."
  );
}

// Fetch all sessions for one day at one venue/activity.
// Returns the raw array of session objects (see findFreeSlots for the fields).
export async function getTimes({ token, venue, activity, date }) {
  const url =
    `${API_BASE}/activities/venue/${venue}/activity/${activity}` +
    `/v2/times?date=${date}`;

  const res = await fetch(url, { headers: baseHeaders(token) });
  if (res.status === 401 || res.status === 403) {
    throw new Error(`auth rejected (${res.status}) — token expired or invalid`);
  }
  if (!res.ok) {
    throw new Error(`times request failed: ${res.status} ${res.statusText}`);
  }
  const json = await res.json();
  return Array.isArray(json.data) ? json.data : [];
}

// "08:30" -> 510 minutes. Used to compare against the preference window.
function toMinutes(hhmm) {
  const [h, m] = String(hhmm).split(":").map(Number);
  return h * 60 + m;
}

// From a day's sessions, return the ones that (a) have space and (b) start
// inside the user's preferred time window.
export function findFreeSlots(sessions, prefs = {}) {
  const earliest = prefs.earliestStart ? toMinutes(prefs.earliestStart) : 0;
  const latest = prefs.latestStart ? toMinutes(prefs.latestStart) : 24 * 60;

  return sessions.filter((s) => {
    const hasSpace = (s.spaces_remaining ?? 0) > 0;
    if (!hasSpace) return false;

    const start = s.starts_at?.format_24_hour;
    if (!start) return true; // no time? don't filter it out
    const mins = toMinutes(start);
    return mins >= earliest && mins <= latest;
  });
}

// Attempt to book one session, identified by its `id` from getTimes.
//
// TODO: fill in once we capture a real booking request. With a membership that
// covers the swim this is likely a single POST (add-to-basket / confirm) rather
// than a payment flow — we'll know the exact endpoint and body once captured.
export async function book({ token, session }) {
  throw new Error(
    "book() not implemented yet — capture a real booking request from " +
      "bookings.better.org.uk so we can wire in the exact endpoint."
  );
}

// A short, human-friendly label for a session, e.g.
// "Thu 25 Jun 08:30 (Reservoir Open Water Swimming 4)".
export function describeSlot(s) {
  const day = s.date?.full_date_pretty || s.date?.raw || "";
  const time = s.starts_at?.format_24_hour || "";
  const lane = s.location_name || s.venue_name || "";
  const spaces = s.spaces_remaining;
  return `${day} ${time} — ${spaces} space(s) — ${lane}`.trim();
}

export { API_BASE };
