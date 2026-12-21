#!/usr/bin/env python3
"""Incremental weekly/monthly updater for GitHub Star Race.

Fetches current Top 100 overall + Top 50 for 8 languages directly from the
official GitHub REST Search API (~9 requests total), merges renames using
immutable GitHub numeric repository IDs, validates completeness against
transient API glitches, and updates/appends the current month's snapshot.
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

BOARDS = [
    ("all",        "stars:>50000",                 100, "all.json"),
    ("Python",     "language:Python stars:>10000",  50, "Python.json"),
    ("JavaScript", "language:JavaScript stars:>10000", 50, "JavaScript.json"),
    ("TypeScript", "language:TypeScript stars:>10000", 50, "TypeScript.json"),
    ("Go",         "language:Go stars:>10000",      50, "Go.json"),
    ("Rust",       "language:Rust stars:>8000",     50, "Rust.json"),
    ("Java",       "language:Java stars:>10000",    50, "Java.json"),
    ("C++",        "language:C++ stars:>10000",     50, "cpp.json"),
    ("C",          "language:C stars:>8000",        50, "C.json"),
]


def load_overrides() -> tuple[dict[str, str], dict[str, list]]:
    if not OVERRIDES_PATH.exists():
        return {}, {}
    raw = json.loads(OVERRIDES_PATH.read_text(encoding="utf-8"))
    return raw.get("aliases", {}), raw.get("categories", {})


def classify(fn: str, lang: str, desc: str, cat_overrides: dict[str, list]) -> tuple[str, int]:
    if fn in cat_overrides:
        c, code = cat_overrides[fn]
        return str(c), int(code)

    fl = fn.lower()
    dl = (desc or "").lower()
    ll = (lang or "").lower()

    if "996.icu" in fl:
        return ("other", 0)

    if (
        "awesome" in fl
        or "a curated list" in dl
        or "collective list of" in dl
        or "a list of free" in dl
    ):
        if any(k in fl or k in dl for k in ("llm", "chatgpt", "ai-", "ai tools", "claude", "agent", "prompt")):
            return ("ai", 0)
        return ("awesome", 0)

    if any(k in dl for k in (
        "ai agent", "coding agent", "agentic", "llm ", "large language model",
        "deep learning", "machine learning", "diffusion model", "neural network",
        "claude code", "agent skills", "agent harness", "gpt-4", "chatgpt",
        "rag pipeline", "ai assistant", "ai workflow", "computer vision",
        "natural language processing", "speech recognition", "text-to-speech",
        "voice cloning", "inference engine",
    )) or any(k in fl for k in ("llm", "gpt", "claude", "deepseek", "agent", "ollama", "langchain", "diffusion", "whisper", "gemini", "openai", "anthropic", "copilot", "mcp", "tensor", "torch")):
        is_code = 0 if ("prompt" in fl or "skill" in fl) else 1
        return ("ai", is_code)

    if any(k in dl for k in (
        "interview", "study plan", "roadmap", "programming books", "tutorials",
        "algorithms implemented", "style guide", "best practices", "book series",
        "self-taught education", "leetcode", "面试", "算法教程", "从新手到大师",
        "design patterns", "from scratch", "cheat sheet", "cheatsheet", "课程", "教程",
    )):
        return ("learning", 0)

    if ll in ("css", "scss", "vue", "svelte", "dart") or any(k in dl for k in (
        "ui library", "user interfaces", "react framework", "css framework",
        "component library", "frontend", "front-end", "javascript library",
        "html, css", "3d library", "charting", "whiteboard", "desktop app",
        "admin template",
    )):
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
        "User-Agent": "github-star-race-updater/1.0",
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
                wait = 5 * (attempt + 1)
                print(f"  HTTP {e.code} for '{query}', retrying in {wait}s...", file=sys.stderr)
                time.sleep(wait)
                continue
            raise
        except Exception as e:
            if attempt < 2:
                time.sleep(4)
                continue
            raise
    return []


def trim_desc(desc: str | None) -> str:
    s = (desc or "").strip().replace("\r", " ").replace("\n", " ")
    if len(s) > 105:
        return s[:102] + "..."
    return s


def main() -> int:
    parser = argparse.ArgumentParser(description="Update GitHub Star Race monthly snapshots.")
    parser.add_argument("--dry-run", action="store_true", help="Fetch and validate without writing files.")
    args = parser.parse_args()

    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    aliases, cat_overrides = load_overrides()

    meta_path = DATA_DIR / "meta.json"
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    months: list[list[str]] = meta["months"]
    repos: list[list] = meta["repos"]
    gh_ids: dict[str, int] = meta.setdefault("ghIds", {})

    # Lookup map from lowercased full_name -> rid
    fn_to_rid: dict[str, int] = {}
    for rid, r in enumerate(repos):
        fn_to_rid[r[0].lower()] = rid

    # Load existing boards
    board_frames: dict[str, list] = {}
    for bk, _, _, fname in BOARDS:
        board_frames[bk] = json.loads((DATA_DIR / fname).read_text(encoding="utf-8"))

    # Fetch fresh data for all 9 boards
    fetched: dict[str, list[dict]] = {}
    for bk, query, limit, _ in BOARDS:
        items = github_search(query, limit, token)
        print(f"Fetched {bk:11s}: {len(items):3d} repos (top={items[0]['full_name'] if items else '-'} {items[0]['stargazers_count'] if items else 0:,})")
        fetched[bk] = items[:limit]
        time.sleep(0.8)  # gentle pacing for GitHub Search API (30 req/min limit)

    # Glitch Guard: validate completeness & continuity against previous snapshot
    if len(fetched["all"]) < 95:
        print(f"ABORT: 'all' returned only {len(fetched['all'])} repos (< 95).", file=sys.stderr)
        return 1
    for bk, _, limit, _ in BOARDS[1:]:
        if len(fetched[bk]) < int(limit * 0.9):
            print(f"ABORT: '{bk}' returned only {len(fetched[bk])} repos.", file=sys.stderr)
            return 1

    prev_all_rows = board_frames["all"][-1][1]
    prev_top1 = prev_all_rows[0][1]
    prev_top10 = sum(r[1] for r in prev_all_rows[:10])
    new_top1 = fetched["all"][0]["stargazers_count"]
    new_top10 = sum(it["stargazers_count"] for it in fetched["all"][:10])
    if new_top1 < prev_top1 * 0.97 or new_top10 < prev_top10 * 0.97:
        print(
            f"ABORT: Glitch guard triggered! top1 {prev_top1:,}->{new_top1:,}, top10 {prev_top10:,}->{new_top10:,}",
            file=sys.stderr,
        )
        return 1

    # Determine snapshot date (UTC)
    today = datetime.datetime.now(datetime.timezone.utc).date()
    today_ym = today.strftime("%Y-%m")
    today_dt = today.isoformat()

    is_same_month = bool(months and months[-1][0] == today_ym)
    if is_same_month:
        target_mi = len(months) - 1
        months[target_mi][1] = today_dt
        action_label = f"Updating existing month {today_ym} -> {today_dt}"
    else:
        target_mi = len(months)
        months.append([today_ym, today_dt])
        action_label = f"Appending new month {today_ym} ({today_dt})"
    print(action_label)

    # Resolve / upsert repos with permanent GitHub numeric ID tracking
    def resolve_repo(it: dict) -> int:
        gid = str(it["id"])
        raw_fn = it["full_name"]
        canon_fn = aliases.get(raw_fn, raw_fn)
        lang = it.get("language") or ""
        desc = trim_desc(it.get("description"))

        rid = gh_ids.get(gid)
        if rid is None:
            rid = fn_to_rid.get(canon_fn.lower())
        if rid is None:
            rid = fn_to_rid.get(raw_fn.lower())

        if rid is not None:
            # Update to latest canonical name/metadata if repo renamed or org transferred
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

        # Brand new repo
        cat, is_code = classify(canon_fn, lang, desc, cat_overrides)
        rid = len(repos)
        repos.append([canon_fn, lang, cat, is_code, desc])
        fn_to_rid[canon_fn.lower()] = rid
        gh_ids[gid] = rid
        return rid

    # Build fresh raw star rankings per board
    new_board_stars: dict[str, list[tuple[int, int]]] = {}
    for bk, _, limit, _ in BOARDS:
        seen_m: dict[int, int] = {}
        for it in fetched[bk]:
            rid = resolve_repo(it)
            stars = int(it["stargazers_count"])
            if rid not in seen_m or stars > seen_m[rid]:
                seen_m[rid] = stars
        ranked = sorted(seen_m.items(), key=lambda kv: -kv[1])[:limit]
        new_board_stars[bk] = ranked

    # Build cross-board star map for the previous month (for exact MoM gains)
    prev_mi = target_mi - 1
    prev_cross: dict[int, int] = {}
    if prev_mi >= 0:
        for bk, frames in board_frames.items():
            for mi, rows in frames:
                if mi == prev_mi:
                    for r in rows:
                        rid, s = r[0], r[1]
                        if rid not in prev_cross or s > prev_cross[rid]:
                            prev_cross[rid] = s

    # Update each board's frame with normalized MoM gain
    for bk, _, _, fname in BOARDS:
        frames = board_frames[bk]
        ranked = new_board_stars[bk]

        # Find previous frame index for this board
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

    if args.dry_run:
        print(f"DRY RUN OK: {len(repos)} total repos, {len(gh_ids)} tracked numeric IDs, latest={today_ym} ({today_dt}).")
        return 0

    meta_path.write_text(json.dumps(meta, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for bk, _, _, fname in BOARDS:
        (DATA_DIR / fname).write_text(
            json.dumps(board_frames[bk], ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
    print(f"Successfully updated data/*.json ({len(repos)} repos, {len(gh_ids)} numeric IDs tracked).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
