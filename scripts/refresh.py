"""Record dated Canadian China EV quota utilization and quarterly registrations."""
import argparse
import calendar
import csv
import datetime as dt
import hashlib
from html.parser import HTMLParser
import io
import json
import os
from pathlib import Path
import re
import ssl
import time
from urllib.request import Request, urlopen
import zipfile

ROOT=Path(__file__).resolve().parents[1]
CONFIG=json.loads((ROOT/'trade-sources.json').read_text())
DEST=ROOT/'web/quota.json'
TODAY=dt.datetime.now(dt.timezone.utc).date().isoformat()


def require(ok,msg):
    if not ok:
        raise ValueError(msg)


class Report(HTMLParser):
    def __init__(self):
        super().__init__()
        self.items=[]
        self.hide=False

    def handle_starttag(self,tag,attrs):
        if tag in ['style','script']:
            self.hide=True

    def handle_endtag(self,tag):
        if tag in ['style','script']:
            self.hide=False

    def handle_data(self,text):
        if not self.hide and text.strip():
            self.items.append(' '.join(text.split()))


def as_date(value):
    return dt.datetime.strptime(value,'%B %d, %Y').date()


def amount(text):
    require(re.fullmatch(r'(?:\d{1,3}(?:,\d{3})+|\d+)',text),'Invalid count')
    return int(text.replace(',',''))


def next_month(d):
    return (d.replace(day=28)+dt.timedelta(days=4)).replace(day=1)


def quota(blob):
    report=Report()
    report.feed(blob.decode('utf-8-sig'))
    report.close()
    items=report.items
    require('Imports of electric vehicles from China' in items,'Unexpected report')
    a,b=next(x for x in items if x.startswith('Period start: '))[14:].split(' / Period end: ')
    start,end=as_date(a),as_date(b)
    stamp=next(x for x in items if x.startswith('Report updated on '))[18:]
    when=dt.datetime.strptime(stamp,'%Y-%m-%d %H:%M:%S ET').date()
    require(start<=when and when.isoformat()<=TODAY,'Invalid report timestamp')
    idx=items.index('Maximum Quota')
    require(items[idx+1:idx+4]==['Utilized Quota','Remaining Quota','EVs-China'],'Check quota headings')
    limit,used,remaining=map(amount,items[idx+4:idx+7])
    require(limit and used+remaining==limit,'Quota does not reconcile')
    starts=[i for i,line in enumerate(items) if re.match(r'\d+(?:st|nd|rd|th) Period: ',line)]
    periods=[]
    current=start
    for i in starts:
        left,right=items[i].split(': ',1)[1].split(' to ')
        first,last=as_date(left),as_date(right)
        require(first==current and first.day==1 and last<=end and last>=first,'Invalid period')
        months=[]
        while current<=last:
            months.append(current.isoformat()[:7])
            require(items[i+len(months)]==calendar.month_name[current.month],'Incorrect month labels')
            current=next_month(current)
        require(current==last+dt.timedelta(days=1),'Unexpected period boundary')
        totals=items.index('Total',items.index('Total',i)+1)+1
        counts=[amount(x) for x in items[totals:totals+len(months)]]
        require(sum(counts)==amount(items[totals+len(months)]),'Monthly utilization does not reconcile')
        require(all(value==0 for m,value in zip(months,counts) if m>when.isoformat()[:7]),'Unexpected future amount')
        periods.append({'start':first.isoformat(),'end':last.isoformat(),'used':sum(counts),
                        'months':{m:n if m<=when.isoformat()[:7] else None for m,n in zip(months,counts)}})
    require(periods and sum(p['used'] for p in periods)==used and current>min(when,end),'Incomplete report')
    return {'start':start.isoformat(),'end':end.isoformat(),'updated':stamp,'maximum':limit,
            'used':used,'remaining':remaining,'periods':periods}


def registrations(blob,page):
    expected=None
    if page.lstrip().startswith(b'['):
        [info]=[r for r in json.loads(page) if str(r['productId'])=='20100088']
        release=dt.datetime.fromisoformat(info['releaseTime']).date().isoformat()
        expected=info['cubeEndDate'][:7]
    else:
        # Retain offline HTML replay for earlier editions.
        release=dt.date.fromisoformat(re.search(r'Release date:\s*(\d{4}-\d{2}-\d{2})',page.decode())[1]).isoformat()
    require(release<=TODAY,'Future release')
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        require(z.getinfo('20100088.csv').file_size<5_000_000,'Large table')
        text=z.read('20100088.csv').decode('utf-8-sig')
    series={}
    for r in csv.DictReader(io.StringIO(text)):
        require(r['GEO']=='Canada' and r['Statistics']=='Number of vehicles' and r['SCALAR_FACTOR']=='units'
                and r['UOM']=='Units' and not r['STATUS'] and not r['TERMINATED'],'Review coverage and flags')
        date=r['REF_DATE']
        require(re.fullmatch(r'20\d\d-(01|04|07|10)',date),'Invalid quarter')
        records=series.setdefault(date,{}).setdefault(r['Fuel type'],{})
        origin=r['Origin of assembly']
        require(origin and origin not in records and r['VALUE'].isdigit(),'Missing or duplicate record')
        records[origin]=int(r['VALUE'])
    require(series and min(series)=='2017-01','Coverage changed')
    previous=None
    for quarter,group in sorted(series.items()):
        position=int(quarter[:4])*4+(int(quarter[5:])-1)//3
        require(previous is None or position==previous+1,'Missing quarter')
        previous=position
        for fuel in ['All fuel types','Zero-emission','All other fuel types']:
            values=group[fuel]
            total=values['Total, origin of assembly']
            require(len(values)>1 and sum(values.values())==2*total,'Assembly region check failed')
        for origin,n in group['All fuel types'].items():
            require(n==group['Zero-emission'][origin]+group['All other fuel types'][origin],'Fuel check failed')
    require(not expected or max(series)==expected,'Release and registration periods differ')
    return {'released':release,'quarters':dict(sorted(series.items()))}


def fetch(url):
    for attempt in range(3):
        try:
            req=Request(url,headers={'User-Agent':'CoolCode.ca public EV data check'})
            ctx=ssl.create_default_context(cafile=os.getenv('CODEX_PROXY_CERT'))
            with urlopen(req,timeout=50,context=ctx) as response:
                data=response.read(12_000_001)
                require(1000<len(data)<=12_000_000,'Review response size')
                return data
        except OSError:
            if attempt==2:
                raise
            time.sleep(3)


def save(history,record,blob,url):
    last=history[-1] if history else {}
    if any(last.get(k)!=v for k,v in record.items()) or url!=last.get('url'):
        return [*history,{**record,'captured':TODAY,'url':url,'sha256':hashlib.sha256(blob).hexdigest()}]
    return history


def collect(old,folder=None):
    def read(field,filename):
        return (folder/filename).read_bytes() if folder else fetch(CONFIG[field])
    html=read('report','report.html')
    blob=read('registrations','reg.zip')
    report=quota(html)
    source=read('table','table.html') if folder else fetch('https://www150.statcan.gc.ca/t1/wds/rest/getAllCubesListLite')
    table=registrations(blob,source)
    prior=old.get('reports',[])
    tables=old.get('tables',[])
    if prior:
        require(report['updated']>=prior[-1]['updated'] and report['start']>=prior[-1]['start'],'Older quota report')
    if tables:
        require(table['released']>=tables[-1]['released'] and max(table['quarters'])>=max(tables[-1]['quarters']),
                'Older registration series')
    return {**CONFIG,'checked':TODAY,'reports':save(prior,report,html,CONFIG['report']),
            'tables':save(tables,table,blob,CONFIG['registrations'])}


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--offline',type=Path)
    args=cli.parse_args()
    result=collect(json.loads(DEST.read_text()) if DEST.exists() else {},args.offline)
    tmp=DEST.with_suffix('.tmp')
    tmp.write_text(json.dumps(result,separators=(',',':'),ensure_ascii=False)+'\n')
    tmp.replace(DEST)
    print('Checked',TODAY,'through',result['reports'][-1]['updated'],max(result['tables'][-1]['quarters']))
