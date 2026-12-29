let settingIndex=[],settingsJump,emptyResume=false,emptyEpoch=0;
function statsTabHidden(){return data.hideStatsWhenOff!==false&&data.collectStats===false}
function syncInterface(){
  const nav=document.querySelector('nav [data-tab="4"]');nav.hidden=statsTabHidden();
  if(nav.hidden&&panel===4)choose(0);
  const simple=data.interfaceMode==='simple';
  const panes=[...document.querySelectorAll('#panes>details')];
  const basic=new Set(['sortMode','hideContinue','cols','theme','remember','latest','reset','export','presetName','keyboardShortcuts','resourceMode']);
  const categories=get('categories');
  panes.forEach((p,i)=>{
    const allowed=!simple||[...basic].some(id=>p.contains(get(id)));
    if(categories.children[i])categories.children[i].hidden=!allowed;
    if(!allowed&&p.open)categories.querySelector('button:not([hidden])')?.click();
  });
  const blocks=[...get('rules').querySelectorAll(':scope > details')];
  blocks.forEach((p,i)=>p.hidden=simple&&i>=2);
  get('simpleFiltersHint').hidden=!simple;
  get('restoreReset').hidden=!data.resetSnapshot;
  syncHomeLayout();
}
function syncHomeLayout(){
  const empty=!!data.autoHideEmpty;
  for(const [id,key] of Object.entries({homeNumbers:'hideHomeNumbers',homeFilters:'hideHomeFilters',homeShortcuts:'hideHomeShortcuts',homePause:'hideHomePause',homeReasons:'hideHomeReasons'}))
    get(id).hidden=!!data[key];
  const quickHidden=['quickSeen','quickShorts','quickLive'].every(id=>get(id).closest('label').hidden);
  if(empty&&quickHidden)get('homeFilters').hidden=true;
  if(empty&&!reasonResponse.total&&!reasonResponse.peeking)get('homeReasons').hidden=true;
  get('homeGrid').hidden=get('homeFilters').hidden&&get('homeShortcuts').hidden;
  get('resumeList').hidden=!!data.hideContinue||(empty&&emptyResume);
  if(get('resumeList').hidden)get('continueList').hidden=true;
  get('savedPanel').hidden=!!data.hideSaved||(empty&&!Object.keys(data).some(k=>k.startsWith('later:')&&data[k]));
  if(get('savedPanel').hidden)get('savedPanel').open=false;
  get('resumeList').parentElement.hidden=get('resumeList').hidden;
  if(statsTabHidden())get('homeNumbers').querySelectorAll('button').forEach(b=>b.disabled=true);
  else get('homeNumbers').querySelectorAll('button').forEach(b=>b.disabled=false);
}
async function refreshEmpty(){
  const epoch=++emptyEpoch;
  if(!data.autoHideEmpty){emptyResume=false;syncHomeLayout();return}
  try{
    const keys=(await storageKeys()).filter(k=>k.startsWith('resume:'));
    const entries=keys.length?await chrome.storage.local.get(keys):{};
    if(epoch!==emptyEpoch)return;
    emptyResume=!Object.entries(entries).some(([k,v])=>k.startsWith('resume:')&&v?.percent<100);
    syncHomeLayout();
  }catch{}
}
function exposeSettings(index){settingIndex=index.filter(v=>v.tab===5||v.tab===1).filter(v=>!['reset','clear','unmark','unkeep','unhide','restoreReset','pinSetting','addPin','export','import','file','forgetShows','reminderPermission','latest'].includes(v.el.id))}
function renderPins(){
  const ids=(data.settingPins||'').split(',').filter(Boolean);
  const chosen=ids.map(id=>settingIndex.find(v=>v.el.id===id)).filter(Boolean);
  const home=get('homePins'),rows=get('pinRows');
  home.replaceChildren();rows.replaceChildren();home.hidden=!!data.hideHomeShortcuts||!chosen.length;
  if(chosen.length){
    home.append(cell('h2',ftText('Избранные настройки')));
    for(const entry of chosen){
      const b=cell('button',entry.title);b.onclick=()=>settingsJump(entry.el,entry.tab);home.append(b);
      const row=cell('div',null,'row'),del=cell('button','×');
      del.setAttribute('aria-label',ftText('Убрать')+' '+entry.title);
      del.onclick=()=>{save('settingPins',ids.filter(id=>id!==entry.el.id).join(','));renderPins()};
      row.append(cell('span',entry.title),del);rows.append(row);
    }
  }
}
function drawGridPreview(){
  const box=get('gridPreview');box.replaceChildren();
  for(const [name,id] of [['Главная','homeCols'],['Подписки','subsCols']]){
    const raw=Number(data[id]||data.cols)||0,n=Math.min(8,Math.max(3,raw||4));
    const label=cell('p',ftText(name)+' · '+(data.adaptiveGrid?ftText('Автоматические колонки'):raw||ftText('Автоматически')));
    const row=cell('div',null,'miniGrid');row.style.gridTemplateColumns='repeat('+n+',minmax(0,1fr))';
    for(let i=0;i<n;i++){const card=cell('div',null,'miniCard');row.append(card)}
    box.append(label,row);
  }
}
let reasonResponse={};
function renderReasons(r){
  reasonResponse=r;
  const has=!!r.total||!!r.peeking;
  get('homeReasons').hidden=!!data.hideHomeReasons||(!!data.autoHideEmpty&&!has);
  const btn=get('whyHidden');btn.disabled=!has;
  get('peekReasons').textContent=ftText(r.peeking?'Вернуть фильтры':'Показать скрытые');
  btn.textContent=ftText('Причины скрытия')+(r.total?' · '+r.total:'');
  const list=get('reasonList'),counts=get('reasonCounts');counts.replaceChildren();
  for(const [reason,count] of Object.entries(r.counts||{}).sort((a,b)=>b[1]-a[1])){
    const row=cell('div',null,'row');row.append(cell('span',ftText(reason)),cell('strong',String(count)));counts.append(row);
  }
  if(!has)list.hidden=true;
}
function initInterface(){
  const select=get('pinSetting');
  for(const v of settingIndex)select.add(new Option(v.path+' · '+v.title,v.el.id));
  get('addPin').onclick=()=>{
    const ids=new Set((data.settingPins||'').split(',').filter(Boolean));if(select.value)ids.add(select.value);
    save('settingPins',[...ids].join(','));renderPins();
  };
  get('whyHidden').onclick=()=>{get('reasonList').hidden=!get('reasonList').hidden};
  get('peekReasons').onclick=async()=>{
    try{if(await chrome.tabs.sendMessage(tabId,'ft-peek'))await stats();else report(ftText('Откройте или обновите вкладку YouTube'))}catch{report(ftText('Откройте или обновите вкладку YouTube'))}
  };
  get('autoHideEmpty').addEventListener('change',refreshEmpty);
  refreshEmpty();
}

