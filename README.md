# Working Set

A local training and diet log that reads Whoop recovery and adjusts next week's hard sets and calories. One page, no account, no cloud database.

- Log lifts, meals and weigh-ins in the browser.
- Link Whoop with OAuth, or import a CSV or JSON of daily values.
- Pull workouts logged in the Whoop app automatically. Strength workouts count toward the weekly session total.
- Read the weekly call: a verdict, the plan change, and the rule evidence behind it.
- Answer a short quiz to generate a split and longer sessions from your time, goal and working weights.
- Pause adjustments with one switch when you want the plan to hold.

## Run it

```sh
cd ~/gym-tracker
python3 serve.py
```

Open http://localhost:8787. Python 3 is the only requirement. Stop with Ctrl+C.

The page also loads without the server, but Whoop login needs the relay.

### HTTPS for the Whoop callback

Whoop requires an `https` redirect URI, so `serve.py` also listens on `https://localhost:8788` for the callback only. That listener needs a certificate:

```sh
./make-cert.sh
```

It writes a self-signed certificate to `.cert/`. The browser will warn once when Whoop redirects back to `https://localhost:8788/api/whoop/callback`; choose **Advanced**, then **Proceed to localhost (unsafe)**. The callback then hands you back to http://localhost:8787. The certificate is local and private, and `.cert/` is git-ignored. If you skip this step, the server prints a warning and the callback cannot complete.

## Whoop setup

1. Create an app at https://developer.whoop.com.
2. Register this exact redirect URI: `https://localhost:8788/api/whoop/callback`.
3. Copy `.env.example` to `.env` and add the client id and secret.
4. Run `./make-cert.sh` once, then restart `serve.py`.
5. Open **Whoop sync** in the top bar and choose **Connect Whoop**.
6. Approve access. The browser warns about the self-signed certificate; proceed, and the callback returns you to the app.
7. Choose **Sync now** if the recovery days do not arrive on their own.

Whoop only accepts `https://` or `whoop://` redirect URLs, so `http://localhost` will not work. The https listener exists only for the callback; keep using http://localhost:8787 for the app.

Scopes requested: `offline read:recovery read:cycles read:sleep read:profile read:workout`.

The relay fetches 45 days of recovery, sleep, cycle and workout data, plus the basic profile. Workouts come from the Whoop app automatically, including strength sessions that were logged there rather than in this page. Access and refresh tokens are stored in `.whoop/tokens.json`, and cached days and workouts in `.whoop/days.json`. Both files are mode 0600 inside a private folder, and request logs leave out query strings so the login code is not printed. The browser never receives the tokens. **Disconnect** deletes both files and clears Whoop days and workouts from the browser. The server refuses to serve `.whoop`, `.env` or any dotfile.

### Workouts from the Whoop app

Workouts recorded in the Whoop app arrive with each sync: sport, start time, duration, strain, average heart rate and max heart rate. The latest six appear under the **Sessions** tab. Strength sports such as weightlifting, powerlifting, strength trainer, functional fitness, HIIT and F45 count toward the weekly session total, so a session logged on the wrist is not missed. Sets, reps and loads still come from this page, because Whoop's workout API does not expose exercise-level set data.

The page checks the relay every ten minutes while it is open, and again when you return to the tab, so a workout finished on the phone shows up without a manual sync.

The workout scope is requested at login. If you connected before it was added, open **Whoop sync**, choose **Reconnect Whoop** and approve once. Recovery days already synced stay in the log.

If the redirect lands on an error, the page opens the sync dialog with the reason. Common causes: redirect URI mismatch, missing keys, or an expired login state.

### Redirect URI mismatch

Whoop's `invalid_request` page with the hint that `redirect_uri` does not match a pre-registered URL means one of these:

- The dashboard value is not byte-identical. It must be `https://localhost:8788/api/whoop/callback`: same scheme, host, port, path, no trailing slash.
- The URI was registered on a different app on the same team. Check that the dashboard app's Client ID matches the one in `.env`.
- The dashboard was not saved, or a pasted value carried a leading or trailing space.
- The https listener is not running. Start `serve.py` and look for the `Whoop callback listening at https://localhost:8788` line. If the certificate is missing, run `./make-cert.sh`.

The relay reports the exact string it will send:

```sh
curl -s http://localhost:8787/api/whoop/status
```

The `redirect` field is the value to register. You can also decode the live authorize URL:

```sh
curl -s -D - -o /dev/null http://localhost:8787/api/whoop/login | grep -i '^location'
```

## Import a file

Use **Whoop sync > Choose a file**, or **Import data** in the footer. The page accepts:

- A Working Set JSON export, merged by id. Safe to import twice.
- A JSON array of day objects, or `{ "days": [...] }`.
- A CSV with a header row. Recognised names include date, recovery, hrv, rhr, sleep and strain. For example:

```csv
date,recovery,hrv,rhr,sleep,strain
2026-12-08,57,46,55,6.8,13.4
2026-12-09,55,44,54,7.1,12.8
```

Extra columns are ignored. Date values can be ISO dates, ISO timestamps or a date string the browser can parse.

## How the call works

The call runs every time the page loads and after each save. It uses the last 7 days against the 7 before, unless a rule says otherwise.

| Rule | Threshold | Action |
| --- | --- | --- |
| Recovery | 7 day mean under 60%, or HRV down more than 8% against the prior week | Cut weekly hard sets to about 75%, add 200 kcal |
| Weight loss | Down more than 0.6% a week over 14 days | Add 250 kcal |
| Weight gain | Up more than 0.5% a week over 14 days | Cut 250 kcal |
| Protein | Fewer than 80% of logged days at 90% of target | Hold the target, put 40 g at breakfast |
| Strength | Best estimated max up more than 2% and recovery at 67% or higher | Add about 10% to weekly sets |
| Default | Nothing outside its band | Hold sets and calories |

A deload takes priority over the other rules. Calories adjust carbs, holding protein and fat. The plan table shows sets as sets x reps, and each lift carries the latest logged load for that rep target. The diff table shows the change from baseline to the call. If **Adjust weekly** is off, the call is still shown but the plan stays at baseline.

A recovery read needs at least four of the last seven days. A protein read needs three logged days, and adherence is counted against the days you logged rather than the full week. A weight read needs weigh-ins across the window. When nothing clears those bars, the page says **Not enough signal** and holds the plan.

These are training heuristics, not medical advice.

## AI coach

The **Entrenador** section turns the log into a 10-day block and a weekly adherence note. It speaks Spanish; the rest of the page stays in English.

1. Create a free key at https://openrouter.ai/keys.
2. Copy `.env.example` to `.env` if you have not already, then set `OPENROUTER_API_KEY`.
3. Restart `serve.py`. The section header shows the model when the key is found.
4. Open **Entrenador** and choose **Pedir revisión a la IA**.

By default `AI_MODEL` is empty, so `serve.py` asks OpenRouter for the current `:free` models, ranks the ones that advertise JSON output and fit the prompt, and tries them in order. The model that works is cached in `.coach/` and used first next time. If a model is rate limited, unavailable or returns an empty answer, the server moves to the next free model without asking you to change anything. Each attempt has a short timeout and the whole request stops at `AI_TIMEOUT` (80 seconds by default), so one slow provider cannot hang the page. Set `AI_MODEL` only if you want to pin one model first; keep the `:free` suffix if you rely on free models. `AI_FALLBACK_MODELS` adds a manual comma-separated list, and `AI_MAX_ATTEMPTS` caps how many models one request may try. The key stays on this machine. The browser sends plan and aggregate metrics to `serve.py`, and only the server calls OpenRouter.

### Program quiz and blocks

The first visit opens **Configura tu programa**, a short quiz: session duration, primary goal, days per week, preferred split, level and the working weights you use for squat, bench press, deadlift, overhead press and row. Split can be left as **Sin preferencia**, and the app resolves one from the days you have and the goal: full body for two or three days, upper and lower for four or five, push, pull and legs for six. The quiz can be reopened with **Cambiar programa**; the replaced block goes into **Bloques anteriores**.

The generated program scales with the answer for session duration. Thirty minutes gets five exercises, up to nine at ninety minutes. Compound lifts come first, every main pattern appears twice a week, and the week covers chest, back, shoulders, quads, hamstrings, glutes, arms, calves and core. Loads derive from the five working weights with a per-lift step, and an empty field falls back to a conservative default rather than blocking the quiz. The **Cobertura semanal** list counts hard sets per muscle group, with secondary work at half a set.

A block is a dated plan of up to six sessions. When a block reaches its last date and the key is configured, the page asks the AI for one proposal. Nothing is applied until you approve it. The AI can only change sets, reps, load and RPE. It cannot add or remove days, sessions or lifts, and `serve.py` rejects any proposal outside these limits:

- Sets from 1 to 8, reps from 1 to 30.
- Load within 75% to 120% of the current load, in 0.5 kg steps.
- RPE target from 5.5 to 9.5, in 0.5 steps, and at most one point from the current target.
- Total sets between 70% and 130% of the current block, so a shorter program and a longer one are judged against their own volume.
- A focus line with no digits.
- A phase of **Acumulación**, **Intensificación** or **Descarga**.

The plan progression is planned, not improvised. Each lift has a load step and an RPE target. The first target is a prescription, not a logged metric: basics sit at RPE 7.5, accessories at 8. The session sheet applies double progression against your last logged set for that lift. If you completed every prescribed set and rep at or below the target RPE, the next exposure adds one step, 2.5 kg on the lower basics and 1 kg on the upper basics. If you did not, the load repeats so you can consolidate the same weight. Loads never jump by more than one step at a time.

A block also carries a phase. **Acumulación** builds volume at controlled effort, **Intensificación** keeps volume steady while load and RPE move up, and **Descarga** cuts roughly a quarter of the sets and keeps the loads. The weekly call can still remove sets when recovery drops, and the coach will program a deload when recovery sits under 60% or after three blocks without one.

A proposal appears as a diff against the current block, including RPE. Nothing changes until you choose **Aplicar bloque**. The previous block goes into **Bloques anteriores**, where it can be restored. **Descartar propuesta** keeps the current block.

If every free model is rate limited, empty or down, the server returns a rule-based block instead of an error. It applies the weekly call's volume factor to the current sets, keeps days, sessions, lifts and loads, and labels the result **Ajuste local** and **Respaldo local**. The diff still needs your approval. Three rate-limited models, or two empty answers, stop the attempts early, so the backup usually appears in seconds rather than after every model times out. Set `AI_LOCAL_FALLBACK=0` to turn this backup off and see the provider error instead.

### Workout sheets and calendar

**Sesiones del bloque** lists the next date for each session, with the block loads, rep targets, RPE targets and the double progression note. This is the block itself; the **Plan** table applies the weekly call on top, so a recovery deload can still remove sets for the week. **Calendario** downloads one `.ics` event, and **Descargar sesiones (.ics)** downloads all of them. Events are all-day so the file does not invent a training time. Import the file into Apple Calendar, Google Calendar or any calendar that accepts `.ics`.

Whoop's official API is read-only for workouts. There is no endpoint that creates a workout in Whoop, so the sheet and calendar event are the handoff. Log the session in Whoop with its own workout button if you want it on the strap.

### Weekly adherence

**Adherencia, últimos 7 días** counts logged sessions against the block, logged sets against prescribed sets, protein days against days with meals, average calories against target, weigh-ins, recovery and Whoop workouts. A session counts when at least one set is logged.

**Pedir nota a la IA** sends that fixed stats object and asks for two or three sentences. `serve.py` rejects any sentence that contains a number not present in the stats, removes emoji and em dashes, and keeps the note cached for the day. The stats stay visible even when the note fails, so the numbers are always yours. If no free model answers, the note is built locally from the same stats and labelled **Resumen local**.

The coach is a heuristic, not medical advice, and a free model can still be wrong. Review every proposal before applying it.

## Data and files

- Log data: browser localStorage under `working-set-v1`, including coach blocks, proposals and weekly notes.
- Export: footer **Export data** downloads a JSON file with everything, including Whoop days and coach history.
- Certificate: `.cert/` holds the self-signed certificate used only by the https callback. It stays on this machine and is git-ignored.
- Start fresh: footer **Start fresh** clears every session, meal and weigh-in in the browser, demo or your own. Demo Whoop days go too. Whoop days from a file or a live sync stay until you disconnect.
- Fonts: Saira Condensed, Albert Sans and JetBrains Mono from Google Fonts. Without a network the page falls back to system sans and mono.

```
index.html      page structure
styles.css      page styles, Hallmark stamp at the top
tokens.css      theme tokens
base.css        reset and shared base
app.js          state, demo data, call engine, charts, forms, Whoop client, coach
serve.py        static server, Whoop OAuth relay, https callback, AI proxy
make-cert.sh    self-signed certificate for the local https callback
.env.example    Whoop and OpenRouter key template
```

## Limits

- Single user, one machine. No authentication on the local server, so do not expose the port to the internet.
- The https callback uses a self-signed certificate, so the browser warns once. Proceed only because it is your own localhost.
- Whoop sits behind Cloudflare, which blocks the default Python user agent. The relay sends its own `User-Agent` on token and data calls; keep that header if you rewrite `http_json`.
- Whoop API rate limits apply. Cached data is served for 10 minutes unless you choose **Sync now**.
- Whoop's API and field names can change. The relay maps recovery, sleep and cycle records to one day object, and workouts to a separate list; adjust `build_days` or `build_workouts` in `serve.py` if a field moves.
- Whoop's workout API reports activity type, duration, strain and heart rate, not individual exercises, sets or loads. Only the page can log those.
- Demo data is generated on first load and labelled everywhere it shows. Clear it before trusting the call.
- Free OpenRouter models have rate limits and can be withdrawn. The server rotates through the free models it discovers and caches the last one that worked. A daily cap applies to the whole account, so rotation cannot beat every limit; the local backup covers that case.
- Model discovery and the last working model are cached in `.coach/`, which is git-ignored and stays on this machine.
- The AI receives aggregate metrics and the current plan, not your name, meal names or raw note history. Review the prompt in `ai_block_prompt` and `ai_summary_prompt` in `serve.py` if you want to change that.
- Coach blocks and notes live in localStorage. Export before clearing the browser.

Not affiliated with Whoop.
