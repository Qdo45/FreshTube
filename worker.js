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
    const keys=(await storageKeys()).filter(k=>k.startsWith('ftDay:')||k==='ftTotals');
    await chrome.storage.local.remove(keys);return;
  }
  if(!goodRow(msg.row))return;
  const day=localDay(),key='ftDay:'+day;
  const stored=await chrome.storage.local.get(['ftTotals','collectStats',key]);
  const {ftTotals,collectStats}=stored;
  if(collectStats===false)return;
  const current=goodStats(ftTotals)?ftTotals:{all:zeroStats(),days:{}};

  const daily=validDay(stored[key])?stored[key]:dayRecord();
  const added=msg.row.reduce((a,b)=>a+b,0);
  const section=dailySections.indexOf(msg.page);
  daily[12]+=Number.isSafeInteger(msg.processed)&&msg.processed>0?msg.processed:0;
  daily[13]+=msg.play===true?1:0;
  daily[14]+=msg.block===true?1:0;
  daily[15+(section<0?4:section)]+=added;
  msg.row.forEach((value,i)=>{daily[i]+=value;current.all[i]+=value});
  await chrome.storage.local.set({ftTotals:current,[key]:daily});
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(!['ft-reset','ft-add'].includes(msg?.type))return;
  if(msg.type==='ft-reset'&&!sender.url?.startsWith(chrome.runtime.getURL('')))return;
  statQueue=statQueue.then(()=>saveStats(msg)).then(()=>reply(true),()=>reply(false));
  return true;
});
