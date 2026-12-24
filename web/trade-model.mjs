export function monthly(report,cumulative=false){
  let sum=0;
  return report.periods.map(period=>({
    ...period,
    series:Object.entries(period.months).map(([month,n])=>{
      if(n==null)return [month,null];
      sum+=n;
      return [month,cumulative?sum:n];
    })
  }));
}
export function change(reports,index){
  const r=reports[index], previous=reports[index-1];
  return previous&&previous.start===r.start?r.used-previous.used:null;
}
export const quarter=key=>key.slice(0,4)+' Q'+(1+Math.floor((+key.slice(5)-1)/3));
export const ALL='Total, origin of assembly';
export function registrations(table,fuel,origin){
  const rows=table.quarters;
  return Object.entries(rows).map(([key,categories])=>{
    const n=categories[fuel]?.[origin]??null;
    const total=categories[fuel]?.[ALL]??null;
    const prior=rows[(+key.slice(0,4)-1)+key.slice(4)]?.[fuel]?.[origin];
    return {key,n,total,change:prior==null||n==null?null:n-prior,share:total&&n!=null?100*n/total:null};
  });
}
export function exportRows(rows){
  return rows.map(row=>row.map(cell=>{
    let text=String(cell??'');
    if(typeof cell==='string'&&/^\s*[=+@-]/.test(text))text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  }).join(',')).join('\r\n');
}
