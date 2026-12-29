chrome.runtime.onMessage.addListener((message,sender)=>{
  if(message?.type!=='ft-count'||sender.tab?.id==null)return;
  const tabId=sender.tab.id;
  const text=message.count>999?'999+':message.count>0?String(message.count):'';
  chrome.action.setBadgeBackgroundColor({tabId,color:'#c42c45'}).catch(()=>{});
  chrome.action.setBadgeText({tabId,text}).catch(()=>{});
});
importScripts('languages.js','shared.js');
let statQueue=Promise.resolve();
async function saveStats(msg){
  if(msg.type==='ft-reset'){
    const keys=(await storageKeys()).filter(k=>k.startsWith('detail:')||k.startsWith('ftDay:')||k==='ftTotals');
    await chrome.storage.local.remove(keys);return;
  }
  if(!goodRow(msg.row))return;
  const day=localDay(),key='ftDay:'+day;
  const stored=normalizeStats(await chrome.storage.local.get(['ftTotals','collectStats',key]));
  const {ftTotals,collectStats}=stored;
  if(collectStats===false)return;
  const current=goodStats(ftTotals)?ftTotals:{all:zeroStats(),days:{}};

  const daily=validDay(stored[key])?stored[key]:dayRecord();
  const added=msg.row.reduce((a,b)=>a+b,0);
  const section=dailySections.indexOf(msg.page);
  daily[statReasons.length]+=Number.isSafeInteger(msg.processed)&&msg.processed>0?msg.processed:0;
  daily[statReasons.length+1]+=msg.play===true?1:0;
  daily[statReasons.length+2]+=msg.block===true?1:0;
  daily[statReasons.length+3+(section<0?4:section)]+=added;
  msg.row.forEach((value,i)=>{daily[i]+=value;current.all[i]+=value});
  await chrome.storage.local.set({ftTotals:current,[key]:daily});
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(!['ft-reset','ft-add','detail'].includes(msg?.type))return;
  if(msg.type==='ft-reset'&&!sender.url?.startsWith(chrome.runtime.getURL('')))return;
  statQueue=statQueue.then(async()=>{if(msg.type==='detail')return saveDetails(msg);if(!cleaned.startsWith(localDay()+'/'))await prune();return saveStats(msg)}).then(()=>reply(true),()=>reply(false));
  return true;
});
async function saveDetails(msg){
  const key='detail:'+localDay();
  const state=await chrome.storage.local.get(['collectStats','detailsStats',key]);
  if(!state.detailsStats||state.collectStats===false)return;
  const row=state[key]||{};
  for(const [name,n] of Object.entries(msg.values||{})){
    if(/^(word|channel|hour|activity):/.test(name)&&Number.isSafeInteger(n)&&n>0)row[name]=(row[name]||0)+n;
  }
  await chrome.storage.local.set({[key]:Object.fromEntries(Object.entries(row).sort((a,b)=>b[1]-a[1]).slice(0,500))});
}
let cleaned='';
async function prune(){
  const {retention,detailsStats}=await chrome.storage.local.get(['retention','detailsStats']);
  const day=localDay(),stamp=[day,retention,detailsStats].join('/');
  if(cleaned===stamp)return;
  cleaned=stamp;
  const remove=(await storageKeys()).filter(k=>(retention>0&&/^(ftDay|detail):/.test(k)&&+k.split(':')[1]<=day-retention));
  if(remove.length)await chrome.storage.local.remove(remove);
  if(retention>0&&remove.length){
    const x=normalizeStats(await chrome.storage.local.get((await storageKeys()).filter(k=>k.startsWith('ftDay:')||k==='ftTotals')));
    if(x.ftTotals){
      for(const d in x.ftTotals.days)if(+d<=day-retention)delete x.ftTotals.days[d];
      x.ftTotals.all=rebuild(x);await chrome.storage.local.set({ftTotals:x.ftTotals});
    }
  }
}
chrome.storage.onChanged.addListener(changes=>{
  if(changes.retention||changes.detailsStats)statQueue=statQueue.then(prune).catch(()=>{cleaned=''});
});

async function checkRelease(){
  const local=chrome.storage.local;
  const {previewChannel=false,releaseInfo}=await local.get(['previewChannel','releaseInfo']);
  const response=await fetch('https://api.github.com/repos/Qdo45/FreshTube/releases?per_page=100',{
    credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(15000)
  });
  if(!response.ok)return {error:response.status};
  const r=selectRelease(await response.json(),previewChannel);
  if(!r)return {error:'empty'};
  const tag=r.tag_name;
  const file=r.assets?.find(a=>/^FreshTube-\d+\.\d+\.\d+(-preview(?:\.\d+)?)?\.zip$/i.test(a.name))?.name||'';
  const result={tag,file,body:String(r.body||'').slice(0,3500),preview:previewChannel,at:Date.now()};
  const prefs=await local.get(['previewChannel','dailyCheck']);
  if(!!prefs.previewChannel!==previewChannel)return {error:'changed'};
  await local.set({releaseInfo:result,lastCheck:result.at});
  if(compareTags(tag,installedTag())>0&&prefs.dailyCheck&&releaseInfo?.tag!==tag&&chrome.notifications)
    await chrome.notifications.create('release',{type:'basic',iconUrl:'icon128.png',title:'FreshTube '+tag,message:'Update available · GitHub'}).catch(()=>{});
  return result;
}
async function cleanupHistory(){
  const local=chrome.storage.local;
  const {historyDays,historyCap}=await local.get(['historyDays','historyCap']);
  const keys=await storageKeys();
  const dates=await local.get(keys.filter(k=>k.startsWith('date:')||k.startsWith('exposure:')));
  const records=keys.filter(k=>k.startsWith('seen:')).map(k=>k.slice(5)).sort((a,b)=>(dates['date:'+b]||0)-(dates['date:'+a]||0));
  const remove=[];
  records.forEach((id,i)=>{
    const date=dates['date:'+id];
    if((historyCap&&i>=historyCap)||(historyDays&&date&&Date.now()-date>historyDays*86400000))remove.push('seen:'+id,'date:'+id,'resume:'+id);
  });
  const exposures=Object.keys(dates).filter(k=>k.startsWith('exposure:')).sort((a,b)=>dates[b].at-dates[a].at);
  if(remove.length||exposures.length>5000)await local.remove(remove.concat(exposures.slice(5000)));
}
async function daily(){
  await cleanupHistory().catch(()=>{});
}
async function scheduledCheck(){
  const {dailyCheck,lastCheck}=await chrome.storage.local.get(['dailyCheck','lastCheck']);
  if(dailyCheck&&Date.now()-(lastCheck||0)>=86400000)await checkRelease();
}
async function ensureAlarm(){await scheduleChecks();if(!await chrome.alarms.get('maintenance'))await chrome.alarms.create('maintenance',{periodInMinutes:1440})}
async function scheduleChecks(){
  const {dailyCheck,lastCheck}=await chrome.storage.local.get(['dailyCheck','lastCheck']);
  if(!dailyCheck)return chrome.alarms.clear('updates');
  await chrome.alarms.create('updates',{when:Math.max(Date.now()+60000,(lastCheck||0)+86400000),periodInMinutes:1440});
}
chrome.runtime.onInstalled.addListener(ensureAlarm);
chrome.runtime.onStartup.addListener(ensureAlarm);
chrome.alarms.onAlarm.addListener(async a=>{
  if(a.name==='updates')return scheduledCheck().catch(()=>{});
  if(a.name==='maintenance')return daily().catch(()=>{});
  if(a.name.startsWith('later:')){
    const value=(await chrome.storage.local.get(a.name))[a.name];
    if(value?.until&&value.until<=Date.now()&&await chrome.permissions.contains({permissions:['notifications']})&&chrome.notifications)await chrome.notifications.create(a.name,{type:'basic',iconUrl:'icon128.png',title:'FreshTube',message:'Saved video reminder'});
  }
});
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(msg?.type==='checkRelease'&&sender.url?.startsWith(chrome.runtime.getURL(''))){checkRelease().then(reply,()=>reply(null));return true}
  if(msg?.type==='laterAlarm'&&/^[\w-]{11}$/.test(msg.id)){
    const key='later:'+msg.id;
    chrome.storage.local.get(key).then(d=>{if(d[key]?.until)chrome.alarms.create(key,{when:d[key].until})}).then(()=>reply(true));return true;
  }
});
chrome.storage.onChanged.addListener(ch=>{if(ch.dailyCheck||ch.lastCheck)scheduleChecks();if(ch.historyCap||ch.historyDays)cleanupHistory()});
