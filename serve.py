#!/usr/bin/env python3
"""Working Set local server.

Serves the tracker and runs a small Whoop OAuth relay. Standard library only.
Tokens live in .whoop/tokens.json and never reach the browser.
"""

import json
import os
import re
import secrets
import ssl
import threading
import time
import unicodedata
from datetime import datetime, timedelta, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlencode, unquote, urlparse
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent


def load_env():
    path = ROOT / ".env"
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


load_env()

HOST = os.environ.get("HOST", "0.0.0.0")
PORT = int(os.environ.get("PORT", "8787"))
CLIENT_ID = os.environ.get("WHOOP_CLIENT_ID", "").strip()
CLIENT_SECRET = os.environ.get("WHOOP_CLIENT_SECRET", "").strip()
REDIRECT_URI = os.environ.get("WHOOP_REDIRECT_URI", f"http://localhost:{PORT}/api/whoop/callback").strip()
APP_URL = os.environ.get("APP_URL", f"http://localhost:{PORT}").rstrip("/")
TLS_PORT = int(os.environ.get("TLS_PORT", "8788"))
CERT_FILE = ROOT / ".cert" / "server.crt"
KEY_FILE = ROOT / ".cert" / "server.key"
SCOPES = "offline read:recovery read:cycles read:sleep read:profile read:workout"
AI_BASE_URL = os.environ.get("AI_BASE_URL", "https://openrouter.ai/api/v1").rstrip("/")
AI_MODEL = os.environ.get("AI_MODEL", "").strip()
AI_FALLBACK_MODELS = [
    model.strip()
    for model in os.environ.get("AI_FALLBACK_MODELS", "").split(",")
    if model.strip()
]
OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "").strip()
AI_TIMEOUT = max(10, int(os.environ.get("AI_TIMEOUT", "80")))
AI_MAX_ATTEMPTS = max(1, int(os.environ.get("AI_MAX_ATTEMPTS", "4")))
AI_DISCOVERY = os.environ.get("AI_DISCOVERY", "1").strip().lower() not in {"0", "false", "no"}
AI_LOCAL_FALLBACK = os.environ.get("AI_LOCAL_FALLBACK", "1").strip().lower() not in {"0", "false", "no"}
AUTH_URL = "https://api.prod.whoop.com/oauth/oauth2/auth"
TOKEN_URL = "https://api.prod.whoop.com/oauth/oauth2/token"
API_BASE = "https://api.prod.whoop.com/developer/v2"
STORE = ROOT / ".whoop"
TOKENS_FILE = STORE / "tokens.json"
DAYS_FILE = STORE / "days.json"
AI_STATE = ROOT / ".coach"
AI_MODEL_FILE = AI_STATE / "model.json"
AI_MODELS_FILE = AI_STATE / "free-models.json"
AI_MODELS_VERSION = 3
AI_MODEL_HINTS = [
    "nvidia/nemotron-3-ultra-550b-a55b:free",
    "google/gemma-4-31b-it:free",
    "google/gemma-4-26b-a4b-it:free",
    "meta/muse-ember-1.1:free",
    "recursive/flint-v1.1:free",
    "~recursive/flint-latest:free",
    "liquid/lfm-3-1.7b:free",
]
ALLOWED_EXTENSIONS = {".html", ".css", ".js", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".ico", ".txt", ".woff2"}
PENDING_STATES = {}


def configured():
    return bool(CLIENT_ID and CLIENT_SECRET)


def ensure_store():
    STORE.mkdir(mode=0o700, exist_ok=True)


def read_json(path, default=None):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def write_json(path, payload, private=False):
    ensure_store()
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    if private:
        try:
            os.chmod(temp, 0o600)
        except OSError:
            pass
    temp.replace(path)


def load_tokens():
    return read_json(TOKENS_FILE, None)


def save_tokens(tokens):
    write_json(TOKENS_FILE, tokens, private=True)


def load_cache():
    return read_json(DAYS_FILE, None)


def iso_now():
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def http_json(url, data=None, headers=None, method=None):
    body = None
    request_headers = {
        "Accept": "application/json",
        "User-Agent": "WorkingSet/1.0 (local Whoop relay)",
    }
    if headers:
        request_headers.update(headers)
    if data is not None:
        body = urlencode(data).encode("utf-8")
        request_headers["Content-Type"] = "application/x-www-form-urlencoded"
    request = Request(url, data=body, headers=request_headers, method=method)
    try:
        with urlopen(request, timeout=25) as response:
            raw = response.read().decode("utf-8")
            return json.loads(raw) if raw else {}
    except HTTPError as error:
        raw = error.read().decode("utf-8", errors="replace")
        message = f"Whoop returned HTTP {error.code}."
        try:
            parsed = json.loads(raw)
            detail = parsed.get("error_description") or parsed.get("error") or parsed.get("message")
            if detail:
                message = f"{message} {detail}"
        except ValueError:
            if raw and len(raw) < 240:
                message = f"{message} {raw.strip()}"
        raise RuntimeError(message) from error
    except URLError as error:
        raise RuntimeError(f"Could not reach Whoop. {error.reason}") from error


def token_request(data):
    return http_json(TOKEN_URL, data=data, method="POST")


def store_token_response(payload, fallback_scope=None):
    access = payload.get("access_token")
    refresh = payload.get("refresh_token")
    if not access or not refresh:
        raise RuntimeError("Whoop did not return a usable token pair. Try Connect again.")
    tokens = {
        "access_token": access,
        "refresh_token": refresh,
        "expires_at": int(time.time()) + int(payload.get("expires_in") or 3600),
        "scope": payload.get("scope") or fallback_scope or "",
        "token_type": payload.get("token_type", "Bearer"),
    }
    save_tokens(tokens)
    return tokens


def get_access_token(force=False):
    tokens = load_tokens()
    if not tokens:
        raise RuntimeError("Whoop is not connected.")
    if not force and int(tokens.get("expires_at") or 0) > time.time() + 90:
        return tokens["access_token"]
    refresh = tokens.get("refresh_token")
    if not refresh:
        raise RuntimeError("The Whoop token expired. Connect Whoop again.")
    payload = token_request({
        "grant_type": "refresh_token",
        "refresh_token": refresh,
        "client_id": CLIENT_ID,
        "client_secret": CLIENT_SECRET,
    })
    tokens = store_token_response(payload, tokens.get("scope", ""))
    return tokens["access_token"]


def api_get(path, params, access_token=None, retry=True):
    token = access_token or get_access_token()
    url = f"{API_BASE}{path}?{urlencode(params)}"
    try:
        return http_json(url, headers={"Authorization": f"Bearer {token}"})
    except RuntimeError as error:
        if retry and "HTTP 401" in str(error):
            fresh = get_access_token(force=True)
            return api_get(path, params, fresh, retry=False)
        raise


def fetch_collection(path, start, end):
    records = []
    next_token = None
    for _ in range(8):
        params = {"limit": 25, "start": start, "end": end}
        if next_token:
            params["nextToken"] = next_token
        payload = api_get(path, params)
        batch = payload.get("records") or []
        records.extend(batch)
        next_token = payload.get("next_token") or payload.get("nextToken")
        if not next_token:
            break
    return records


def day_key(value):
    if not value:
        return None
    text = str(value)
    if len(text) == 10 and text[4] == "-" and text[7] == "-":
        return text
    try:
        parsed = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        return text[:10] if len(text) >= 10 else None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone().date().isoformat()


def parse_time(value):
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed


def sleep_hours(record):
    score = record.get("score") or {}
    stage = score.get("stage_summary") or {}
    in_bed = stage.get("total_in_bed_time_milli")
    awake = stage.get("total_awake_time_milli") or 0
    if in_bed:
        return max(0.0, (float(in_bed) - float(awake)) / 3600000.0)
    start = parse_time(record.get("start"))
    end = parse_time(record.get("end"))
    if start and end:
        return max(0.0, (end - start).total_seconds() / 3600.0)
    return None


def number(value, digits=1):
    if value is None:
        return None
    try:
        return round(float(value), digits)
    except (TypeError, ValueError):
        return None


def workout_minutes(record):
    start = parse_time(record.get("start"))
    end = parse_time(record.get("end"))
    if not start or not end:
        return None
    return max(0, int(round((end - start).total_seconds() / 60.0)))


def build_workouts(workouts):
    by_id = {}
    for record in workouts:
        date = day_key(record.get("start"))
        if not date:
            continue
        score = record.get("score") or {}
        wid = record.get("id") or f"{date}-{record.get('sport_name') or 'workout'}"
        by_id[wid] = {
            "id": wid,
            "date": date,
            "sport": str(record.get("sport_name") or "Workout").strip() or "Workout",
            "start": record.get("start"),
            "minutes": workout_minutes(record),
            "strain": number(score.get("strain"), 1),
            "avgHr": number(score.get("average_heart_rate"), 0),
            "maxHr": number(score.get("max_heart_rate"), 0),
            "kj": number(score.get("kilojoule"), 0),
            "distance": number(score.get("distance_meter"), 0),
            "source": "whoop",
        }
    ordered = sorted(by_id.values(), key=lambda item: item.get("start") or "", reverse=True)
    return ordered[:120]


def build_days(recoveries, sleeps, cycles):
    days = {}

    def bucket(date):
        if not date:
            return None
        if date not in days:
            days[date] = {"date": date, "recovery": None, "hrv": None, "rhr": None, "sleep": None, "strain": None}
        return days[date]

    for record in recoveries:
        date = day_key(record.get("created_at"))
        day = bucket(date)
        if not day:
            continue
        score = record.get("score") or {}
        day["recovery"] = number(score.get("recovery_score"), 0)
        day["hrv"] = number(score.get("hrv_rmssd_milli"), 0)
        day["rhr"] = number(score.get("resting_heart_rate"), 0)

    best_sleep = {}
    for record in sleeps:
        date = day_key(record.get("end"))
        hours = sleep_hours(record)
        if date and hours is not None and hours <= 16:
            best_sleep[date] = max(best_sleep.get(date, 0.0), hours)
    for date, hours in best_sleep.items():
        day = bucket(date)
        if day:
            day["sleep"] = round(hours, 1)

    for record in cycles:
        date = day_key(record.get("start"))
        day = bucket(date)
        if not day:
            continue
        score = record.get("score") or {}
        day["strain"] = number(score.get("strain"), 1)

    return [days[key] for key in sorted(days)]


def fetch_profile():
    try:
        return api_get("/user/profile/basic", {})
    except RuntimeError:
        return None


def sync_days():
    end = datetime.now(timezone.utc)
    start = end - timedelta(days=45)
    start_text = start.replace(microsecond=0).isoformat().replace("+00:00", "Z")
    end_text = end.replace(microsecond=0).isoformat().replace("+00:00", "Z")
    recoveries = fetch_collection("/recovery", start_text, end_text)
    sleeps = fetch_collection("/activity/sleep", start_text, end_text)
    cycles = fetch_collection("/cycle", start_text, end_text)
    workouts = []
    if "read:workout" in token_scopes():
        try:
            workouts = build_workouts(fetch_collection("/activity/workout", start_text, end_text))
        except RuntimeError:
            previous = load_cache() or {}
            workouts = previous.get("workouts") or []
    days = build_days(recoveries, sleeps, cycles)
    profile = fetch_profile()
    payload = {"lastSync": iso_now(), "days": days, "workouts": workouts}
    if profile:
        payload["profile"] = {
            "first_name": profile.get("first_name"),
            "last_name": profile.get("last_name"),
        }
    write_json(DAYS_FILE, payload, private=True)
    return payload


def token_scopes():
    tokens = load_tokens() or {}
    return str(tokens.get("scope") or "").split()


def status_payload():
    tokens = load_tokens()
    cache = load_cache() or {}
    scopes = token_scopes()
    return {
        "configured": configured(),
        "connected": bool(tokens),
        "lastSync": cache.get("lastSync"),
        "days": len(cache.get("days") or []),
        "workouts": len(cache.get("workouts") or []),
        "profile": cache.get("profile"),
        "scopes": " ".join(scopes),
        "workoutScope": "read:workout" in scopes,
        "redirect": REDIRECT_URI,
        "app": APP_URL,
    }


def authorize_url(state):
    query = urlencode({
        "client_id": CLIENT_ID,
        "redirect_uri": REDIRECT_URI,
        "response_type": "code",
        "scope": SCOPES,
        "state": state,
    })
    return f"{AUTH_URL}?{query}"


EMOJI_RE = re.compile("[\U0001F000-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u200D]")


class AIError(RuntimeError):
    def __init__(self, message, kind="error"):
        super().__init__(message)
        self.kind = kind


def ai_configured():
    return bool(OPENROUTER_API_KEY)


def ai_headers():
    return {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "HTTP-Referer": APP_URL,
        "X-Title": "Working Set",
        "User-Agent": "WorkingSet/1.0 (local coach)",
    }


def read_json_file(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def write_json_file(path, payload):
    try:
        path.parent.mkdir(mode=0o700, exist_ok=True)
        temp = path.with_suffix(path.suffix + ".tmp")
        temp.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
        os.replace(temp, path)
    except OSError:
        pass


def cached_model():
    raw = read_json_file(AI_MODEL_FILE)
    if not isinstance(raw, dict):
        return ""
    return str(raw.get("model") or "").strip()


def remember_model(model):
    if not model:
        return
    write_json_file(AI_MODEL_FILE, {"model": model, "at": int(time.time())})


def discover_free_models(force=False):
    """Return working-order free models from OpenRouter, cached for 12 hours."""
    cached = read_json_file(AI_MODELS_FILE)
    if isinstance(cached, dict):
        models = cached.get("models")
        fetched = cached.get("fetchedAt")
        if (
            not force
            and isinstance(models, list)
            and models
            and cached.get("version") == AI_MODELS_VERSION
            and isinstance(fetched, (int, float))
            and time.time() - fetched < 12 * 3600
        ):
            return [str(model) for model in models if model]
    if not AI_DISCOVERY:
        return []
    request = Request(f"{AI_BASE_URL}/models", headers={
        "Accept": "application/json",
        "HTTP-Referer": APP_URL,
        "X-Title": "Working Set",
        "User-Agent": "WorkingSet/1.0 (local coach)",
    })
    try:
        with urlopen(request, timeout=8) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except (HTTPError, URLError, TimeoutError, ValueError, OSError):
        if (
            isinstance(cached, dict)
            and cached.get("version") == AI_MODELS_VERSION
            and isinstance(cached.get("models"), list)
        ):
            return [str(model) for model in cached["models"] if model]
        return []
    entries = []
    for entry in payload.get("data") or []:
        if not isinstance(entry, dict):
            continue
        model = str(entry.get("id") or "").strip()
        if not model.endswith(":free") or "toolcall" in model:
            continue
        architecture = entry.get("architecture") or {}
        outputs = architecture.get("output_modalities") or ["text"]
        if "text" not in outputs:
            continue
        context = entry.get("context_length") or 0
        if not isinstance(context, (int, float)) or context < 16000:
            continue
        params = entry.get("supported_parameters") or []
        entries.append({
            "id": model,
            "json": "response_format" in params,
            "context": int(context),
        })
    hints = {model: index for index, model in enumerate(AI_MODEL_HINTS)}
    entries.sort(key=lambda item: (
        0 if item["json"] else 1,
        hints.get(item["id"], len(hints)),
        -item["context"],
        item["id"],
    ))
    models = [entry["id"] for entry in entries]
    write_json_file(AI_MODELS_FILE, {
        "version": AI_MODELS_VERSION,
        "fetchedAt": int(time.time()),
        "models": models,
    })
    return models


def ai_model_candidates():
    ordered = []
    cached = cached_model()
    if AI_MODEL:
        ordered.append(AI_MODEL)
    if cached:
        ordered.append(cached)
    ordered.extend(AI_FALLBACK_MODELS)
    for model in discover_free_models():
        if model not in ordered:
            ordered.append(model)
    if not ordered:
        ordered = list(AI_MODEL_HINTS)
    return ordered[:10]


def ai_status_payload():
    model = AI_MODEL or cached_model() or "Automático"
    return {
        "configured": ai_configured(),
        "provider": "OpenRouter",
        "model": model,
        "auto": not bool(AI_MODEL),
        "base": AI_BASE_URL,
    }


def sanitize_ai_text(value, limit):
    text = str(value or "")
    text = EMOJI_RE.sub("", text)
    text = text.replace("\u2014", "-").replace("\u2013", "-")
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) > limit:
        cut = text[:limit].rsplit(" ", 1)[0].rstrip(" ,.;:")
        text = cut + "."
    return text


def extract_model_json(text):
    raw = str(text or "").strip()
    if not raw:
        raise ValueError("La IA devolvió una respuesta vacía.")
    if "```" in raw:
        raw = re.sub(r"^[\s\S]*?```(?:json)?\s*", "", raw)
        raw = re.sub(r"\s*```[\s\S]*$", "", raw)
    start = raw.find("{")
    end = raw.rfind("}")
    if start == -1 or end <= start:
        raise ValueError("La IA no devolvió un objeto JSON.")
    try:
        return json.loads(raw[start:end + 1])
    except ValueError as error:
        raise ValueError("La IA devolvió JSON inválido.") from error


def with_deadline(fn, timeout):
    """Run a blocking call in a daemon thread so a slow provider cannot hang the page."""
    box = {}
    done = threading.Event()

    def worker():
        try:
            box["value"] = fn()
        except BaseException as error:
            box["error"] = error
        finally:
            done.set()

    thread = threading.Thread(target=worker, daemon=True)
    thread.start()
    if not done.wait(timeout):
        raise AIError(f"La petición tardó más de {int(timeout)} s.", "timeout")
    if "error" in box:
        raise box["error"]
    return box.get("value")


def ai_post_chat(model, messages, max_tokens, timeout, use_format=True):
    body = {
        "model": model,
        "messages": messages,
        "temperature": 0.25,
        "max_tokens": max_tokens,
        "reasoning": {"effort": "low"},
    }
    if use_format:
        body["response_format"] = {"type": "json_object"}
    request = Request(
        f"{AI_BASE_URL}/chat/completions",
        data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
        headers=ai_headers(),
        method="POST",
    )
    try:
        with urlopen(request, timeout=timeout) as response:
            raw = response.read().decode("utf-8")
    except HTTPError as error:
        raw = error.read().decode("utf-8", errors="replace")
        detail = ""
        try:
            parsed = json.loads(raw)
            err = parsed.get("error")
            if isinstance(err, dict):
                detail = str(err.get("message") or err.get("code") or "")
            elif err:
                detail = str(err)
        except ValueError:
            detail = raw.strip()[:240]
        if error.code == 400 and use_format and "response_format" in raw.lower():
            return ai_post_chat(model, messages, max_tokens, timeout, use_format=False)
        if error.code in (401, 403):
            raise AIError("La clave de OpenRouter no es válida. Revisa OPENROUTER_API_KEY en .env.", "auth") from error
        if error.code == 429:
            retry_after = (error.headers or {}).get("Retry-After") if error.headers else None
            message = f"OpenRouter limitó el modelo {model}."
            if retry_after:
                message = f"{message} Reintento sugerido en {retry_after} s."
            raise AIError(message, "rate") from error
        if error.code == 402:
            raise AIError(f"OpenRouter no tiene crédito para {model}.", "model") from error
        if error.code == 404:
            raise AIError(f"El modelo {model} no está disponible en OpenRouter.", "model") from error
        message = f"OpenRouter respondió HTTP {error.code} para {model}."
        if detail:
            message = f"{message} {detail}"
        raise AIError(message, "http") from error
    except TimeoutError as error:
        raise AIError(f"El modelo {model} tardó demasiado.", "timeout") from error
    except URLError as error:
        raise AIError(f"No se pudo conectar con OpenRouter. {error.reason}", "network") from error
    try:
        payload = json.loads(raw)
    except (UnicodeDecodeError, ValueError) as error:
        raise AIError("OpenRouter devolvió una respuesta inesperada.", "response") from error
    if not isinstance(payload, dict):
        raise AIError("OpenRouter devolvió una respuesta inesperada.", "response")
    return payload


def ai_payload_content(payload, model):
    if payload.get("error"):
        err = payload["error"]
        code = err.get("code") if isinstance(err, dict) else None
        detail = err.get("message") if isinstance(err, dict) else str(err)
        kind = "rate" if str(code) == "429" else "response"
        raise AIError(f"OpenRouter devolvió un error en {model}. {detail or ''}".strip(), kind)
    choices = payload.get("choices") or []
    if not choices:
        raise AIError(f"{model} no devolvió ninguna respuesta.", "response")
    message = choices[0].get("message") or {}
    content = message.get("content")
    if isinstance(content, list):
        content = "".join(part.get("text", "") for part in content if isinstance(part, dict))
    text = str(content or "").strip()
    if not text:
        raise AIError(f"{model} devolvió una respuesta vacía.", "response")
    if choices[0].get("finish_reason") == "length":
        raise AIError(f"La respuesta de {model} se cortó.", "response")
    return text


def ai_chat(messages, max_tokens=4000):
    if not ai_configured():
        raise AIError("Falta OPENROUTER_API_KEY en .env.", "auth")
    candidates = ai_model_candidates()
    deadline = time.monotonic() + AI_TIMEOUT
    attempts = 0
    rate_failures = 0
    empty_failures = 0
    last = None
    for model in candidates:
        if attempts >= AI_MAX_ATTEMPTS:
            break
        remaining = deadline - time.monotonic()
        if remaining <= 3:
            break
        attempts += 1
        attempt_timeout = max(8, min(55, remaining))
        try:
            payload = with_deadline(
                lambda: ai_post_chat(model, messages, max_tokens, attempt_timeout, use_format=False),
                attempt_timeout + 1,
            )
            content = ai_payload_content(payload, model)
            remember_model(model)
            return content, model
        except AIError as error:
            last = error
            if error.kind == "auth":
                raise
            if error.kind == "rate":
                rate_failures += 1
            elif error.kind in {"response", "timeout", "http"}:
                empty_failures += 1
            print(f"AI {model} failed ({error.kind}): {error}")
            if rate_failures >= 3:
                break
            if empty_failures >= 2 and attempts >= 2:
                break
    if last is None:
        raise AIError("No hay modelos gratis disponibles en OpenRouter.", "model")
    if rate_failures:
        raise AIError(
            f"Los modelos gratis de OpenRouter alcanzaron su límite tras {attempts} intentos.",
            "rate",
        )
    raise AIError(str(last), last.kind)


def _as_int(value):
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return value
    if isinstance(value, float):
        return int(value) if value.is_integer() else None
    if isinstance(value, str) and re.fullmatch(r"[+-]?\d+", value.strip()):
        return int(value.strip())
    return None


def _as_number(value):
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        try:
            return float(value.strip().replace(",", "."))
        except ValueError:
            return None
    return None


def clean_current_plan(plan):
    if not isinstance(plan, list) or not 1 <= len(plan) <= 6:
        raise ValueError("El plan actual no tiene la forma esperada.")
    cleaned = []
    seen_days = set()
    for session in plan:
        if not isinstance(session, dict):
            raise ValueError("Una sesión del plan actual no es válida.")
        day = str(session.get("day") or "").strip()
        name = str(session.get("session") or "").strip()
        items = session.get("items")
        if day not in {"Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"} or day in seen_days:
            raise ValueError("Los días del plan actual no son válidos.")
        if not name or len(name) > 40 or any(ch in name for ch in "\r\n{}") or not isinstance(items, list) or not 1 <= len(items) <= 10:
            raise ValueError(f"La sesión {day} del plan actual no es válida.")
        seen_days.add(day)
        clean_items = []
        seen_lifts = set()
        for item in items:
            if not isinstance(item, dict):
                raise ValueError(f"Un ejercicio de {day} no es válido.")
            lift = str(item.get("lift") or "").strip()
            sets = _as_int(item.get("sets"))
            reps = _as_int(item.get("reps"))
            load = _as_number(item.get("load"))
            if not lift or len(lift) > 60 or any(ch in lift for ch in "\r\n{}") or lift.casefold() in seen_lifts:
                raise ValueError(f"Los ejercicios de {day} no son válidos.")
            if sets is None or not 1 <= sets <= 12:
                raise ValueError(f"Las series de {lift} en {day} no son válidas.")
            if reps is None or not 1 <= reps <= 50:
                raise ValueError(f"Las repeticiones de {lift} en {day} no son válidas.")
            if load is None or not 0 <= load <= 400:
                raise ValueError(f"La carga de {lift} en {day} no es válida.")
            rpe = _as_number(item.get("rpe"))
            step = _as_number(item.get("step"))
            if rpe is not None and not 5 <= rpe <= 10:
                raise ValueError(f"El RPE de {lift} en {day} no es válido.")
            if step is not None and not 0 < step <= 10:
                raise ValueError(f"El paso de carga de {lift} en {day} no es válido.")
            seen_lifts.add(lift.casefold())
            clean_item = {
                "lift": lift,
                "sets": sets,
                "reps": reps,
                "load": round(load * 2) / 2,
            }
            if rpe is not None:
                clean_item["rpe"] = round(rpe * 2) / 2
            if step is not None:
                clean_item["step"] = round(step * 2) / 2
            clean_items.append(clean_item)
        cleaned.append({"day": day, "session": name, "items": clean_items})
    return cleaned


PHASE_ALIASES = {
    "acumulacion": "acumulacion",
    "accumulation": "acumulacion",
    "intensificacion": "intensificacion",
    "intensification": "intensificacion",
    "descarga": "descarga",
    "deload": "descarga",
}


def resolve_phase(value, call=None):
    key = "".join(
        char for char in unicodedata.normalize("NFD", str(value or ""))
        if not unicodedata.combining(char)
    ).strip().lower()
    if key:
        if key not in PHASE_ALIASES:
            raise ValueError("La fase del bloque no es válida.")
        return PHASE_ALIASES[key]
    if isinstance(call, dict):
        verdict = str(call.get("verdict") or "").lower()
        try:
            volume = float(call.get("volume") or 1)
        except (TypeError, ValueError):
            volume = 1.0
        if "deload" in verdict or volume < 0.9:
            return "descarga"
        if volume > 1.02:
            return "intensificacion"
    return "acumulacion"


def validate_ai_block(raw, current, call=None):
    if not isinstance(raw, dict):
        raise ValueError("La IA no devolvió un objeto de plan.")
    focus = sanitize_ai_text(raw.get("focus"), 160)
    sessions = raw.get("sessions")
    if not isinstance(sessions, list):
        raise ValueError("La IA no devolvió sesiones.")
    current_by_day = {session["day"]: session for session in current}
    if len(sessions) != len(current):
        raise ValueError("La IA cambió el número de sesiones.")
    seen_days = set()
    result = []
    for session in sessions:
        if not isinstance(session, dict):
            raise ValueError("Una sesión propuesta no es válida.")
        day = str(session.get("day") or "").strip()
        base = current_by_day.get(day)
        if not base or day in seen_days:
            raise ValueError(f"La IA propuso un día desconocido: {day or 'sin día'}.")
        seen_days.add(day)
        items = session.get("items")
        if not isinstance(items, list):
            raise ValueError(f"La IA no devolvió ejercicios para {day}.")
        by_lift = {}
        for item in items:
            if not isinstance(item, dict):
                raise ValueError(f"Un ejercicio propuesto para {day} no es válido.")
            lift = str(item.get("lift") or "").strip()
            if lift.casefold() in by_lift:
                raise ValueError(f"La IA repitió {lift} en {day}.")
            by_lift[lift.casefold()] = item
        clean_items = []
        for base_item in base["items"]:
            candidate = by_lift.get(base_item["lift"].casefold())
            if candidate is None:
                raise ValueError(f"La IA quitó {base_item['lift']} de {day}.")
            sets = _as_int(candidate.get("sets"))
            reps = _as_int(candidate.get("reps"))
            load = _as_number(candidate.get("load"))
            if sets is None or not 1 <= sets <= 8:
                raise ValueError(f"Las series de {base_item['lift']} quedaron fuera del rango 1 a 8.")
            if reps is None or not 1 <= reps <= 30:
                raise ValueError(f"Las repeticiones de {base_item['lift']} quedaron fuera del rango 1 a 30.")
            if load is None or not 0 <= load <= 400:
                raise ValueError(f"La carga de {base_item['lift']} no es válida.")
            load = round(load * 2) / 2
            old_load = base_item["load"]
            if old_load > 0:
                low = old_load * 0.75
                high = old_load * 1.2
                if not low <= load <= high:
                    raise ValueError(f"La carga de {base_item['lift']} se movió más del 25% en 10 días.")
            elif load > 100:
                raise ValueError(f"La carga de {base_item['lift']} no es válida para peso corporal.")
            old_rpe = base_item.get("rpe")
            rpe = _as_number(candidate.get("rpe"))
            if rpe is None:
                rpe = old_rpe if isinstance(old_rpe, (int, float)) else 8.0
            if not 5.5 <= rpe <= 9.5:
                raise ValueError(f"El RPE de {base_item['lift']} quedó fuera del rango 5.5 a 9.5.")
            rpe = round(rpe * 2) / 2
            if isinstance(old_rpe, (int, float)) and abs(rpe - old_rpe) > 1.0:
                raise ValueError(f"El RPE de {base_item['lift']} se movió más de un punto en 10 días.")
            clean_items.append({
                "lift": base_item["lift"],
                "sets": sets,
                "reps": reps,
                "load": load,
                "rpe": rpe,
            })
        extra = set(by_lift) - {item["lift"].casefold() for item in base["items"]}
        if extra:
            raise ValueError(f"La IA añadió ejercicios no previstos en {day}.")
        result.append({"day": day, "session": base["session"], "items": clean_items})
    if seen_days != set(current_by_day):
        raise ValueError("La IA no cubrió todos los días del bloque.")
    base_total = sum(item["sets"] for session in current for item in session["items"])
    total = sum(item["sets"] for session in result for item in session["items"])
    low = max(12, round(base_total * 0.7))
    high = max(60, round(base_total * 1.3))
    if not low <= total <= high:
        raise ValueError(
            f"El total de series del bloque quedó fuera del rango {low} a {high} "
            f"para un plan base de {base_total}."
        )
    if not focus:
        focus = "Bloque revisado sin cambios de enfoque."
    if re.search(r"\d", focus):
        raise ValueError("El enfoque del bloque no puede incluir cifras, solo una frase breve.")
    return {"focus": focus, "phase": resolve_phase(raw.get("phase"), call), "sessions": result}


def ai_block_prompt(current, metrics, call):
    system = (
        "Eres el entrenador de fuerza y nutrición de Working Set. "
        "Revisas un bloque de 10 días con principios establecidos de entrenamiento de fuerza: "
        "sobrecarga progresiva, doble progresión, autorregulación por RPE, especificidad, "
        "volumen semanal recuperable y descarga planificada. "
        "Usa solo las métricas dadas. No inventes cifras, ejercicios, días ni sesiones. "
        "No cambies los días, los nombres de sesión, los ejercicios ni su orden. "
        "Puedes ajustar series, repeticiones, carga y RPE objetivo. "
        "Series entre 1 y 8. Repeticiones entre 1 y 30. "
        "Carga entre el 75% y el 120% de la actual, en pasos de 0.5 kg. "
        "RPE entre 5.5 y 9.5, en pasos de 0.5, y como máximo un punto distinto del RPE actual. "
        "Progresión: si la semana se completó, la recuperación media es 67% o más y la fuerza sube, "
        "sube la carga de los básicos un paso, 2.5 kg en pierna y 1 kg en torso, o añade una repetición. "
        "Si la recuperación es menor que 60%, la adherencia es baja o la fuerza baja, "
        "mantén o reduce series y carga, y no subas carga. "
        "Mantén dos exposiciones por patrón y un volumen semanal recuperable. "
        "Puedes mover el total de series entre el 70% y el 130% del plan actual, "
        "sin bajar ninguna serie de 1 ni subirla de 8. "
        "La fase debe ser acumulacion, intensificacion o descarga. "
        "Usa descarga si la recuperación es baja o si las fases recientes muestran tres bloques sin descarga. "
        "En descarga baja el volumen cerca de un cuarto y mantén las cargas. "
        "El campo focus es una sola frase en español, máximo 140 caracteres, sin dígitos, sin emojis y sin markdown. "
        "Devuelve solo un objeto JSON válido, sin texto alrededor, con esta forma exacta: "
        "{\"focus\":\"frase corta\",\"phase\":\"acumulacion\",\"sessions\":[{\"day\":\"Mon\","
        "\"items\":[{\"lift\":\"Back squat\",\"sets\":4,\"reps\":5,\"load\":105,\"rpe\":8}]}]}."
    )
    user = json.dumps({
        "plan_actual": current,
        "metricas": metrics,
        "llamada_semanal": call,
        "principios": {
            "progresion": "doble progresion: series y repeticiones completadas a RPE objetivo antes de subir carga",
            "volumen": "dos exposiciones por patron y total recuperable",
            "autorregulacion": "RPE objetivo con repeticiones en reserva",
            "descarga": "mantener carga y bajar volumen cuando la recuperacion cae",
        },
        "reglas": {
            "dias": [session["day"] for session in current],
            "series_totales": "entre 70% y 130% del total actual",
            "carga": "75% a 120% de la carga actual",
            "rpe": "5.5 a 9.5, maximo un punto de cambio",
            "fase": "acumulacion, intensificacion o descarga",
            "focus": "maximo 140 caracteres en español",
        },
    }, ensure_ascii=False)
    return [{"role": "system", "content": system}, {"role": "user", "content": user}]


def ai_summary_prompt(stats):
    system = (
        "Eres el entrenador de Working Set. Escribes un resumen semanal breve en español. "
        "Usa solo las cifras del objeto stats. No inventes cifras nuevas. "
        "Si una cifra no está en stats, no la escribas. "
        "Escribe 2 o 3 frases, directas, sin emojis, sin markdown, sin em dashes. "
        "Menciona el cumplimiento, la adherencia y una sola prioridad para la próxima semana. "
        "Devuelve solo un objeto JSON con esta forma: {\"note\":\"texto\"}."
    )
    user = json.dumps({"stats": stats}, ensure_ascii=False)
    return [{"role": "system", "content": system}, {"role": "user", "content": user}]


def validate_summary_note(raw, stats):
    if not isinstance(raw, dict):
        raise ValueError("La IA no devolvió una nota.")
    note = sanitize_ai_text(raw.get("note"), 700)
    if len(note) < 30:
        raise ValueError("La nota de la IA fue demasiado corta.")
    allowed = {
        number.replace(",", ".")
        for number in re.findall(r"\d+(?:[.,]\d+)?", json.dumps(stats, ensure_ascii=False))
    }
    sentences = [part.strip() for part in re.split(r"(?<=[.!?])\s+", note) if part.strip()]
    kept = []
    for sentence in sentences:
        numbers = re.findall(r"\d+(?:[.,]\d+)?", sentence)
        if all(number.replace(",", ".") in allowed for number in numbers):
            kept.append(sentence)
    if not kept:
        raise ValueError("La nota incluyó cifras que no están en tus datos. Vuelve a intentarlo.")
    return {
        "note": " ".join(kept),
        "trimmed": len(kept) < len(sentences),
    }


LOCAL_BLOCK_MODEL = "Ajuste local"
LOCAL_SUMMARY_MODEL = "Resumen local"


def local_block(current, call):
    """A deterministic block used when every free model is unavailable."""
    plan = json.loads(json.dumps(current))
    if not isinstance(call, dict):
        call = {}
    try:
        volume = float(call.get("volume") or 1)
    except (TypeError, ValueError):
        volume = 1.0
    volume = max(0.7, min(1.15, volume))
    items = [item for session in plan for item in session["items"]]
    total = sum(item["sets"] for item in items)
    target = max(8, round(total * volume))
    if target < total:
        diff = total - target
        pool = sorted(items, key=lambda item: -item["sets"])
        while diff > 0:
            changed = False
            for item in pool:
                if diff <= 0:
                    break
                if item["sets"] > 1:
                    item["sets"] -= 1
                    diff -= 1
                    changed = True
            if not changed:
                break
    elif target > total:
        diff = target - total
        pool = sorted(items, key=lambda item: item["sets"])
        while diff > 0:
            changed = False
            for item in pool:
                if diff <= 0:
                    break
                if item["sets"] < 8:
                    item["sets"] += 1
                    diff -= 1
                    changed = True
            if not changed:
                break
    verdict = str(call.get("verdict") or "").lower()
    if volume < 0.95 or "deload" in verdict:
        focus = "Baja un poco el volumen y vuelve a pedir la revisión cuando la IA esté disponible."
    elif volume > 1.02 or "add" in verdict:
        focus = "Sube un poco el volumen y vuelve a pedir la revisión cuando la IA esté disponible."
    else:
        focus = "Mantén el bloque actual y vuelve a pedir la revisión cuando la IA esté disponible."
    return {
        "focus": focus,
        "phase": resolve_phase(None, call),
        "sessions": plan,
        "model": LOCAL_BLOCK_MODEL,
        "local": True,
        "trimmed": False,
    }


def local_summary(stats):
    def whole(key):
        value = stats.get(key)
        return value if isinstance(value, int) and not isinstance(value, bool) else None

    sentences = []
    logged = whole("sesiones_registradas")
    planned = whole("sesiones_planificadas")
    window = whole("ventana_dias")
    if logged is not None and planned:
        if window:
            sentences.append(f"Registraste {logged} de {planned} sesiones en {window} días.")
        else:
            sentences.append(f"Registraste {logged} de {planned} sesiones.")
    hits = whole("dias_proteina_objetivo")
    meal_days = whole("dias_con_comida")
    if hits is not None and meal_days:
        sentences.append(f"La proteína llegó a {hits} de {meal_days} días con comidas.")
    recovery = whole("recuperacion_promedio")
    if recovery is not None:
        sentences.append(f"La recuperación media fue {recovery}%.")
    sentences.append("La IA no respondió, así que esta nota usa solo tus cifras.")
    sentences.append("Mantén el plan y vuelve a pedir la nota más tarde.")
    note = " ".join(sentences)
    try:
        result = validate_summary_note({"note": note}, stats)
    except ValueError:
        result = {
            "note": "La IA no respondió. Tus cifras siguen arriba y el bloque no cambió. Vuelve a pedir la nota más tarde.",
            "trimmed": False,
        }
        try:
            result = validate_summary_note({"note": result["note"]}, stats)
        except ValueError:
            pass
    return {
        "note": result["note"],
        "trimmed": result.get("trimmed", False),
        "model": LOCAL_SUMMARY_MODEL,
        "local": True,
    }


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        super().end_headers()

    def send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_json_body(self, limit=120000):
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError as error:
            raise ValueError("La petición no tiene un tamaño válido.") from error
        if length <= 0 or length > limit:
            raise ValueError("La petición está vacía o es demasiado grande.")
        raw = self.rfile.read(length)
        try:
            payload = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, ValueError) as error:
            raise ValueError("La petición no es JSON válido.") from error
        if not isinstance(payload, dict):
            raise ValueError("La petición no tiene la forma esperada.")
        return payload

    def handle_ai_block(self):
        if not ai_configured():
            self.send_json(503, {"error": "Falta OPENROUTER_API_KEY en .env."})
            return
        try:
            body = self.read_json_body()
            current = clean_current_plan(body.get("plan"))
            metrics = body.get("metrics")
            call = body.get("call")
            if not isinstance(metrics, dict):
                raise ValueError("Faltan las métricas para la revisión.")
            if len(json.dumps(metrics, ensure_ascii=False)) > 24000:
                raise ValueError("Las métricas enviadas son demasiado grandes.")
            if not isinstance(call, dict):
                call = {}
            messages = ai_block_prompt(current, metrics, call)
            try:
                try:
                    content, model = ai_chat(messages)
                    try:
                        result = validate_ai_block(extract_model_json(content), current, call)
                    except ValueError as first_error:
                        repair = messages + [
                            {"role": "assistant", "content": content[:7000]},
                            {"role": "user", "content": (
                                f"Tu respuesta no pasó la validación: {first_error}. "
                                "Devuelve solo el JSON corregido. Mantén los mismos días y ejercicios."
                            )},
                        ]
                        content, model = ai_chat(repair)
                        try:
                            result = validate_ai_block(extract_model_json(content), current, call)
                        except ValueError as second_error:
                            raise AIError(
                                f"La IA no devolvió un bloque válido. {second_error}",
                                "response",
                            ) from second_error
                except AIError as error:
                    if not AI_LOCAL_FALLBACK or error.kind == "auth":
                        raise
                    result = local_block(current, call)
                    self.send_json(200, {
                        "plan": result["sessions"],
                        "focus": result["focus"],
                        "phase": result["phase"],
                        "model": result["model"],
                        "local": True,
                        "reason": str(error),
                    })
                    return
                self.send_json(200, {
                    "plan": result["sessions"],
                    "focus": result["focus"],
                    "phase": result["phase"],
                    "model": model,
                })
            except AIError as error:
                raise
        except ValueError as error:
            self.send_json(400, {"error": str(error)})
        except RuntimeError as error:
            self.send_json(502, {"error": str(error)})

    def handle_ai_summary(self):
        if not ai_configured():
            self.send_json(503, {"error": "Falta OPENROUTER_API_KEY en .env."})
            return
        try:
            body = self.read_json_body(limit=60000)
            stats = body.get("stats")
            if not isinstance(stats, dict):
                raise ValueError("Faltan los datos de la semana.")
            if len(json.dumps(stats, ensure_ascii=False)) > 16000:
                raise ValueError("Los datos de la semana son demasiado grandes.")
            messages = ai_summary_prompt(stats)
            try:
                try:
                    content, model = ai_chat(messages, max_tokens=2000)
                    try:
                        result = validate_summary_note(extract_model_json(content), stats)
                    except ValueError as first_error:
                        repair = messages + [
                            {"role": "assistant", "content": content[:5000]},
                            {"role": "user", "content": (
                                f"Tu nota no pasó la validación: {first_error}. "
                                "Devuelve solo el JSON con una nota que use únicamente cifras de stats."
                            )},
                        ]
                        content, model = ai_chat(repair, max_tokens=2000)
                        try:
                            result = validate_summary_note(extract_model_json(content), stats)
                        except ValueError as second_error:
                            raise AIError(
                                f"La IA no devolvió una nota válida. {second_error}",
                                "response",
                            ) from second_error
                except AIError as error:
                    if not AI_LOCAL_FALLBACK or error.kind == "auth":
                        raise
                    result = local_summary(stats)
                    self.send_json(200, {
                        "note": result["note"],
                        "trimmed": result["trimmed"],
                        "model": result["model"],
                        "local": True,
                        "reason": str(error),
                    })
                    return
                self.send_json(200, {
                    "note": result["note"],
                    "trimmed": result["trimmed"],
                    "model": model,
                })
            except AIError as error:
                raise
        except ValueError as error:
            self.send_json(400, {"error": str(error)})
        except RuntimeError as error:
            self.send_json(502, {"error": str(error)})

    def send_redirect(self, location):
        self.send_response(302)
        self.send_header("Location", location)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def redirect_error(self, message):
        self.send_redirect(APP_URL + "/?" + urlencode({"whoop": "error", "message": message}))

    def do_GET(self):
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        query = parse_qs(parsed.query)
        if path.startswith("/api/whoop/"):
            self.handle_whoop_get(path, query)
            return
        if path == "/api/ai/status":
            self.send_json(200, ai_status_payload())
            return
        if any(part.startswith(".") for part in path.split("/") if part):
            self.send_error(404, "Not found")
            return
        if path == "/":
            path = "/index.html"
        extension = os.path.splitext(path)[1].lower()
        if extension not in ALLOWED_EXTENSIONS:
            self.send_error(404, "Not found")
            return
        self.path = path
        super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/ai/block":
            self.handle_ai_block()
            return
        if parsed.path == "/api/ai/summary":
            self.handle_ai_summary()
            return
        if parsed.path == "/api/whoop/disconnect":
            for path in (TOKENS_FILE, DAYS_FILE):
                try:
                    path.unlink()
                except FileNotFoundError:
                    pass
                except OSError as error:
                    self.send_json(500, {"error": f"Could not remove {path.name}. {error}"})
                    return
            self.send_json(200, {"ok": True})
            return
        self.send_json(404, {"error": "Not found."})

    def handle_whoop_get(self, path, query):
        if path == "/api/whoop/status":
            self.send_json(200, status_payload())
            return

        if path == "/api/whoop/login":
            if not configured():
                self.redirect_error("Whoop client keys are missing. Add WHOOP_CLIENT_ID and WHOOP_CLIENT_SECRET to .env.")
                return
            state = secrets.token_urlsafe(24)
            PENDING_STATES[state] = time.time() + 600
            self.send_redirect(authorize_url(state))
            return

        if path == "/api/whoop/callback":
            if "error" in query:
                detail = (query.get("error_description") or query.get("error") or ["Whoop refused the login."])[0]
                self.redirect_error(detail)
                return
            state = (query.get("state") or [""])[0]
            code = (query.get("code") or [""])[0]
            expiry = PENDING_STATES.pop(state, 0)
            if not expiry or expiry < time.time():
                self.redirect_error("The login state expired. Start Connect again.")
                return
            if not code:
                self.redirect_error("Whoop did not return a code. Start Connect again.")
                return
            if not configured():
                self.redirect_error("Whoop client keys are missing. Add them to .env and restart the relay.")
                return
            try:
                payload = token_request({
                    "grant_type": "authorization_code",
                    "code": code,
                    "redirect_uri": REDIRECT_URI,
                    "client_id": CLIENT_ID,
                    "client_secret": CLIENT_SECRET,
                })
                store_token_response(payload)
                try:
                    sync_days()
                except RuntimeError:
                    pass
            except RuntimeError as error:
                self.redirect_error(str(error))
                return
            self.send_redirect(APP_URL + "/?whoop=connected")
            return

        if path == "/api/whoop/data":
            if not load_tokens():
                self.send_json(401, {"error": "Whoop is not connected."})
                return
            force = (query.get("refresh") or [""])[0] in {"1", "true", "yes"}
            cache = load_cache()
            fresh = False
            if cache and cache.get("lastSync"):
                try:
                    stamp = datetime.fromisoformat(cache["lastSync"].replace("Z", "+00:00")).timestamp()
                    fresh = time.time() - stamp < 600
                except ValueError:
                    fresh = False
            if force or not fresh:
                try:
                    cache = sync_days()
                except RuntimeError as error:
                    self.send_json(502, {"error": str(error)})
                    return
            self.send_json(200, {
                "lastSync": cache.get("lastSync"),
                "days": cache.get("days") or [],
                "workouts": cache.get("workouts") or [],
                "profile": cache.get("profile"),
            })
            return

        self.send_json(404, {"error": "Not found."})

    def log_message(self, format, *args):
        parsed = urlparse(self.path)
        print(f"{self.address_string()} {self.command} {parsed.path}")


def main():
    ensure_store()
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    tls_server = None
    if CERT_FILE.exists() and KEY_FILE.exists():
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.load_cert_chain(CERT_FILE, KEY_FILE)
        tls_server = ThreadingHTTPServer((HOST, TLS_PORT), Handler)
        tls_server.socket = context.wrap_socket(tls_server.socket, server_side=True)
        threading.Thread(target=tls_server.serve_forever, daemon=True).start()
        print(f"Whoop callback listening at https://{HOST}:{TLS_PORT}/api/whoop/callback")
    elif REDIRECT_URI.startswith("https://"):
        print("Redirect URI is https but .cert/server.crt and server.key are missing.")
        print("Run ./make-cert.sh, or set WHOOP_REDIRECT_URI back to http.")
    print(f"Working Set running at http://{HOST}:{PORT}")
    print(f"Whoop redirect URI: {REDIRECT_URI}")
    if configured():
        print("Whoop keys found. Open Whoop sync in the top bar to connect.")
    else:
        print("Whoop keys missing. Copy .env.example to .env and add your client id and secret.")
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        server.server_close()
        if tls_server:
            tls_server.shutdown()
            tls_server.server_close()


if __name__ == "__main__":
    main()
