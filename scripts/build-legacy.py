"""Build the frozen pre-ESPN NFL production proxy from nflverse weekly CSVs.
Run: python scripts/build-legacy.py /path/to/stats-directory
Files: stats-2005.csv ... stats-2009.csv (nflverse stats_player_week_YYYY.csv).
Not PHFFL box scores. Do not add inferred ownership, results or titles.
"""
import csv, json, sys
from pathlib import Path
from collections import defaultdict
limits={"QB":24,"RB":36,"WR":48,"TE":18,"K":18}
directory=Path(sys.argv[1])
history={}
for year in range(2005,2010):
    records={}
    def number(r,k): return float(r.get(k) or 0) if r.get(k) not in (None,"","NA") else 0
    with open(directory/f"stats-{year}.csv", newline="") as stream:
        for r in csv.DictReader(stream):
            pos=r["position"]
            if r["season_type"]!="REG" or pos not in limits: continue
            if int(r["season"])!=year: raise ValueError("Unexpected season")
            pid=r["player_id"]
            if not pid: continue
            if pos=="K":
                points=(3*sum(number(r,"fg_made_"+b) for b in ("0_19","20_29","30_39"))+
                        4*number(r,"fg_made_40_49")+5*(number(r,"fg_made_50_59")+number(r,"fg_made_60_"))+
                        number(r,"pat_made"))
            else: points=number(r,"fantasy_points")
            v=records.setdefault(pid,{"name":r["player_display_name"],"position":pos,"games":{}})
            if r["game_id"] in v["games"]: raise ValueError("Duplicate NFL game/player")
            v["games"][r["game_id"]]=points
    bypos=defaultdict(list)
    for pid,v in records.items():
        if len(v["games"])>=8:
            bypos[v["position"]].append((pid,v,round(sum(v["games"].values()),2)))
    for pos,entries in bypos.items():
        entries.sort(key=lambda x:(-x[2],x[0]))
        limit=limits[pos]
        for rank,(pid,v,points) in enumerate(entries[:limit],1):
            player=history.setdefault(pid,{"name":v["name"],"position":pos,"seasons":[]})
            player["seasons"].append({"year":year,"points":points,"games":len(v["games"]),"rank":rank,"pool":limit})
out={"source":"nflverse weekly player stats","range":[2005,2009],"limits":limits,
     "scoring":"Standard non-PPR NFL fantasy points; kickers: PAT=1, FG 0–39=3, 40–49=4, 50+=5; no missed-kick penalty.",
     "players":history}
Path("archive-data/legacy-production.json").write_text(json.dumps(out,separators=(",",":"),ensure_ascii=False)+"\n")
print("Early NFL fantasy production:",len(history),"players,",sum(len(p["seasons"]) for p in history.values()),"qualifying seasons")
