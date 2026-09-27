# Load test results — 2026-09-27

k6 against a local production build (`next build && next start -p 3200`), Next.js 15.5.26 on Node 22,
Apple M2 laptop (8 cores, 8 GB) with other apps open (load average 3–7). Appwrite Cloud is the real
backend, reached over the internet, so sign-in and dashboard times include that network round trip.

Each scenario ran 3 times for 30 s; the numbers below are the median of the 3 runs.
Raw k6 summaries are in `2026-09-27-before/` and `2026-09-27-after/`.

| Scenario | VUs | Before req/s | Before p50 / p95 | After req/s | After p50 / p95 |
|---|---|---|---|---|---|
| Landing page (SSR) | 50 | 445 | 107 / 138 ms | 503 | 93 / 126 ms |
| Returning-patient sign-in (server action → Appwrite) | 20 | 33 | 558 / 761 ms | **53** | **361 / 531 ms** |
| Admin dashboard (auth middleware + appointment list) | 20 | 38 | 516 / 649 ms | **105** | **148 / 230 ms** |

Requests: 47,091 before (2 failed) and 59,174 after (1 failed). Every failure was a DNS lookup
failure for `cloud.appwrite.io` on the laptop, not an app error.

## What changed between the runs

- **Sign-in** looks the patient up by email first. Before, it always tried to create the user,
  got a 409 from Appwrite and then looked them up: two round trips instead of one. New patients
  now take one extra lookup; returning patients save one.
- **Dashboard** caches the appointment list with `unstable_cache` under the `appointments` tag.
  Creating or updating an appointment calls `revalidateTag`, so the admin sees changes
  immediately; the cache also expires after 60 s to pick up edits made in the Appwrite console.
- **Landing page** code did not change; its ~10% difference is run-to-run noise on the laptop.

The dashboard's p99 in the "after" runs had spikes of 0.9–3.5 s (see the summaries); the median
and p95 were steady.

## Reproduce

```bash
npm run build && npx next start -p 3200 &
load/run.sh load/results/<new-dir>      # creates a load-test patient, runs all scenarios 3x
python3 load/summarize.py load/results/<new-dir>
node load/setup.mjs --teardown          # deletes the load-test patient
```
