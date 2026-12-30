"""Sleeper-only realized trade returns. No private account data and no AI calls."""
import argparse, collections, datetime as dt, json, os, pathlib, statistics, sys, urllib.request
from zoneinfo import ZoneInfo
from concurrent.futures import ThreadPoolExecutor
ROOT = pathlib.Path(__file__).resolve().parents[1]
UTC = dt.timezone.utc
CENTRAL = ZoneInfo("America/Chicago")
EVIDENCE = ROOT / "archive-data/player-lineups/trade-evidence.json"
ROUNDS = list(range(23))
POSITIONS = {"QB","RB","WR","TE","K","D/ST"}
read = lambda path: json.loads(pathlib.Path(path).read_text())
date = lambda value: dt.datetime.fromisoformat(value.replace("Z","+00:00"))
ms = lambda value: dt.datetime.fromtimestamp(value/1000, UTC)
iso = lambda value: value.astimezone(UTC).isoformat().replace("+00:00","Z")
now = lambda: dt.datetime.now(UTC)
def atomic(path, value):
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(value, separators=(",",":"))+"\n")
    temp.replace(path)
def fetch(path):
    with urllib.request.urlopen("https://api.sleeper.app/v1/"+path, timeout=25) as response:
        return json.load(response)
def year_rows(data, year):
    return [r for r in data["seasons"] if r["platform"]=="Sleeper" and int(r["season"])==year]
def owners_for(data,year,users,rosters):
    rows=year_rows(data,year)
    by_username={str(r.get("sleeper_username","")).lower():r["owner"] for r in rows}
    users_by_id={u["user_id"]:by_username.get(u["display_name"].lower()) for u in users}
    roster_map={r["roster_id"]:users_by_id.get(r["owner_id"]) for r in rosters}
    if set(roster_map.values())!=set(by_username.values()) or len(roster_map)!=len(rows):
        raise ValueError(f"{year}: original roster owners could not be verified")
    return users_by_id,roster_map
def collect_drafts(data,year,drafts,users,rosters):
    users_by_id,roster_map=owners_for(data,year,users,rosters)
    out=[]
    for d,results in drafts:
        item={"id":d["draft_id"],"status":d["status"],"rounds":d["settings"]["rounds"],
              "start":iso(ms(d["start_time"])) if d.get("start_time") else None,"picks":[]}
        # PHFFL recorded two-round rookie drafts; a startup draft is never treated as a rookie draft.
        if d["status"]=="complete" and 1<=item["rounds"]<=5:
            order=d.get("draft_order") or {}
            slot={v:users_by_id.get(k) for k,v in order.items()}
            total=item["rounds"]*d["settings"]["teams"]
            if len(results)!=total or len(slot)!=d["settings"]["teams"] or not all(slot.values()):
                raise ValueError(f"{year}: incomplete rookie draft evidence")
            when=iso(ms(d.get("last_picked") or d["start_time"]))
            for p in results:
                original=slot.get(p["draft_slot"]); holder=users_by_id.get(p["picked_by"])
                if not original or not holder or holder!=roster_map.get(p["roster_id"]):
                    raise ValueError(f"{year}: unable to validate draft pick {p['pick_no']}")
                item["picks"].append({"season":str(year),"round":p["round"],"originalOwner":original,
                  "holder":holder,"playerId":p["player_id"],"name":p["metadata"]["first_name"]+" "+p["metadata"]["last_name"],
                  "position":p["metadata"].get("position"),"pick":p["pick_no"],"at":when})
        out.append(item)
    return out
def collect_releases(raw, roster_map):
    releases={}
    for t in raw:
        if t.get("status")!="complete" or t.get("type")=="trade":continue
        at=iso(ms(t.get("status_updated") or t["created"]))
        for pid,rid in (t.get("drops") or {}).items():
            owner=roster_map.get(rid)
            if not owner:raise ValueError("Unmapped non-trade roster release")
            release={"id":t["transaction_id"],"date":at,"owner":owner,"playerId":pid}
            releases[(release["id"],pid,owner)]=release
    return list(releases.values())
def sync_evidence(data,evidence):
    latest=int(data["sync"]["latestYear"])
    years=sorted({int(r["season"]) for r in data["seasons"] if r["platform"]=="Sleeper"})
    saved=evidence.setdefault("seasons",{})
    for year in years:
        k=str(year); old=saved.get(k,{})
        # Earlier completed leagues have been verified and can remain immutable.
        complete=year<latest and any(c["season"]==year for c in data["championships"])
        if old.get("final") and complete:continue
        rows=year_rows(data,year)
        ids={r["source_url"].split("/")[5] for r in rows}
        if len(ids)!=1:raise ValueError(f"{year}: ambiguous Sleeper league")
        league_id=next(iter(ids)); endpoint=f"league/{league_id}"
        users,rosters,drafts = [fetch(endpoint+s) for s in ["/users","/rosters","/drafts"]]
        _,roster_map=owners_for(data,year,users,rosters)
        full_drafts=[]
        for d in drafts:
            picks=fetch(f"draft/{d['draft_id']}/picks") if d["status"]=="complete" and 1<=d["settings"]["rounds"]<=5 else []
            full_drafts.append((d,picks))
        # Old trade-only archives need non-trade release evidence; current-era
        # transactions already include all recorded drops in the league snapshot.
        historical=next((r for r in data["sync"].get("transactionCoverage",[]) if r["year"]==year),{})
        releases=old.get("releases",[]); rounds=old.get("releaseRounds",[])
        if historical.get("scope")=="Trades only" and rounds!=ROUNDS:
            with ThreadPoolExecutor(max_workers=6) as pool:
                raw=list(pool.map(lambda w:fetch(f"{endpoint}/transactions/{w}"),ROUNDS))
            if not all(isinstance(x,list) for x in raw):raise ValueError(f"{year}: incomplete release evidence")
            releases=collect_releases([t for rr in raw for t in rr],roster_map);rounds=ROUNDS
        saved[k]={"leagueId":league_id,"final":complete,"drafts":collect_drafts(data,year,full_drafts,users,rosters),
                  "releases":releases,"releaseRounds":rounds,"checkedAt":iso(now())}
    return evidence
def week_start(year,week):
    # First full fantasy week starts Tuesday after Labor Day. Count only weeks
    # wholly inside a holding interval to avoid attributing partially owned weeks.
    first=dt.date(year,9,1)
    labor=first+dt.timedelta(days=(0-first.weekday())%7)
    return dt.datetime.combine(labor+dt.timedelta(days=1,weeks=week-1),dt.time(),CENTRAL).astimezone(UTC)
def anniversary(at):
    try:return at.replace(year=at.year+2)
    except ValueError:return at.replace(year=at.year+2,day=28)
def resets(data,evidence):
    counts=collections.Counter(); expected=2005; boundaries=[]
    for c in sorted(data["championships"],key=lambda c:c["season"]):
        if c["season"]!=expected:break
        counts[c["champion"]]+=1;expected+=1
        if counts[c["champion"]]==3:
            y=c["season"]+1
            drafts=evidence["seasons"].get(str(y),{}).get("drafts",[])
            startup=[date(d["start"]) for d in drafts if d["rounds"]>5 and d["start"] and d["status"]=="complete"]
            # If the startup has not happened, stop at the end of the last
            # completed season, rather than claiming future cross-chapter value.
            boundaries.append(min(startup) if startup else week_start(y-1,19))
            counts.clear()
    return sorted(boundaries)
def pick_key(p):return ("pick",str(p["season"]),int(p["round"]),p["originalOwner"])
def acquire(t,o):return [("player",a["playerId"]) for a in t["adds"] if a["owner"]==o]+[pick_key(p) for p in t["picks"] if p["to"]==o]
def outgoing(t,o):return [("player",a["playerId"]) for a in t["drops"] if a["owner"]==o]+[pick_key(p) for p in t["picks"] if p["from"]==o]
def grade(sides):
    if len(sides)!=2:return {"label":"Multi-team","winner":None,"share":None}
    a,b=sorted(sides,key=lambda s:-s["value"])
    total=a["value"]+b["value"];gap=a["value"]-b["value"];share=a["value"]/total*100 if total else 50
    if gap<20 or share<55:label="Draw"
    elif share>=70:label="Landslide"
    elif share>=60:label="Moderate win"
    else:label="Close win"
    return {"label":label,"winner":None if label=="Draw" else a["owner"],"share":round(share,2)}
class Tribunal:
    def __init__(self,data,players,evidence,archives,asof):
        self.data=data;self.asof=asof;self.trades=sorted([t for t in data["sync"]["transactions"] if t["type"]=="trade"],key=lambda t:t["date"])
        self.names={};positions={};self.drafts={};self.threshold={};self.by_player=collections.defaultdict(list);self.by_owner_player=collections.defaultdict(list)
        self.boundaries=resets(data,evidence);self.verified_resets=set();self.rookie_draft_dates=collections.defaultdict(list);self.missing_years=set();self.release_years=set();self.trade_years={c["year"] for c in data["sync"].get("transactionCoverage",[]) if c["status"]=="verified"}
        for p in players:
            for id in [p["id"]]+p.get("aliases",[]):
                if id.startswith("s:"):positions[id[2:]]=p["position"];self.names[id[2:]]=p["name"]
        releases={}
        for y,ev in evidence["seasons"].items():
            if ev.get("releaseRounds")==ROUNDS:self.release_years.add(int(y))
            for r in ev.get("releases",[]):releases[(r["id"],r["playerId"],r["owner"])]=r
            for d in ev.get("drafts",[]):
                if d["status"]=="complete" and d["start"]:
                    at=date(d["start"])
                    if d["rounds"]>5 and at in self.boundaries and at<=self.asof:self.verified_resets.add(at)
                    if 1<=d["rounds"]<=5:self.rookie_draft_dates[int(y)].append(at)
                for p in d["picks"]:
                    k=pick_key(p)
                    if k in self.drafts:raise ValueError(f"Ambiguous draft pick: {k}")
                    self.drafts[k]=p;positions.setdefault(p["playerId"],p.get("position"));self.names[p["playerId"]]=p["name"]
        for c in data["sync"].get("transactionCoverage",[]):
            if c["scope"]=="All moves" and c["status"]=="verified":self.release_years.add(c["year"])
        for t in data["sync"]["transactions"]:
            for a in t.get("adds",[])+t.get("drops",[]):
                if a.get("playerId"):self.names.setdefault(a["playerId"],a["player"])
                if t["type"]!="trade" and a in t.get("drops",[]) and a.get("playerId") and a["owner"]!="Unknown roster":
                    releases[(t["id"],a["playerId"],a["owner"])]=dict(id=t["id"],date=t["date"],owner=a["owner"],playerId=a["playerId"])
        # Validate actual scoring coverage; partial lineups are not used.
        pools=collections.defaultdict(list)
        for y in range(2023,int(data["sync"]["latestYear"])+1):
            ar=archives.get(y)
            if not ar or len(ar["rows"])!=ar["expected"] or any(not r["full"] for r in ar["rows"]):self.missing_years.add(y)
            if not ar:continue
            for r in ar["rows"]:
                if not r["full"]:continue
                begin=week_start(y,r["week"]);end=week_start(y,r["week"]+1)
                for id,name,pos,points in r["starts"]:
                    pid=id.removeprefix("s:");pos=pos or positions.get(pid)
                    if pos=="DEF":pos="D/ST"
                    if pos not in POSITIONS:
                        self.missing_years.add(y);continue
                    self.names[pid]=name;pools[y,pos].append(points)
                    x=(begin,end,y,pos,points)
                    self.by_player[pid].append(x);self.by_owner_player[r["owner"],pid].append(x)
        self.threshold={k:statistics.quantiles(v,n=4,method="inclusive")[0] if len(v)>1 else v[0] for k,v in pools.items()}
        self.events=[(date(t["date"]),0,"trade",t) for t in self.trades]+[(date(d["at"]),1,"draft",(k,d)) for k,d in self.drafts.items()]+[(date(r["date"]),2,"drop",(r["owner"],("player",r["playerId"]))) for r in releases.values()]
        self.events.sort(key=lambda x:(x[0],x[1]))
    def describe(self,k):
        if k[0]=="player":return self.names.get(k[1],"Player #"+k[1])
        return f"{k[1]} R{k[2]} ({k[3]})"
    def unrealized_reason(self,k,start,end):
        # A verified pick selected outside the exclusive holding window has
        # no realized lineup return. Missing in-window evidence stays flagged.
        draft=self.drafts.get(k)
        if draft:
            return "Selected after the grading window" if date(draft["at"])>=end else None
        year=int(k[1])
        if year>end.year:return "Draft season after the grading window"
        # A verified chapter reset with no preceding rookie draft in that
        # season confirms that old-chapter draft capital was never redeemed.
        if any(start<r and r.year==year and end<=r and
               not any(d<r for d in self.rookie_draft_dates[year])
               for r in self.verified_resets):
            return "Old-chapter pick not redeemed before the verified redraft"
        return None
    def weight(self,k,at,model):
        if model=="equal":return 1
        if k[0]=="pick":return 100 if k[2]==1 else 40 if k[2]==2 else 20
        return max(25,sum(max(0,points-self.threshold[y,pos]) for begin,end,y,pos,points in self.by_player[k[1]] if at-dt.timedelta(days=365)<=end<=at))
    def side(self,t,owner,model,end):
        start=date(t["date"]); holdings={k:(start,1.) for k in acquire(t,owner)};raw=0;score=0;count=0;flows=[];flags=[];uncertain=[];receipts=[];unrealized=[]
        if t.get("faab"):flags.append("FAAB not valued")
        if owner=="Unknown roster":flags.append("Unverified owner")
        for y in range(start.year,end.year+1):
            if week_start(y,1)<end and week_start(y,19)>start:
                if y in self.missing_years:flags.append(f"{y} lineup evidence incomplete")
                if y not in self.release_years:flags.append(f"{y} release evidence incomplete")
                if y not in self.trade_years:flags.append(f"{y} transaction evidence incomplete")
        def close(k,finish):
            nonlocal score,raw,count
            since,fraction=holdings.pop(k)
            if k[0]=="player":
                rows=[x for x in self.by_owner_player[owner,k[1]] if x[0]>=since and x[1]<=finish]
                p=sum(x[4] for x in rows)*fraction;surplus=sum(max(0,x[4]-self.threshold[x[2],x[3]]) for x in rows)*fraction
                raw+=p;score+=surplus;count+=len(rows)*fraction
                receipts.append({"player":self.describe(k),"fraction":round(fraction,4),"value":round(surplus,2),"points":round(p,2),"starts":round(len(rows)*fraction,2),"from":iso(since),"to":iso(finish)})
            return fraction
        for when,_,kind,val in self.events:
            if when<=start or when>=end:continue
            if kind=="draft":
                k,d=val
                if k not in holdings:continue
                f=close(k,when)
                if d["holder"]!=owner:flags.append("Draft ownership mismatch: "+self.describe(k));continue
                player=("player",d["playerId"])
                if player in holdings:flags.append("Overlapping draft assets");continue
                holdings[player]=(when,f);flows.append({"date":iso(when),"type":"Draft","from":[self.describe(k)],"to":[d["name"]+f" (pick {d['pick']})"],"fraction":round(f,4)})
            elif kind=="drop":
                o,k=val
                if o==owner and k in holdings:
                    close(k,when);flows.append({"date":iso(when),"type":"Release","from":[self.describe(k)],"to":[],"fraction":None})
            else:
                if owner not in val["owners"]:continue
                out=set(outgoing(val,owner));tracked=out.intersection(holdings)
                if not tracked:continue
                f=sum(self.weight(k,when,model)*holdings[k][1] for k in tracked)/sum(self.weight(k,when,model) for k in out)
                for k in tracked:close(k,when)
                ins=acquire(val,owner)
                if not ins or val.get("faab"):flags.append("Unvalued onward consideration");continue
                if len(val["owners"])>2:uncertain.append("Multi-team package")
                if out!=tracked or f<.999:uncertain.append("Mixed-value package")
                if any(k in holdings for k in ins):flags.append("Overlapping downstream assets");continue
                for k in ins:holdings[k]=(when,f)
                flows.append({"date":iso(when),"type":"Trade","tradeId":val["id"],"from":sorted(self.describe(k) for k in tracked),"to":[self.describe(k) for k in ins],"fraction":round(f,4)})
        for k in list(holdings):
            if k[0]=="pick":
                reason=self.unrealized_reason(k,start,end)
                if reason:
                    unrealized.append({"pick":self.describe(k),"reason":reason,"fraction":round(holdings[k][1],4)})
                else:flags.append("Unresolved pick: "+self.describe(k))
            close(k,end)
        return {"owner":owner,"value":round(score,2),"points":round(raw,2),"starts":round(count,2),"flows":flows,"receipts":receipts,"unrealizedPicks":unrealized,"flags":sorted(set(flags)),"uncertain":sorted(set(uncertain))}
    def build(self):
        results=[]
        for t in self.trades:
            start=date(t["date"]);mature=anniversary(start)
            end=min([mature]+[r for r in self.boundaries if start<r])
            r={"id":t["id"],"date":t["date"],"year":t["year"],"owners":t["owners"],"matures":iso(mature),"end":iso(end),
               "assets":{o:[self.describe(k) for k in acquire(t,o)] for o in t["owners"]}}
            if mature>self.asof:
                r["status"]="Not mature";results.append(r);continue
            sides=[self.side(t,o,"weighted",end) for o in t["owners"]]
            equal=[self.side(t,o,"equal",end) for o in t["owners"]]
            total=sum(s["value"] for s in sides)
            if total:
                shares=[round(100*s["value"]/total,2) for s in sides];shares[-1]=round(100-sum(shares[:-1]),2)
            else:shares=[round(100/len(sides),2)]*len(sides) if sides else []
            for s,share,alt in zip(sides,shares,equal):s["score"]=share;s["equalValue"]=alt["value"]
            g,alt=grade(sides),grade(equal)
            if len(sides)!=2:status="Multi-team"
            elif any(s["flags"] for s in sides+equal):status="Incomplete"
            elif g["winner"]!=alt["winner"]:status="Model-sensitive"
            elif g["label"]!=alt["label"] or any(s["uncertain"] for s in sides+equal):status="Estimated"
            else:status="High confidence"
            # Never assign an official winner to a model-sensitive or incomplete deal.
            official=status in ("High confidence","Estimated")
            margin_sensitive=official and g["label"]!=alt["label"]
            # Use the less severe verdict when the winner is stable, but retain
            # the original weighted model and displayed weighted value shares.
            verdict=g
            if margin_sensitive:
                severity=["Draw","Close win","Moderate win","Landslide"]
                verdict={**g,"label":min((g["label"],alt["label"]),key=severity.index)}
            r.update(status=status,sides=sides,grade=verdict,weightedGrade=g,alternative=alt,marginSensitive=margin_sensitive,official=official)
            results.append(r)
        return {"version":2,"status":"verified","asOf":iso(self.asof),"rules":{"minimumAgeYears":2,"windowYears":2,"replacement":"Season-position 25th percentile of actual PHFFL starter points","minGap":20,"close":55,"moderate":60,"landslide":70,"playerFloor":25,"firstRoundWeight":100,"secondRoundWeight":40,"laterRoundWeight":20},"coverage":{"draftPicks":len(self.drafts),"releaseYears":sorted(int(y) for y in self.release_years),"missingLineupYears":sorted(self.missing_years)},"deals":results}
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--offline",action="store_true");parser.add_argument("--as-of");parser.add_argument("--data");parser.add_argument("--players");parser.add_argument("--evidence")
    args=parser.parse_args()
    data=read(args.data or ROOT/"public/data.json")
    players=read(args.players)["players"] if args.players else json.load(sys.stdin)["players"]
    evpath=pathlib.Path(args.evidence) if args.evidence else EVIDENCE
    evidence=read(evpath) if evpath.exists() else {"version":1,"seasons":{}}
    if not args.offline:evidence=sync_evidence(data,evidence)
    archives={y:read(ROOT/f"archive-data/player-lineups/sleeper-{y}.json") for y in range(2023,int(data["sync"]["latestYear"])+1) if (ROOT/f"archive-data/player-lineups/sleeper-{y}.json").exists()}
    out=Tribunal(data,players,evidence,archives,date(args.as_of) if args.as_of else now()).build()
    if not args.offline:atomic(evpath,evidence)
    print(json.dumps(out,separators=(",",":")))
if __name__=="__main__":main()

