#!/usr/bin/env python3
"""Unified automated updater for GitHub Star Pulse.

Supports two data pipelines via the official GitHub REST Search API:
1. Radar (`data/radar.json`, 3 requests/day):
   - 7-day rising stars (`d7`), 30-day breakout repos (`d30`), 90-day high-potential repos (`d90`).
   - Computes age, daily star velocity (`starsPerDay`), and day-over-day rank/star deltas.
2. History (`data/meta.json` + 9 `data/*.json` boards, 9 requests/week):
   - Top 100 overall + Top 50 across 8 languages.
   - Tracks renames/transfers via immutable GitHub numeric repo IDs and applies Glitch Guard.

Usage:
  python3 scripts/update_data.py --scope auto     # Daily radar + weekly history (Mondays or >=7d stale)
  python3 scripts/update_data.py --scope radar    # Radar only (3 API requests)
  python3 scripts/update_data.py --scope history  # History boards only (9 API requests)
  python3 scripts/update_data.py --scope all      # Both history and radar (12 API requests)
  python3 scripts/update_data.py --dry-run        # Validate without writing files
"""

from __future__ import annotations

import argparse
import datetime
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
OVERRIDES_PATH = ROOT / "scripts" / "overrides.json"
RADAR_PATH = DATA_DIR / "radar.json"

BOARDS = [
    ("all",        "stars:>50000",                    100, "all.json"),
    ("Python",     "language:Python stars:>10000",     50, "Python.json"),
    ("JavaScript", "language:JavaScript stars:>10000", 50, "JavaScript.json"),
    ("TypeScript", "language:TypeScript stars:>10000", 50, "TypeScript.json"),
    ("Go",         "language:Go stars:>10000",         50, "Go.json"),
    ("Rust",       "language:Rust stars:>8000",        50, "Rust.json"),
    ("Java",       "language:Java stars:>10000",       50, "Java.json"),
    ("C++",        "language:C++ stars:>10000",        50, "cpp.json"),
    ("C",          "language:C stars:>8000",           50, "C.json"),
]

# (window_key, days, min_stars_query, limit, min_valid_items)
RADAR_WINDOWS = [
    ("d7",  7,  30,  50, 15),
    ("d30", 30, 100, 50, 25),
    ("d90", 90, 300, 50, 30),
]


def load_overrides() -> tuple[dict[str, str], dict[str, list]]:
    if not OVERRIDES_PATH.exists():
        return {}, {}
    raw = json.loads(OVERRIDES_PATH.read_text(encoding="utf-8"))
    return raw.get("aliases", {}), raw.get("categories", {})


def classify(
    fn: str,
    lang: str,
    desc: str,
    cat_overrides: dict[str, list],
    topics: list[str] | None = None,
) -> tuple[str, int]:
    if fn in cat_overrides:
        c, code = cat_overrides[fn]
        return str(c), int(code)

    fl = fn.lower()
    dl = (desc or "").lower()
    ll = (lang or "").lower()
    tl = {t.lower() for t in (topics or [])}

    if "996.icu" in fl or (ll == "" and ("license" in dl or "manifesto" in dl)):
        return ("other", 0)

    is_curated_list = (
        "awesome" in fl
        or "awesome" in tl
        or "awesome-list" in tl
        or "curated-list" in tl
        or "a curated list" in dl
        or "curated list of" in dl
        or "collective list of" in dl
        or "a list of free" in dl
        or "awesome list" in dl
    )
    if is_curated_list:
        if any(
            k in fl or k in dl or k in tl
            for k in (
                "llm", "llms", "chatgpt", "ai-", "ai tools", "claude",
                "agent", "agents", "ai-agent", "prompt", "mcp", "deepseek",
                "machine-learning", "deep-learning", "generative-ai",
            )
        ):
            return ("ai", 0)
        return ("awesome", 0)

    ai_desc_keys = (
        "ai agent", "coding agent", "agentic", "llm ", "large language model",
        "deep learning", "machine learning", "diffusion model", "neural network",
        "claude code", "agent skills", "agent harness", "gpt-4", "chatgpt",
        "rag pipeline", "ai assistant", "ai workflow", "computer vision",
        "natural language processing", "speech recognition", "text-to-speech",
        "voice cloning", "inference engine", "model context protocol",
        "multimodal", "vibe coding", "ai-powered", "autonomous agent",
        "reasoning model", "transformer", "fine-tuning", "embedding model",
    )
    ai_name_keys = (
        "llm", "gpt", "claude", "deepseek", "agent", "ollama", "langchain",
        "diffusion", "whisper", "gemini", "openai", "anthropic", "copilot",
        "mcp", "tensor", "torch", "claw", "vllm", "comfy", "qwen",
    )
    ai_topic_keys = {
        "ai", "ai-agent", "ai-agents", "agent", "agents", "agentic",
        "llm", "llms", "large-language-models", "computer-use", "computer-use-agent",
        "mcp", "model-context-protocol", "rag", "deep-learning",
        "machine-learning", "generative-ai", "openai", "anthropic",
        "gemini", "deepseek", "ollama", "diffusion", "tts", "asr",
        "voice-cloning", "coding-agent", "agent-skills", "vlm",
    }
    if (
        any(k in dl for k in ai_desc_keys)
        or any(k in fl for k in ai_name_keys)
        or bool(tl & ai_topic_keys)
    ):
        is_non_code = (
            "prompt" in fl
            or "skill" in fl
            or "papers" in fl
            or "survey" in fl
            or bool(tl & {"prompts", "prompt-engineering", "paper-list", "papers"})
        )
        return ("ai", 0 if is_non_code else 1)

    learning_desc_keys = (
        "interview", "study plan", "roadmap", "programming books", "tutorials",
        "algorithms implemented", "style guide", "best practices", "book series",
        "self-taught education", "leetcode", "面试", "算法教程", "从新手到大师",
        "design patterns", "learn from scratch", "cheat sheet", "cheatsheet", "课程", "教程",
        "handbook", "textbook", "notes for", "learning path",
    )
    learning_topic_keys = {
        "interview", "interview-preparation", "roadmap", "tutorial", "tutorials",
        "books", "free-books", "cheatsheet", "cheat-sheet", "study-plan",
        "leetcode", "learning", "course", "education", "documentation",
    }
    if any(k in dl for k in learning_desc_keys) or bool(tl & learning_topic_keys):
        return ("learning", 0)

    frontend_desc_keys = (
        "ui library", "user interfaces", "react framework", "css framework",
        "component library", "frontend", "front-end", "javascript library",
        "html, css", "3d library", "charting", "whiteboard", "desktop app",
        "admin template", "design system", "react components", "tailwind",
        "web framework", "canvas", "rich text editor",
    )
    frontend_topic_keys = {
        "react", "nextjs", "vue", "svelte", "tailwindcss", "ui", "ui-components",
        "frontend", "design-system", "component-library", "shadcn", "css",
        "electron", "tauri", "flutter", "webgl", "threejs",
    }
    if (
        ll in ("css", "scss", "vue", "svelte", "dart", "astro")
        or any(k in dl for k in frontend_desc_keys)
        or bool(tl & frontend_topic_keys)
    ):
        return ("frontend", 1)

    return ("devinfra", 1)


def github_search(query: str, per_page: int, token: str | None) -> list[dict]:
    params = urllib.parse.urlencode({
        "q": query,
        "sort": "stars",
        "order": "desc",
        "per_page": str(per_page),
    })
    url = f"https://api.github.com/search/repositories?{params}"
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "github-star-pulse-updater/1.0",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"

    for attempt in range(3):
        req = urllib.request.Request(url, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
                return payload.get("items", [])
        except urllib.error.HTTPError as e:
            if e.code in (403, 429, 502, 503) and attempt < 2:
                wait = 6 * (attempt + 1)
                print(f"  HTTP {e.code} for '{query}', retrying in {wait}s...", file=sys.stderr)
                time.sleep(wait)
                continue
            raise
        except Exception:
            if attempt < 2:
                time.sleep(4)
                continue
            raise
    return []


def trim_desc(desc: str | None, max_len: int = 105) -> str:
    s = (desc or "").strip().replace("\r", " ").replace("\n", " ")
    s = " ".join(s.split())
    if len(s) > max_len:
        return s[: max_len - 3] + "..."
    return s


def parse_iso_utc(ts: str) -> datetime.datetime:
    if ts.endswith("Z"):
        ts = ts[:-1] + "+00:00"
    return datetime.datetime.fromisoformat(ts).astimezone(datetime.timezone.utc)


def update_history(
    token: str | None,
    aliases: dict[str, str],
    cat_overrides: dict[str, list],
    dry_run: bool,
) -> int:
    meta_path = DATA_DIR / "meta.json"
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    months: list[list[str]] = meta["months"]
    repos: list[list] = meta["repos"]
    gh_ids: dict[str, int] = meta.setdefault("ghIds", {})

    fn_to_rid: dict[str, int] = {r[0].lower(): rid for rid, r in enumerate(repos)}

    board_frames: dict[str, list] = {}
    for bk, _, _, fname in BOARDS:
        board_frames[bk] = json.loads((DATA_DIR / fname).read_text(encoding="utf-8"))

    print("=== Updating Historical Rankings (9 boards) ===")
    fetched: dict[str, list[dict]] = {}
    for bk, query, limit, _ in BOARDS:
        items = github_search(query, limit, token)
        top_label = f"{items[0]['full_name']} {items[0]['stargazers_count']:,}" if items else "-"
        print(f"  Fetched {bk:11s}: {len(items):3d} repos (top={top_label})")
        fetched[bk] = items[:limit]
        time.sleep(0.8)

    # Glitch Guard: validate completeness & continuity
    if len(fetched["all"]) < 95:
        print(f"ABORT history: 'all' returned only {len(fetched['all'])} repos (< 95).", file=sys.stderr)
        return 1
    for bk, _, limit, _ in BOARDS[1:]:
        if len(fetched[bk]) < int(limit * 0.9):
            print(f"ABORT history: '{bk}' returned only {len(fetched[bk])} repos.", file=sys.stderr)
            return 1

    prev_all_rows = board_frames["all"][-1][1]
    prev_top1 = prev_all_rows[0][1]
    prev_top10 = sum(r[1] for r in prev_all_rows[:10])
    new_top1 = fetched["all"][0]["stargazers_count"]
    new_top10 = sum(it["stargazers_count"] for it in fetched["all"][:10])
    if new_top1 < prev_top1 * 0.97 or new_top10 < prev_top10 * 0.97:
        print(
            f"ABORT history: Glitch guard triggered! top1 {prev_top1:,}->{new_top1:,}, "
            f"top10 {prev_top10:,}->{new_top10:,}",
            file=sys.stderr,
        )
        return 1

    today = datetime.datetime.now(datetime.timezone.utc).date()
    today_ym = today.strftime("%Y-%m")
    today_dt = today.isoformat()

    is_same_month = bool(months and months[-1][0] == today_ym)
    if is_same_month:
        target_mi = len(months) - 1
        months[target_mi][1] = today_dt
        print(f"  Updating existing month {today_ym} -> {today_dt}")
    else:
        target_mi = len(months)
        months.append([today_ym, today_dt])
        print(f"  Appending new month {today_ym} ({today_dt})")

    def resolve_repo(it: dict) -> int:
        gid = str(it["id"])
        raw_fn = it["full_name"]
        canon_fn = aliases.get(raw_fn, raw_fn)
        lang = it.get("language") or ""
        desc = trim_desc(it.get("description"), 105)
        topics = it.get("topics") or []

        rid = gh_ids.get(gid)
        if rid is None:
            rid = fn_to_rid.get(canon_fn.lower())
        if rid is None:
            rid = fn_to_rid.get(raw_fn.lower())

        if rid is not None:
            old_fn = repos[rid][0]
            if old_fn.lower() != canon_fn.lower():
                print(f"  Detected rename via ID {gid}: {old_fn} -> {canon_fn}")
                fn_to_rid.pop(old_fn.lower(), None)
                repos[rid][0] = canon_fn
                fn_to_rid[canon_fn.lower()] = rid
            if lang:
                repos[rid][1] = lang
            if desc:
                repos[rid][4] = desc
            if canon_fn in cat_overrides:
                c, code = cat_overrides[canon_fn]
                repos[rid][2] = str(c)
                repos[rid][3] = int(code)
            gh_ids[gid] = rid
            return rid

        cat, is_code = classify(canon_fn, lang, desc, cat_overrides, topics)
        rid = len(repos)
        repos.append([canon_fn, lang, cat, is_code, desc])
        fn_to_rid[canon_fn.lower()] = rid
        gh_ids[gid] = rid
        return rid

    new_board_stars: dict[str, list[tuple[int, int]]] = {}
    for bk, _, limit, _ in BOARDS:
        seen_m: dict[int, int] = {}
        for it in fetched[bk]:
            rid = resolve_repo(it)
            stars = int(it["stargazers_count"])
            if rid not in seen_m or stars > seen_m[rid]:
                seen_m[rid] = stars
        new_board_stars[bk] = sorted(seen_m.items(), key=lambda kv: -kv[1])[:limit]

    prev_mi = target_mi - 1
    prev_cross: dict[int, int] = {}
    if prev_mi >= 0:
        for frames in board_frames.values():
            for mi, rows in frames:
                if mi == prev_mi:
                    for r in rows:
                        rid, s = r[0], r[1]
                        if rid not in prev_cross or s > prev_cross[rid]:
                            prev_cross[rid] = s

    for bk, _, _, _ in BOARDS:
        frames = board_frames[bk]
        ranked = new_board_stars[bk]

        if is_same_month and frames and frames[-1][0] == target_mi:
            prev_frame = frames[-2] if len(frames) >= 2 else None
        else:
            prev_frame = frames[-1] if frames else None

        if prev_frame is None:
            new_rows = [[rid, s, 0, 0] for rid, s in ranked]
        else:
            p_mi, p_rows = prev_frame
            d0 = datetime.date.fromisoformat(months[p_mi][1])
            d1 = datetime.date.fromisoformat(today_dt)
            days = max(15, (d1 - d0).days)
            scale = 30.4375 / days
            p_same = {r[0]: r[1] for r in p_rows}
            p_cutoff = p_rows[-1][1] if p_rows else 0

            new_rows = []
            for rid, s in ranked:
                ps = p_same.get(rid)
                if ps is None and p_mi == prev_mi:
                    ps = prev_cross.get(rid)
                if ps is not None:
                    gain = max(0, int(round((s - ps) * scale)))
                    surge = 0
                else:
                    gain = max(0, int(round((s - p_cutoff) * scale)))
                    surge = 1 if gain >= 1500 else 0
                new_rows.append([rid, s, gain, surge])

        if is_same_month and frames and frames[-1][0] == target_mi:
            frames[-1] = [target_mi, new_rows]
        else:
            frames.append([target_mi, new_rows])

    meta["updatedAt"] = today_dt

    if dry_run:
        print(f"  DRY RUN history OK: {len(repos)} repos, {len(gh_ids)} numeric IDs, latest={today_ym} ({today_dt}).")
        return 0

    meta_path.write_text(json.dumps(meta, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for bk, _, _, fname in BOARDS:
        (DATA_DIR / fname).write_text(
            json.dumps(board_frames[bk], ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
    print(f"  Saved history boards ({len(repos)} repos, {len(gh_ids)} numeric IDs tracked).")
    return 0


def update_radar(
    token: str | None,
    aliases: dict[str, str],
    cat_overrides: dict[str, list],
    dry_run: bool,
) -> int:
    now_utc = datetime.datetime.now(datetime.timezone.utc)
    today = now_utc.date()
    today_dt = today.isoformat()
    updated_iso = now_utc.strftime("%Y-%m-%dT%H:%M:%SZ")

    existing: dict = {}
    if RADAR_PATH.exists():
        try:
            existing = json.loads(RADAR_PATH.read_text(encoding="utf-8"))
        except Exception:
            existing = {}

    # Preserve previous distinct day's baseline so multiple same-day runs stay idempotent
    prev_baseline: dict = {}
    if existing:
        if existing.get("snapshotDate") == today_dt:
            prev_baseline = existing.get("prevBaseline") or {}
        elif existing.get("snapshotDate"):
            stars_map: dict[str, int] = {}
            ranks_map: dict[str, dict[str, int]] = {}
            for wk, wdata in (existing.get("windows") or {}).items():
                w_ranks: dict[str, int] = {}
                for idx, item in enumerate(wdata.get("items") or [], 1):
                    gid = str(item["id"])
                    w_ranks[gid] = idx
                    s = int(item["stars"])
                    if gid not in stars_map or s > stars_map[gid]:
                        stars_map[gid] = s
                ranks_map[wk] = w_ranks
            prev_baseline = {
                "date": existing["snapshotDate"],
                "stars": stars_map,
                "ranks": ranks_map,
            }

    prev_date_str = prev_baseline.get("date")
    prev_stars_map: dict[str, int] = prev_baseline.get("stars") or {}
    prev_ranks_by_win: dict[str, dict[str, int]] = prev_baseline.get("ranks") or {}
    days_gap = 1
    if prev_date_str:
        try:
            days_gap = max(1, (today - datetime.date.fromisoformat(prev_date_str)).days)
        except ValueError:
            prev_date_str = None

    print("=== Updating Rising Stars Radar (3 windows) ===")
    windows_out: dict[str, dict] = {}
    for wk, days, min_stars, limit, min_valid in RADAR_WINDOWS:
        since_date = (today - datetime.timedelta(days=days)).isoformat()
        query = f"created:>={since_date} stars:>{min_stars} archived:false"
        raw_items = github_search(query, limit, token)
        top_label = f"{raw_items[0]['full_name']} {raw_items[0]['stargazers_count']:,}" if raw_items else "-"
        print(f"  Fetched {wk:4s} (>={since_date}): {len(raw_items):2d} repos (top={top_label})")
        if len(raw_items) < min_valid:
            print(
                f"ABORT radar: window '{wk}' returned only {len(raw_items)} repos (< {min_valid}).",
                file=sys.stderr,
            )
            return 1

        prev_w_ranks = prev_ranks_by_win.get(wk) or {}
        dedup: list[dict] = []
        seen_ids: set[int] = set()
        for it in raw_items:
            gid_int = int(it["id"])
            if gid_int in seen_ids:
                continue
            seen_ids.add(gid_int)

            raw_fn = it["full_name"]
            fn = aliases.get(raw_fn, raw_fn)
            lang = it.get("language") or ""
            desc = trim_desc(it.get("description"), 150)
            topics = [str(t) for t in (it.get("topics") or [])[:4]]
            cat, is_code = classify(fn, lang, desc, cat_overrides, it.get("topics") or [])

            stars = int(it["stargazers_count"])
            forks = int(it.get("forks_count") or 0)
            created_dt = parse_iso_utc(it["created_at"])
            age_hours = max(24.0, (now_utc - created_dt).total_seconds() / 3600.0)
            age_days = max(1, int(round((now_utc - created_dt).total_seconds() / 86400.0)))
            stars_per_day = int(round(stars / (age_hours / 24.0)))

            lic_obj = it.get("license") or {}
            lic = lic_obj.get("spdx_id") or ""
            if lic == "NOASSERTION":
                lic = ""

            rank = len(dedup) + 1
            gid_str = str(gid_int)

            delta1d = None
            if prev_date_str and gid_str in prev_stars_map:
                delta1d = max(0, int(round((stars - prev_stars_map[gid_str]) / days_gap)))

            rank_delta = None
            is_new = False
            if prev_date_str and prev_w_ranks:
                if gid_str in prev_w_ranks:
                    rank_delta = prev_w_ranks[gid_str] - rank
                else:
                    is_new = True

            dedup.append({
                "id": gid_int,
                "fn": fn,
                "stars": stars,
                "forks": forks,
                "lang": lang,
                "cat": cat,
                "isCode": is_code,
                "desc": desc,
                "createdAt": created_dt.date().isoformat(),
                "ageDays": age_days,
                "starsPerDay": stars_per_day,
                "topics": topics,
                "license": lic,
                "delta1d": delta1d,
                "rankDelta": rank_delta,
                "isNew": is_new,
            })
            if len(dedup) >= limit:
                break

        windows_out[wk] = {
            "days": days,
            "since": since_date,
            "minStars": min_stars,
            "items": dedup,
        }
        time.sleep(0.8)

    payload = {
        "updatedAt": updated_iso,
        "snapshotDate": today_dt,
        "prevDate": prev_date_str,
        "windows": windows_out,
        "prevBaseline": prev_baseline,
    }

    if dry_run:
        counts = ", ".join(f"{wk}={len(w['items'])}" for wk, w in windows_out.items())
        print(f"  DRY RUN radar OK: {counts}, updatedAt={updated_iso}.")
        return 0

    RADAR_PATH.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    counts = ", ".join(f"{wk}={len(w['items'])}" for wk, w in windows_out.items())
    print(f"  Saved data/radar.json ({counts}, updatedAt={updated_iso}).")
    return 0


def should_run_history_auto() -> bool:
    now_utc = datetime.datetime.now(datetime.timezone.utc)
    if now_utc.weekday() == 0:  # Monday UTC
        return True
    meta_path = DATA_DIR / "meta.json"
    if not meta_path.exists():
        return True
    try:
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        last_dt = datetime.date.fromisoformat(meta["updatedAt"])
        return (now_utc.date() - last_dt).days >= 7
    except Exception:
        return True


def main() -> int:
    parser = argparse.ArgumentParser(description="Update GitHub Star Pulse datasets.")
    parser.add_argument(
        "--scope",
        choices=("auto", "all", "radar", "history"),
        default="auto",
        help="Which dataset(s) to update. 'auto' runs radar daily and history on Mondays (or if >=7d stale).",
    )
    parser.add_argument("--dry-run", action="store_true", help="Fetch and validate without writing files.")
    args = parser.parse_args()

    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    aliases, cat_overrides = load_overrides()

    run_radar = args.scope in ("auto", "all", "radar")
    run_history = args.scope in ("all", "history") or (args.scope == "auto" and should_run_history_auto())

    print(f"Scope={args.scope} -> run_radar={run_radar}, run_history={run_history}, dry_run={args.dry_run}")

    if run_radar:
        rc = update_radar(token, aliases, cat_overrides, args.dry_run)
        if rc != 0:
            return rc

    if run_history:
        rc = update_history(token, aliases, cat_overrides, args.dry_run)
        if rc != 0:
            return rc

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
