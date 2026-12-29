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
  daily[18]+=Number.isSafeInteger(msg.processed)&&msg.processed>0?msg.processed:0;
  daily[19]+=msg.play===true?1:0;
  daily[20]+=msg.block===true?1:0;
  daily[21+(section<0?4:section)]+=added;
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

