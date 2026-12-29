const defaults = {allowWords:'',patterns:'',titleScript:'',impressions:0,recentDays:0,groups:'',"minTime": 0, "maxTime": 0, "ageDays": 0, "minViews": 0, "maxViews": 0, "noViews": false, "members": false, "unavailable": false, "premieres": false, "scheduled": false, "perChannel": 0, "inRow": 0, "spareFavorites": false, "expire": 0, "spoilerEnd": "", "knownOnly": false,duplicates:false,replays:false,spoilers:'',enabled:true,threshold:90,showShorts:false,live:false,upcoming:false,mix:false,lists:false,posts:false,channels:'',words:''};
const pages = {};
function init_pages(){Object.assign(pages,{base:ftText('Все страницы'),home:ftText('Главная'),search:ftText('Поиск'),watch:ftText('Рекомендации'),subs:ftText('Подписки')})}
init_pages();
function pageOf(path){
  return ({'/':'home','/results':'search','/watch':'watch','/feed/subscriptions':'subs'})[path.replace(/\/$/,"")||"/"] || 'base';
}
function optionsFor(data,page){
  const base={...defaults};
  for(const key in defaults) if(key in data) base[key]=data[key];
  for(const key in defaults)base[key]=data[page]?.[key]??data.base?.[key]??base[key];
  return base;
}
function lines(s){return s.toLowerCase().split(/\n+/).map(x=>x.trim()).filter(Boolean)}

async function storageKeys(){
  const local=chrome.storage.local;
  return local.getKeys?local.getKeys():Object.keys(await local.get(null));
}
async function preferences(includeMeta=true){
  const keys=(await storageKeys()).filter(k=>(includeMeta||k!=='resetSnapshot')&&!k.startsWith('seen:')&&!k.startsWith('resume:')&&!k.startsWith('detail:')&&(includeMeta||(k!=='ftTotals'&&!k.startsWith('ftDay:')&&!k.startsWith('meta:'))));
  return normalizeStats(await chrome.storage.local.get(keys));
}
const statReasons=['Просмотренные','Shorts','Дубликаты','Скрыты вручную','Каналы','Публикации','Стоп-слова','Миксы','Плейлисты','Премьеры','Эфиры','Записи эфиров',"duration", "age", "views", "members", "unavailable", "diversity"];
function localDay(d=new Date()){
  return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000);
}
function zeroStats(){return statReasons.map(()=>0)}
function goodRow(row){
  return Array.isArray(row)&&row.length===statReasons.length&&row.every(v=>Number.isSafeInteger(v)&&v>=0&&v<1e12);
}
function goodStats(s){
  return s&&goodRow(s.all)&&s.days&&typeof s.days==='object'&&!Array.isArray(s.days)&&Object.keys(s.days).length<=30&&Object.entries(s.days).every(([day,row])=>/^\d{1,6}$/.test(day)&&goodRow(row));
}
function periodStats(s,period){
  const row=zeroStats(),day=localDay();
  if(s){
    const rows=period==='all'?[s.all]:Object.entries(s.days).filter(([key])=>+key<=day&&+key>day-Number(period)).map(([,v])=>v);
    for(const values of rows)values.forEach((v,i)=>row[i]+=v);
  }
  return {total:row.reduce((a,b)=>a+b,0),counts:Object.fromEntries(statReasons.map((name,i)=>[name,row[i]]).filter(([,n])=>n))};
}
const sortModes = {};
function init_sortModes(){Object.assign(sortModes,{native:ftText('Как на YouTube'),recent:ftText('Сначала новые'),old:ftText('Сначала старые'),popular:ftText('Больше просмотров'),short:ftText('Сначала короткие'),long:ftText('Сначала длинные'),title:ftText('По названию')})}
init_sortModes();
const dailySections=['home','subs','search','watch','base'];
function dayRecord(){return [...zeroStats(),0,0,0,0,0,0,0,0]}
function validDay(row){
  return Array.isArray(row)&&row.length===26&&row.every(n=>Number.isSafeInteger(n)&&n>=0&&n<1e12);
}
function sendMetric(extra){
  chrome.runtime.sendMessage?.({type:'ft-add',row:zeroStats(),...extra})?.catch(()=>{});
}

function normalizeStats(x){
  const grow=row=>Array.isArray(row)&&row.length===12?[...row,0,0,0,0,0,0]:row;
  if(x.ftTotals?.days){
    x.ftTotals.all=grow(x.ftTotals.all);
    for(const k of Object.keys(x.ftTotals.days))x.ftTotals.days[k]=grow(x.ftTotals.days[k]);
  }
  for(const k of Object.keys(x))if(k.startsWith('ftDay:')&&Array.isArray(x[k])&&x[k].length===20)x[k]=[...grow(x[k].slice(0,12)),...x[k].slice(12)];
  return x;
}
function rebuild(x){
  const all=zeroStats();
  for(const [k,row] of Object.entries(x))if(k.startsWith('ftDay:')&&validDay(row))all.forEach((_,i)=>all[i]+=row[i]);
  for(const row of Object.values(x.ftTotals?.days||{}))all.forEach((_,i)=>all[i]+=row[i]);
  return all;
}

function releaseParts(tag){
  const m=/^v(\d+)\.(\d+)\.(\d+)(?:-preview\.(\d+))?$/.exec(tag);
  return m?[+m[1],+m[2],+m[3],m[4]===undefined?Infinity:+m[4]]:null;
}
function compareTags(a,b){
  const x=releaseParts(a),y=releaseParts(b);
  for(let i=0;i<4;i++)if(x[i]!==y[i])return x[i]>y[i]?1:-1;
  return 0;
}
function selectRelease(list,preview){
  return list.filter(r=>!r.draft&&releaseParts(r.tag_name)&&(preview||(!r.prerelease&&!r.tag_name.includes('-'))))
    .sort((a,b)=>compareTags(b.tag_name,a.tag_name))[0];
}
function installedTag(){
  const m=chrome.runtime.getManifest();
  return 'v'+(m.version_name||m.version);
}
