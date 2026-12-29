const defaults = {vertical:false,allowWords:'',patterns:'',titleScript:'',impressions:0,recentDays:0,groups:'',"minTime": 0, "maxTime": 0, "ageDays": 0, "minViews": 0, "maxViews": 0, "noViews": false, "members": false, "unavailable": false, "premieres": false, "scheduled": false, "perChannel": 0, "inRow": 0, "spareFavorites": false, "expire": 0, "spoilerEnd": "", "knownOnly": false,duplicates:false,replays:false,spoilers:'',enabled:true,threshold:90,showShorts:false,live:false,upcoming:false,mix:false,lists:false,posts:false,channels:'',words:''};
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
  const keys=(await storageKeys()).filter(k=>(includeMeta||!['resetSnapshot','ftScheduleState'].includes(k))&&!k.startsWith('seen:')&&!k.startsWith('resume:')&&!k.startsWith('detail:')&&(includeMeta||(k!=='ftTotals'&&!k.startsWith('ftDay:')&&!k.startsWith('meta:'))));
  return normalizeStats(await chrome.storage.local.get(keys));
}
const statReasons=['Просмотренные','Shorts','Дубликаты','Скрыты вручную','Каналы','Публикации','Стоп-слова','Миксы','Плейлисты','Премьеры','Эфиры','Записи эфиров',"duration", "age", "views", "members", "unavailable", "diversity", "vertical"];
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
  return Array.isArray(row)&&row.length===statReasons.length+8&&row.every(n=>Number.isSafeInteger(n)&&n>=0&&n<1e12);
}
const metricPending=new Map();let metricTimer=null;
function transmitMetric(extra){chrome.runtime.sendMessage?.({type:'ft-add',row:zeroStats(),...extra})?.catch(()=>{});}
function flushMetrics(){
 if(metricTimer!==null)clearTimeout(metricTimer);metricTimer=null;
 for(const item of metricPending.values())transmitMetric(item);
 metricPending.clear();
}
function sendMetric(extra){
 if(extra.play||extra.block||!extra.page||typeof setTimeout!=='function'){transmitMetric(extra);return}
 const prior=metricPending.get(extra.page)||{page:extra.page,row:zeroStats(),processed:0};
 if(goodRow(extra.row))extra.row.forEach((n,i)=>prior.row[i]+=n);
 prior.processed+=extra.processed||0;metricPending.set(extra.page,prior);
 if(metricTimer===null)metricTimer=setTimeout(flushMetrics,200);
}
if(typeof window!=='undefined'){
 window.addEventListener('pagehide',flushMetrics);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flushMetrics()});
}

function normalizeStats(x){
  const grow=row=>Array.isArray(row)&&[12,18].includes(row.length)?[...row,...Array(statReasons.length-row.length).fill(0)]:row;
  if(x.ftTotals?.days){
    x.ftTotals.all=grow(x.ftTotals.all);
    for(const k of Object.keys(x.ftTotals.days))x.ftTotals.days[k]=grow(x.ftTotals.days[k]);
  }
  for(const k of Object.keys(x))if(k.startsWith('ftDay:')&&Array.isArray(x[k])&&[20,26].includes(x[k].length)){const n=x[k].length-8;x[k]=[...grow(x[k].slice(0,n)),...x[k].slice(n)]}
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

const pauseGroups={watched:['enabled'],live:['live','replays','upcoming','premieres','scheduled'],duration:['minTime','maxTime'],views:['minViews','maxViews','noViews'],age:['ageDays'],words:['words','patterns','titleScript'],repeat:['impressions','recentDays','duplicates','perChannel','inRow'],vertical:['vertical']};
function effectiveOptions(d,page,now=Date.now()){
  const o=optionsFor(d,page);
  for(const [group,keys] of Object.entries(pauseGroups))if(d.filterPauses?.[group]>now)
    for(const k of keys)o[k]=typeof defaults[k]==='boolean'?false:typeof defaults[k]==='number'?0:'';
  return o;
}
const presetLayout={resourceMode:'full',filterAction:'hide',adaptiveGrid:false,sortMode:'native',sort_home:'',sort_subs:'',sort_search:'',sort_watch:'',cols:0,homeCols:0,subsCols:0,compact:true,unifiedSubs:true,blurPreview:false,blurTitle:false,blurChannel:false,blurStrength:16};
function validPresets(source){
 try{
   if(typeof source!=='string'||source.length>200000)return false;
   const a=JSON.parse(source);
   if(!Array.isArray(a)||a.length>20)return false;
   const valid=(v,model)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.entries(v).every(([k,x])=>Object.hasOwn(model,k)&&typeof x===typeof model[k]&&(typeof x!=='number'||Number.isSafeInteger(x)&&x>=0)&&validDisplaySetting(k,x));
   return a.every(p=>p&&typeof p.name==='string'&&p.name.length>0&&p.name.length<=60&&p.settings&&valid(p.settings.base,defaults)&&Object.entries(p.settings).every(([k,v])=>Object.hasOwn(pages,k)?valid(v,defaults):Object.hasOwn(presetLayout,k)&&valid({[k]:v},presetLayout)));
 }catch{return false}
}
function profileSnapshot(d){
 const result={base:optionsFor(d,'base')};
 for(const p of ['home','search','watch','subs'])if(d[p])result[p]=optionsFor(d,p);
 for(const [k,v] of Object.entries(presetLayout))result[k]=d[k]??v;
 return result;
}

function validSchedule(value){
 if(value==='')return true;
 try{const s=JSON.parse(value);return Array.isArray(s)&&s.length<=24&&s.every(x=>x&&typeof x.name==='string'&&x.name.length<=60&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x.start)&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x.end)&&x.start!==x.end)}catch{return false}
}
function scheduledProfile(value,date=new Date()){
 if(!validSchedule(value)||!value)return null;
 const pad=x=>String(x).padStart(2,'0'),t=pad(date.getHours())+':'+pad(date.getMinutes());
 return JSON.parse(value).find(x=>x.start<x.end?t>=x.start&&t<x.end:t>=x.start||t<x.end)||null;
}
const channelOverrideKeys=['minTime','maxTime','ageDays','minViews','maxViews'];
function validChannelRule(r){
 if(!r||!Number.isSafeInteger(r.until)||r.until<0||!['always','day','long','offline','repeat','ban','noViews','noAge','noDuration','custom'].includes(r.mode))return false;
 if(r.mode!=='custom')return true;
 return !!r.overrides&&typeof r.overrides==='object'&&!Array.isArray(r.overrides)&&Object.entries(r.overrides).every(([k,v])=>channelOverrideKeys.includes(k)&&Number.isSafeInteger(v)&&v>=0&&v<=1e9)&&typeof r.allowWatched==='boolean';
}
function combinedChannelOptions(o,r){
 if(r?.mode!=='custom'||!validChannelRule(r))return o;
 return {...o,...r.overrides,...(r.allowWatched?{enabled:false}:{})};
}
function validDisplaySetting(k,v){return k==='resourceMode'?['light','balanced','full'].includes(v):k==='filterAction'?['hide','dim','blur'].includes(v):true}
