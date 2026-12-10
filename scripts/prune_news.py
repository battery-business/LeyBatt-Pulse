"""Keeps the News feed current without losing stories. Run by the daily update after adding news:

    python3 scripts/prune_news.py

- Stamps every story that has no "added" date with today's IST date (the day it reached the site).
- Moves expired stories from data/news.json to data/news_archive.json (newest first) instead of deleting them:
  weight 1 after 14 days (after 90 days if it carries "risk" tags, which feed the Risk Navigator);
  weight 2-3 after 30 days, oldest first, always keeping at least 3 stories in every category.
- Stories marked "via": "subscriber" are dropped when they expire, never archived.
- The archive keeps 365 days of stories. Safe to run more than once a day.
"""
import datetime as dt
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
NEWS, ARCH = ROOT / "data" / "news.json", ROOT / "data" / "news_archive.json"
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
KEEP_W1, KEEP_W1_RISK, KEEP_W23, MIN_PER_CAT, ARCHIVE_DAYS = 14, 90, 30, 3, 365


def age(n, today):
    try:
        return (today - dt.date.fromisoformat(n["date"])).days
    except (KeyError, ValueError):
        return 0


def main():
    today = dt.datetime.now(IST).date()
    news = json.loads(NEWS.read_text(encoding="utf-8"))
    arch = json.loads(ARCH.read_text(encoding="utf-8")) if ARCH.exists() else []
    stamped = 0
    for n in news:
        if not n.get("added"):
            n["added"] = today.isoformat(); stamped += 1

    out = set()
    for n in news:
        w, a = n.get("weight") or 1, age(n, today)
        if w <= 1 and a > (KEEP_W1_RISK if n.get("risk") else KEEP_W1):
            out.add(n["url"])
    # weight 2-3: oldest first, keeping at least MIN_PER_CAT stories in each category
    left = {}
    for n in news:
        if n["url"] not in out:
            left[n.get("category", "")] = left.get(n.get("category", ""), 0) + 1
    for n in sorted(news, key=lambda n: n.get("date", "")):
        if n["url"] in out or (n.get("weight") or 1) <= 1 or age(n, today) <= KEEP_W23:
            continue
        c = n.get("category", "")
        if left.get(c, 0) > MIN_PER_CAT:
            out.add(n["url"]); left[c] -= 1

    moved = [n for n in news if n["url"] in out]
    news = [n for n in news if n["url"] not in out]
    have = {n["url"] for n in arch}
    archived = 0
    for n in moved:
        if n.get("via") == "subscriber" or n["url"] in have:
            continue
        n = dict(n); n["archived"] = today.isoformat(); arch.append(n); have.add(n["url"]); archived += 1
    cut = (today - dt.timedelta(days=ARCHIVE_DAYS)).isoformat()
    arch = sorted([n for n in arch if n.get("date", "") >= cut], key=lambda n: (n.get("date", ""), n.get("id", "")), reverse=True)

    NEWS.write_text(json.dumps(news, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    ARCH.write_text(json.dumps(arch, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"news.json: {len(news)} stories ({stamped} newly stamped as added {today}); "
          f"moved {len(moved)} to the archive ({archived} kept there); archive: {len(arch)} stories")


if __name__ == "__main__":
    main()
