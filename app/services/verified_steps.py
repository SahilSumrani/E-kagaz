"""Load only owner-verified, static guidance entries."""
from __future__ import annotations
import json
from pathlib import Path
DATA_PATH = Path(__file__).resolve().parents[2] / "data" / "verified_steps.json"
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
    matches = [item for item in load_verified_steps() if item["category"] == category]
    state = context.casefold()
    specific = [item for item in matches if item.get("state") and item["state"].casefold() in state]
    return specific[0] if specific else next((item for item in matches if not item.get("state")), None)
