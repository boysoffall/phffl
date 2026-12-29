"""PHFFL rookie-draft evaluation; local verified archives only."""
import json, pathlib, collections, re, statistics, sys
ROOT=pathlib.Path(__file__).resolve().parents[1]
def read(p): return json.loads((ROOT/p).read_text())
def norm(s): return re.sub(r'[^a-z0-9]','',str(s).lower())
TEAM={
'The OBJYN':'Ben Nielsen','The Tom Cats':'Tom Beenken',"Nasty Nate's Greats":'Nathan Pierce','East Brown and Down':'Quin Pelz','Show Me Where You Shit From':'Jake Meyer','Dirty Van Super Punters':'Nic Lauterbach',"Jerry's Kids":'Chad Thompson','The Boys of Fall':'Taylor Conlon','Team Vitzthum':'Alex Vitzthum','The Big Gronkowski':'Taylor Malcom','Gurleys Gone Wild':'Sam Harvey','Sinners Like Me':'Daniel Laughridge','Hungry Horny and He He Henry':'Quin Pelz','Hungry and He He Henry':'Quin Pelz',"Wham! Bam! F' you Cam!":'Alex Vitzthum','Jameis Winstons Revenge Tour':'Taylor Malcom','Somebody Call The Dakter':'Sam Harvey','Mac and TDs':'Alex Vitzthum','Revenge Tour':'Taylor Malcom'}
TEAM={norm(k):v for k,v in TEAM.items()}
# Diggs in a Blanket is intentionally unresolved (commissioner does not recall).
SPELL={
'Cortland Sutton':'Courtland Sutton','DJ Chark':'DJ Chark Jr.','Dallas Geodert':'Dallas Goedert','Paris Campbell':'Parris Campbell','Marquies Brown':'Marquise Brown','Darell Hendeson':'Darrell Henderson Jr.','Benny Snell':'Benny Snell Jr.','Jerry Juedy':'Jerry Jeudy','DeAndre Swift':"D'Andre Swift",'Henry  Ruggs':'Henry Ruggs III','Zach Moss':'Zack Moss','Tua Tagolivia':'Tua Tagovailoa','Laviska Shenault':'Laviska Shenault Jr.','Travis Etienne':'Travis Etienne Jr.','Rondal Moore':'Rondale Moore','Kenneth Walker':'Kenneth Walker III','Garret Wilson':'Garrett Wilson','Trey McBribe':'Trey McBride','Denzel Mins':'Denzel Mims','Zac Wilson':'Zach Wilson','Sky Moore':'Skyy Moore','Dez Fitzpatrick':'Dez Fitzpatrick','Ke\'Shawn Vaughn':'Ke’Shawn Vaughn'}
def band(p): return (p-1)//4+1 if p<=12 else 4 if p<=18 else 5
def main():
 data=read('public/data.json'); players=read('public/players.json')['players']
 # Allow the current player archive as stdin when called by the refresh pipeline.
 if not sys.stdin.isatty():
  stdin=sys.stdin.read().strip()
  if stdin: players=json.loads(stdin)['players']
 through=max(int(t['season']) for t in data['championships'])
 evidence=read('archive-data/player-lineups/trade-evidence.json')
 picks=[]
 for s in read('archive-data/rookie-drafts-espn.json'):
  for r in s['rows']:
   if r['player'] in ('N/A','-',''): continue
   name=SPELL.get(r['player'],r['player'])
   pos={'Marquise Brown':'WR','Dez Fitzpatrick':'WR','Eno Benjamin':'RB','Antonio Gibson':'RB'}.get(name,r['position'])
   picks.append(dict(year=s['year'],pick=r['pick'],round=r['round'],owner=r.get('owner',TEAM.get(norm(r['team']))),team=r['team'].rstrip('*'),name=name,position=pos,source=r.get('source',s.get('source','PHFFL draft board')),viaTrade=r.get('viaTrade',r['team'].endswith('*'))))
   if r.get('archiveOnly',s.get('archiveOnly',False)): picks[-1]['archiveOnly']=True
   if s.get('historicalRecovered'): picks[-1]['historicalRecovered']=True
   if r.get('sourceDate',s.get('sourceDate')): picks[-1]['sourceDate']=r.get('sourceDate',s.get('sourceDate'))
   for key in ('orderUnknown','orderReconstructed','reconstructionConfidence','draftStatus','espnRound','espnSlot','sourceUrl'):
    if key in r or key in s: picks[-1][key]=r.get(key,s.get(key))
 for y,season in evidence['seasons'].items():
  for d in season['drafts']:
   for p in d['picks']:
    picks.append(dict(year=int(y),pick=p['pick'],round=p['round'],owner=p['holder'],originalOwner=p['originalOwner'],team=None,name=p['name'],position=p['position'],source='Sleeper',viaTrade=p['holder']!=p['originalOwner'],sleeperId='s:'+p['playerId']))
 assert len({(r['year'],r['pick']) if r['pick'] is not None else (r['year'],r['owner'],norm(r['name'])) for r in picks})==len(picks)
 assert all(r['pick'] is not None or (r.get('archiveOnly') and r.get('orderUnknown')) for r in picks)
 # Annual average starting QB scoring is higher with six-point passing TDs.
 # Normalize all positions to league average RB/WR starting points in each year.
 scale={}; coverage={}
 for y in range(min(r['year'] for r in picks),through+1):
  a=read(f'archive-data/player-lineups/{"espn" if y<=2022 else "sleeper"}-{y}.json')
  coverage[y]={'complete':len(a['rows'])==a['expected'],'partial':sum(not row.get('full',False) for row in a['rows'])}
  totals=collections.defaultdict(list)
  for r in a['rows']:
   for pid,name,pos,pts in r['starts']:
    if pos in ('QB','RB','WR','TE','K','D/ST'): totals[pos].append(pts)
  base=statistics.mean(totals['RB']+totals['WR'])
  scale[y]={pos:base/statistics.mean(v) for pos,v in totals.items() if sum(v)>0}
 def resolve(r):
  if r['source']=='Sleeper':
   hit=[p for p in players if r['sleeperId']==p['id'] or r['sleeperId'] in p.get('aliases',[])]
   if not hit: return []
   # Separate identities in the ESPN-Sleeper archive can share an NFL ID; avoid treating them as distinct players.
   nfl=hit[0].get('nfl',{}).get('id')
   if nfl: hit=[p for p in players if p.get('nfl',{}).get('id')==nfl]
   return hit
  hit=[p for p in players if norm(p['name'])==norm(r['name']) and (not r.get('orderUnknown') or p['position']==r['position']) and p.get('nfl',{}).get('rookieSeason') in (None,r['year'])]
  # Same-name records only merge where NFL identification agrees; otherwise leave unresolved.
  ids={p.get('nfl',{}).get('id') for p in hit if p.get('nfl',{}).get('id')}
  if len(ids)>1:
   if r.get('orderUnknown'): return []
   raise ValueError('Ambiguous player identity '+r['name'])
  return hit
 annual_values={}
 for r in picks:
  hits=resolve(r); y=r['year']; pos=r['position']
  if hits:
   r['name']=hits[0]['name'];r['playerId']=hits[0]['id'];pos=r['position']=hits[0]['position']
  pts=own=normalized=career=careerown=completed_points=0.;starts=ownstarts=completed_starts=0;titles=set();annual=collections.defaultdict(float)
  for p in hits:
   for year,s in p['seasons'].items():
    year=int(year)
    if year<y:continue
    career+=s['points'];careerown+=s['owners'].get(r['owner'],{}).get('points',0)
    if year<=through:
     annual[year]+=s['points']*scale.get(year,{}).get(pos,1)
     completed_points+=s['points'];completed_starts+=s['starts']
    if year not in (y,y+1):continue
    pts+=s['points'];starts+=s['starts']
    o=s['owners'].get(r['owner'],{})
    # A chapter redraft ends the original owner's investment, not the player's evaluation.
    if y!=2016 or year==2016: own+=o.get('points',0);ownstarts+=o.get('starts',0)
    normalized+=s['points']*scale.get(year,{}).get(pos,1)
   for t in p.get('titles',[]):
    if int(t['year'])>=y:titles.add((int(t['year']),t['owner']))
  annual_values[id(r)]=annual
  r.update(earlyValue=round(normalized,2),gradeCareerPoints=round(completed_points,2),gradeCareerStarts=completed_starts,gradeSeasons=max(0,through-y+1),provisional=through-y+1<6,points=round(pts,2),ownerPoints=round(own,2) if r['owner'] else None,starts=starts,ownerStarts=ownstarts if r['owner'] else None,value=round(sum(annual.values()),2),careerPoints=round(career,2),careerOwnerPoints=round(careerown,2) if r['owner'] else None,titles=len(titles),grade='Pending',score=None,complete=y+1<=through and all(coverage.get(j,{}).get('complete') for j in (y,y+1)),estimated=bool(r.get('orderReconstructed')) or any(not coverage.get(j,{}).get('complete') or coverage.get(j,{}).get('partial',0)>0 for j in range(y,through+1)),identity='Matched' if hits else 'No documented starts matching player')
  if r.get('archiveOnly'):
   # Unconfirmed acquisitions have no reliable draft slot; never grade them.
   r.update(complete=False,estimated=True,grade='Archive only',score=None,value=None)
 # Career-first dynasty grades. Mature picks compete on total completed-career
 # value; younger picks face only the same number of completed seasons for each peer.
 def percentile(v,peers):
  return 100*(sum(x<v for x in peers)+.5*sum(x==v for x in peers))/len(peers)
 def comparable_value(r,horizon):
  return round(sum(v for year,v in annual_values[id(r)].items() if year<r['year']+horizon),2)
 graded=[r for r in picks if r['complete']]
 for r in graded:
  age=r['gradeSeasons']; mature=age>=6
  peers=[x for x in graded if band(x['pick'])==band(r['pick'])]
  # Early contribution is a small, separate component at the same draft-cost band.
  early=percentile(r['earlyValue'],[x['earlyValue'] for x in peers])
  comparable=[x for x in peers if x['gradeSeasons']>=(6 if mature else age)]
  vals=[x['value'] if mature else comparable_value(x,age) for x in comparable]
  career=percentile(r['value'],vals)
  r['earlyScore']=round(early,1);r['careerScore']=round(career,1)
  r['score']=round(.85*career+.15*early,1)
  r['expected']=round(statistics.median(vals),2);r['peerCount']=len(vals)
  r['grade']='No starts' if r['gradeCareerStarts']==0 else 'Steal' if r['score']>=85 else 'Hit' if r['score']>=65 else 'Solid' if r['score']>=50 else 'Miss'
 for r in picks:
  later=[x for x in picks if r['complete'] and x['complete'] and x['year']==r['year'] and x['pick'] is not None and r['pick'] is not None and x['pick']>r['pick']]
  if r['complete'] and later:
   best=max(later,key=lambda x:x['value'])
   if best['value']>r['value']:
    r['laterValue']={'name':best['name'],'pick':best['pick'],'points':best['gradeCareerPoints'],'value':best['value']}
 output={'historicalGradesVersion':3,'status':'verified','through':through,'picks':sorted(picks,key=lambda r:(r['year'],r['pick'] if r['pick'] is not None else 999,r['name'])),'coverage':[{'year':y,'picks':sum(r['year']==y and not r.get('archiveOnly') for r in picks),'unconfirmed':sum(r['year']==y and bool(r.get('archiveOnly')) for r in picks),'source':next(r['source'] for r in picks if r['year']==y)} for y in sorted({r['year'] for r in picks})]}
 print(json.dumps(output,separators=(',',':')))
if __name__=='__main__':main()
