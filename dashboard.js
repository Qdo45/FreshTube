const fmt=n=>n==null?'—':n.toLocaleString(ftLocale,{maximumFractionDigits:1});
const dateText=(day,long=false)=>new Date(day*86400000).toLocaleDateString(ftLocale,{timeZone:'UTC',day:'2-digit',month:'2-digit',...(long?{year:'numeric'}:{})});
const sumOf=a=>a.reduce((n,x)=>n+x,0);
const hiddenCount=row=>sumOf(row.slice(0,statReasons.length));
const sectionCount=row=>sumOf(row.slice(statReasons.length+3));
const cell=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const palette=['#ff526c','#819efa','#47cfa9','#efa245','#b48ced','#4bc8df','#f783bb','#c1cc57','#fa7851','#87c3fa','#dc75fc','#b1aab8','#ff977b','#a5d672','#84adf9','#dda4eb','#cdc394','#2dc5b4'];
function dailyData(){
  const rows=new Map(),legacy=data.ftTotals?.days||{};
  for(const [d,values] of Object.entries(legacy))rows.set(+d,[...values,...Array(8).fill(0)]);
  let firstNew=null;
  for(const [key,values] of Object.entries(data)){
    if(!key.startsWith('ftDay:')||!validDay(values))continue;
    const d=Number(key.slice(6));
    if(d>localDay())continue;
    firstNew=firstNew==null?d:Math.min(d,firstNew);
    const old=rows.get(d)||dayRecord();
    rows.set(d,values.map((n,i)=>n+old[i]));
  }
  const days=[...rows.keys()].sort((a,b)=>a-b);
  return {rows,days,first:days[0],firstNew};
}
function summary(period){
  const {rows,days,first,firstNew}=dailyData();
  const end=localDay(),length=period==='all'?Math.max(1,end-(first??end)+1):Number(period);
  const start=end-length+1;
  function collect(lo,hi){
    const row=dayRecord();
    for(const d of days)if(d>=lo&&d<=hi)rows.get(d).forEach((v,i)=>row[i]+=v);
    return row;
  }
  const row=collect(start,end),previous=collect(start-length,start-1);
  const totals=period==='all'&&data.ftTotals?data.ftTotals.all:row.slice(0,statReasons.length);
  return {rows,days,first,firstNew,end,start,length,row,previous,totals,total:sumOf(totals),from:Math.max(start,first??end)};
}
function percent(row){return row[statReasons.length]?Math.min(100,sectionCount(row)*100/row[statReasons.length]):null}
function comparison(now,before,available,point=false){
  if(!available||before==null||now==null)return '';
  const diff=point?now-before:before?100*(now-before)/before:null;
  if(diff==null)return before===now?ftText('Без изменений'):ftText('Ранее 0');
  if(Math.abs(diff)<.05)return ftText('Без изменений');
  return (diff>0?'↑ ':'↓ ')+fmt(Math.abs(diff))+(point?ftText(' п. п.'):'%');
}
function animateNumber(el,value,suffix=''){
  const final=value==null?'—':fmt(value)+suffix;
  if(value==null||value<2||matchMedia('(prefers-reduced-motion: reduce)').matches){el.textContent=final;return}
  const began=performance.now();
  function step(now){
    if(!el.isConnected||panel!==4)return;
    const t=Math.max(0,Math.min(1,(now-began)/320));
    el.textContent=t===1?final:fmt(Math.round(value*(1-(1-t)**3)))+suffix;
    if(t<1)requestAnimationFrame(step);
  }
  el.textContent=final;requestAnimationFrame(step);
}
function metrics(items){
  const root=get('dashCards');root.replaceChildren();
  const paths=['M2 12Q12 -3 22 12Q12 27 2 12Z M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12','M3 5H21V19H3Z M10 9L15 12L10 15Z','M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12 M6 6L18 18','M3 5H21L14 13V20L10 18V13Z'];
  items.forEach(([label,value,hint,suffix],i)=>{
    const card=cell('article'),title=cell('div',null,'kheading'),num=cell('strong'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('viewBox','0 0 24 24');path.setAttribute('d',paths[i]);svg.append(path);title.append(svg,label);
    card.style.setProperty('--tone',palette[i]);card.append(title,num,cell('small',hint));root.append(card);animateNumber(num,value,suffix);
  });
}
function donut(values,total){
  const ring=get('chart'),root=get('reasons');root.replaceChildren();
  const pairs=Object.entries(values).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]);
  const parts=[];let start=0;
  function center(n,label){
    get('sum').textContent=fmt(n);get('ringCaption').textContent=label;
    get('sum').style.fontSize=n>=1e7?'15px':n>=100000?'19px':'24px';
  }
  const reset=()=>center(total,ftText('скрыто'));reset();
  for(const [name,n] of pairs){
    const color=palette[statReasons.indexOf(name)]||'#999',pct=n*100/total;
    parts.push(color+' '+start+'% '+(start+pct)+'%');start+=pct;
    const line=cell('button',null,'reason'),dot=cell('i');
    dot.style.background=color;
    line.append(dot,ftText(name),cell('strong',fmt(n)),cell('span',fmt(pct)+'%'));
    line.onfocus=line.onmouseenter=line.onclick=()=>center(n,ftText(name));
    line.onblur=line.onmouseleave=reset;root.append(line);
  }
  ring.style.background=parts.length?'conic-gradient('+parts.join(',')+')':'var(--line)';
  get('topReason').textContent=pairs.length?ftText('Чаще всего — «')+ftText(pairs[0][0])+'» ('+fmt(pairs[0][1]*100/total)+'%)':total===0?ftText('Скрытий пока нет'):ftText('Откройте расширение на вкладке YouTube');
}
function inspectDay(s,d){
  const row=s.rows.get(d);
  return dateText(d,true)+' · '+(d<s.first||s.first==null?ftText('нет данных'):fmt(row?hiddenCount(row):0)+ftText(' скрытий')+(row&&d>=s.firstNew&&s.firstNew!=null?' · '+fmt(row[statReasons.length+1])+ftText(' просмотров · ')+fmt(row[statReasons.length+2])+ftText(' блокировок'):''));
}
function activity(s){
  const days=s.days.filter(d=>d>=s.start&&d<=s.end);
  const bars=get('bars'),heat=get('heat');
  bars.replaceChildren();heat.replaceChildren();
  get('trend').hidden=!days.length;get('calendar').hidden=!s.days.length;
  if(!s.days.length)return;
  if(days.length){
  const peak=days.reduce((a,b)=>hiddenCount(s.rows.get(b))>hiddenCount(s.rows.get(a))?b:a);
  const max=hiddenCount(s.rows.get(peak)),span=s.end-s.from+1;
  get('dailyMean').textContent=fmt(hiddenCount(s.row)/span)+ftText(' в день');
  get('inspect').textContent=max?ftText('Пик · ')+inspectDay(s,peak):ftText('Скрытий пока нет');
  const step=Math.max(1,Math.ceil(span/(fullPage?180:90)));
  const bins=[];
  for(let d=s.from;d<=s.end;d+=step){
    const last=Math.min(s.end,d+step-1);
    let count=0;
    for(let i=d;i<=last;i++)if(s.rows.has(i))count+=hiddenCount(s.rows.get(i));
    bins.push([d,last,count]);
  }
  const highest=Math.max(1,...bins.map(b=>b[2]));
  for(const [d,end,n] of bins){
    const b=cell('button'),bar=cell('i');
    b.title=d===end?inspectDay(s,d):dateText(d)+' – '+dateText(end,true)+' · '+fmt(n)+ftText(' скрытий');
    b.setAttribute('aria-label',b.title);bar.style.height=n?Math.max(3,100*n/highest)+'%':'1px';
    if(!n)bar.style.background='var(--line)';
    b.onmouseenter=b.onfocus=b.onclick=()=>get('inspect').textContent=b.title;
    b.append(bar);bars.append(b);
  }
  get('trend').querySelector('h3').textContent=step===1?ftText('Скрытия по дням'):ftText('Скрытия за периоды по ')+step+ftText(' дн.');
  get('from').textContent=dateText(s.from,true);get('until').textContent=dateText(s.end,true);
  }
  const low=s.end-(fullPage?363:181);
  const ceiling=Math.max(1,...s.days.filter(d=>d>=low).map(d=>hiddenCount(s.rows.get(d))));
  get('heatRange').textContent=ftText('Последние ')+(s.end-low+1)+ftText(' дн.');
  get('heatDetail').textContent=ftText('Наведите на день');
  const months=get('months');months.replaceChildren();
  const padding=(new Date(low*86400000).getUTCDay()+6)%7;
  const columns=Math.ceil((s.end-low+padding+1)/7);
  for(let col=0;col<columns;col++){
    const date=new Date((low-padding+col*7)*86400000);
    if(date.getUTCDate()>7||col>=columns-2)continue;
    const label=cell('span',date.toLocaleDateString(ftLocale,{month:'short',timeZone:'UTC'}).replace('.',''));
    label.style.left=(100*col/columns)+'%';months.append(label);
  }
  for(let i=0;i<padding;i++)heat.append(cell('i'));
  for(let d=low;d<=s.end;d++){
    const b=cell('button'),n=hiddenCount(s.rows.get(d)||zeroStats());
    if(d<s.first)b.style.opacity='.32';
    b.title=inspectDay(s,d);b.setAttribute('aria-label',b.title);
    b.style.setProperty('--pct',(n?20+80*Math.pow(n/ceiling,1.25):0)+'%');
    b.onmouseenter=b.onfocus=b.onclick=()=>get('heatDetail').textContent=b.title;heat.append(b);
  }
}
function drawSections(s){
  const root=get('sectionsList');root.replaceChildren();
  const n=sectionCount(s.row);
  for(const [i,name] of dailySections.entries()){
    const num=s.row[statReasons.length+3+i],line=cell('div',null,'meter'),rail=cell('div',null,'rail'),bar=cell('i');
    line.append(name==='base'?ftText('Другие'):pages[name],cell('strong',fmt(num)));
    bar.style.width=(n?num*100/n:0)+'%';rail.append(bar);root.append(line,rail);
  }
  get('sectionNote').textContent=s.total>n?ftText('Без разбивки по разделам · ')+fmt(s.total-n):ftText('Всего скрыто · ')+fmt(n);
}
let dashTimer;
function queueDashboard(){
  clearTimeout(dashTimer);
  if(panel===4)dashTimer=setTimeout(()=>{series=null;chart(pageStats);statUsage()},180);
}
function chart(r){
  pageStats=r;
  if(panel!==4||document.hidden)return;
  const p=get('period').value;
  const key=JSON.stringify([p,localDay(),p==='page'?r.total:data.ftTotals?.all,p==='page'?r.counts:data['ftDay:'+localDay()],data.collectStats]);
  if(key===series)return;series=key;
  for(const id of ['trend','calendar','sectionsBox'])get(id).hidden=p==='page';
  if(p==='page'){
    get('range').textContent=r.page?pages[r.page]:'YouTube';
    get('dashCards').replaceChildren();donut(r.counts||{},r.total);
    get('coverage').textContent=ftText('Снимок текущей вкладки. Выберите период для просмотра динамики.');return;
  }
  const s=summary(p),a=s.row,b=s.previous;
  const hasNew=s.firstNew!=null&&s.firstNew<=s.end;
  const compare=p!=='all'&&s.first!=null&&s.first<=s.start-s.length;
  const cmpNew=compare&&hasNew&&s.firstNew<=s.start-s.length;
  get('range').textContent=p==='all'?ftText('Весь период'):s.length===1?dateText(s.end,true):dateText(s.start)+' – '+dateText(s.end);
  metrics([
    [ftText('Скрыто'),s.total,comparison(s.total,hiddenCount(b),compare)||ftText('карточек')],
    [ftText('Просмотрено'),hasNew?a[statReasons.length+1]:null,comparison(a[statReasons.length+1],b[statReasons.length+1],cmpNew)||ftText('до отметки 90%')],
    [ftText('Блокировки'),hasNew?a[statReasons.length+2]:null,comparison(a[statReasons.length+2],b[statReasons.length+2],cmpNew)||ftText('добавлений каналов')],
    [ftText('Отфильтровано'),percent(a),comparison(percent(a),percent(b),cmpNew,true)||ftText('от всех карточек'),'%']
  ]);
  donut(Object.fromEntries(statReasons.map((name,i)=>[name,s.totals[i]])),s.total);
  activity(s);drawSections(s);
  const note=[];
  if(s.first!=null)note.push(ftText('Дневные данные с ')+dateText(s.first,true)+' · '+(s.end-s.first+1)+ftText(' дн.'));
  if(hasNew)note.push(ftText('Новые показатели с ')+dateText(s.firstNew,true)+'.');
  else note.push(ftText('Новые показатели появятся после использования YouTube с версией 3.2.'));
  if(s.total>hiddenCount(a))note.push(ftText('Скрытия без даты включены только в общий итог.'));
  if(compare)note.push(s.length===1?ftText('Сравнение со вчерашним днём.'):ftText('Изменения относительно предыдущих ')+s.length+ftText(' дн.'));
  if(data.collectStats===false)note.push(ftText('Сбор приостановлен.'));
  get('coverage').textContent=note.join(' ');
}
async function statUsage(){
  if(!chrome.storage.local.getBytesInUse)return;
  const keys=Object.keys(data).filter(k=>k==='ftTotals'||k.startsWith('ftDay:'));
  const n=keys.length?await chrome.storage.local.getBytesInUse(keys):0;
  get('statSize').textContent=ftText('Счётчики статистики · ')+(n<1024?n+ftText(' Б'):fmt(n/1024)+ftText(' КБ'));
}
function csvData(){
  const p=get('period').value;
  const head=[ftText('Дата'),ftText('Скрыто'),...statReasons.map(ftText),ftText('Карточки'),ftText('Просмотры 90%'),ftText('Добавлено каналов'),...dailySections.map(k=>k==='base'?ftText('Другие'):pages[k])];
  const rows=[head];
  if(p==='page'){
    rows.push([ftText('Текущая страница'),pageStats.total??'',...statReasons.map(k=>pageStats.counts?.[k]||0),...Array(8).fill('')]);
  }else{
    const s=summary(p);
    for(const d of s.days)if(d>=s.start&&d<=s.end){
      const row=s.rows.get(d);
      rows.push([new Date(d*86400000).toISOString().slice(0,10),hiddenCount(row),...row.slice(0,statReasons.length),...(data['ftDay:'+d]?row.slice(statReasons.length):Array(8).fill(''))]);
    }
    rows.push([ftText('Итого'),s.total,...s.totals,...(s.firstNew==null?Array(8).fill(''):s.row.slice(statReasons.length))]);
  }
  return '\uFEFF'+rows.map(row=>row.join(';')).join('\r\n');
}
function initDashboard(){
  get('enlarge').onclick=()=>openFull(4);
  get('csv').onclick=()=>{
    const url=URL.createObjectURL(new Blob([csvData()],{type:'text/csv;charset=utf-8'}));
    const a=cell('a');a.href=url;a.download='FreshTube-'+dateText(localDay(),true)+'-'+get('period').value+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&panel===4){series=null;chart(pageStats)}});
}
