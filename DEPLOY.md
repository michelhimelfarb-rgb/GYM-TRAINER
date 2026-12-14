# Working Set — Web Deployment

Working Set is a single-file Python app (standard library only) that serves a
static HTML/JS/CSS gym log plus a small Whoop OAuth relay and OpenRouter AI
proxy. It runs on any host that can run Python 3 and expose a TCP port.

## Files to upload

Upload everything in this folder (the deploy package). Do **not** upload
`.env`, `.whoop/`, `.cert/`, or `.coach/` — those contain local secrets and
tokens and are already excluded by `.gitignore`.

```
index.html        app front-end
app.js            app logic, quiz, coach, Whoop client, charts
styles.css        styles (Hallmark design system)
base.css          reset and shared base
tokens.css        design tokens
serve.py          Python server: static file server + Whoop OAuth + AI proxy
README.md         user guide
.env.example      copy to .env and fill in your keys
.gitignore        excludes secrets and local data
requirements.txt  stdlib only (no pip install needed)
Procfile          for Heroku/Railway/Render-style platforms
```

## 1. Copy environment file

```sh
cp .env.example .env
```

Edit `.env` and fill in:

| Variable | Purpose |
|----------|---------|
| `WHOOP_CLIENT_ID` | From https://developer.whoop.com |
| `WHOOP_CLIENT_SECRET` | From https://developer.whoop.com |
| `WHOOP_REDIRECT_URI` | Must exactly match your Whoop app dashboard |
| `APP_URL` | Public URL of your deployed app (e.g. `https://working-set.example.com`) |
| `OPENROUTER_API_KEY` | Free key from https://openrouter.ai/keys |
| `PORT` | Port to listen on (default 8787) |
| `HOST` | Bind address (default `0.0.0.0` for web hosts) |
| `TLS_PORT` | HTTPS callback port (default 8788) |

### Whoop redirect URI

Whoop requires an `https://` redirect URI. Register this exact URL in your
Whoop developer dashboard:

```
https://your-domain.com/api/whoop/callback
```

Set `WHOOP_REDIRECT_URI` to the same value. The server will serve the HTTPS
callback on `TLS_PORT`. You need a valid TLS certificate for your domain —
the self-signed cert from `make-cert.sh` works only on `localhost`.

If you cannot terminate HTTPS on your deployment platform, set
`WHOOP_REDIRECT_URI` to an `http://` URL instead (Whoop may reject it; check
the developer dashboard requirements).

## 2. Install Python

Python 3.8 or newer is required. No `pip install` is needed — the server uses
the standard library only.

```sh
python3 --version
```

## 3. Run the server

```sh
python3 serve.py
```

The app will be available at `http://0.0.0.0:8787` (or your configured
`HOST`/`PORT`).

## Platform-specific notes

### Heroku

```sh
heroku create working-set
heroku config:set WHOOP_CLIENT_ID=... WHOOP_CLIENT_SECRET=...
heroku config:set WHOOP_REDIRECT_URI=https://working-set.herokuapp.com/api/whoop/callback
heroku config:set APP_URL=https://working-set.herokuapp.com
heroku config:set OPENROUTER_API_KEY=...
git push heroku main
```

Heroku provides TLS termination, so your `APP_URL` will be `https://`. The
Whoop callback route is served by the same Python process.

### Render

Create a "Web Service" from this repo. Set the environment variables in the
Render dashboard. The build command is empty (no install needed); start command
is `python3 serve.py`.

### Railway

Create a project, deploy this repo, and set the environment variables in the
Railway dashboard. Start command: `python3 serve.py`.

### Generic VPS / any host

Run `python3 serve.py` behind a reverse proxy (nginx, Caddy, etc.) that
handles TLS termination. Set `APP_URL` to your public `https://` URL and
`WHOOP_REDIRECT_URI` to match.

## Data storage

All user data (sessions, meals, weigh-ins, Whoop days, coach blocks, quiz
profile) lives in the browser's `localStorage` under key `working-set-v1`.
The server does **not** store user data. Tokens for Whoop live in
`.whoop/tokens.json` on the server (mode 0600) and are never sent to the
browser.

## Important: Whoop callback and HTTPS

Whoop only accepts `https://` or `whoop://` redirect URIs. If your deployment
platform does not let you run a TLS listener on a separate port, you have two
options:

1. Terminate TLS at a reverse proxy in front of `serve.py`, and set
   `WHOOP_REDIRECT_URI` and `APP_URL` to `https://` URLs.
2. Use `http://` for `WHOOP_REDIRECT_URI` — this may work depending on Whoop's
   current dashboard validation, but `https://` is the supported path.

## Security

- Do not expose `.env` — it contains your Whoop secret and OpenRouter key.
- The server has no authentication. Do not expose the port to the public
  internet without a reverse proxy and access controls if you share the host.
- `.whoop/tokens.json` holds OAuth tokens; keep the directory mode 0600.
