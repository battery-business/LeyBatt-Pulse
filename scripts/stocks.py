"""Battery makers' share prices for the Stocks tab (run by GitHub Actions, which has open internet).

Reads data/stocks_config.json, fetches about two years of daily closes per ticker from Yahoo Finance's chart API,
and writes data/stocks.json: last close (local currency and US$), changes over a day, week, month, year to date and
year (in local currency), the 52-week range, and one year of daily closes for the charts.
A ticker that fails keeps its previous row (marked stale); optional tickers with no data are left out.
"""
import json, sys, time, urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CFG = ROOT / "data" / "stocks_config.json"
OUT = ROOT / "data" / "stocks.json"
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"}


def chart(symbol):
    last = None
    for host in ("query1", "query2"):
        for attempt in range(2):
            try:
                url = f"https://{host}.finance.yahoo.com/v8/finance/chart/{symbol}?range=2y&interval=1d&includePrePost=false"
                with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                    res = json.loads(r.read().decode("utf-8", "replace"))["chart"]["result"][0]
                meta = res["meta"]; off = int(meta.get("gmtoffset") or 0)
                ts = res.get("timestamp") or []; cl = res["indicators"]["quote"][0].get("close") or []
                rows = []
                for t, c in zip(ts, cl):
                    if c is None:
                        continue
                    d = datetime.fromtimestamp(t + off, timezone.utc).strftime("%Y-%m-%d")
                    if rows and rows[-1][0] == d:
                        rows[-1] = (d, float(c))
                    else:
                        rows.append((d, float(c)))
                if len(rows) > 20:
                    return meta, rows
                last = f"only {len(rows)} rows"
            except Exception as e:  # noqa: BLE001
                last = f"{type(e).__name__} {str(e)[:120]}"
            time.sleep(1.5)
    print(f"::warning::Yahoo {symbol}: {last}")
    return None, []


def at_or_before(rows, day):
    v = None
    for d, c in rows:
        if d <= day:
            v = c
        else:
            break
    return v


def pct(a, b):
    return round((a / b - 1) * 100, 2) if a and b else None


def sig(x, n=5):
    if x is None:
        return None
    from math import floor, log10
    if x == 0:
        return 0
    return round(x, max(0, n - 1 - int(floor(log10(abs(x))))))


def main():
    cfg = json.loads(CFG.read_text())
    old = {}
    if OUT.exists():
        try:
            old = {r["id"]: r for r in json.loads(OUT.read_text()).get("rows", [])}
        except Exception:  # noqa: BLE001
            old = {}
    fx = {}
    for ccy, sym in cfg.get("fx", {}).items():
        meta, rows = chart(sym)
        if rows:
            fx[ccy] = {"per_usd": sig(rows[-1][1], 6), "date": rows[-1][0], "series": rows}
    fx["USD"] = {"per_usd": 1.0, "date": None, "series": []}
    out_rows = []
    for c in cfg["rows"]:
        meta, rows = chart(c["ticker"])
        if not rows:
            if c["id"] in old and not c.get("optional"):
                r = dict(old[c["id"]]); r["stale"] = True; out_rows.append(r)
            continue
        ccy = (meta.get("currency") or "").upper()
        d, close = rows[-1]
        prev = rows[-2][1] if len(rows) > 1 else None
        day = datetime.strptime(d, "%Y-%m-%d")
        f = lambda n: (day - timedelta(days=n)).strftime("%Y-%m-%d")  # noqa: E731
        ytd_base = at_or_before(rows, f"{day.year - 1}-12-31")
        yr = [cc for dd, cc in rows if dd > f(365)]
        rate = (fx.get(ccy) or {}).get("per_usd")
        r = {
            "id": c["id"], "name": c["name"], "ticker": c["ticker"], "market": c["market"], "listing": c["listing"],
            "pair": c.get("pair"), "note": c.get("note"), "currency": ccy, "date": d,
            "close": sig(close), "close_usd": sig(close / rate) if rate else None,
            "chg_1d": pct(close, prev), "chg_1w": pct(close, at_or_before(rows, f(7))), "chg_1m": pct(close, at_or_before(rows, f(30))),
            "chg_ytd": pct(close, ytd_base), "chg_1y": pct(close, at_or_before(rows, f(365))),
            "hi52": sig(max(yr)) if yr else None, "lo52": sig(min(yr)) if yr else None,
            "series": [[dd, sig(cc)] for dd, cc in rows if dd > f(366)],
        }
        out_rows.append({k: v for k, v in r.items() if v is not None or k in ("chg_1d",)})
        print(f"{c['ticker']}: {ccy} {close:.2f} on {d} ({len(rows)} days)")
    if not out_rows:
        print("::error::No share prices fetched; keeping the saved file.")
        sys.exit(0)
    ist = datetime.now(timezone(timedelta(hours=5, minutes=30)))
    doc = {
        "updated": ist.strftime("%Y-%m-%d %H:%M IST"),
        "source": "Yahoo Finance (end-of-day closes)", "url": "https://finance.yahoo.com/",
        "fx": {k: {"per_usd": v["per_usd"], "date": v["date"]} for k, v in fx.items() if k != "USD"},
        "fx_source": "Yahoo Finance exchange rates (US$ to yuan, Hong Kong dollar and won)",
        "rows": out_rows,
    }
    OUT.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"Wrote {len(out_rows)} rows to {OUT}")


if __name__ == "__main__":
    main()
