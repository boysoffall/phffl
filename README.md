# PHFFL | The Race to Three — independent website

This repository is a portable, static recreation of the verified PHFFL site as of December 22, 2026. It is independent of ChatGPT, its Sites runtime, subscriptions, and AI-generated updates. The original newspaper HTML and PDF, images, styling, homepage, owner profiles, archive, transaction records and podcast links are preserved.

**Public repository and website.** On GitHub Free, free GitHub Pages requires a public repository. The repository contains public-source Sleeper account identifiers, the historic league data provided for the site, and the site's code/assets. There are no passwords, private account credentials or service tokens. The website requests search engines not index pages, but it is public and anyone with its URL may copy its contents. Do not add information that is intended to be private.

## Initial setup

1. Create a free GitHub account (https://github.com/signup), verify your email, and choose the username for the website URL.
2. Create a **public** repository named `phffl`; put these unzipped files, including the hidden `.github/workflows/refresh.yml`, on its `main` branch. This is best done with Git so the workflow directory is not missed. Do not upload the zip as the only repository file.
3. Open the repository's **Settings > Pages** and choose **GitHub Actions** as the publishing source. In **Settings > Actions > General**, ensure Actions are allowed and the workflow can write repository contents. No paid plan, payment method, API key, or domain is required.
4. Open **Actions > Refresh and publish PHFFL > Run workflow**, select `main`, and wait for the first successful deployment.
5. In the Pages settings use the actual published URL, normally `https://USERNAME.github.io/phffl/`. Verify the homepage, Press HTML/PDF, records, links, and live refresh status before handing the link to the league. Never delete or disable the previous hosted archive before the migration is verified.

A scheduled run starts around **8:07 a.m. Central time every day**, including Wednesday; GitHub scheduling may start late. It retrieves Sleeper and podcast RSS directly from their public sources and verifies actual scored weeks, regular-season standings, and prior history. New Sleeper seasons are linked by the verified predecessor league ID and verified owner identity. The job saves the last known verified state in Git, deduplicates transactions and episodes, publishes the static website, and signals a failed feed so the commissioner can review. A daily commit keeps the public repo active; GitHub may disable scheduled workflows if a public repo is inactive for 60 days. Check Actions if updates stop. GitHub Actions standard runners and Pages are free for public repositories, subject to platform limits and terms.

## Local verification and manual refresh

Requires Node.js 22 or newer; no third-party npm dependencies.

```sh
node scripts/test.mjs
node scripts/refresh.mjs
node scripts/test.mjs
python3 -m http.server 8000 --directory public
```

Open http://localhost:8000. For the latest automatic refresh, check the timestamp at the bottom of the homepage. The refresh script writes only `archive-data/state.json` and `public/data.json`; the workflow automatically publishes only the `public/` folder.

## PHFFL Press remains manual

The newspaper files in `public/issues/` are authored and published manually, never generated or modified by the scheduled job. To publish a future edition, add the HTML/PDF and any new supporting images, then update the press/archive listing and home-page Press tile in `public/app.js`. Commit the changes; the push triggers the publication workflow. There is no AI subscription or publishing dependency. Maintain the visible homepage branding and league rules as desired. Do not include API credentials in files or commits.

## Data preservation

- `archive-data/baseline.json`: original verified historical archive (2005 titles onward).
- `archive-data/state.json`: initial verified source checkpoint plus updated seasons/episodes.
- `public/data.json`: rendered data snapshot; contains 1,569 verified games, 22 owners, 122 podcast episodes, 447 transactions at migration, increasing as verified records arrive.
- `public/issues/week-15.html` and `public/issues/week-15.pdf`: exact previous holiday edition files.
- `scripts/refresh.mjs`: dependency-free updater; source failure preserves previous good data and rejects missing games/changed verified champions.
- `scripts/test.mjs`: regression checks for historical preservation, outage handling, transaction preservation and all page routes.

Sources: https://api.sleeper.app/v1/league/1354191741766348800 and https://anchor.fm/s/3433ef94/podcast/rss. GitHub Pages/Actions documentation: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site and https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax.

## PHFFL Player Hall of Fame

The Players route (`#players`) features documented starter scoring, career and season win-loss-tie records, owner history, title rosters, championship starts, and permanent, formula-based Hall of Fame inductions. ESPN weekly box scores recovered via the commissioner's authenticated league archive are normalized and checked against the verified score archive using `scripts/import-espn.mjs`. They are stored as sanitized `archive-data/player-lineups/espn-YYYY.json` files. No ESPN credentials are stored and the automatic refresh does not attempt signed-in requests. New ESPN history is appended through manual recovery; Sleeper player data refreshes daily with the rest of the site. Partial ESPN lineups are labeled; 2005–2009 have no recoverable PHFFL player lineups. Cross-platform player records are merged with ESPN IDs from Sleeper's public directory or unique exact-name and same-position matches across adjacent archive eras; ambiguous identities stay separate. Defense franchises are mapped across relocations and renames. Verified PHFFL totals never include estimates. Version 2 replaces the initial pre-launch ballot: two inductees per completed league season (42 seats through 2025), restricted to players with a verified retirement or at least two full completed NFL seasons away and no current NFL roster or recent appearance; unknown status is excluded. The public nflverse player directory refreshes every run. Eligibility covers QB/RB/WR/TE/K. Normally 40 PHFFL starts are required. Scores weight positional career points percentile (45%), best three season-relative peak percentiles (25%), positional starts percentile (15%), championships capped at three (10%), and recorded win percentage (5%). Pre-ESPN production from nflverse weekly stats (2005–2009) is stored in archive-data/legacy-production.json. A 60% credit of standard NFL fantasy points and games in qualifying top positional seasons is a separate estimate for Hall scoring, never actual PHFFL points, starts, owners, titles, or win-loss. For legacy eligibility require five documented starts, two qualifying early seasons and 40 combined documented/estimated games. Five inaugural seats are reserved for founding-era veterans excluded by the general list; rank by positional early-career NFL production percentile (70%) and best three early seasonal rank percentiles (30%). Some candidates have no matched PHFFL record and are displayed only for owner confirmation. New seats open annually; induction remains permanent in archive-data/hall-of-fame.json, with NFL comebacks suspended from the active retired roll until eligible again. Source: https://nflreadr.nflverse.com/reference/load_players.html and https://nflreadr.nflverse.com/reference/load_player_stats.html.

The **All players** and **Active players** tabs include current-season-inclusive Hall scores and informational career outlooks. They use the same five weighted factors and position-adjusted established-career benchmarks; short careers are provisional, and official retired-only induction results are not changed. First-ballot track requires 85+ points and 80+ documented starts; likely lock requires 75+ and 55+ starts. Potential requires 60+ and 25+ starts, or an early-career exception (within four NFL seasons, 12+ starts and an 85th-percentile peak; or within five NFL seasons, 20+ starts, score 45+ and a 65th-percentile peak). Otherwise, 40+ starts, five or more NFL seasons, or a recent NFL exit are unlikely; younger or less-documented careers are too early. These are heuristic outlooks based on actual PHFFL results, not modeled future stats or calibrated probabilities. Unknown NFL status receives no forecast. The daily refresh recomputes career scores separately from the permanent Hall registry.

### Defensive Legends

A separate permanent season-level Hall wing (`#players/defense`) honors D/ST franchise-seasons with at least eight documented PHFFL regular-season starts. Regular-season points and points per start must both reach the 90th percentile of qualifying franchise-seasons (midrank for ties; postseason excluded; no pre-2010 estimates). Championship roster membership in that season reduces each threshold to the 85th percentile; a winning title-game start receives recognition but no extra bonus. The inaugural ballot evaluates all recovered completed seasons together; thereafter only newly completed seasons are evaluated against their historical comparison pool. No annual cap or individual Hall seats are used. Inductions freeze the season's metrics, percentiles, population, championship evidence, and class in the separate `defensiveLegends` registry within `archive-data/hall-of-fame.json`; incomplete season archives do not advance the ballot. Existing defensive plaques are never removed for subsequent performance or percentile changes.

## The Race to Three: Maroon Jacket Club

The `#dynasties` route honors completed chapters; `#dynasty/1`, `#dynasty/2` and future chapter numbers give the winning owner's dynasty profile. The chapter registry starts in 2005 and advances only after a verified third championship, starting the next race from zero in the following season. Malcom won Chapter I (2012, 2015, 2016); Ben Nielsen won Chapter II (2019, 2022, 2025). Their championship outside their winning chapter is counted only toward lifetime titles. The Maroon Jacket, championship ring and Empire Pot are owner honors, distinct from the player Hall of Fame; the pot did not exist for the first chapter. Award amounts and designs are not inferred. Profiles use chapter-scoped standings, documented scores and owner-specific starts (2010 onward). The player archive publishes verified winning championship lineups, noting incomplete lineups, and the best start per player/owner/season. The site's existing daily refresh keeps these data-driven pages up to date.


### Trade Center

The Transactions tab defaults to completed trades. Historical Sleeper seasons (2023–2025) are backfilled once the original league, season and owner identities match the verified standings; failed years are retried and recovered deals retained. The refresh scans Sleeper transaction rounds 0–22 (including its offseason activity), deduplicates transaction IDs, and keeps transactions from live-season snapshots. The trade leaderboard counts one deal per involved owner, and each pair of participants in a multi-team deal counts once toward shared trade-partner frequency. Historical roster ownership is resolved season-by-season, not assigned to a franchise's current owner. Draft-pick transfers and FAAB recorded in Sleeper are displayed; no trades or offline draft-pick history are inferred from ESPN or other sources. Coverage and trade receipts are available on the page. The current daily refresh automatically adds newly completed deals.


### Commissioner-confirmed early championship rosters

`archive-data/confirmed-title-rosters.json` stores explicit, partial roster confirmations for the pre-box-score era. The player rebuild validates each listed champion and player identity against the verified league titles and NFL directory, adds one roster title per confirmed season, and retains existing career stats. The 2006 Boys of Fall roster includes Larry Johnson, Steven Jackson and T.J. Houshmandzadeh. No title-game starts, scoring, full roster, or owner win-loss data are inferred. Title-only players have searchable career profiles, and the source is labeled on the champion, owner and player pages. Previously inducted Hall members remain unchanged.


### The PHFFL Trade Tribunal

`#tribunal` (linked from the Trade Center) evaluates Sleeper trades once at least two calendar years old, measuring the realized value in the first two years or until a verified chapter redraft. Each side receives credit for actual PHFFL full-week starts during ownership: positive points above that season's position-specific 25th-percentile starter. The asset tree follows verified rookie draft selections and subsequent releases and trades. Later packages use proportional trailing starter-production weights (25-point player floor; round-one / round-two / later picks weighted 100 / 40 / 20) and test equal-asset attribution as a sensitivity check. Grades are directly traceable or stable estimates; incomplete, model-sensitive, FAAB, multi-team and immature cases do not enter win/loss statistics. The draw minimum is a 20-value-point gap and 55% share; moderate starts at 60%, landslide at 70%. Win percentage counts wins divided by all graded cases; robbery leaderboards rank landslides by value-point difference. This measures realized lineup production, not dynasty market value or hypothetical alternative decisions.

The daily player refresh calls `scripts/trade-tribunal.py` (Python standard library only). The build-only sanitized source cache `archive-data/player-lineups/trade-evidence.json` records verified historical non-trade releases and original rookie pick selections; active seasons refresh draft evidence and use the verified all-move archive. The public player JSON includes the case scores and expandable trees; any source failure retains the prior results and marks the Tribunal stale. No external paid services are called and chapter/Hall of Fame rules are unchanged.


The Trade Center and Tribunal landing pages present the same compact owner ledger first (total completed trades, wins, losses, draws, and outstanding cases split into waiting and review), followed by a newest-first timeline of received assets. Each timeline entry expands to the original trade receipt, score and trade trees; advanced partner/robbery rankings and methodology are available separately below the timeline. The owner ledger includes every completed trade, never just graded cases.

### Rookie Draft Room (staged)

The authenticated ESPN historical Draft Recap boards distinguish keepers from non-keeper entries. The 2015 commissioner announcement is corroborated by all 12 rookie/owner records; ESPN also confirms Jordan Howard as Taylor Malcom's 2016 selection, completing the known one-round 2016 class at 1.12. The commissioner’s dated 2011–2014 announcements provide all four announced first-round orders, preserved in the corresponding draft-year boards. In 2012, ESPN's three non-keeper rounds match the announced online draft order, including the reversed second round; 18 NFL rookie pick numbers are reconstructed and marked as such, with gaps for veteran and defense selections. All 12 picks in both 2013 and 2014 are directly confirmed by dated pick announcements; 2014 matches ESPN player/owner records. The 2013 sixth selection (Giovani Bernard) is established by the announced order and adjacent fifth and seventh selections despite a repeated ordinal in its announcement; the 2014 tenth selection (Davante Adams) is explicitly corrected in the commissioner’s announcements. The 2011 first round is provisionally reconstructed using the announced order, ESPN roster entries, 2011 PHFFL starting lineups, and contemporaneous dynasty values (https://www.pff.com/news/fantasy-2011-dynasty-rookie-draft-first-round-review). Four player/owner associations rely on starting lineups; their draft status is inferred, not verified. A May 23, 2016 commissioner announcement confirms a two-round expansion planned for the next rookie draft; 2017 was a startup and the 2018 rookie draft had two rounds. The remaining 12 2011 ESPN rookie entries are unconfirmed acquisitions, excluded from selection counts, grading and the owner ledger. The 78 numbered 2011–2016 rookie picks receive estimated grades using documented lineup scoring, including incomplete individual lineups; no missing points are fabricated. The 2016 player grade uses 2016 and 2017 production but owner points stop before the 2017 chapter redraft. All numbered, mature classes share the same slot-band comparison pool (19 and later includes third-round 2012 selections).

The 2018–2022 commissioner-maintained, offline rookie draft boards supply 118
documented selections (two 2.12 slots were unfilled). The verified Sleeper
draft evidence supplies 72 more for 2023–2025. The 2013/2014 mini-drafts and
the 2017/2026 startup drafts are not rookie drafts. The 2020 team name
Diggs in a Blanket is not yet tied to a verified owner; both selections
remain in the individual boards but are excluded from owner attribution.

The grading script compares position-adjusted two-season PHFFL starter
production against the same draft-slot band (1–4, 5–8, 9–12, 13–18,
19 and later). Relative percentiles are calculated across complete classes; a
future class may shift the benchmark. Owner starter points and career
points remain separate from the pick grade. No documented starts does
not mean no NFL playing time. A single partial ESPN lineup in 2019 is
flagged on affected grades. The 2025 class will be graded when its
second PHFFL season is finalized. The daily player archive refresh
rebuilds grades using the committed historical draft boards and Sleeper
evidence; it retains the previous results if grading fails. No Drive
connection or raw private document is published.

### Draft & roster archive

The 2010 ESPN roster-entry board contains all 276 entries (23 platform rounds, 12 owners). Since the league began in 2005 and ESPN rounds can reflect roster entry, not the original draft, the board is not displayed on the website or included in draft analytics. The normalized records are retained for research only in `archive-data/espn-2010-roster-migration.json` (not published to Pages; the GitHub repository itself is public). No startup/rookie grades or original draft order are inferred.

The public draft archive adds the documented 2017 ESPN startup (228 picks),
2026 Sleeper startup (252 picks), 2013 mini-draft (89 of
90 slots), 2014 mini-draft (29 of 32 slots, including two draft-pick rights),
and 42 offline 2016–2024 rookie-pick movement records (22 from prior trackers, 20 recovered from dated commissioner announcements; 2017 rights were superseded by the startup). The movements are not added
to the historical Sleeper trade totals or Tribunal scores, because the
other assets involved are generally unknown.

Every view has a shared historical owner selector. Startup chapter points
and title memberships are calculated from the same existing player archive;
championship roster views show 2010–2025 rosters and the confirmed partial
2006 roster, with unavailable roster years explicitly identified. The
Champions page and individual owner pages link to these views. Static
historical boards are stored as normalized selections only, not copies of
private spreadsheets. The current rookie grade snapshot is a fallback;
daily player-archive refresh recalculates the live rookie grades from the
verified historical boards and Sleeper evidence.

### Constitution & traditions
The 2014–2023 commissioner announcements also document seven season award records (including unknown awards explicitly flagged), three Nerf Howler results, the 2016 scoring and roster expansion changes, and the 2018 implementation of Standings Week. Only normalized league facts, not private messages or identifying account data, are published.

The final navigation item (`#constitution`) documents the 2005 founding story, Race to Three, owners-meeting governance, traditions, year-specific economics and league milestones. Historical owner materials are summarized, with offseason proposals distinguished from adopted settings; private applicant information is not published. Public Sleeper competition configuration is whitelisted into each daily season snapshot. A verified December 24, 2026 snapshot is available until the first successful daily configuration refresh. The commissioner supplied the locked 2026 poll: annual dues $100 ($75 to prize pool, $25 to Race to Three), $900 annual prize pool, $300 annual Empire Pot contributions at 12 owners, top-three payouts $540 + $120 Standings Week, $225 and $135; two-player Dirty Dan Taxi Squad, three rookie rounds and Wednesday 8 p.m. waivers. This supersedes the pre-vote application fee structure, which is retained as history. The actual collected pot balance is not inferred. Future offline amendments require commissioner confirmation.

## The PHFFL Oracle

`public/oracle.html` is linked from the league navigation. Its read-only Cloudflare Worker, `phffl-oracle`, runs separately from GitHub Pages at `https://phffl-oracle.phffl-league.workers.dev`. The source is in `oracle/`: `worker.mjs`, `evidence.mjs`, `deployment.json` (Cloudflare multipart module-upload metadata, first-deploy migration), and `test.mjs`. No client API keys or payment settings are needed. The live Worker reads only `public/data.json`, `public/players.json` and `public/draft-history.json` from the public main branch, caches them for up to five minutes, and computes bounded evidence before generating an answer. It does not read private repository data or browse other websites. The Constitution summary contains the same commissioner-confirmed 2026 poll values as the site; update it alongside any approved rule change.

The free-budget controls are server-side: 100 attempted questions/day league-wide and 20/connection/day (UTC reset), counted atomically by a SQLite Durable Object. An obvious-abuse filter and a separate Gemma 4 26B relevance-classification call precede its answer-generation call; the latter gets a bounded excerpt and no tool or account permissions. Allowed website origins are the existing GitHub Pages origin and PHFFL domain variants. Origin headers are not authentication, IP limits may be shared, and an attacker may still exhaust the daily budget, so the global cap and the provider's Workers Free quota are important. Never upgrade to a paid plan without commissioner approval. No chat history is saved by the application; the user sees the Cloudflare AI processing notice, archive timestamp and source links. Queries are independent (a follow-up must include the necessary league context). Rate-limit storage contains only salted daily IP hashes and counters, overwritten at the next UTC day, not messages or raw IPs. Questions about live NFL news and injuries cannot be reliably answered from the archive alone.

Version 13 adds deterministic football-context routing for comparative team-seasons, historical lineups, player-season records, Hall eligibility and Defensive Legends, with a shorter conversational answer policy and a narrowly scoped, verified fallback if the topic classifier is unavailable. Historical and current team aliases resolve to owner-season pairs, including optional articles and possessives. Exact season comparisons consider PPG, record, margin and championship results, and record leaders use computed answers. The authoritative owner directory is now exposed to the answer writer independently of analytical results. Current/ former membership is never inferred from player starts; complete cohort questions preserve every owner. Broad creative owner questions use full career/recent-season profiles and a per-owner completeness check before delivery. Large creative owner assignments use compact indexed opinions from the existing Gemma model, archive-rendered facts and focused GPT-OSS repair only for missing entries; partial results are explicitly disclosed. Run `node oracle/owner-context-test.mjs` for 36 additional owner and population scenarios plus the real request pipeline with simulated missing-owner drafts, repair, fallback and classifier recovery. The model, 9,000-neuron cap and visitor/site quotas remain unchanged. Run `node oracle/benchmark-test.mjs` for 44 archive-grounded question scenarios, including the Dec. 27 live regression. This is an offline reasoning benchmark rather than an independent AI prose-quality score. `node oracle/context-test.mjs` replays the five audited questions and related variants, including mocked production request paths.

Run `node oracle/test.mjs` to check the evidence layer against the current archive, alongside `node scripts/test.mjs` for site regressions. The Worker is deployed via Cloudflare's multipart API with AI and two SQLite Durable Object bindings. For subsequent deployments preserve both existing bindings/classes, and omit the first-deploy `migrations` field (migration tag v1 is already applied); do not recreate the storage objects. Keep the production Worker URL unchanged or update `public/oracle.js` if it changes. The Cloudflare model response and relevance guardrail are probabilistic; test live questions and refusals before treating a changed version as ready.


### Oracle v14: prepaid premium reasoning
GPT-6.2 Sol via the OpenAI Responses API, store:false, with Cloudflare Workers AI fallback. The encrypted Worker secret OPENAI_API_KEY enables premium calls. The free relevance classifier and deterministic factual lookups remain in place. SQLite quota reservations use integer microdollars, $4.75 per UTC month and $9.50 cumulative until explicitly increased after credit replenishment. Per-call byte-based reservation bounds use full-price input and output including reasoning, reconciled to conservative usage charges. Unknown/timeout charges remain reserved. No auto-recharge or exposed API key. Provider errors fall back to Cloudflare. /health reports aggregate reserved/settled spend and confirmed paid calls, no credentials or visitor records.


### Oracle v15: owner trajectory analysis
Owner trend is a reusable archive-backed metric comparing the latest requested regular season (minimum six games) against the three immediately preceding documented seasons, using weighted win percentage and scoring context. Negative change ranks decline; positive change ranks improvement. New owners lacking a baseline are excluded. Opinion framing is explicit; no unsupported forecast or character claim. Premium response generation and the existing free fallback remain unchanged.

### Player scoring record book

The Record book now links to `#records/players`: highest single-game score (one personal best per player for the selected period), highest single-season total (each player-season), and total career starter points. Filter by archived position or by season (game/season modes). All results use the verified `public/players.json` archive, including regular season and postseason/consolation; no Hall-only legacy estimates or bench scoring. Partial archive and current-season limitations are disclosed; rankings use hundredths of a point with shared ranks for ties. The daily archive refresh updates the leaderboards automatically.

### Owner scoring and record leaderboards

The League Records tab includes career and single-season regular-season leaderboards, with current/former/all owner and season filters. Rankings cover wins, losses, games, win percentage, points scored, PPG, scoring margin and fewest points allowed per game. Rates are computed from official standings as weighted ratios (ties = half a win), with 30 career games / 8 season games minimum. In-progress seasons are labeled and only verified games enter totals. Historical ownership and prior weekly records remain unchanged. The feature updates with the daily data refresh.

The Single season rank selector also groups Hall of Shame records: most losses, fewest wins, worst win percentage, fewest points, lowest PPG, worst scoring margin, most points allowed and most points allowed/game. Negative season rankings exclude unfinished regular seasons; rate rankings retain the minimum game threshold. Career totals retain their prior semantics.
