const defaults = {duplicates:false,replays:false,spoilers:'',enabled:true,threshold:90,showShorts:false,live:false,upcoming:false,mix:false,lists:false,posts:false,channels:'',words:''};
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
  const keys=(await storageKeys()).filter(k=>!k.startsWith('seen:')&&(includeMeta||(k!=='ftTotals'&&!k.startsWith('ftDay:')&&!k.startsWith('meta:'))));
  return chrome.storage.local.get(keys);
}
const statReasons=['Просмотренные','Shorts','Дубликаты','Скрыты вручную','Каналы','Публикации','Стоп-слова','Миксы','Плейлисты','Премьеры','Эфиры','Записи эфиров'];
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
  return Array.isArray(row)&&row.length===20&&row.every(n=>Number.isSafeInteger(n)&&n>=0&&n<1e12);
}
function sendMetric(extra){
  chrome.runtime.sendMessage?.({type:'ft-add',row:zeroStats(),...extra})?.catch(()=>{});
}
