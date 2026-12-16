# Daily update runbook

This site is a static page (`index.html` + `assets/`) that reads everything it shows from `data/*.json`.
A daily update changes only the files in `data/`. Do not change the page layout during a routine update.

## Rules

- **US$ only.** Never show yuan/CNY. Convert with `scripts/convert.py` (US$1 = 6.70 yuan; cell and system prices from China have 13% VAT removed).
- **One VAT basis per kind of price.** China raw-material prices (lithium carbonate, LFP cathode, iron phosphate, graphite anode, electrolyte, separator) stay as quoted in China, *including* 13% VAT; the site labels them so, and the cost model and forecasts assume it. Cell and system prices *exclude* VAT. Never mix the two in one series.
- **One source per series.** Keep each series to the source named in the table below. The site compares like with like (e.g. lithium spot changes use SMM readings only).
- **Exact dates.** Give `asof` as a day ("22 Oct"), not a month, whenever the source gives one: a price more than 10 days old shows its age ("4 weeks old") from it; fresher prices show only their date.
- **Changes always say what they compare against:** write `move` as "−1.5% vs 16 Oct" (never "on the day", "since …", "vs previous"). For lithium, the 314 Ah cell, the EV cell, the storage systems, copper and aluminium the site works the change out itself from the series (latest reading vs about a week earlier), so only the series files matter for those.
- **Public market data only.** Nothing internal about the site owner's company: no supplier negotiation notes, no internal programme details (bids, customers, targets). Public news about any company is fine.
- **Every number needs a working source link** (`source` + `url`). Only add a figure you read on a page you opened. Search snippets alone are not enough.
- **Never invent or interpolate.** If a source has not published since the last update, leave the old row; its date shows it is older.
- **Summarise news in your own words.** Never copy article text. Bloomberg is paywalled, and no one's Bloomberg login is ever used. For a Bloomberg story worth adding: (1) search its exact headline for a free, complete republication that credits Bloomberg (Energy Connects and BusinessMirror both carry Bloomberg News stories; any site is fine if the page says the story is from Bloomberg). If you open one, summarise from it, link that page and set source to "Bloomberg via <site>". (2) If there is none, summarise the headline and the short summary Bloomberg itself shows in search results, link the bloomberg.com article and add "(Bloomberg summary only)". (3) **Paused since 8 Dec 2026:** while the site is publicly hosted, do NOT publish summaries of subscriber-only Bloomberg articles ("via": "subscriber" items with a "brief"); the three earlier ones were removed after the IT security review. This resumes only once the site moves to access-controlled company hosting. When it does: stories Aniket pastes in from his own subscription are summarised in own words only, never quoted, and linked to bloomberg.com; set "via": "subscriber" on them, and write a "brief": a short summary in own words (two short paragraphs, about 60–120 words, separated by a blank line; facts and figures only, no quotes, no copied sentences). On the site and in the email, a story with a "brief" opens that summary when its title is clicked, with the source link below it, instead of sending readers to the paywall. Only write a "brief" from a full article you have read; never from a headline or a search snippet.
- If an article cannot be opened, add "(headline only, not verified)" to the headline.

## Sources to check each weekday

| What | Where | Cadence | File |
|---|---|---|---|
| Lithium carbonate futures (GFEX most-active) and China spot | SMM daily lithium review (news.metal.com), SunSirs. The site shows one futures figure (the Guangzhou close from the nightly history, also used by the Risk navigator and the outlook) and one spot figure (SMM). Trading Economics rows are ignored by the site; do not add new ones | Daily | `lithium.json` (append rows), `latest.json` id `lithium` |
| 314 Ah cell, spodumene, lithium carbonate spot, China system prices | InfoLink energy-storage spot price page (infolink-group.com/spot-price-energy-storage/) | Weekly (Wed/Thu) | `cell314.json` (append), `rawmats.json` (Spodumene), `latest.json` id `cell314` |
| China storage tender awards | TrendForce / EnergyTrend monthly report (energytrend.com/research) | Monthly, mid-month | `systems.json` (append month), `latest.json` id `system` (this entry is shown as the reference "tender awards" price; the headline 4-hour system price comes from `weekly.json` automatically) |
| Lithium hydroxide | LME lithium hydroxide CIF page | Daily | `rawmats.json` |
| Copper, aluminium | **Automatic**: LME cash prices from the nightly job (`data/markets.json`, written by `scripts/fetch_history.py`). Do not edit these rows by hand any more. | Nightly | — |
| LFP cathode, iron phosphate, electrolyte | SMM news articles | When published | `latest.json` id `cathode`, `rawmats.json` |
| Separator (US$/m²), graphite anode, copper foil, aluminium foil | SMM separator and anode weekly reviews, SMM cobalt-lithium morning meeting summaries, SMM cost-model reports | When a new figure is published | `rawmats.json` |
| ≥500 Ah / 587 Ah cell prices | New tender results or price reports (ESS News, Energy-Storage.News, SMM) | When published | `tenders.json` (one row per bid, as the existing rows), `latest.json` id `cell587` |
| EV cells (prismatic LFP for vehicles; stands in for 230 Ah and 324 Ah cells) | TrendForce battery price page (trendforce.com/price/battery-price): row "Square LFP Battery Cell: for EV" | When the page's date changes (about weekly) | `evcells.json` → append to `series` (`date`, `usd_kwh` = yuan/Wh ÷ 1.13 × 1000 ÷ 6.70, `source` "TrendForce", `url`, `note`); update `ess_benchmark` from the "Energy Storage" row; update `latest.json` id `evcell` (`price`, `asof`). Leave `formats` alone. This is **one average for all EV prismatic LFP cells**: never present it as a price for a particular cell size. |
| Pack prices | BloombergNEF annual battery price survey (December) | Yearly | `latest.json` id `pack` |
| InfoLink weekly table (lithium spot, 314 Ah cell avg/low/high, 100 Ah and 280 Ah averages, 2h DC and 1h/2h/4h AC systems) | Each InfoLink weekly article: infolink-group.com/energy-article/ess-spot-price-YYYYMMDD (usually Wednesday) | Weekly | `weekly.json` (append one row: `date`, `lithium_usd_t`, `cell314`, `cell314_lo`, `cell314_hi`, `cell100` and `cell280` (the 100 Ah and 280 Ah averages from the same table, converted the same way), `dc_2h`, `ac_1h`, `ac_2h`, `ac_4h`, `note` = InfoLink's one-line reason, `source` = "InfoLink weekly", `url`). Also append the same lithium value to `lithium.json` as a `Spot` row with source "InfoLink weekly", and the same cell values to `cell314.json` (`usd_kwh`, `lo`, `hi`). |
| Analyst lithium price forecasts | Reputable news reports of bank or broker forecasts | When published | `forecasts.json` (`who`, `period`, `low`, `high` in US$/t, `source`, `url`). Shown as one line under the lithium outlook on the Mining page: keep it to the 3–5 most recent forecasts and drop ones whose period has passed. |
| News | Bloomberg headlines on lithium/batteries/energy storage/EVs; ESS News; Energy-Storage.News; SMM; Mining Weekly; CnEVPost (China EV and battery data); company press releases (CATL, BYD, LG Energy Solution, Tesla, CALB, EVE, Panasonic, Samsung SDI, SK On); Indian sources (Saur Energy, pv magazine India, Mercom, ETAuto, Autocar Pro, FADA/Vahan EV sales, Indian cell makers such as Tata Agratas, Amara Raja, Exide, Ola, Reliance); regulation (MHI/PLI, MNRE/CEA, BIS, customs, EU Battery Regulation, US tariffs and FEOC rules) | Daily | `news.json`. Aim for a mix across categories, not only lithium. |

## What it means (every story, date and rule)

The site, the News page and the morning email lead with a one-line read of what each item means for one of three segments. Read `data/profile.json` first. Keep the wording neutral: no "we", "us", "our" and no company names other than those in the story itself.

On **every news item you add**, write:
- `seg`: the segment it matters most to: `CVs` (electric buses, trucks and light commercial vehicles: makers, fleet orders, e-bus and e-truck tenders, CV charging and swapping, CV rules), `EVs` (electric cars, two- and three-wheelers; keep these only when they move battery prices or supply), `Batteries` (cells, packs, BMS, lithium and cell materials, cell makers) or `BESS` (battery energy storage: tenders, projects, prices, makers).
- `so`: one plain sentence, at most about 25 words: what happened in a few words, then what it means for that segment, e.g. "500 battery-swap heavy e-trucks on Indian freight corridors: a large test of swapping against plug-in charging for heavy trucks." Shown as "For CVs: …", "For EVs: …", "For batteries: …" or "For BESS: …".
- `impact`: one to three tags, most important first, each `{"k": <key>, "s": <1, -1 or 0>}`. Keys: `cost` (battery costs: lower = 1, higher = -1), `demand` (demand in that segment: more = 1), `competition` (new makers, capacity or products: more = -1), `supply` (cells and materials easier to get = 1; risk = -1), `policy` (supportive = 1, tighter rules = -1). `0` means unclear direction.
- `weight`: 3 = high impact (Indian e-bus and e-truck orders, launches and results; Indian storage tenders of 1 GWh or more and storage policy; Chinese export controls, rebates or taxes on batteries; a big shift in the lithium or cell price outlook), 2 = relevant (storage and cell markets, Indian pack and cell makers, smaller Indian tenders), 1 = background (car models in China, research far from market, events outside India's markets). Plain daily price recaps get weight 1.

On **every date you add to `events.json`**, also write `weight` (same scale) and, for weight 2–3, `seg` and `so`. The overview's "Next 14 days" and the email's countdown show dates of weight 2–3 and every rule change.

On **regulations**, `seg` and `so` (optional) replace `impact` in the "What it means" box: write them when a rule matters mainly for CV, EV or storage demand rather than for cell buyers.

## Raw-materials table and cost calculator

- Every row in `rawmats.json` needs `material`, `role`, `price` (display string), `usd` (the same number, plain), `unit` ("per tonne" or "per m²"), `asof`, `move`, `direction`, `stage`, `source`, `url` (optional `source2`/`url2`). Keep `usd` and `price` in step: the cost calculator reads `usd`.
- `stage` is one of: Ore & lithium chemicals / Cathode & anode / Other cell materials / Metals. Rows from `latest.json` are added to the table automatically.
- The calculator takes its starting prices live from `lithium.json` (latest spot), `rawmats.json` (iron phosphate, graphite anode, LFP electrolyte, separator, copper, aluminium — keep these material names exactly) and `weekly.json` (cell and 4-hour system). A routine update needs no other change.
- `costmodel.json` holds quantities per kWh, fees and calibration with their sources. Change it only when a new public cost model or cathode price justifies it, and update its `notes` to match. If the LFP cathode price in `latest.json` changes a lot, recompute `cathode_processing_usd_t` = cathode price − 0.24 × lithium carbonate price − 0.96 × iron phosphate price (same day where possible).

## Moving strip under the header

The navy strip loops the full price board, the dates in the next 21 days (from `events.json`) and the alert stories from the last 21 days (from `news.json`). It is built from the data files automatically; the only thing an update must add is the `short` line on alert stories and new dates (see below). If `short` is missing, the page cuts the long text at its first clause, which reads worse.

## Cell team and pack team trackers

The Cells step and the Packs & systems step carry five small trackers, plus the Chinese cell maker grid. Add a row only from a page you opened, with `source`, `url` and `date` (the date it was reported, YYYY-MM-DD); never estimate a number the source did not give (use null). Keep `id`s stable. When a news item you add fits a tracker, add the row in the same run.

- `cellmodels.json` → `rows`: a new cell announced, launched, sampled or bid (not a price report): `id`, `date`, `maker`, `cell`, `chemistry` (LFP, LMFP, sodium-ion, solid-state, semi-solid, NMC, LMR), `format`, `size` (e.g. "587 Ah"), `spec` (energy density, cycle life, charging, as claimed), `use` (Storage, EV, Two-wheelers…), `stage` (Samples, Pilot line, Products launched, Mass production, Bidding in tenders, Planned), `when` (production timing as stated).
- `plants.json` → `rows`: an Indian factory for `kind` Cells, Packs or Storage systems: `id`, `date`, `company`, `location`, `capacity` (as stated), `gwh` (number or null), `stage` (Announced, Proposed, Planned, Building, Expanding, Running), `start`, `note`. Update the existing row (and its `date`, `source`, `url`) when a plant moves stage.
- `vehicles.json` → `rows`: an electric bus or truck sold, ordered or launched in India with published pack details: `id`, `date`, `group` (`Bus`, `Truck`, or `Reference` for a non-India comparison), `maker`, `model`, `type`, `pack_kwh` (as published, text), `kwh` and `km` (numbers, only when the source gives a pack size and the range for that same pack; the card then shows pack kWh per km of claimed range, worked out on the page), `chemistry`, `cell_supplier`, `charging`, `range_km`, `note`, `source`, `url`. Shown as one card per vehicle on Packs & systems; leave out any field the source does not give (the card lists it as "Not published").
- `standards.json` → `rows`: battery swapping, safety or charging standards and swap networks: `id`, `name`, `kind` (Standard, Industry standard, Network), `scope`, `status`, `body`, `date`, `applies`. Update `status` when it changes.
- `safety.json` → `rows`: a battery fire or recall involving an electric bus, truck or storage system (India first, then major ones elsewhere): `id`, `date` (of the incident), `kind` (E-bus fire, E-truck fire, BESS fire, Recall), `place`, `country`, `operator`, `what`, `cause` (exactly as reported, "Not determined" if not), `lesson` (only if the source states one, else null). State facts only; no blame beyond the source.
- `cellmakers.json` → `rows` (one per Chinese cell maker, shown as the "Chinese cell makers by size" grid on the Cells step): `maker`, `aliases` (every name the maker appears under in `tenders.json` bidders, including legal or Chinese-romanised names such as "Xiamen Haichen" for Hithium, so its bids reach its cells), `cells` = list of `ah` (number), `use` (`BESS` or `Auto`), `name` (model or series, optional), `status` (`Mass production`, `In production`, `Launched`, `Shown`; "production" shows as solid, the others outlined), `note`, `source`, `url`. When a story you add reports a Chinese maker launching or mass-producing an LFP cell of a new size, add it to that maker's `cells` (or move its `status` up), from the page you opened, and set `updated`. Only Chinese makers; never add a size or price the source did not give. Prices in the grid are worked out automatically. Each cell shows the maker's own latest price from `tenders.json` (bids and list prices; a "314 Ah" bid applies to the maker's 314 Ah cell, or its nearest 300–350 Ah cell if it has no 314; a "≥500 Ah" bid applies to its 500–800 Ah cells). Where the maker has no published price, the cell shows a market average, labelled as one: 100 Ah, 280 Ah and 314 Ah storage cells from the latest `weekly.json` row (`cell100`, `cell280`, `cell314`; 300–350 Ah cells show the 314 Ah average), ≥500 Ah cells show the range of the latest ≥500 Ah tender's bids, and vehicle cells show the EV cell average from `evcells.json` labelled "EV avg" (one average for all sizes, never a size price). Other sizes show "no public price". To give a maker its own price, add the bid or list price to `tenders.json` from a page you opened.

## Live lithium during the trading day (`live.json`)

Some company networks block Sina Finance in the browser, so a GitHub Action (`.github/workflows/live.yml`, `scripts/live_lithium.py`) fetches the latest 5-minute Guangzhou lithium carbonate futures price every 15 minutes while the market is open (06:30–09:00 and 11:00–12:30 IST, weekdays) and writes `data/live.json`. The site shows it on the lithium card with a "Live" tag and checks for a newer price every 5 minutes. Never edit `live.json` by hand; a daily update leaves it alone.

## Site structure

Tabs: **Today** (the value chain, what matters today, today's prices), **News**, **Regulations**, **Bidding desk** (landed cost and outlook, cost to make a cell, India tenders and EPC) and **Risk**. The detailed lithium, cell and storage-system price panels sit inside their value-chain steps (Mining, Cells, Packs & systems); old links to `#materials/lithium`, `#materials/cells` and `#materials/systems` open those steps. `#materials/all` is the table of every price.

The Materials step opens with "What the materials in a cell cost today": the bill of materials for 1 kWh of 314 Ah LFP storage cell, worked out live from `rawmats.json`, the latest lithium spot in `lithium.json`, the quantities in `costmodel.json` and the 314 Ah price in `weekly.json` (the same model as the cost calculator). It needs no updating of its own; keep the material names in `rawmats.json` exactly as they are.

Headlines open their source: every news headline, rule title, date, tracker name and vehicle card title on the site (and in the morning email) links straight to its `url`. So each row's `url` must be the article or official page itself, never a home page or a search page.

Keeping pages short: on the Cells and Packs & systems steps, reference material is folded into one-line headings with a count (new cells, factories and plants, standards, fires and recalls, rules, and "More on cells / storage systems"). A folded section opens on click and opens itself when search jumps to it; "More on…" draws its charts only when opened. The cell-maker grid appears once, on Cells (Packs & systems links to it with the Vehicle filter on). Each step ends with 3 dates (the rest open in place) and 3 stories; the News page shows 20 stories at a time; Today's "What moved this week" lists the 3 biggest moves. Analysts' lithium forecasts (`forecasts.json`) are one line under the lithium outlook on Mining. Removed for relevance: the lithium-vs-cell move chart, China EV maker shares and the week-on-week lithium bars. Keep to this when adding things: a new reference table goes in a folded section, not an open one.

`assets/d3.min.js` is a slim build of d3 v7.9.0 with only the modules the site uses (array, format, time, time-format, scale, selection, shape, axis, ease, interpolate, transition), about half the size of the full library. If page code starts using a d3 function from another module (for example `d3.forceSimulation` or `d3.geoPath`), rebuild it with that module added: `npm i d3-<module>` and bundle with esbuild (`--format=iife --global-name=d3`), or switch back to the full d3 v7.9.0 file.

## Page code changes

Browsers and GitHub Pages keep `assets/app.js` and `assets/style.css` for a few minutes. Whenever either file changes, change the `?v=` number after it in `index.html`, for example to the current date and time, so every reader gets the new page and the new code together. Data-only updates (the daily run) don't need this.

## New since your last visit

Switched off on 8 Dec 2026 after the IT security review: the site stores nothing in the reader's browser (no localStorage, sessionStorage or cookies), so it cannot remember earlier visits. The site always opens in the light theme; the Theme button switches to dark for that visit only. Keep stable `id`s for stories and rules anyway (never renumber them); links depend on them.

The old `live-test.html` connection test was removed on 8 Dec 2026, because it loaded scripts from Sina Finance in the browser. The live lithium price is fetched only by GitHub Actions (`data/live.json`).

## Regulations (`regulations.json`)

The Regulations tab lists rules that change the cost, supply or demand for batteries for an Indian buyer. One entry per rule:
`id` (short, stable), `title`, `short` (≤ 55 characters, used in "Coming up"), `region` (India / China / EU / Other), `area` (Incentives / Trade & duty / Grid & storage rules / Standards & safety / Recycling & passports / Export controls & tax), `status` (In force / Starts later / Paused / Proposed / Bids under evaluation), `date` (YYYY-MM-DD: the next date that matters, otherwise the start date), `date_label` (plain words), `what` (what the rule says, own words), `impact` (what it means for an Indian buyer of cells, BESS or EVs), `effects` (from: Cost up, Cost down, Supply risk, Supply easier, Demand up, Compliance; "(long term)" allowed), `affects` (e.g. Cells, Storage cells, EV cells, EV packs, BESS, Cathode, Graphite, Lithium), `source`, `url`, optional `source2`/`url2`, `checked` (YYYY-MM-DD you last confirmed it on a source page).

When a rule changes in substance (status, date, rate), also set `changed` to today's date.

Daily: when a news item you add changes a rule (new rule, new date, status change such as a pause ending, a proposal being notified, bids opened), update that entry from a page you opened, set `checked` to today, and also update the matching `events.json` date. Add a new entry for any important new rule. Mondays: re-check the entries whose `date` is within the next 60 days and refresh `checked`. Never change a status or date without a source; keep internal company details out.

## Cell tender prices (`tenders.json`)

The Cells page compares public cell procurement bids with InfoLink's market average. When you find a new public storage-cell procurement result (ESS News, Energy-Storage.News, EnergyTrend, SMM) with prices per bidder, append one row per bid to `rows`: `date` (award or shortlist date, YYYY-MM-DD), `when` (e.g. "Nov 2026"), `buyer` (e.g. "CGN 5 GWh cell procurement"), `size` ("314 Ah", "≥500 Ah" or "587 Ah"), `kind` ("bid", or "range" with `lo`/`hi` when only a range is published, or "list" for list prices), `bidder`, `yuan_wh` (as published, including VAT), `usd_kwh` = `python3 scripts/convert.py kwh <yuan_wh>`, `source`, `url`. System-level awards (whole containers) go in `systems.json`, not here.

## India storage tenders (`indiastorage.json`)

The End use step of the value chain and the India storage page chart standalone battery storage tender results. When a news check finds a new **result** (not a tender launch) with discovered tariffs (Mercom, pv magazine India, Renewable Watch, SolarQuarter, Power Line, Energetica), append one row to `tenders`: `id` (`t-<agency>-<year>`, unique), `date` (the date the result was reported, YYYY-MM-DD), `label` (e.g. "GUVNL Phase X 500 MW / 1 GWh"), `agency`, `state`, `mw`, `mwh`, `hours` (mwh ÷ mw, rounded), `low` and `high` (lowest and highest winning tariff in ₹ lakh per MW per month, e.g. ₹2,32,000 → 2.32; use the same number for both if only one is reported, or `high: null` if only the lowest is known), `vgf` (as reported, e.g. "₹18 lakh/MWh", "Yes (PSDF)", or "Not stated"), `tenure` (contract years, or null), `winners` (short list), `source`, `url` (and `source2`/`url2` if a second article fills a gap). One row per tender, never per winner. Tariffs quoted in ₹/kWh (FDRE, RTC) are a different product: leave them out. Also add a new turnkey BESS EPC order with a disclosed value to `epc_orders` (`date`, `label`, `mwh`, `hours` or null, `inr_cr`, `fx` = that day's ECB US$-to-rupee rate from `data/history/fx.csv`, `scope` exactly as reported, `source`, `url`).

## Landed in India (`landed.json`)

Freight, insurance, duty and rebate assumptions for the "Landed in India" panels. The page reads today's cell and system prices and the ECB rupee rate by itself, so a routine update changes nothing here. Change a default only when a new public source justifies it (a customs notification, a new freight index reading), and update its note and source in the same edit.

Duty basis (one basis everywhere on the site, set 9 Dec 2026): `bcd_pct.evcells` 5% for cells imported to make EV packs (Notification 45/2025-Customs, S.No. 321, to 31 Mar 2028); `bcd_pct.cells` 10% for storage cells and `bcd_pct.bess` 10% for storage systems (S.No. 325). The 20% tariff rate is mentioned only as the rate without a concession. If a public source confirms that S.No. 319 (5% for cells used in other battery packs) was extended, storage cells can move to 5%: change `landed.json`, the Risk page duty lines in `risk_config.json` and the Bidding desk note together.

## Automotive cell cost calculator (`costmodel.json` → `auto`)

The Cost calculator page now models an automotive (EV prismatic LFP) cell and a CV pack. It starts from the storage-cell model in `costmodel.json` (which still drives the Cells and Materials steps) and applies the `auto` block: the EV-grade cathode premium (added to the processing fee), the EV-grade graphite price, the cell size (case/parts and part of manufacturing scale per cell; the 70% and 50% shares are the site's assumption), 5% customs duty on cells for EV packs, and the default fleet (pack kWh × vehicles). The market price and margin come from TrendForce's EV cell average (`evcells.json`); the rest of the pack comes from the pack calculator's heavy e-truck preset. A routine update changes nothing here. Update `cathode_premium_usd_t` and `graphite_usd_t` only from a new public price for power-type LFP or mid-grade artificial graphite, with the source in `auto.notes`.

## Battery pack calculator (`packmodel.json`)

The pack calculator on the Bidding desk prices cells from the site's live data (TrendForce EV cell, InfoLink 100/280/314 Ah storage cells, the 587 Ah tender price) and adds a modelled bill of materials from `packmodel.json`: part costs per pack, per cell and per kWh, three starting sets (`profiles`: heavy buses and trucks, light commercial vehicles, storage packs), the use presets, Indian customs duty on cells and on finished packs, and published pack prices to compare against (`benchmarks`). A routine update changes nothing here. Update `benchmarks` when BloombergNEF publishes its next annual battery price survey (December), and the `duty` text and rates only from a customs notification or a reliable report of one. Part costs change only with a public source, which goes in `notes`.

## Risk Navigator (tags only)

The Risk tab's evidence layer scores price and supply risk (0–10) for seven materials. A GitHub Action (`.github/workflows/risk.yml`, `scripts/risk.py`) recalculates everything after each push: never edit `data/risk.json`, `data/risk_history.json`, `data/pricelog.json` or `data/history/` by hand. Weights, the China-share figures, the stated assumptions for each material and the India facts (duties, cell capacity) live in `data/risk_config.json`; change them only with a new public source, and update the matching assumption text. The job also refreshes long price histories into `data/history/`: Guangzhou lithium carbonate futures (daily since July 2023, via Sina), LME copper and aluminium (daily since 2018, via Westmetall) and ECB exchange rates (US$-rupee, US$-yuan).

Each run also scores the same data as it stood a week earlier, so every driver carries `prev` (last week's score), `prev_detail`, `moved` (points it added to or took off the overall score) and, for news and date drivers, `new_items` / `gone_items` (the stories or dates that came in or dropped out since then). The site uses these to say why a score eased or rose under "What drives the score"; the week-on-week change shown is taken from that same run, so the reasons add up to it (to rounding).

The one thing a daily update adds is **risk tags** on news items and dates that change the supply or price outlook of a tracked material:
`"risk": [{"m": "<material>", "k": "supply" or "price", "s": <-3 to 3>}]`
- Materials: `lithium`, `cathode` (LFP cathode), `graphite` (anode), `cell_ess` (storage cells), `cell_ev` (EV cells), `copper`, `aluminium`.
- Sign: positive = tighter supply or upward price pressure for a buyer; negative = easier supply or downward pressure.
- Size: 1 = notable (one company or a small share of supply); 2 = significant (a country, a large producer, a tax or rebate change); 3 = major (an export ban or control, a shutdown of more than about 5% of world supply).
- `supply`: export controls and bans, mine or plant stoppages, new capacity starting (negative), sanctions, shipping disruption. `price`: tax, rebate or duty changes, price hikes or cuts announced by big makers, strong demand or glut signals, forecasts.
- Do not tag plain price reports (the prices already feed the score). Tag the date in `events.json` too when the change has a start date. Leave items with no clear effect untagged.
- The Risk tab now leads with "Coming up: what could change cost or supply": every `events.json` date in the next 90 days that carries `risk` tags (or a `cost`) is listed there, in the morning email (next 45 days) and in the hero, so tag dated rule changes carefully. Scores are kept as the evidence behind each material, not shown on the front.
- `cost` (optional, on an `events.json` date): only when a public source states the size of the change for buyers, e.g. a tax, rebate or duty with a stated rate. `"cost": {"on": ["cell_ev", "cell_ess"], "pct_lo": 0, "pct_hi": 6, "basis": "<one or two plain sentences: the rule and how much reaches buyers>", "url": "<the rule>", "url2": "<a source on pass-through, if any>"}`. `pct_lo`/`pct_hi` are the % change in the price of the materials in `on`; use 0 as the low end when pass-through to buyers is uncertain. The site turns it into rupees per e-truck, e-bus or storage pack. Never estimate a percentage the sources do not give; leave `cost` out and the page shows "no reliable cost figure".

## 2-3 year outlook (`scenario_config.json`)
The Risk tab's "The next three years" section comes from `data/scenarios.json`, which `scripts/scenarios.py` rewrites every night in the risk workflow (never edit `scenarios.json` by hand). It simulates lithium, copper, aluminium, LFP cathode, cells and the rupee under four scenarios, using the price history in `data/history/` (including the nightly Guangzhou futures curve, `lithium_curve.csv`) and the anchors in `data/scenario_config.json`.
- Update an anchor only when a new public forecast appears, from a page you opened: lithium `tight` (bullish bank or Fastmarkets/Benchmark forecasts), `glut` (bearish forecasts), `base.long_run` (a published long-term price); `copper.all` and `aluminium.all` (World Bank Commodity Markets Outlook, each April and October). Give the yearly average at `YYYY-07-01`, in US$/t on the site basis (yuan forecasts: divide by 6.70; do not remove VAT for lithium), and update that anchor's `note` and `sources` (text with publisher and date, URL).
- Forecast charts show one line (the middle), one shaded band (8 in 10 outcomes, P10–P90) and a thin "one possible path": `path` in each result, a typical simulated track (ends at the 40th–60th percentile, median monthly volatility), written by `scenarios.py`. The 1Y/3Y range buttons cut the forecast to the same span ahead.
- Never change `horizon_months`, `sims`, `seed`, the calibration settings, `curbs.premium` or the scenario list in a routine update. Run `python3 scripts/scenarios.py` after editing to check it still runs.

## CV outlook (`cvoutlook.json`, `assets/cvo-engine.js`)

- Do not edit `cvoutlook.json` in the daily update. It is exported from the CV fuel-mix model workbook, which is the master, and published only after the site engine has been checked against the workbook (all scenarios and test cases must match).
- The page recalculates cost per km, fuel mix and battery demand in the browser from that file. Nothing on the site writes back to the model.
- Site data never changes a model input. A change backed by an official, final, past-period figure (a scheme notification, a completed annual survey, a full year of VAHAN data) is proposed to the model owners; only they change the workbook.

- `data/cvo_observed.json` holds the latest published figures shown beside the model on the CV outlook page ("Model against the latest data"). These rows are display only and never change `cvoutlook.json`.
  - Monthly rows (`evShare`, `cngShare`, `dieselShare`) have a `history` list of `{"m": "YYYY-MM", "v": share as a fraction, "url": article}`. FADA publishes its vehicle retail data in the first week of each month, with the fuel-wise share of commercial vehicles (diesel, CNG/LPG, electric). When a new month is out, open a report of it (FADA's release, Autocar Professional, TractorJunction or CMV360) and append one entry to each of the three rows, using the exact percentages the article gives. Never fill a missing month by estimate.
  - Snapshot rows (`obs`, `when`, `url`): change one only when a newer public figure appears (a new BloombergNEF survey or outlook, a new Delhi CNG price, a full VAHAN year, a new truck cost-of-ownership study), with a working link and its date. Set `asof` to today when anything changes.
  - After any change, run `node scripts/cvo_check.js`. It records status changes (in line, watch, review, or review for three months running) in `changes`; the morning email shows a "CV outlook check" section only on a day a status changed. Do not edit `status` or `changes` by hand.
  - A gap over 20% in three consecutive monthly readings is passed to the model owners as a proposal; nothing on the site changes the model.
- Shared links to the CV outlook carry the settings in the address (`#cvo?s=PolicyPush&f=15&d=0.07`); keys are defined next to each setting in `CVO_CTL` in `assets/app.js`. Keep existing keys stable so old links keep working.

## Morning email

The email is sent by GitHub Actions (`.github/workflows/daily-digest.yml` running `scripts/send_digest.py`) at 6:00 am IST, once a day. After the morning update has been pushed and scored (usually about 4:15 am IST), the job waits until 6:00 and sends. Backup timers every half hour from 5:15 to 9:05 am IST send as soon as the update has landed; if there is no update by 8:00, a backup between 8:00 and 9:30 sends the latest data with a line saying which day it is from. After 9:30 a late update sends the email itself when it is pushed (until 11:00). No automatic email goes out outside 6:00–11:00 am IST, because GitHub timers can start many hours late. A marker on the `email-log` branch makes sure it goes out only once a day; it is built from the data files — the daily run does not send email itself. To make it useful:
- Write `meta.json` `note` as two short plain sentences (under 45 words in all): first the price picture, then the single most important story. It is the preview line people see in their inbox (the email itself opens with "What matters today", built from the `so` lines).
- On a news item that meets an alert rule, add `"alert": true` and `"alert_reason"` (2–4 words, e.g. "1.6 GWh India tender"). Also add `"short"`: the story in at most 70 characters, own words, plain (e.g. "Andhra Pradesh tenders 5 GWh of standalone battery storage"). It runs in the moving strip under the site header, so it must make sense on its own. Alert rules: an Indian battery-storage tender or award of 1 GWh or more; a change to Indian customs duty, PLI, BIS or battery rules; a Chinese export rebate, export control or tariff change on batteries, cells or lithium; a new product, price cut or large order from a competitor in Indian electric buses, trucks or batteries. Price alerts are worked out by the script.

### Price alerts (`alerts.json`)

The email's price alerts come from `data/alerts.json`, Aniket's own settings: a `levels` list (for `fut` lithium futures, `cell` 314 Ah cell, `ev` EV cell, `sys` 4-hour system: an `above` and a `below` price, or null) and `moves` (the one-reading change, in %, that triggers an alert). A level alert fires on the morning a new reading crosses the level; while the price stays beyond it, that tile says so. Alerts sit at the top of "Key prices". Never change `alerts.json` in a routine update; only when Aniket asks.

## Dates to watch (`events.json`)

When a news item you add names a future date that matters to a buyer — a tender bid deadline, a commissioning deadline, a rule or tariff that starts on a date, a big factory start, a trade show — also add it to `events.json`: `date` (YYYY-MM-DD; for a month only, use the 1st and add `"precision": "month"`), optional `end` for multi-day events, `what` (one line, own words), `kind` (India tender / Rule change / Supply / India competitor / Event), `source`, `url` (the same article). Also add `short` (at most 50 characters, written so a countdown can follow it, e.g. "SECI 3.2 GWh storage bids due" → the strip shows "… in 4 days"). Past dates drop off the page automatically; delete entries more than 60 days old.

## News categories (cover every one each week)

Each daily run should aim for a spread: **at least 2–3 `CVs` stories** (e-buses, e-trucks, e-LCVs: India first, then global bus and truck makers and pack news), **at most 3 BESS stories**, at most 3 lithium items, and one from Packs & BMS or R&D whenever something new is published. If fewer than 2 CV stories are new that day, say so in the run summary rather than padding.

| Category | What goes in it | Where to look |
|---|---|---|
| Lithium & materials | Lithium, cathode, graphite, electrolyte prices and supply; mines and export bans | SMM, Mining Weekly, Bloomberg headlines |
| Cell makers & competitors | Global cell makers: results, new plants, market share, big supply deals (CATL, BYD, EVE, CALB, Hithium, Gotion, LGES, Samsung SDI, SK On, Panasonic) | CnEVPost, Battery-Tech Network, company press releases |
| Packs & BMS | Battery packs, cell-to-pack, swappable packs, thermal design, battery management systems (BMS) and BMS chips (NXP, TI, Infineon, ADI), pack makers | electrive, Charged EVs, Battery-Tech Network, CnEVPost, EVreporter |
| R&D & new products | New cells and chemistries (sodium-ion, solid-state, LMFP), new storage products, research results, patents | Battery-Tech Network, CarNewsChina, The Driven, Energy-Storage.News |
| Energy storage | Global storage tenders, prices, deployments, forecasts | ESS News, Energy-Storage.News, TrendForce/EnergyTrend, Wood Mackenzie |
| EV market | Global and Indian passenger EV sales (cars, two- and three-wheelers), new models, pack sizes | CnEVPost (CPCA/CAAM), electrive |
| India BESS | Indian storage tenders and awards (SECI, NTPC, NHPC, SJVN, state utilities), BESS factories and integrators (Tata Power, JSW, Waaree, Reliance, Trontek, GoodEnough) | Mercom India, Saur Energy, pv magazine India, ET EnergyWorld |
| E-buses & e-trucks | Indian e-bus, e-truck and e-LCV orders, launches, monthly sales (Vahan) and tenders (CESL, PM e-Bus Sewa, PM E-DRIVE, BEST, BMTC, DTC, state transport undertakings); makers such as Tata Motors, Olectra, JBM, PMI, EKA, Eicher, Switch, Montra, Blue Energy, IPLT, Euler; global e-bus and e-truck makers when they change pack sizes or chemistry | Autocar Professional, ETAuto, EVreporter, CV Magazine, Sustainable Bus, electrive, CESL tenders page |
| Indian cell & pack makers | Indian cell, pack and BMS makers and their plants (Tata Agratas, Amara Raja, Exide, Ola, Lohum, Log9, TVS Indeon, Exponent, Reliance) | Autocar Professional, ETAuto, EVreporter, The Machine Maker |
| Regulation & trade | Tariffs, export rebates, PLI/MHI, BIS/CEA rules, EU Battery Regulation and passports, US FEOC rules | CnEVPost, Mercom, PIB, EU sources |

## Steps

1. Check each source above. Record only new, verified figures.
2. Append new rows to the series files (`lithium.json`, `cell314.json`, `systems.json`) with `date` (YYYY-MM-DD), value, `source`, `url`, `note`.
3. Update the matching card in `latest.json`: `price` (formatted, e.g. "$15,010"), `asof` (e.g. "21 Oct"), `move` (signed %, e.g. "−2.1% in a week", using a real minus sign "−"), `direction` (`down`/`up`/`flat`), `source`, `url`.
4. Add up to 15 new news items to `news.json` (fields: `id` = next `nNN`, `date`, `day` e.g. "21 Oct", `headline`, `seg`, `so`, `impact`, `weight` (see "What it means"), `category` = one of the categories listed below, `effect` (2–3 words), `direction` (`down` = pushes prices or demand down, `up` = pushes them up, `flat` = neutral), `source`, `url`, `sources` = source names joined by " · ", optional `source2`/`url2`). Do not write `added` (the day a story reached the site); the pruning script stamps it. **Pruning: never delete stories by hand.** After adding news, run `python3 scripts/prune_news.py`. It stamps `added` on the new stories and moves expired ones to `data/news_archive.json` ("Older stories" on the News tab, and in the site search): `weight` 1 after 14 days (90 days if it carries `risk` tags, because those feed the Risk Navigator), `weight` 2–3 after 30 days, oldest first, keeping at least 3 stories in every category. Never edit `news_archive.json` by hand.
5. Update `data/meta.json`: `updated` (YYYY-MM-DD), `updated_label` (e.g. "21 Oct 2026"), `note` (one line on which prices moved).
6. Validate: every file parses as JSON (`python3 -c "import json,glob;[json.load(open(f)) for f in glob.glob('data/*.json')]"`), and no displayed field (anything other than `url`/`url2`) contains "CNY", "RMB" or "yuan".
7. Commit to `main` with a message like `Daily update 21 Oct 2026` and push. GitHub Pages republishes within a few minutes.

## Header search (`assets/search.js`)

The search box in the header (also Ctrl K / ⌘K, or `/`) runs entirely in the visitor's browser: no AI model, no API, nothing sent anywhere. It indexes what the site has already loaded each time it opens: prices, risk scores, the 3-year outlook, news, regulations, upcoming dates, the five cell and pack trackers, the glossary and the main pages and sections. New stories, rules, tracker rows and prices are picked up automatically; nothing to update by hand.
- A result jumps to the exact card or section (price cards `#pc-<key>`, chain sections `#sec-<title>`, `#news?story=`, `#rules?rule=`).
- Industry synonyms and intent words live at the top of `search.js` (`SYN`, `INTENT`). Add a synonym there when people use a word the site does not (e.g. a new abbreviation).
- The last row always offers "Search the web", which opens an ordinary Google search in a new tab.
- Direct answers are worked out in the browser from the same data (never guessed): a price now, its change over a day / week / month / 3 or 6 months / year ("How much did lithium fall this month?"), a 2027–2029 outlook ("EV cell price 2028"), the landed cost in India from the Bidding desk ("landed cost of 314 Ah cell"), and a date ("When does the China export pause end?"). Matched words are highlighted, with a snippet when they matched only in the story's "What it means" text.
- A "Didn't find what you needed?" link under the results opens an email to `profile.json` → `feedback_email` with the search filled in; it is hidden while that field is empty.


## Security settings (from the IT security review, 8 Dec 2026)

- Both pages carry a Content-Security-Policy meta tag: everything must load from the site itself (`'self'`). Do not add third-party scripts, fonts, trackers or iframes, and do not fetch other sites from the browser; any outside data is fetched by GitHub Actions and saved into `data/`.
- No browser storage (localStorage, sessionStorage, cookies). The code clears the three keys earlier versions saved.
- No company logo or branding on the site or in the email (the mark is `assets/mark.svg`, rendered to `logo.png`, `icon.png`, `apple-touch-icon.png` and `email-mark.png`). Pages carry `noindex`; there is no robots.txt.
- Nothing internal: no notes about company systems, mail flows or security controls in code comments or docs.

## Stocks tab (share prices, and why they moved)

- **The front page** has four parts:
  - A ranked bar chart of the 12 makers for a chosen period (Day, Week, Month, This year, 1 year), with the Chinese and Korean averages.
  - "What moved the sector this year": the average Chinese and Korean lines, as % change from the start of the year, with numbered event dots and an event list.
  - "The forces behind the moves": theme cards.
  - A folded "All the numbers" table.
- **Clicking a company** opens `#stocks?co=<key>` (catl, byd, calb, gotion, eve, rept, sunwoda, farasis, greatpower, lges, sdi, skinno). The company view shows:
  - US$ price, changes and the 1-year range;
  - for CATL and BYD, the Hong Kong vs Shenzhen gap;
  - a rebased chart with the country average and compare chips;
  - numbered events, with that day's share move from the data;
  - strategy lines;
  - matching stories from the News tab (matched on `aliases` in the headline).
- **Charts:** the company chart shows the share price in US$ (converted at each day's ECB rate, `series_usd`) or % change vs peers (0% = no change), for 1M to 5Y. 5Y loads `data/stocks5y.json` (weekly closes for five years) only when picked. The makers' average is a chained equal-weight index, so makers listed later join fairly. Lines for listings that started after the period began are left out of the % view, with a note.
- **Share prices** (`data/stocks.json`) fill themselves: `.github/workflows/stocks.yml` runs `scripts/stocks.py` straight after the early-morning update (so the previous trading day's close is on the site before 6 am IST), with a 5:45 am backup, and again at 14:15 IST on weekdays after Asian markets close. A bar for a market that is still trading is left out, so only closes are shown. **Never edit stocks.json by hand.**
  - The list of companies is in `data/stocks_config.json`.
  - Sources: Eastmoney, then Tencent or Sina for China and Hong Kong; Naver for Seoul; Yahoo only as a last resort, since it blocks GitHub with error 429. Exchange rates are ECB reference rates.
  - A failed fetch keeps the last row with `stale: true`.
- **Why it moved** (`data/stocknotes.json`) is written by hand, only from articles that were opened:
  - `events[]`: `{date (YYYY-MM-DD, the trading day the shares reacted), cos: [company keys], scope: "co" | "china" | "korea", title (≤ 45 chars), text (1–2 sentences, own words), source, url, more: [{source, url}] (optional)}`.
    - `scope` "china" or "korea" puts a numbered dot on the sector chart. "co" shows only on the company page.
    - Add an event when a story explains a big move (roughly ±5% in a day for one maker, or most makers moving together).
    - Update an existing event instead of adding a second one for the same day and subject.
  - `companies.<key>`: `what` (one line), `aliases`, `strategy: [{text, source, url}]` (3–6 lines). Change strategy lines only when a public source changes them.
  - `themes[]`: `{title, tone: up | down | mixed, what, effect, sources[]}`. Keep about 6–8 and refresh them when the story changes.
  - **Rules:** no yuan, CNY or RMB amounts anywhere (use % or US$); no Bloomberg login (use free republications as for News); never invent a reason. If no public article explains a move, add no event.
- **Market information only, not investment advice.** The footnote says so.
- **Checked facts:**
  - SK On is not listed, so the tab shows its parent, SK Innovation.
  - The BYD Hong Kong discount to Shenzhen (about a third in late 2026) is real. It was checked against Investing.com quotes.
