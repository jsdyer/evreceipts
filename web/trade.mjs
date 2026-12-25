import {$,count,el,getFile,options} from './ui.mjs';
import {monthly,change,quarter,registrations,exportRows,ALL} from './trade-model.mjs';
const format=n=>n===null?'—':count(n);
const signed=n=>(n>0?'+':'')+format(n);
const month=key=>new Date(key.slice(0,7)+'-01T12:00:00Z').toLocaleDateString('en-CA',{month:'short',year:'numeric',timeZone:'UTC'});
function fill(node,pct){
  const track=el('div','track'),bar=el('i');bar.style.width=pct+'%';track.append(bar);node.append(track);
}
function download(name,rows){
  const a=el('a');a.download=name+'.csv';
  a.href=URL.createObjectURL(new Blob([exportRows(rows)],{type:'text/csv;charset=utf-8'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function choices(id,list,value){
  options($(id),list);
  if(list.some(([key])=>String(key)===value))$(id).value=value;
}
function setup(data,query){
  const {reports,tables}=data;
  let running=query.get('series')==='total';
  choices('qEdition',reports.map((r,i)=>[i,r.updated+' · '+(i+1)]).reverse(),query.get('report'));
  choices('regEdition',tables.map((t,i)=>[i,t.released+' · '+(i+1)]).reverse(),query.get('release'));
  function draw(){
    const i=+$('qEdition').value,r=reports[i];
    $('qPeriod').textContent='Quota year '+r.start+' to '+r.end+' · report saved '+r.captured;
    $('qFill').textContent=(100*r.used/r.maximum).toFixed(1)+'% used';
    $('qUsed').textContent=count(r.used)+' of '+count(r.maximum)+' vehicles';
    $('qLeft').textContent=count(r.remaining)+' remaining';
    $('qBar').style.width=100*r.used/r.maximum+'%';
    const diff=change(reports,i);
    $('qChange').textContent=diff==null?'First saved report for this quota year.':signed(diff)+' vehicles since the preceding report dated '+reports[i-1].updated+'.';
    $('qSource').href=r.url;
    $('monthly').setAttribute('aria-pressed',!running);
    $('cumulative').setAttribute('aria-pressed',running);
    $('qLegend').textContent=running?'Cumulative vehicles since the start of this quota year. Bars use the full annual quota as their scale.':'Vehicles in each month. Both periods share the same scale.';
    const periods=monthly(r,running),max=running?r.maximum:Math.max(1,...periods.flatMap(p=>p.series.map(s=>s[1]??0)));
    $('qMonths').replaceChildren(...periods.map(p=>{
      const section=el('div','pane');
      section.append(el('h3','',month(p.start)+' – '+month(p.end)),el('p','',count(p.used)+' used in this period'));
      for(const [date,n] of p.series){
        const row=el('div','qLine');
        row.append(el('b','',month(date).split(' ')[0]));
        fill(row,100*(n??0)/max);
        row.append(el('span','',format(n)));
        section.append(row);
      }
      return section;
    }));
    $('qExport').onclick=()=>download('quota-'+r.updated.slice(0,10),[
      ['report_et','quota_start','quota_end','annual_max','month','monthly_utilization','running_total'],
      ...monthly(r,true).flatMap(p=>p.series.map(([date,total])=>[r.updated,r.start,r.end,r.maximum,date,p.months[date],total]))]);
  }
  $('qEdition').onchange=draw;
  $('monthly').onclick=()=>{running=false;draw()};
  $('cumulative').onclick=()=>{running=true;draw()};
  function registrationView(){
    const t=tables[+$('regEdition').value],origin=$('regOrigin').value,fuel=$('regFuel').value;
    const rows=registrations(t,fuel,origin),selected=rows.find(r=>r.key===$('regPeriod').value);
    const max=Math.max(1,...rows.map(r=>r.n??0));
    $('regStats').replaceChildren(el('strong','',format(selected.n)+' vehicles'),
      el('span','',quarter(selected.key)+' · '+(selected.share==null?'No share available':selected.share.toFixed(1)+'% of '+format(selected.total))+
      (selected.change==null?'':' · '+signed(selected.change)+' year over year')));
    $('regBars').replaceChildren(...rows.map(r=>{
      const bar=el('button'),fill=el('i');fill.style.height=100*(r.n??0)/max+'%';bar.append(fill);
      bar.title=quarter(r.key)+' · '+format(r.n);
      bar.setAttribute('aria-label',bar.title);bar.setAttribute('aria-pressed',selected.key===r.key);
      bar.onclick=()=>{$('regPeriod').value=r.key;registrationView();$('regBars').children[rows.indexOf(r)].focus({preventScroll:true})};
      return bar;
    }));
    $('regStart').textContent=quarter(rows[0].key);$('regEnd').textContent=quarter(rows.at(-1).key);
    $('qChecked').textContent='Registration release saved '+t.captured+'. Last quota and registration check '+data.checked+'.';
    $('regExport').onclick=()=>download('registrations-'+t.released,[['release','quarter','fuel_type','assembly_region','registrations','all_origins','year_over_year'],
      ...rows.map(r=>[t.released,quarter(r.key),fuel,origin,r.n,r.total,r.change])]);
  }
  function edition(){
    const t=tables[+$('regEdition').value],years=Object.keys(t.quarters),latest=t.quarters[years.at(-1)];
    choices('regFuel',Object.keys(latest).map(v=>[v,v]),$('regFuel').value||query.get('fuel')||data.default_fuel);
    choices('regOrigin',Object.keys(latest[$('regFuel').value]).map(v=>[v,v===ALL?'All origins':v]),$('regOrigin').value||query.get('origin')||data.default_origin);
    choices('regPeriod',years.reverse().map(v=>[v,quarter(v)]),$('regPeriod').value||query.get('quarter'));
    registrationView();
  }
  $('regEdition').onchange=edition;
  for(const id of ['regFuel','regOrigin','regPeriod'])$(id).onchange=registrationView;
  $('shareQuota').onclick=async()=>{
    const link=new URL(location.href);
    link.hash=new URLSearchParams({view:'quota',report:$('qEdition').value,release:$('regEdition').value,series:running?'total':'monthly',
      origin:$('regOrigin').value,quarter:$('regPeriod').value,fuel:$('regFuel').value});
    try{
      await navigator.clipboard.writeText(link.href);
      $('shareQuota').textContent='Link copied';
      setTimeout(()=>$('shareQuota').textContent='Copy quota and registration link',1700);
    }catch{window.prompt('Copy this link',link.href)}
  };
  draw();edition();
  $('tradeLoading').hidden=true;$('qBody').hidden=false;$('assembly').hidden=false;
  if(query.get('view')==='quota'||query.has('quota'))$('quota').focus();
}
export function startTrade(params, compare){
  $('toQuota').onclick=e=>{e.preventDefault();$('quota').scrollIntoView();$('quota').focus({preventScroll:true})};
  $('qReturn').onclick=e=>{e.preventDefault();compare();$('controls').scrollIntoView();$('a').focus({preventScroll:true})};
  getFile('quota.json').then(data=>setup(data,params)).catch(error=>{
    $('tradeLoading').textContent='Quota and registration data could not load. Visit the official reports under Sources & method.';console.error(error);
  });
}
