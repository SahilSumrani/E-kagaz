"""Load only owner-verified, static guidance entries."""
from __future__ import annotations
import json
import re
from pathlib import Path
DATA_PATH = Path(__file__).resolve().parents[2] / "data" / "verified_steps.json"


def _keyword_matches(keyword: str, haystack: str) -> bool:
    kw = keyword.casefold().strip()
    if not kw:
        return False
    if kw.isascii():
        return bool(re.search(rf"(?<![a-z0-9]){re.escape(kw)}(?![a-z0-9])", haystack))
    return kw in haystack


def load_verified_steps(path: Path = DATA_PATH) -> list[dict]:
    try: entries = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError): return []
    valid = []
    for item in entries:
        if not isinstance(item, dict) or item.get("verified") is not True:
            continue
        helpline = item.get("helpline")
        if not isinstance(helpline, dict):
            continue
        if item.get("category") and item.get("title") and item.get("last_verified") and helpline.get("source_url", "").startswith("https://"):
            valid.append(item)
    return valid
def find_verified_route(category: str, context: str = "") -> dict | None:
    entries = load_verified_steps()
    matches = [item for item in entries if item["category"] == category]
    if not matches:
        matches = [item for item in entries if item["category"] == "other"]
    haystack = context.casefold()
    for item in matches:
        keywords = item.get("keywords") or []
        if keywords and any(_keyword_matches(str(kw), haystack) for kw in keywords):
            return item
    for item in entries:
        keywords = item.get("keywords") or []
        if keywords and any(_keyword_matches(str(kw), haystack) for kw in keywords):
            return item
    specific = [item for item in matches if item.get("state") and item["state"].casefold() in haystack]
    if specific:
        return specific[0]
    return next((item for item in matches if not item.get("state") and not item.get("keywords")), matches[0] if matches else None)
