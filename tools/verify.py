"""Reproduce the Ontario Lab exercise, quote screen and reference checks offline.
Requires Python 3.9+ and only the standard library. Run with --write to regenerate
derived CSVs from this frozen vintage. No network operations or data collection.
"""
import argparse
import csv
import datetime as dt
from collections import defaultdict
from decimal import Decimal as Number
import io
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
D = ROOT / 'data'
EXPECTED = json.loads((ROOT/'tests/reference/expected.json').read_text(encoding='utf-8'))

def read_json(name):
    return json.loads((D/name).read_text(encoding='utf-8'))

def rows(name):
    with (D/name).open(encoding='utf-8',newline='') as f:
        return list(csv.DictReader(f))

def check(value, reason):
    if not value:
        raise ValueError(reason)

def render(name, header, data, write):
    out=io.StringIO()
    writer=csv.writer(out,lineterminator='\n')
    writer.writerow(header.split())
    writer.writerows(data)
    text=out.getvalue()
    p=D/name
    if write:
        p.write_text(text,encoding='utf-8')
    else:
        check(p.read_text(encoding='utf-8')==text,'Check derived output '+name)

def simulate(c,choice,independent=True):
    """Day 0 is the first day. Arrival precedes use. Never move unmet demand forward."""
    days={'early':c['early_day'],'wait':c['late_day'],'routine':None}
    arrival=days[choice] if independent else None
    if c['model']=='deadline':
        eligible=arrival is not None and arrival<=c['due_day']
        supply=c['regular']+(c['backup'] if eligible else 0)
        return max(0,c['demand']-supply),None,[],[]
    check(c['model']=='daily_stock','Unsupported model')
    stock=c['stock']
    trace=[]
    missed=[]
    total=0
    for day in range(c['days']):
        start=stock
        added=c['backup'] if day==arrival else 0
        used=min(stock+added,c['daily_need'])
        stock+=added-used
        missed_units=c['daily_need']-used
        if missed_units>0:
            missed.append(day)
        total+=missed_units
        trace.append([c['id'],choice,day,start,added,c['daily_need'],used,missed_units,stock])
    return total,stock,missed,trace

def exercises(write,valid):
    out=[]
    trace=[]
    cases=read_json('scenarios.json')['cases']
    check({c['id'] for c in cases}==set(EXPECTED['cases']),'Case inventory')
    for c in cases:
        case_id=c['id']
        check(set(c['sources'])<=valid,case_id+' source')
        dates=[dt.date.fromisoformat(e['available_from']) for e in c['evidence']]
        check(dates==sorted(dates) and all(e['source_id'] in c['sources'] for e in c['evidence']),case_id+' timeline')
        e=EXPECTED['cases'][case_id]
        for i,choice in enumerate(EXPECTED['order']):
            unmet,end,missed,ledger=simulate(c,choice)
            check(unmet==e['gap'][i],case_id+' '+choice)
            if ledger:
                check(missed==e['missed_days'][i] and end==e['end_stock'][i],case_id+' daily balance')
            blocked=simulate(c,choice,False)[0]
            check(blocked==e['gap'][0],case_id+' common failure')
            trace.extend(ledger)
            out.append([case_id,choice,c['unit'],unmet,blocked,end,' '.join(map(str,missed))])
        print(case_id, 'unmet demand by routine, early, wait:',e['gap'])
    render('exercise_results.csv','case_id choice unit unmet unmet_if_backup_fails end_stock missed_day_numbers',out,write)
    render('daily_ledger.csv','case_id choice day opening arrival demand served unmet closing',trace,write)

def quotes(write):
    meta=read_json('quote_metadata.json')
    raw=rows('toronto_quotes.csv')
    check(len(raw)==816,'Unexpected quote count')
    groups=defaultdict(dict)
    end=dt.date(2026,12,7)
    delta=dt.timedelta(days=7)
    for r in raw:
        k=r['series_id']
        day=dt.date.fromisoformat(r['date'])
        weekday=day.weekday()
        week=day-dt.timedelta(days=weekday)
        obs=groups[k,week]
        check(k in meta['series'] and weekday<5 and weekday not in obs,'Unexpected or duplicate quote')
        lo,hi,mid=[Number(r[col+'_cad']) for col in ('low','high','mid')]
        check(0<lo<=mid<=hi and abs(mid-(lo+hi)/2)<=Number('0.00501'),'Range or midpoint error')
        obs[weekday]=mid
    weeks={k:sum(points.values())/5 for k,points in groups.items() if len(points)==5}
    weekly=[]
    for (k,w),p in sorted(groups.items()):
        weekly.append([k,w,len(p),weeks.get((k,w),''),'complete' if len(p)==5 else 'incomplete'])
    render('weekly_quotes.csv','series_id monday quote_days mean_cad status',weekly,write)
    triples=[]
    for (k,w),mid in sorted(weeks.items()):
        if (k,w-delta) in weeks and (k,w+delta) in weeks:
            triples.append((k,w,weeks[k,w-delta],mid,weeks[k,w+delta]))
    check(len(triples)==141 and len(weeks)==159,'Unexpected number of observations')
    for k,values in EXPECTED['latest_cad'].items():
        check(sum(t[0]==k for t in triples)==47,k+' triples')
        check([weeks[k,end-delta],weeks[k,end]]==[Number(str(v)) for v in values],k+' weekly values')
    detail=[]
    for k,w,a,b,c in triples:
        detail.append([k,w,a,b,c,int(b*100>=a*110),int(c*100>=b*110)])
    render('price_triples.csv','series_id centre_monday previous_cad centre_cad following_cad signal_ge10 outcome_ge10',detail,write)
    summary=[]
    for threshold,expected in EXPECTED['weekly'].items():
        counts=[0]*4
        for k,w,a,b,c in triples:
            signal=b*100>=a*(100+int(threshold))
            outcome=c*100>=b*110
            counts[(0 if signal else 2)+(0 if outcome else 1)]+=1
        tp,fp,fn,tn=counts
        check(counts==expected,'Mismatch for '+threshold+': '+str(counts))
        summary.append([threshold,10,len(triples),tp+fp,*counts,f'{100*tp/(tp+fp):.1f}',f'{100*tp/(tp+fn):.1f}'])
        print(threshold+'% price signal (TP, FP, FN, TN):',counts)
    render('price_screen.csv','signal_pct target_pct n flags tp fp fn tn precision_pct recall_pct',summary,write)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write',action='store_true',help='Regenerate derived tables only')
    write=parser.parse_args().write
    sources=read_json('sources.json')
    ids={s['id'] for s in sources}
    check(ids==set(range(1,61)) and len(sources)==60,'Source inventory')
    check(all(s['url'].startswith(('https://','http://')) for s in sources),'Missing web link')
    reg=rows('indicator_registry.csv')
    check(len({r['id'] for r in reg})==len(reg)==50,'Indicator inventory')
    for r in reg:
        check(all(int(i) in ids for i in r['source_ids'].split(',') if i),r['id'])
    base=rows('ontario_baseline.csv')
    check(len(base)==21 and all(int(r['source_id']) in ids for r in base),'Ontario baseline')
    regions=rows('regional_profiles.csv')
    check(len(regions)==6 and all(r['profile_url'].startswith('https://') for r in regions),'Regional profiles')
    check(next(r for r in regions if r['profile']=='Thunder Bay')['corn_bu_per_acre']=='','Grouped geography must remain blank')
    exercises(write,ids)
    quotes(write)
    print('PASS. Frozen research inputs and calculations agree. No external services tested.')

if __name__=='__main__':
    main()
