# West Reservoir availability checker 🏊

Watches the **Better (GLL)** booking system — the same backend the *Better UK*
app uses — for **open-water swimming** availability at **West Reservoir Centre**,
and pings your phone the moment a slot opens up (with optional auto-booking).

It runs **for free on GitHub Actions**, on a schedule, so nothing needs to stay
running on your phone or laptop.

## How it works

1. A scheduled GitHub Action runs every ~10 minutes.
2. It calls Better's availability API for the dates you care about
   (today, tomorrow, plus any extra days you ask for).
3. If any session has `spaces_remaining > 0` inside your preferred time window,
   it sends you an **email** — and, if enabled, **auto-books** it.

## Status

| Piece | State |
|---|---|
| Availability check + parsing | ✅ working |
| Email notifications | ✅ working |
| Time-window preferences | ✅ working |
| Scheduled runs (GitHub Actions) | ✅ working |
| Auto-login (fresh token each run) | ⏳ needs the login request captured |
| Auto-booking | ⏳ needs a booking request captured |

Until login is wired in, the checker authenticates with a hand-grabbed
`BETTER_TOKEN` (which expires after a few hours — fine for testing).

## Configure

Edit [`config.json`](./config.json):

```json
{
  "venue": "west-reservoir-centre",
  "activity": "open-water-swimming",
  "alwaysCheck": ["today", "tomorrow"],
  "extraDates": ["2026-07-04"],
  "preferences": { "earliestStart": "06:00", "latestStart": "21:00" },
  "autoBook": false
}
```

- `alwaysCheck` — always-on days. Use `"today"`, `"tomorrow"`, or a literal date.
- `extraDates` — specific one-off days.
- `preferences` — only alert/book for sessions starting in this window.
- `autoBook` — `true` to book automatically (once booking is wired in).

You can also check a one-off day without editing the repo: run the workflow
manually from the **Actions** tab and pass `extra_dates`.

## Secrets (GitHub → Settings → Secrets → Actions)

| Secret | What | Needed for |
|---|---|---|
| `EMAIL_USER` | Your Gmail address | notifications |
| `EMAIL_APP_PASSWORD` | A Gmail app password (not your real password) | notifications |
| `EMAIL_TO` | Where to send alerts (optional; defaults to `EMAIL_USER`) | notifications |
| `BETTER_TOKEN` | A bearer token grabbed from the site | checking (temporary) |
| `BETTER_EMAIL` / `BETTER_PASSWORD` | Your Better login | auto-login + booking (later) |

Gmail app-password setup steps are at the top of [`src/notify.js`](./src/notify.js).

## Run locally

```bash
BETTER_TOKEN=... node src/check.js --dry-run   # check + notify, never book
BETTER_TOKEN=... node src/check.js             # check, notify, and book if enabled
```

## Layout

```
config.json              # what to watch
src/better.js            # Better API client (availability ✅, login/book ⏳)
src/notify.js            # Telegram push
src/check.js             # orchestrator: resolve dates → check → notify → book
.github/workflows/check.yml   # the schedule
```
