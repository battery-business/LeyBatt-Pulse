"""Battery makers' share prices for the Stocks tab (run by GitHub Actions, which has open internet).
Sources: Eastmoney for Shenzhen, Shanghai and Hong Kong, Naver Finance for Seoul, Yahoo Finance as a last resort; ECB rates for US$.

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
OUT5 = ROOT / "data" / "stocks5y.json"
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"}


def get(url, headers=None):
    with urllib.request.urlopen(urllib.request.Request(url, headers={**UA, **(headers or {})}), timeout=40) as r:
        return r.read().decode("utf-8", "replace")


def eastmoney(symbol):
    """Shenzhen (.SZ), Shanghai (.SS) and Hong Kong (.HK) daily closes, forward-adjusted, from Eastmoney's kline API."""
    code, ex = symbol.split(".")
    secid = {"SZ": f"0.{code}", "SS": f"1.{code}", "HK": f"116.{code.zfill(5)}"}[ex]
    beg = (datetime.now(timezone.utc) - timedelta(days=1900)).strftime("%Y%m%d")
    url = ("https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=" + secid +
           "&ut=fa5fd1943c7b386f172d6893dbfba10b&fields1=f1,f2,f3&fields2=f51,f53&klt=101&fqt=1&beg=" + beg + "&end=20500101")
    data = json.loads(get(url, {"Referer": "https://quote.eastmoney.com/"})).get("data") or {}
    rows = []
    for k in data.get("klines") or []:
        d, c = k.split(",")[:2]
        rows.append((d, float(c)))
    return rows, f"Eastmoney {secid}"


def tencent(symbol):
    """Shenzhen, Shanghai and Hong Kong daily closes (forward-adjusted) from Tencent's quote service."""
    code, ex = symbol.split(".")
    key = {"SZ": f"sz{code}", "SS": f"sh{code}", "HK": f"hk{code.zfill(5)}"}[ex]
    out = {}
    a = datetime.now(timezone.utc) - timedelta(days=1900)
    while a < datetime.now(timezone.utc):  # Tencent returns at most ~640 days per request, so ask in chunks of 700 calendar days
        b = a + timedelta(days=700)
        data = json.loads(get(f"https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param={key},day,{a:%Y-%m-%d},{b:%Y-%m-%d},640,qfq", {"Referer": "https://gu.qq.com/"}))
        node = (data.get("data") or {}).get(key) or {}
        for r in node.get("qfqday") or node.get("day") or []:
            if len(r) > 2:
                out[r[0]] = float(r[2])
        a = b + timedelta(days=1)
        time.sleep(0.6)
    data = json.loads(get(f"https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param={key},day,,,60,qfq", {"Referer": "https://gu.qq.com/"}))  # the dated requests leave out the latest close
    node = (data.get("data") or {}).get(key) or {}
    for r in node.get("qfqday") or node.get("day") or []:
        if len(r) > 2:
            out[r[0]] = float(r[2])
    return sorted(out.items()), f"Tencent {key}"


def sina(symbol):
    """Shenzhen and Shanghai daily closes from Sina Finance."""
    code, ex = symbol.split(".")
    key = {"SZ": f"sz{code}", "SS": f"sh{code}"}[ex]
    data = json.loads(get(f"https://money.finance.sina.com.cn/quotes_service/api/json_v2.php/CN_MarketData.getKLineData?symbol={key}&scale=240&ma=no&datalen=520", {"Referer": "https://finance.sina.com.cn/"}))
    return [(r["day"][:10], float(r["close"])) for r in data or []], f"Sina Finance {key}"


def naver(symbol):
    """Seoul (.KS) daily closes from Naver Finance."""
    import re
    code = symbol.split(".")[0]
    start = (datetime.now(timezone.utc) - timedelta(days=1900)).strftime("%Y%m%d")
    text = get(f"https://api.finance.naver.com/siseJson.naver?symbol={code}&requestType=1&startTime={start}&endTime=20501231&timeframe=day",
               {"Referer": "https://finance.naver.com/"})
    rows = [(f"{m[0][:4]}-{m[0][4:6]}-{m[0][6:]}", float(m[4])) for m in re.findall(r'\["(\d{8})",\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)', text)]
    return rows, f"Naver Finance {code}"


def yahoo(symbol):
    url = f"https://query2.finance.yahoo.com/v8/finance/chart/{symbol}?range=5y&interval=1d"
    res = json.loads(get(url))["chart"]["result"][0]
    off = int(res["meta"].get("gmtoffset") or 0)
    rows = []
    for t, c in zip(res.get("timestamp") or [], res["indicators"]["quote"][0].get("close") or []):
        if c is not None:
            rows.append((datetime.fromtimestamp(t + off, timezone.utc).strftime("%Y-%m-%d"), float(c)))
    return rows, f"Yahoo Finance {symbol}"


CCY = {"SZ": "CNY", "SS": "CNY", "HK": "HKD", "KS": "KRW"}


# local UTC offset and closing time (UTC hour, minute) of each exchange
SESSION = {"KS": (9, (6, 40)), "SZ": (8, (7, 10)), "SS": (8, (7, 10)), "HK": (8, (8, 20))}


def drop_open_day(ex, rows):
    """Leave out today's bar while that market is still trading: it is not a close yet."""
    if ex not in SESSION or not rows:
        return rows
    off, (h, m) = SESSION[ex]
    now = datetime.now(timezone.utc)
    local_today = (now + timedelta(hours=off)).date().isoformat()
    if rows[-1][0] == local_today and (now.hour, now.minute) < (h, m):
        return rows[:-1]
    return rows


def chart(symbol):
    ex = symbol.split(".")[-1]
    tries = {"SZ": [eastmoney, tencent, sina], "SS": [eastmoney, tencent, sina], "HK": [eastmoney, tencent], "KS": [naver]}.get(ex, []) + [yahoo]
    errs = []
    for fn in tries:
        for attempt in range(3):
            try:
                rows, src = fn(symbol)
                rows = drop_open_day(ex, sorted(dict(rows).items()))
                if len(rows) > 20:
                    return {"currency": CCY.get(ex, ""), "source": src}, rows
                errs.append(f"{fn.__name__}: only {len(rows)} rows")
            except Exception as e:  # noqa: BLE001
                errs.append(f"{fn.__name__}: {type(e).__name__} {str(e)[:80]}")
            time.sleep(2.0 * (attempt + 1))
    print(f"::warning::{symbol}: " + " | ".join(errs[-4:]))
    return None, []


def ecb_fx():
    """US$ to yuan, Hong Kong dollar and won from the ECB's daily euro reference rates (cross rates)."""
    import csv, io, zipfile
    blob = urllib.request.urlopen(urllib.request.Request("https://www.ecb.europa.eu/stats/eurofxref/eurofxref.zip", headers=UA), timeout=60).read()
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        text = z.read(z.namelist()[0]).decode("utf-8")
    rec = {k.strip(): (v or "").strip() for k, v in next(csv.DictReader(io.StringIO(text))).items()}
    usd = float(rec["USD"]); d = datetime.strptime(rec["Date"], "%d %B %Y").strftime("%Y-%m-%d")
    return {c: {"per_usd": round(float(rec[c]) / usd, 6), "date": d} for c in ("CNY", "HKD", "KRW")}


def ecb_hist(days=1950):
    """Daily US$ cross rates for yuan, Hong Kong dollar and won from the ECB's full history file: [(date, {ccy: per_usd})]."""
    import csv, io, zipfile
    blob = urllib.request.urlopen(urllib.request.Request("https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.zip", headers=UA), timeout=90).read()
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        text = z.read(z.namelist()[0]).decode("utf-8")
    cut = (datetime.now() - timedelta(days=days)).strftime("%Y-%m-%d")
    out = []
    for rec in csv.DictReader(io.StringIO(text)):
        rec = {k.strip(): (v or "").strip() for k, v in rec.items() if k}
        d = rec.get("Date", "")
        if d < cut:
            continue
        try:
            usd = float(rec["USD"])
            out.append((d, {c: float(rec[c]) / usd for c in ("CNY", "HKD", "KRW")}))
        except (KeyError, ValueError):
            continue
    return sorted(out)


def rate_on(hist, ccy, day):
    v = None
    for d, r in hist:
        if d <= day:
            v = r.get(ccy)
        else:
            break
    return v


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
    try:
        fx = ecb_fx()
    except Exception as e:  # noqa: BLE001
        print(f"::warning::ECB rates: {type(e).__name__} {str(e)[:120]}")
        fx = {}
        prev = json.loads(OUT.read_text()).get("fx", {}) if OUT.exists() else {}
        fx.update(prev)
    fx["USD"] = {"per_usd": 1.0, "date": None}
    try:
        hist = ecb_hist()
        print(f"ECB history: {len(hist)} days")
    except Exception as e:  # noqa: BLE001
        print(f"::warning::ECB history: {type(e).__name__} {str(e)[:120]} (US$ price history skipped)")
        hist = []
    out_rows, long_rows = [], []
    try:
        old5 = {r["id"]: r for r in json.loads(OUT5.read_text()).get("rows", [])} if OUT5.exists() else {}
    except Exception:  # noqa: BLE001
        old5 = {}
    for c in cfg["rows"]:
        meta, rows = chart(c["ticker"])
        if not rows:
            if c["id"] in old and not c.get("optional"):
                r = dict(old[c["id"]]); r["stale"] = True; out_rows.append(r)
                if c["id"] in old5:
                    long_rows.append(old5[c["id"]])
            continue
        for adj in c.get("adjust", []):  # a share split or bonus issue the source has not adjusted for
            for i in range(1, len(rows)):
                dd, cc = rows[i]
                if adj["from"] <= dd <= adj["to"] and rows[i - 1][1] and cc / rows[i - 1][1] - 1 < -0.55:
                    rows = [(x, y / adj["ratio"]) for x, y in rows[:i]] + rows[i:]
                    print(f"{c['ticker']}: adjusted closes before {dd} for a 1:{adj['ratio']} split")
                    break
        ccy = meta["currency"]
        d, close = rows[-1]
        prev = rows[-2][1] if len(rows) > 1 else None
        day = datetime.strptime(d, "%Y-%m-%d")
        f = lambda n: (day - timedelta(days=n)).strftime("%Y-%m-%d")  # noqa: E731
        ytd_base = at_or_before(rows, f"{day.year - 1}-12-31")
        yr = [cc for dd, cc in rows if dd > f(365)]
        rate = (fx.get(ccy) or {}).get("per_usd")
        r = {
            "id": c["id"], "name": c["name"], "ticker": c["ticker"], "market": c["market"], "listing": c["listing"],
            "pair": c.get("pair"), "note": c.get("note"), "currency": ccy, "date": d, "src": meta["source"],
            "close": sig(close), "close_usd": sig(close / rate) if rate else None,
            "chg_1d": pct(close, prev), "chg_1w": pct(close, at_or_before(rows, f(7))), "chg_1m": pct(close, at_or_before(rows, f(30))),
            "chg_ytd": pct(close, ytd_base), "chg_1y": pct(close, at_or_before(rows, f(365))),
            "hi52": sig(max(yr)) if yr else None, "lo52": sig(min(yr)) if yr else None,
            "series": [[dd, sig(cc)] for dd, cc in rows if dd > f(366)],
        }
        if hist and ccy in ("CNY", "HKD", "KRW"):  # US$ at each day's ECB rate, so the price chart is right in US$
            su = []
            for dd, cc in rows:
                if dd > f(366):
                    fxd = rate_on(hist, ccy, dd)
                    if fxd:
                        su.append([dd, sig(cc / fxd)])
            r["series_usd"] = su
        out_rows.append({k: v for k, v in r.items() if v is not None or k in ("chg_1d",)})
        wk = {}
        for dd, cc in rows:
            if dd > f(1830):
                y_, w_, _ = datetime.strptime(dd, "%Y-%m-%d").isocalendar()
                wk[(y_, w_)] = (dd, cc)
        pts = []
        for dd, cc in sorted(wk.values()):
            fxd = rate_on(hist, ccy, dd) if hist and ccy in ("CNY", "HKD", "KRW") else None
            pts.append([dd, sig(cc), sig(cc / fxd) if fxd else None])
        if pts and pts[-1][0] != d:
            pts.append([d, sig(close), sig(close / rate) if rate else None])
        long_rows.append({"id": c["id"], "first": rows[0][0], "w": pts})
        print(f"{c['ticker']}: {ccy} {close:.2f} on {d} ({len(rows)} days, {meta['source']})")
        time.sleep(1.5)
    if not out_rows:
        print("::error::No share prices fetched; keeping the saved file.")
        sys.exit(1)
    ist = datetime.now(timezone(timedelta(hours=5, minutes=30)))
    doc = {
        "updated": ist.strftime("%Y-%m-%d %H:%M IST"),
        "source": "Eastmoney or Tencent (Shenzhen, Shanghai, Hong Kong) and Naver Finance (Seoul), end-of-day closes", "url": "https://quote.eastmoney.com/",
        "fx": {k: {"per_usd": v["per_usd"], "date": v["date"]} for k, v in fx.items() if k != "USD"},
        "fx_source": "ECB euro reference rates (cross rates)", "fx_url": "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html",
        "rows": out_rows,
    }
    OUT.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n")
    if long_rows:  # five years of weekly closes (last trading day of each week), loaded only when the 5Y view is opened
        OUT5.write_text(json.dumps({"updated": doc["updated"], "note": "Weekly closes (last trading day of each week), local currency and US$ at that day's ECB rate.", "rows": long_rows}, ensure_ascii=False, separators=(",", ":")) + "\n")
        print(f"Wrote {len(long_rows)} five-year rows to {OUT5}")
    print(f"Wrote {len(out_rows)} rows to {OUT}")


if __name__ == "__main__":
    main()
